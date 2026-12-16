const test = require('node:test');
const assert = require('node:assert/strict');
const { geocodeAddress, computeGroundRoute } = require('../src/openMapProviders');

test('geocodes and formats an OSM/Valhalla ground route without a key', async () => {
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url, options });
    if (url.includes('/search?')) return { ok: true, json: async () => ([{ display_name: 'Origin, Country', osm_type: 'node', osm_id: 1, lat: '1', lon: '2' }]) };
    return { ok: true, json: async () => ({ trip: { summary: { time: 3720, length: 12 }, legs: [{ summary: { time: 3720, length: 12 }, maneuvers: [{ instruction: 'Continue', time: 60 }] }] } }) };
  };
  const point = await geocodeAddress('Origin', { fetchImpl, wait: async () => {} });
  const routes = await computeGroundRoute({ origin: point, destination: { latitude: 3, longitude: 4 }, mode: 'drive' }, { fetchImpl });
  assert.equal(point.latitude, 1);
  assert.equal(routes[0].durationSeconds, 3720);
  assert.equal(routes[0].distanceMeters, 12000);
  assert.equal(calls[0].options.headers['User-Agent'], 'tripwise-academic-prototype');
  assert.equal(calls[1].options.headers['X-Goog-Api-Key'], undefined);
});
