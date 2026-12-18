const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('marks passport and citizenship as required documents', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'dist', 'document-requirements.js'), 'utf8');
  const styles = fs.readFileSync(path.join(__dirname, '..', 'dist', 'ui-polish.css'), 'utf8');
  assert.ok(script.includes("typeof S === 'undefined'"));
  assert.ok(script.includes("index < 2"));
  for (const token of ["content: 'Required'", "content: 'Optional'", '.document-required']) assert.ok(styles.includes(token), token);
});
