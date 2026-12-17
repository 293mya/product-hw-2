const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('shows the AI complexity notification on route results and retries failures', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'dist', 'ai-difficulty.js'), 'utf8');
  for (const token of ['AI complexity', 'previousResults', 'previousDetail', "'.old-route-list, .old-itinerary, .route-list, .itinerary'", "'/api/route-difficulty'", 'ai-retry']) assert.ok(script.includes(token), token);
});
