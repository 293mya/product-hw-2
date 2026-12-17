const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
test('exposes the AI planner form and personalised recommendation flow', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'dist', 'index.html'), 'utf8');
  const script = fs.readFileSync(path.join(__dirname, '..', 'dist', 'ai-planner.js'), 'utf8');
  for (const token of ['data-route="planner"', 'ai-planner.js', 'ai-planner.css']) assert.ok(html.includes(token), token);
  for (const token of ['Find what fits me', 'Best fit for you', "'/api/trip-planner'", 'planner-priority', 'planner-note']) assert.ok(script.includes(token), token);
});
