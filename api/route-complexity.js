const buckets = new Map();
const MAX_BODY_BYTES = 8_000;
const MAX_ATTEMPTS = 2;
const MODEL = 'liquid/lfm-3-1.7b:free';
const transports = new Set(['taxi', 'bus', 'train', 'flight', 'ferry', 'walk']);

function assessment(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const score = Number(value.score ?? value.complexityScore ?? value.complexity_score);
  const level = ({ low: 'Low', moderate: 'Moderate', medium: 'Moderate', high: 'High', 'very high': 'Very high' })[String(value.level || '').trim().toLowerCase()] || value.level;
  const explanation = value.explanation ?? value.summary ?? value.reason ?? value.rationale;
  const list = input => Array.isArray(input) ? input : typeof input === 'string' ? input.split(/\n|;|\s•\s/).map(item => item.replace(/^[-*\d.\s]+/, '').trim()).filter(Boolean) : input;
  const risks = list(value.risks ?? value.keyRisks ?? value.key_risks);
  const recommendations = list(value.recommendations ?? value.tips ?? value.actions ?? value.nextSteps);
  const lists = ['risks', 'recommendations'];
  if (!Number.isInteger(score) || score < 1 || score > 10 || !['Low', 'Moderate', 'High', 'Very high'].includes(level)) return null;
  if (typeof explanation !== 'string' || !explanation.trim() || explanation.length > 500) return null;
  const data = { risks, recommendations };
  if (!lists.every(key => Array.isArray(data[key]) && data[key].length >= 2 && data[key].length <= 4 && data[key].every(item => typeof item === 'string' && item.trim() && item.length <= 240))) return null;
  return { score, level, explanation, risks, recommendations };
}
function parse(content) {
  const raw = Array.isArray(content)
    ? content.map(part => part?.text || part?.content || '').join('')
    : typeof content === 'string' ? content : JSON.stringify(content || '');
  const text = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  const start = text.indexOf('{');
  if (start < 0) return null;
  let depth = 0, quoted = false, escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) { if (escaped) escaped = false; else if (char === '\\') escaped = true; else if (char === '"') quoted = false; continue; }
    if (char === '"') quoted = true;
    else if (char === '{') depth += 1;
    else if (char === '}' && --depth === 0) { try { return assessment(JSON.parse(text.slice(start, i + 1))); } catch { return null; } }
  }
  return null;
}
function validRoute(route) {
  if (!route || typeof route !== 'object' || Array.isArray(route)) return false;
  const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
  const text = value => typeof value === 'string' && value.trim() && value.length <= 120;
  if (!integer(route.durationMinutes, 1, 10080) || !integer(route.transfers, 0, 10) || !integer(route.waitingMinutes, 0, 1440) || !integer(route.borderCrossings, 0, 10)) return false;
  if (!Array.isArray(route.transports) || route.transports.length < 1 || route.transports.length > 8 || !route.transports.every(value => typeof value === 'string' && transports.has(value))) return false;
  if (!text(route.routeLabel) || !text(route.originCountry) || !text(route.destinationCountry)) return false;
  return route.documents === undefined || (!!route.documents && typeof route.documents === 'object' && !Array.isArray(route.documents) && Object.values(route.documents).every(value => typeof value === 'string' && value.length <= 160));
}
module.exports = async (request, response) => {
  if (request.method !== 'POST') return response.status(405).setHeader('Allow', 'POST').json({ error: 'Use POST for route complexity assessment.' });
  const origin = request.headers.origin, expectedOrigin = `https://${request.headers.host}`;
  if (origin && origin !== expectedOrigin) return response.status(403).json({ error: 'Cross-origin requests are not allowed.' });
  if (!String(request.headers['content-type'] || '').includes('application/json')) return response.status(415).json({ error: 'Content-Type must be application/json.' });
  if (Number(request.headers['content-length'] || 0) > MAX_BODY_BYTES) return response.status(413).json({ error: 'Request is too large.' });
  const ip = String(request.headers['x-forwarded-for'] || request.socket?.remoteAddress || 'unknown').split(',')[0].trim(), now = Date.now(), state = buckets.get(ip) || { count: 0, reset: now + 60_000 };
  if (state.reset <= now) { state.count = 0; state.reset = now + 60_000; }
  if (state.count >= 3) return response.status(429).setHeader('Retry-After', Math.ceil((state.reset - now) / 1000)).json({ error: 'Too many AI assessments. Please try again shortly.' });
  state.count += 1; buckets.set(ip, state);
  if (!validRoute(request.body)) return response.status(400).json({ error: 'Invalid route assessment request.' });
  if (!process.env.OPENROUTER_API_KEY) return response.status(503).json({ error: 'AI service is not configured.' });
  const prompt = `Assess this selected international itinerary's operational complexity. Return JSON only with score (integer 1-10), level (Low, Moderate, High, Very high), explanation (one concise sentence), risks (2-4 concise strings), recommendations (2-4 concise strings). Use the supplied route and document context; do not invent visa rules, prices, bookings, or medical advice. Document requirements are reminders to verify official rules, not legal advice.\n\nRoute data: ${JSON.stringify(request.body)}`;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 30_000);
    try {
      const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', signal: controller.signal, headers: { authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'content-type': 'application/json', 'http-referer': expectedOrigin, 'x-title': 'Tripwise Route Complexity Assessment' }, body: JSON.stringify({ model: MODEL, temperature: 0.2, reasoning: { enabled: true, max_tokens: 512, exclude: true }, max_tokens: 2048, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: 'You are a cautious travel-operations analyst. Return only the requested JSON.' }, { role: 'user', content: prompt }] }) });
      if (!upstream.ok) {
        console.warn(JSON.stringify({ event: 'route_complexity_upstream_error', status: upstream.status, attempt }));
        if (upstream.status === 429) {
          const retryAfter = Math.max(1, Number.parseInt(upstream.headers.get('retry-after') || '60', 10) || 60);
          return response.status(429).setHeader('Retry-After', retryAfter).json({ error: `The AI provider is rate-limited. Please try again in about ${retryAfter} seconds.` });
        }
        return response.status(502).json({ error: 'The AI provider could not complete this assessment. Please try again later.' });
      }
      const result = parse((await upstream.json())?.choices?.[0]?.message?.content);
      if (result) return response.status(200).setHeader('Cache-Control', 'no-store').json({ assessment: result });
      console.warn(JSON.stringify({ event: 'route_complexity_invalid_output', attempt }));
    } catch (error) { return response.status(error?.name === 'AbortError' ? 504 : 502).json({ error: error?.name === 'AbortError' ? 'The AI provider timed out. Please try again.' : 'The AI provider could not be reached. Please try again.' }); } finally { clearTimeout(timer); }
  }
  return response.status(502).json({ error: 'The AI provider returned an unusable assessment. Please try again.' });
};
