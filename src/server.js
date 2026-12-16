const http = require('node:http');
const { loadDotEnv } = require('./config');
const { searchRoutes } = require('./routeService');
const { searchGlobalRoutes } = require('./globalRouteService');
const { checkVisa } = require('./visaService');
const auth = require('./dataStore');

loadDotEnv();

const port = Number(process.env.PORT || 3000);

function json(response, status, body, headers = {}) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...headers });
  response.end(JSON.stringify(body, null, 2));
}
function parseCookies(request) { return Object.fromEntries(String(request.headers.cookie || '').split(';').map(pair => pair.trim().split('=').map(decodeURIComponent)).filter(pair => pair.length === 2)); }
function sessionUser(request) { return auth.userForSession(parseCookies(request).tripwise_session); }
function requireUser(request, response) { const user = sessionUser(request); if (!user) { json(response, 401, { error: 'Sign in required.' }); return null; } return user; }
function readBody(request) { return new Promise((resolve, reject) => { let raw = ''; request.on('data', chunk => { raw += chunk; }); request.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch { reject(new Error('Body must be valid JSON.')); } }); }); }
function sessionHeader(token) { return { 'Set-Cookie': `tripwise_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800` }; }

const server = http.createServer((request, response) => {
  if (request.method === 'GET' && request.url === '/health') return json(response, 200, { ok: true });
  if (request.method === 'GET' && request.url === '/api/visa/countries') return json(response, 200, auth.visaRules().countries.map(({ countryCode, countryName, lastVerified, sources }) => ({ countryCode, countryName, lastVerified, sources })));
  if (request.method === 'GET' && request.url === '/api/auth/me') { const user = requireUser(request, response); return user && json(response, 200, { user: auth.publicUser(user) }); }
  if (request.method === 'POST' && request.url === '/api/auth/logout') { auth.destroySession(parseCookies(request).tripwise_session); return json(response, 200, { ok: true }, { 'Set-Cookie': 'tripwise_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0' }); }

  readBody(request).then(async input => {
    try {
      if (request.method === 'POST' && request.url === '/api/routes') { const result = searchRoutes(input); return json(response, result.error ? 400 : 200, result); }
      if (request.method === 'POST' && request.url === '/api/global-routes') { const result = await searchGlobalRoutes(input); return json(response, result.error ? 400 : 200, result); }
      if (request.method === 'POST' && request.url === '/api/visa/check') { const result = checkVisa(input); return json(response, result.error ? 400 : 200, result); }
      if (request.method === 'POST' && request.url === '/api/auth/register') {
        if (input.password !== input.confirmPassword) return json(response, 400, { error: 'Passwords do not match.' });
        const user = auth.createUser(input); const token = auth.createSession(user.id); return json(response, 201, { user }, sessionHeader(token));
      }
      if (request.method === 'POST' && request.url === '/api/auth/login') {
        const user = auth.authenticate(input.email, input.password); if (!user) return json(response, 401, { error: 'Incorrect email or password.' });
        const token = auth.createSession(user.id); return json(response, 200, { user: auth.publicUser(user) }, sessionHeader(token));
      }
      if (request.method === 'POST' && request.url === '/api/auth/request-password-reset') {
        const token = auth.createResetToken(input.email); const responseBody = { ok: true, message: 'If this address has an account, a reset link will be sent.' };
        if (process.env.AUTH_DEMO_EXPOSE_RESET_TOKEN === 'true' && token) responseBody.demoResetToken = token;
        return json(response, 200, responseBody);
      }
      if (request.method === 'POST' && request.url === '/api/auth/reset-password') { auth.resetPassword(input.token, input.password); return json(response, 200, { ok: true }); }
      if (request.method === 'PUT' && request.url === '/api/profile') { const user = requireUser(request, response); return user && json(response, 200, { user: auth.updateProfile(user.id, input) }); }
      if (request.method === 'POST' && request.url === '/api/auth/google') return json(response, 501, { error: 'Google login needs GOOGLE_OAUTH_CLIENT_ID and a configured redirect URI. It is not enabled yet.' });
      return json(response, 404, { error: 'Not found' });
    } catch (error) { return json(response, 400, { error: error.message || 'Request failed.' }); }
  }).catch(error => json(response, 400, { error: error.message }));
});

server.listen(port, () => console.log(`Tripwise route API listening on http://127.0.0.1:${port}`));
