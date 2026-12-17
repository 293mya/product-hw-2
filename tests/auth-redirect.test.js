const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
test('auth redirects use the public Pages URL',()=>{const source=fs.readFileSync('dist/auth-redirect.js','utf8');assert.match(source,/product-hw-2\.pages\.dev/);assert.match(source,/shouldCreateUser:false/);});
