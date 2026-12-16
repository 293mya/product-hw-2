const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const auth = require('../src/dataStore');
const { checkVisa } = require('../src/visaService');

const runtime = path.join(__dirname, '..', 'data');
function cleanup() { for (const name of ['users.json', 'sessions.json', 'resetTokens.json']) { try { fs.unlinkSync(path.join(runtime, name)); } catch {} } }

test('stores a password hash, creates a session and updates a privacy-safe profile', () => {
  cleanup();
  const user = auth.createUser({ email: 'traveller@example.com', password: 'secure-pass', profile: { primaryCitizenship: 'BR' } });
  assert.equal(user.passwordHash, undefined);
  assert.equal(auth.authenticate('traveller@example.com', 'wrong'), null);
  const account = auth.authenticate('traveller@example.com', 'secure-pass');
  const token = auth.createSession(account.id);
  assert.equal(auth.userForSession(token).email, 'traveller@example.com');
  const updated = auth.updateProfile(account.id, { secondCitizenship: 'AR', diplomaticPassport: true });
  assert.equal(updated.profile.secondCitizenship, 'AR');
  assert.equal(updated.profile.diplomaticPassport, true);
  cleanup();
});

test('returns auditable visa and transit rules for the seeded countries', () => {
  const brazil = checkVisa({ countryCode: 'BR', journeyType: 'transit', traveller: { airsideOnly: true, leavesInternationalTransitArea: false } });
  assert.equal(brazil.requirements[0].result, 'no_visitor_visa_required');
  assert.match(brazil.sources[0].url, /^https:\/\//);
  const chile = checkVisa({ countryCode: 'CL', traveller: { passportExpiryDays: 120 } });
  assert.equal(chile.requirements.some(rule => rule.result === 'passport_warning'), true);
});
