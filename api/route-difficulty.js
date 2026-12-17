const MAX_BODY_BYTES = 4096;
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 8;
const requests = new Map();

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function routeFrom(body) {
  if (!body || typeof body !== 'object') return null;
  const { from, to, date, transfers, totalMinutes, segments, countries, documents } = body;
  if (![from, to, date].every(value => typeof value === 'string' && value.length > 0 && value.length <= 120)) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isInteger(transfers) || transfers < 0 || transfers > 8) return null;
  if (!Number.isFinite(totalMinutes) || totalMinutes < 0 || totalMinutes > 10080) return null;
  if (!Array.isArray(segments) || segments.length > 12 || !segments.every(value => typeof value === 'string' && value.length <= 100)) return null;
  if (countries !== undefined && (!Array.isArray(countries) || countries.length > 8 || !countries.every(value => typeof value === 'string' && value.length <= 80))) return null;
  if (documents !== undefined && (!Array.isArray(documents) || documents.length > 12 || !documents.every(value => typeof value === 'string' && value.length <= 120))) return null;
  return { from, to, date, transfers, totalMinutes, segments, countries: countries || [], documents: documents || [] };
}

function rateLimited(req) {
  const now = Date.now();
  const key = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  const recent = (requests.get(key) || []).filter(time => now - time < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) return true;
  recent.push(now); requests.set(key, recent); return false;
}

function parseAssessment(content) {
  const match = String(content || '').match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const value = JSON.parse(match[0]);
    if (!['Easy', 'Moderate', 'Hard'].includes(value.difficulty) || !Number.isInteger(value.score) || value.score < 1 || value.score > 10) return null;
    return { difficulty: value.difficulty, score: value.score, reason: typeof value.reason === 'string' ? value.reason.slice(0, 400) : '', tips: Array.isArray(value.tips) ? value.tips.filter(tip => typeof tip === 'string').slice(0, 3).map(tip => tip.slice(0, 180)) : [] };
  } catch { return null; }
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send(res, 405, { error: 'Method not allowed' }); }
  if (Number(req.headers['content-length'] || 0) > MAX_BODY_BYTES) return send(res, 413, { error: 'Request too large' });
  if (rateLimited(req)) return send(res, 429, { error: 'Too many AI assessments. Try again in a minute.' });
  let route;
  try { route = routeFrom(typeof req.body === 'string' ? JSON.parse(req.body) : req.body); } catch { return send(res, 400, { error: 'Invalid JSON' }); }
  if (!route) return send(res, 400, { error: 'Invalid route input' });
  const token = process.env.OPENROUTER_API_KEY;
  if (!token) return send(res, 503, { error: 'AI assessment is not configured.' });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST', signal: controller.signal,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'HTTP-Referer': process.env.PUBLIC_SITE_URL || 'https://tripwise-six-plum.vercel.app', 'X-Title': 'Tripwise' },
      body: JSON.stringify({ model: process.env.OPENROUTER_MODEL || 'openrouter/free', temperature: 0.2, max_tokens: 260, messages: [
        { role: 'system', content: 'Assess travel itinerary logistics. Return only JSON: difficulty (Easy, Moderate or Hard), score (1-10), reason, tips (1-3). This is not visa or legal advice.' },
        { role: 'user', content: JSON.stringify(route) }
      ] })
    });
    if (upstream.status === 429) return send(res, 429, { error: 'AI provider is busy. Try again shortly.' });
    if (!upstream.ok) return send(res, 502, { error: `AI provider request failed (${upstream.status}).` });
    const json = await upstream.json();
    const assessment = parseAssessment(json?.choices?.[0]?.message?.content);
    if (!assessment) return send(res, 502, { error: 'AI returned an invalid response.' });
    return send(res, 200, { ...assessment, provider: 'OpenRouter', model: json.model || process.env.OPENROUTER_MODEL || 'openrouter/free' });
  } catch (error) {
    return send(res, error?.name === 'AbortError' ? 504 : 502, { error: error?.name === 'AbortError' ? 'AI request timed out.' : 'AI assessment is temporarily unavailable.' });
  } finally { clearTimeout(timeout); }
};

module.exports._test = { routeFrom, parseAssessment, requests };
