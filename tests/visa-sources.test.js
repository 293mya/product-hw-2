const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
test('stores and shows official visa sources for the supported countries', () => {
  const migration = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '20261218_official_visa_sources.sql'), 'utf8');
  const ui = fs.readFileSync(path.join(__dirname, '..', 'dist', 'visa-sources.js'), 'utf8');
  for (const token of ['gov.br/pt-br/servicos/obter-visto-para-viajar-ao-brasil', 'argentina.gob.ar/tema/extranjeros', 'indianvisaonline.gov.in/visa/visa-provision.html']) assert.ok(migration.includes(token), token);
  assert.ok(ui.includes('official-visa-source'));
});
