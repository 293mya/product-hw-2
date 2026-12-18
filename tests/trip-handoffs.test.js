const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
test('labels saved routes and ground handoffs clearly', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'dist', 'trip-handoffs.js'), 'utf8');
  for (const token of ['More details', 'data-account="edit"', 'button danger', 'bolt.eu/en/cities/', 'Setor Hoteleiro Norte', 'Plaza de Mayo', 'Connaught Place']) assert.ok(script.includes(token), token);
});
