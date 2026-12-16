const test = require('node:test');
const assert = require('node:assert/strict');
const { geocodeAddress, computeGroundRoute } = require('../src/googleMaps');

test('geocodes and formats a live-style ground route without exposing the key', async () => {
  process.env.GOOGLE_MAPS_API_KEY = 'test-key';
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url, options });
    if (url.includes('geocode')) return { ok: true, json: async () => ({ geocodingResults: [{ formattedAddress: 'Origin, Country', placeId: 'abc', location: { latitude: 1, longitude: 2 } }] }) };
    return { ok: true, json: async () => ({ routes: [{ duration: '3720s', distanceMeters: 12000, legs: [{ duration: '3720s', distanceMeters: 12000, steps: [{ travelMode: 'TRANSIT' }] }] }] }) };
  };
  const point = await geocodeAddress('Origin', { fetchImpl });
  const routes = await computeGroundRoute({ origin: point, destination: { latitude: 3, longitude: 4 }, mode: 'transit' }, { fetchImpl });
  assert.equal(point.latitude, 1);
  assert.equal(routes[0].durationSeconds, 3720);
  assert.equal(routes[0].legs[0].steps[0].mode, 'TRANSIT');
  assert.equal(calls[1].options.headers['X-Goog-Api-Key'], 'test-key');
  assert.equal(JSON.stringify(calls).includes('GOOGLE_MAPS_API_KEY'), false);
});
