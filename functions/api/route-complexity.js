import { ASSESSMENT_JSON_SCHEMA, describeContent, parseAssessment, previewContent } from './lib/route-complexity-schema.mjs';

const MAX_BODY_BYTES = 8_000;
const MAX_REQUESTS_PER_MINUTE = 3;
const RATE_WINDOW_SECONDS = 60;
const MAX_AI_ATTEMPTS = 2;
const AI_MODEL = 'liquid/lfm-3-1.7b:free';
const ALLOWED_TRANSPORT = new Set(['taxi', 'bus', 'train', 'flight', 'ferry', 'walk']);

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }
});

function clientIp(request) {
  return request.headers.get('CF-Connecting-IP') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

async function rateLimit(request) {
  const rawId = `${clientIp(request)}:${request.headers.get('user-agent') || ''}`;
  const bytes = new TextEncoder().encode(rawId);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const key = [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  const cacheKey = new Request(`${new URL(request.url).origin}/__tripwise-rate-limit/${key}`);
  const cache = caches.default;
  const previous = await cache.match(cacheKey);
  const now = Date.now();
  const state = previous ? await previous.json() : { count: 0, resetAt: now + RATE_WINDOW_SECONDS * 1000 };

  if (state.resetAt <= now) {
    state.count = 0;
    state.resetAt = now + RATE_WINDOW_SECONDS * 1000;
  }
  if (state.count >= MAX_REQUESTS_PER_MINUTE) {
    return Math.max(1, Math.ceil((state.resetAt - now) / 1000));
  }
  state.count += 1;
  await cache.put(cacheKey, new Response(JSON.stringify(state), {
    headers: { 'cache-control': `max-age=${RATE_WINDOW_SECONDS}`, 'content-type': 'application/json' }
  }));
  return 0;
}

function isNumber(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

function validateRoute(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return 'Request body must be an object.';
  if (!isNumber(input.durationMinutes, 1, 10_080)) return 'durationMinutes must be an integer between 1 and 10080.';
  if (!isNumber(input.transfers, 0, 10)) return 'transfers must be an integer between 0 and 10.';
  if (!isNumber(input.waitingMinutes, 0, 1_440)) return 'waitingMinutes must be an integer between 0 and 1440.';
  if (!isNumber(input.borderCrossings, 0, 10)) return 'borderCrossings must be an integer between 0 and 10.';
  if (!Array.isArray(input.transports) || input.transports.length < 1 || input.transports.length > 8) return 'transports must contain 1 to 8 values.';
  if (!input.transports.every(item => typeof item === 'string' && ALLOWED_TRANSPORT.has(item))) return 'transports contains an unsupported mode.';
  if (input.routeLabel !== undefined && (typeof input.routeLabel !== 'string' || input.routeLabel.length > 120)) return 'routeLabel is invalid.';
  return null;
}

function promptFor(route) {
  return `Assess this international travel itinerary. Return only valid JSON with exactly these fields: score (integer 1-10), level (one of Low, Moderate, High, Very high), explanation (one concise sentence), risks (array of 2-4 concise strings), recommendations (array of 2-4 concise strings). Do not invent visa rules, prices, bookings, or medical advice. Explain operational travel complexity only.\n\nRoute data: ${JSON.stringify(route)}`;
}

function responseShape(data) {
  const content = data?.choices?.[0]?.message?.content;
  if (content !== undefined) return describeContent(content);
  if (data?.error) return 'provider-error-object';
  return `unexpected-${typeof content}`;
}

function upstreamErrorDetails(text) {
  try {
    const body = JSON.parse(text);
    const message = body?.error?.message || body?.message || '';
    const code = body?.error?.code || body?.error?.type || body?.code || body?.type || 'unknown';
    return {
      code: String(code).slice(0, 60),
      // Response diagnostics never include the key or route payload; the short message is
      // only exposed temporarily to make a misconfigured provider request observable.
      message: String(message).replace(/[^\x20-\x7e]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180)
    };
  } catch {
    return { code: 'unknown', message: '' };
  }
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('Origin');
  const expectedOrigin = new URL(request.url).origin;
  if (origin && origin !== expectedOrigin) return json({ error: 'Cross-origin requests are not allowed.' }, 403);
  if (!request.headers.get('content-type')?.includes('application/json')) return json({ error: 'Content-Type must be application/json.' }, 415);
  if (Number(request.headers.get('content-length') || 0) > MAX_BODY_BYTES) return json({ error: 'Request is too large.' }, 413);

  const retryAfter = await rateLimit(request);
  if (retryAfter) return json({ error: 'Too many AI assessments. Please try again shortly.' }, 429, { 'retry-after': String(retryAfter) });

  let route;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return json({ error: 'Request is too large.' }, 413);
    route = JSON.parse(text);
  } catch {
    return json({ error: 'Request body must be valid JSON.' }, 400);
  }
  const validationError = validateRoute(route);
  if (validationError) return json({ error: validationError }, 400);
  if (!env.OPENROUTER_API_KEY) return json({ error: 'AI service is not configured.' }, 503);

  let latestFailure = { model: null, finishReason: null, shape: 'not_called', parse: 'not_called' };
  for (let attempt = 1; attempt <= MAX_AI_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);
    let upstream;
    try {
      upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        'content-type': 'application/json',
        'http-referer': expectedOrigin,
        'x-title': 'Tripwise Route Complexity Assessment'
      },
      body: JSON.stringify({
        model: AI_MODEL,
        temperature: 0.2,
        // Liquid requires reasoning on this endpoint. Keep its private reasoning short,
        // omit it from the response, and reserve enough completion tokens for the schema.
        reasoning: { enabled: true, max_tokens: 512, exclude: true },
        max_tokens: 2048,
        response_format: { type: 'json_schema', json_schema: ASSESSMENT_JSON_SCHEMA },
        messages: [
          { role: 'system', content: 'You are a cautious travel-operations analyst. Follow the requested JSON schema exactly.' },
          { role: 'user', content: promptFor(route) }
        ]
      })
    });
    } catch (error) {
      clearTimeout(timeout);
      console.warn(JSON.stringify({ event: 'route_complexity_upstream_unreachable', attempt, model: AI_MODEL, message: String(error?.name || 'fetch_error') }));
      return json({ error: 'The AI provider could not be reached. Please try again.' }, 502);
    } finally {
      clearTimeout(timeout);
    }
    if (!upstream.ok) {
      const errorText = await upstream.text();
      const details = upstreamErrorDetails(errorText);
      console.warn(JSON.stringify({ event: 'route_complexity_upstream_error', attempt, model: AI_MODEL, status: upstream.status, errorCode: details.code, errorPreview: errorText.slice(0, 420) }));
      return json({ error: 'The AI provider could not complete this assessment. Please try again later.' }, 502, {
        'x-tripwise-ai-upstream-status': String(upstream.status),
        'x-tripwise-ai-upstream-code': details.code,
        'x-tripwise-ai-upstream-message': details.message || 'not_provided'
      });
    }
    let data;
    const choice = {};
    try {
      data = await upstream.json();
      Object.assign(choice, data?.choices?.[0] || {});
      const content = choice?.message?.content;
      const assessment = parseAssessment(content);
      console.log(JSON.stringify({ event: 'route_complexity_success', attempt, requestedModel: AI_MODEL, actualModel: data?.model || null, finishReason: choice.finish_reason || null, contentShape: responseShape(data), contentPreview: previewContent(content) }));
      return json({ assessment }, 200, { 'x-tripwise-ai-model': String(data?.model || AI_MODEL).slice(0, 120), 'x-tripwise-ai-finish-reason': String(choice.finish_reason || 'unknown').slice(0, 40) });
    } catch (error) {
      latestFailure = { model: data?.model || AI_MODEL, finishReason: choice.finish_reason || null, shape: responseShape(data), parse: String(error?.code || error?.message || 'unknown').slice(0, 80) };
      console.warn(JSON.stringify({ event: 'route_complexity_invalid_output', attempt, requestedModel: AI_MODEL, actualModel: latestFailure.model, finishReason: latestFailure.finishReason, contentShape: latestFailure.shape, contentPreview: previewContent(choice?.message?.content), parse: latestFailure.parse }));
      if (attempt < MAX_AI_ATTEMPTS) continue;
    }
  }
  return json({ error: 'The AI provider returned an unusable assessment. Please try again.' }, 502, {
    'x-tripwise-ai-model': String(latestFailure.model || AI_MODEL).slice(0, 120),
    'x-tripwise-ai-finish-reason': String(latestFailure.finishReason || 'unknown').slice(0, 40),
    'x-tripwise-ai-format': latestFailure.shape,
    'x-tripwise-ai-parse': latestFailure.parse
  });
}

export function onRequestGet() {
  return json({ error: 'Use POST for route complexity assessment.' }, 405, { allow: 'POST' });
}
