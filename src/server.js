const http = require('node:http');
const { searchRoutes } = require('./routeService');

const port = Number(process.env.PORT || 3000);

function json(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body, null, 2));
}

const server = http.createServer((request, response) => {
  if (request.method === 'GET' && request.url === '/health') return json(response, 200, { ok: true });
  if (request.method !== 'POST' || request.url !== '/api/routes') return json(response, 404, { error: 'Not found' });

  let raw = '';
  request.on('data', chunk => { raw += chunk; });
  request.on('end', () => {
    try {
      const result = searchRoutes(JSON.parse(raw || '{}'));
      json(response, result.error ? 400 : 200, result);
    } catch {
      json(response, 400, { error: 'Body must be valid JSON.' });
    }
  });
});

server.listen(port, () => console.log(`Tripwise route API listening on http://127.0.0.1:${port}`));
