const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('keeps AI analysis visible from the main navigation', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'dist', 'index.html'), 'utf8');
  const script = fs.readFileSync(path.join(__dirname, '..', 'dist', 'ai-page.js'), 'utf8');
  assert.ok(html.includes('data-route="ai"'));
  assert.ok(html.includes('ai-page.js'));
  assert.ok(script.includes('AI route analysis'));
});
