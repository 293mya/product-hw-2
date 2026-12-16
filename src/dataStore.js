const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const runtimeFiles = { users: 'users.json', sessions: 'sessions.json', resetTokens: 'resetTokens.json' };

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}
function runtime(name) { return path.join(DATA_DIR, runtimeFiles[name]); }
function list(name) { return readJson(runtime(name), []); }
function save(name, value) { writeJson(runtime(name), value); }

function publicUser(user) {
  const { passwordHash, ...safe } = user;
  return safe;
}
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return `${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`;
}
function verifyPassword(password, stored) {
  const [salt, expected] = String(stored || '').split(':');
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'));
}
function createUser({ email, password, profile = {} }) {
  const users = list('users');
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) throw new Error('Enter a valid email address.');
  if (users.some(user => user.email === normalizedEmail)) throw new Error('An account with this email already exists.');
  if (String(password).length < 8) throw new Error('Password must contain at least 8 characters.');
  const user = { id: crypto.randomUUID(), email: normalizedEmail, passwordHash: hashPassword(password), profile: sanitizeProfile(profile), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  users.push(user); save('users', users); return publicUser(user);
}
function authenticate(email, password) {
  const user = list('users').find(item => item.email === String(email || '').trim().toLowerCase());
  return user && verifyPassword(password, user.passwordHash) ? user : null;
}
function sanitizeProfile(profile = {}) {
  return {
    fullName: String(profile.fullName || '').slice(0, 100),
    primaryCitizenship: String(profile.primaryCitizenship || '').slice(0, 2).toUpperCase(),
    secondCitizenship: String(profile.secondCitizenship || '').slice(0, 2).toUpperCase(),
    residenceCountry: String(profile.residenceCountry || '').slice(0, 2).toUpperCase(),
    passportExpiryDate: String(profile.passportExpiryDate || '').slice(0, 10),
    hasTravelInsurance: Boolean(profile.hasTravelInsurance),
    diplomaticPassport: Boolean(profile.diplomaticPassport)
  };
}
function updateProfile(userId, profile) {
  const users = list('users'); const index = users.findIndex(user => user.id === userId);
  if (index < 0) throw new Error('Account not found.');
  users[index].profile = sanitizeProfile({ ...users[index].profile, ...profile }); users[index].updatedAt = new Date().toISOString();
  save('users', users); return publicUser(users[index]);
}
function createSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url'); const sessions = list('sessions');
  sessions.push({ tokenHash: crypto.createHash('sha256').update(token).digest('hex'), userId, expiresAt: Date.now() + 1000 * 60 * 60 * 24 * 7 }); save('sessions', sessions); return token;
}
function userForSession(token) {
  const hash = crypto.createHash('sha256').update(String(token || '')).digest('hex');
  const sessions = list('sessions').filter(session => session.expiresAt > Date.now()); const session = sessions.find(item => item.tokenHash === hash); save('sessions', sessions);
  return session ? list('users').find(user => user.id === session.userId) || null : null;
}
function destroySession(token) { const hash = crypto.createHash('sha256').update(String(token || '')).digest('hex'); save('sessions', list('sessions').filter(session => session.tokenHash !== hash)); }
function createResetToken(email) {
  const user = list('users').find(item => item.email === String(email || '').trim().toLowerCase()); if (!user) return null;
  const token = crypto.randomBytes(24).toString('base64url'); const tokens = list('resetTokens').filter(item => item.expiresAt > Date.now());
  tokens.push({ tokenHash: crypto.createHash('sha256').update(token).digest('hex'), userId: user.id, expiresAt: Date.now() + 1000 * 60 * 30 }); save('resetTokens', tokens); return token;
}
function resetPassword(token, password) {
  if (String(password).length < 8) throw new Error('Password must contain at least 8 characters.');
  const hash = crypto.createHash('sha256').update(String(token || '')).digest('hex'); const tokens = list('resetTokens'); const reset = tokens.find(item => item.tokenHash === hash && item.expiresAt > Date.now());
  if (!reset) throw new Error('Reset link is invalid or expired.');
  const users = list('users'); const user = users.find(item => item.id === reset.userId); if (!user) throw new Error('Account not found.');
  user.passwordHash = hashPassword(password); user.updatedAt = new Date().toISOString(); save('users', users); save('resetTokens', tokens.filter(item => item !== reset));
}
function visaRules() { return readJson(path.join(DATA_DIR, 'visaRules.json'), { countries: [] }); }

module.exports = { createUser, authenticate, createSession, userForSession, destroySession, createResetToken, resetPassword, updateProfile, publicUser, visaRules };
