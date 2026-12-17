const buckets = new Map();
const transports = new Set(['taxi', 'bus', 'train', 'flight', 'ferry', 'walk']);

function validAssessment(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const score = Number(value.score);
  const level = ({ low: 'Low', moderate: 'Moderate', medium: 'Moderate', high: 'High', 'very high': 'Very high' })[String(value.level || '').toLowerCase()] || value.level;
  const explanation = value.explanation;
  const lists = ['risks', 'recommendations'];
  if (!Number.isInteger(score) || score < 1 || score > 10 || !['Low', 'Moderate', 'High', 'Very high'].includes(level) || typeof explanation !== 'string' || !explanation.trim() || explanation.length > 500) return null;
  if (!lists.every(key => Array.isArray(value[key]) && value[key].length >= 2 && value[key].length <= 4 && value[key].every(item => typeof item === 'string' && item.trim() && item.length <= 240))) return null;
  return { score, level, explanation, risks: value.risks, recommendations: value.recommendations };
}

function parseAssessment(content) {
  const raw = typeof content === 'string' ? content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '') : JSON.stringify(content || '');
  const start = raw.indexOf('{'), end = raw.lastIndexOf('}');
  if (start < 0 || end < start) return null;
  try { return validAssessment(JSON.parse(raw.slice(start, end + 1))); } catch { return null; }
}

function validRoute(route) {
  if (!route || typeof route !== 'object' || Array.isArray(route)) return false;
  const integer = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  return integer(route.durationMinutes, 1, 10080) && integer(route.transfers, 0, 10) && integer(route.waitingMinutes, 0, 1440) && integer(route.borderCrossings, 0, 10) && Array.isArray(route.transports) && route.transports.length >= 1 && route.transports.length <= 8 && route.transports.every(x => typeof x === 'string' && transports.has(x)) && (route.routeLabel === undefined || (typeof route.routeLabel === 'string' && route.routeLabel.length <= 120));
}

module.exports = async (request, response) => {
  if (request.method !== 'POST') return response.status(405).setHeader('Allow', 'POST').json({ error: 'Use POST for route complexity assessment.' });
  const origin = request.headers.origin;
  const expectedOrigin = `https://${request.headers.host}`;
  if (origin && origin !== expectedOrigin) return response.status(403).json({ error: 'Cross-origin requests are not allowed.' });
  const ip = String(request.headers['x-forwarded-for'] || request.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  const now = Date.now(), state = buckets.get(ip) || { count: 0, reset: now + 60000 };
  if (state.reset <= now) { state.count = 0; state.reset = now + 60000; }
  if (state.count >= 3) return response.status(429).setHeader('Retry-After', Math.ceil((state.reset - now) / 1000)).json({ error: 'Too many AI assessments. Please try again shortly.' });
  state.count += 1; buckets.set(ip, state);
  if (!validRoute(request.body)) return response.status(400).json({ error: 'Invalid route assessment request.' });
  if (!process.env.OPENROUTER_API_KEY) return response.status(503).json({ error: 'AI service is not configured.' });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST', signal: controller.signal,
      headers: { authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'content-type': 'application/json', 'http-referer': expectedOrigin, 'x-title': 'Tripwise Route Complexity Assessment' },
      body: JSON.stringify({ model: 'liquid/lfm-3-1.7b:free', temperature: 0.2, max_tokens: 1000, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: 'Return JSON only: score (1-10), level (Low, Moderate, High, Very high), explanation, risks (2-4), recommendations (2-4). Do not give visa, medical, or booking advice.' }, { role: 'user', content: `Assess operational complexity only for: ${JSON.stringify(request.body)}` }] })
    });
    if (!upstream.ok) return response.status(502).json({ error: 'The AI provider could not complete this assessment. Please try again later.' });
    const data = await upstream.json();
    const assessment = parseAssessment(data?.choices?.[0]?.message?.content);
    if (!assessment) return response.status(502).json({ error: 'The AI provider returned an unusable assessment. Please try again.' });
    return response.status(200).json({ assessment });
  } catch (error) {
    return response.status(502).json({ error: error?.name === 'AbortError' ? 'The AI provider timed out. Please try again.' : 'The AI provider could not be reached. Please try again.' });
  } finally { clearTimeout(timer); }
};
