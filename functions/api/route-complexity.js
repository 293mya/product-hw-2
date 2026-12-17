const MAX_BODY_BYTES = 8_000;
const MAX_REQUESTS_PER_MINUTE = 3;
const RATE_WINDOW_SECONDS = 60;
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

function parseAssessment(content) {
  if (content && typeof content === 'object' && !Array.isArray(content)) {
    const objectValue = content.json ?? content.parsed ?? content.value ?? content.text ?? content.content ?? content;
    if (typeof objectValue === 'string') return parseAssessment(objectValue);
    return validateAssessment(objectValue);
  }
  const raw = (typeof content === 'string' ? content : Array.isArray(content) ? content.map(part => part?.text || '').join('') : '').trim();
  const fenced = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const firstBrace = fenced.indexOf('{');
  const lastBrace = fenced.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace <= firstBrace) throw new Error('Missing AI JSON');
  return validateAssessment(JSON.parse(fenced.slice(firstBrace, lastBrace + 1)));
}

function validateAssessment(assessment) {
  assessment.score = Number(assessment.score ?? assessment.complexityScore ?? assessment.complexity_score);
  assessment.explanation = assessment.explanation ?? assessment.summary ?? assessment.reason ?? assessment.rationale;
  assessment.risks = normaliseList(assessment.risks ?? assessment.keyRisks ?? assessment.key_risks);
  assessment.recommendations = normaliseList(assessment.recommendations ?? assessment.tips ?? assessment.actions ?? assessment.nextSteps);
  const levelAliases = { medium: 'Moderate', 'very high': 'Very high', low: 'Low', moderate: 'Moderate', high: 'High' };
  assessment.level = levelAliases[String(assessment.level || '').trim().toLowerCase()] || assessment.level;
  if (!isNumber(assessment.score, 1, 10)) throw new Error('Invalid AI score');
  if (!['Low', 'Moderate', 'High', 'Very high'].includes(assessment.level)) throw new Error('Invalid AI level');
  for (const key of ['explanation', 'risks', 'recommendations']) {
    if (key === 'explanation' && (typeof assessment[key] !== 'string' || assessment[key].length > 500)) throw new Error('Invalid AI explanation');
    if (key !== 'explanation' && (!Array.isArray(assessment[key]) || assessment[key].length < 1 || assessment[key].length > 4 || !assessment[key].every(item => typeof item === 'string' && item.length <= 240))) throw new Error('Invalid AI list');
  }
  return assessment;
}

function normaliseList(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string') return value;
  return value.split(/\n|;|\s•\s/).map(item => item.replace(/^[-*\d.\s]+/, '').trim()).filter(Boolean);
}

function responseShape(data) {
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return `content-string-${Math.min(content.length, 999)}`;
  if (Array.isArray(content)) return `content-array-${content.length}`;
  if (data?.error) return 'provider-error-object';
  return `unexpected-${typeof content}`;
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

  let upstream;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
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
        model: 'openrouter/free',
        temperature: 0.2,
        max_tokens: 500,
        messages: [
          { role: 'system', content: 'You are a cautious travel-operations analyst. Follow the requested JSON schema exactly.' },
          { role: 'user', content: promptFor(route) }
        ]
      })
    });
  } catch {
    return json({ error: 'The AI provider could not be reached. Please try again.' }, 502);
  } finally {
    clearTimeout(timeout);
  }
  if (!upstream.ok) {
    return json({ error: 'The AI provider could not complete this assessment. Please try again later.' }, 502);
  }
  let data;
  try {
    data = await upstream.json();
    const assessment = parseAssessment(data?.choices?.[0]?.message?.content);
    return json({ assessment });
  } catch (error) {
    return json({ error: 'The AI provider returned an unusable assessment. Please try again.' }, 502, {
      'x-tripwise-ai-format': responseShape(data),
      'x-tripwise-ai-parse': String(error?.message || 'unknown').slice(0, 80)
    });
  }
}

export function onRequestGet() {
  return json({ error: 'Use POST for route complexity assessment.' }, 405, { allow: 'POST' });
}
