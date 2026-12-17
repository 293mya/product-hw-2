const test = require('node:test');
const assert = require('node:assert/strict');

test('passes an OpenRouter rate limit to the client with retry guidance', async () => {
  const handler = require('../api/route-complexity.js');
  const originalFetch = global.fetch;
  const originalKey = process.env.OPENROUTER_API_KEY;
  const response = {
    code: 200,
    body: null,
    headers: {},
    status(code) { this.code = code; return this; },
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; return this; },
    json(body) { this.body = body; return this; }
  };

  process.env.OPENROUTER_API_KEY = 'test-key';
  global.fetch = async () => new Response('rate limited', { status: 429, headers: { 'retry-after': '42' } });

  try {
    await handler({
      method: 'POST',
      headers: { host: 'tripwise.test', 'content-type': 'application/json' },
      socket: { remoteAddress: '127.0.0.1' },
      body: {
        routeLabel: 'Brasília, Brazil to Buenos Aires, Argentina',
        originCountry: 'Brazil',
        destinationCountry: 'Argentina',
        durationMinutes: 356,
        transfers: 1,
        transports: ['taxi', 'flight', 'taxi'],
        waitingMinutes: 115,
        borderCrossings: 1
      }
    }, response);
  } finally {
    global.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = originalKey;
  }

  assert.equal(response.code, 429);
  assert.equal(response.headers['retry-after'], 42);
  assert.match(response.body.error, /42 seconds/);
});
