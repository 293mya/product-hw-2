const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('uses one Supabase flow for password auth, Magic Link, recovery, profiles, and saved routes', () => {
  const auth = fs.readFileSync(path.join(__dirname, '..', 'dist', 'auth.js'), 'utf8');
  for (const token of ['signUp', 'signInWithPassword', 'signInWithOtp', 'shouldCreateUser:false', 'resetPasswordForEmail', 'PASSWORD_RECOVERY', "from('profiles')", "from('saved_routes')", 'data-account="save"']) assert.ok(auth.includes(token), token);
});
