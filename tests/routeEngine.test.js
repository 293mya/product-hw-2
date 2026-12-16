const test = require('node:test');
const assert = require('node:assert/strict');
const { createNetwork, evaluateEntryRules, findRoute, nextDeparture, paretoRoutes } = require('../src/routeEngine');
const { searchRoutes } = require('../src/routeService');

const network = createNetwork([
  { id: 'fast-a-b', from: 'A', to: 'B', mode: 'flight', departureMinutes: 9 * 60, durationMinutes: 60, price: 120 },
  { id: 'cheap-a-b', from: 'A', to: 'B', mode: 'bus', departureMinutes: 8 * 60 + 30, durationMinutes: 300, price: 20 },
  { id: 'a-c', from: 'A', to: 'C', mode: 'flight', departureMinutes: 8 * 60 + 15, durationMinutes: 40, price: 25 },
  { id: 'c-b', from: 'C', to: 'B', mode: 'train', departureMinutes: 10 * 60, durationMinutes: 45, price: 25 }
]);

test('selects the earliest feasible service for fastest routing', () => {
  const route = findRoute(network, { origin: 'A', destination: 'B', departureTime: 8 * 60 }, 'fastest');
  assert.equal(route.legs[0].id, 'fast-a-b');
  assert.equal(route.arrivalTime, 10 * 60);
});

test('selects the lowest-price path for cheapest routing', () => {
  const route = findRoute(network, { origin: 'A', destination: 'B', departureTime: 8 * 60 }, 'cheapest');
  assert.equal(route.legs[0].id, 'cheap-a-b');
  assert.equal(route.totalPrice, 20);
});

test('moves a missed daily departure to the next day', () => {
  assert.equal(nextDeparture({ departureMinutes: 9 * 60 }, 10 * 60), 9 * 60 + 24 * 60);
});

test('starts an on-demand local transfer as soon as the traveller is ready', () => {
  assert.equal(nextDeparture({ onDemand: true }, 10 * 60 + 12), 10 * 60 + 12);
});

test('returns distinct route alternatives', () => {
  const routes = paretoRoutes(network, { origin: 'A', destination: 'B', departureTime: 8 * 60 });
  assert.ok(routes.length >= 2);
  assert.equal(new Set(routes.map(route => route.signature)).size, routes.length);
});

test('returns document warnings without making an immigration decision', () => {
  const warnings = evaluateEntryRules({ destinationCountry: 'Chile', citizenship: 'India', passportExpiryDays: 100 });
  assert.equal(warnings.some(warning => warning.type === 'visa'), true);
  assert.equal(warnings.some(warning => warning.type === 'passport'), true);
});

test('exposes a UI-ready route-search response', () => {
  const result = searchRoutes({ origin: 'SAO_PAULO', destination: 'SANTIAGO', citizenship: 'India', passportExpiryDays: 220 });
  assert.equal(result.error, undefined);
  assert.ok(result.routes.length >= 2);
  assert.equal(result.routes[0].legs[0].mode, 'taxi');
  assert.equal(result.warnings.some(warning => warning.type === 'visa'), true);
});
