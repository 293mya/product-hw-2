const MODEL = 'liquid/lfm-3-1.7b:free';
const cities = { BRASILIA: { city: 'Brasília', country: 'Brazil', visa: 'https://www.gov.br/pt-br/servicos/obter-visto-para-viajar-ao-brasil' }, BUENOS_AIRES: { city: 'Buenos Aires', country: 'Argentina', visa: 'https://www.argentina.gob.ar/tema/extranjeros' }, NEW_DELHI: { city: 'New Delhi', country: 'India', visa: 'https://indianvisaonline.gov.in/' } };
function valid(body) { return body && cities[body.from] && cities[body.to] && body.from !== body.to && ['simple', 'fast', 'budget'].includes(body.priority) && Number.isInteger(body.travellers) && body.travellers >= 1 && body.travellers <= 4 && typeof body.note === 'string' && body.note.length <= 400; }
function parse(content, priority) {
  try {
    const raw = Array.isArray(content) ? content.map(part => part?.text || part?.content || '').join('') : String(content || '');
    const text = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, ''), start = text.indexOf('{'), end = text.lastIndexOf('}');
    const value = JSON.parse(text.slice(start, end + 1));
    const bestFit = ({ simplest: 'simple', easy: 'simple', fastest: 'fast', cheaper: 'budget', cheapest: 'budget' })[String(value.bestFit ?? value.best_fit ?? value.preference ?? '').toLowerCase()] || String(value.bestFit ?? value.best_fit ?? value.preference ?? '').toLowerCase();
    const list = input => Array.isArray(input) ? input : typeof input === 'string' ? input.split(/\n|;|\s•\s/).map(item => item.replace(/^[-*\d.\s]+/, '').trim()).filter(Boolean) : [];
    const checks = list(value.checks ?? value.documentChecks ?? value.document_checks ?? value.risks), recommendations = list(value.recommendations ?? value.nextSteps ?? value.next_steps ?? value.tips);
    const headline = value.headline ?? value.title ?? value.recommendation, explanation = value.explanation ?? value.reason ?? value.summary;
    if (typeof headline !== 'string' || typeof explanation !== 'string') return null;
    return { bestFit: ['simple', 'fast', 'budget'].includes(bestFit) ? bestFit : priority, headline: headline.slice(0, 120), explanation: explanation.slice(0, 500), checks: (checks.length ? checks : ['Check passport validity', 'Check official entry requirements']).filter(x => typeof x === 'string').slice(0, 3), recommendations: (recommendations.length ? recommendations : ['Build the suggested route', 'Allow time for connections']).filter(x => typeof x === 'string').slice(0, 3) };
  } catch { return null; }
}
function fallback(body, destination) {
  const labels = { simple: 'Choose the simplest journey', fast: 'Choose the fastest journey', budget: 'Choose the lower-cost journey' };
  return { bestFit: body.priority, headline: labels[body.priority], explanation: `Based on your stated priority, start with the ${body.priority === 'simple' ? 'option with fewer changes' : body.priority === 'fast' ? 'shortest total journey' : 'lower-cost option'} for travel to ${destination.country}.`, checks: ['Check passport validity', 'Check official entry and transit requirements'], recommendations: ['Build the matching route', 'Review connections before booking'] };
}
function avoidsFlights(note) { return /(?:no|avoid|without|hate|dislike|don't|dont)\s*(?:like\s*)?(?:flights?|planes?|plans?)/i.test(note); }
function noFlightRoute(body, destination) { return { bestFit: body.priority, headline: 'No flight-free route in this demo network', explanation: `The current Tripwise data has no verified ground or sea route for this country pair without a flight, so we will not invent hours, prices or connections.`, checks: ['Consider a destination with a supported ground route', 'Check official entry and transit requirements'], recommendations: ['Try another destination', 'Use Search to review the available flight-based route'], routeAvailable: false, destination }; }
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).setHeader('Allow', 'POST').json({ error: 'Use POST for AI planner.' });
  if (!String(req.headers['content-type'] || '').includes('application/json')) return res.status(415).json({ error: 'Content-Type must be application/json.' });
  if (!valid(req.body)) return res.status(400).json({ error: 'Invalid trip-planner request.' });
  const from = cities[req.body.from], to = cities[req.body.to];
  if (avoidsFlights(req.body.note)) return res.status(200).json({ recommendation: noFlightRoute(req.body, to), destination: { country: to.country, officialVisaUrl: to.visa }, routeAvailable: false });
  if (!process.env.OPENROUTER_API_KEY) return res.status(503).json({ error: 'AI service is not configured.' });
  const prompt = `A traveller asks for help choosing a ${from.city}, ${from.country} to ${to.city}, ${to.country} trip. Priority: ${req.body.priority}; travellers: ${req.body.travellers}; note: ${JSON.stringify(req.body.note)}. Recommend ONE best fitting approach, not a list of flights. Return JSON only: bestFit (simple|fast|budget), headline, explanation, checks (2-3 practical or document checks), recommendations (2-3 concise next steps). Do not claim visa eligibility, availability or prices.`;
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', signal: controller.signal, headers: { authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'content-type': 'application/json', 'http-referer': `https://${req.headers.host}`, 'x-title': 'Tripwise AI Planner' }, body: JSON.stringify({ model: MODEL, temperature: 0.2, max_tokens: 900, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: 'You are a cautious travel planning assistant. Return only the requested JSON.' }, { role: 'user', content: prompt }] }) });
    if (!upstream.ok) return res.status(upstream.status === 429 ? 429 : 502).json({ error: upstream.status === 429 ? 'The AI provider is busy. Try again shortly.' : 'The AI provider could not complete this recommendation.' });
    const recommendation = parse((await upstream.json())?.choices?.[0]?.message?.content, req.body.priority) || fallback(req.body, to);
    return res.status(200).json({ recommendation: { ...recommendation, routeAvailable: true }, destination: { country: to.country, officialVisaUrl: to.visa }, routeAvailable: true });
  } catch (error) { return res.status(error?.name === 'AbortError' ? 504 : 502).json({ error: error?.name === 'AbortError' ? 'AI recommendation timed out.' : 'AI recommendation is temporarily unavailable.' }); } finally { clearTimeout(timer); }
};
