const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('uses one Supabase flow for password auth, profiles, and saved routes', () => {
  const auth = fs.readFileSync(path.join(__dirname, '..', 'dist', 'auth.js'), 'utf8');
  for (const token of ['signUp', 'signInWithPassword', "from('profiles')", "from('saved_routes')", 'data-account="save"']) assert.ok(auth.includes(token), token);
  assert.equal(auth.includes('signInWithOtp'), false, 'passwordless login is not used');
  for (const token of ['resetPasswordForEmail', 'updateUser', 'toggle-password']) assert.ok(auth.includes(token), token);
});
