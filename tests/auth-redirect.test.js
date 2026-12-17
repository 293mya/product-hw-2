const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
test('auth redirects stay on the current HTTPS deployment',()=>{const source=fs.readFileSync('dist/auth.js','utf8');assert.match(source,/new URL\('\.\/',location\.href\)/);assert.match(source,/shouldCreateUser:false/);});
