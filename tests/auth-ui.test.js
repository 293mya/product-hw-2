const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const auth=fs.readFileSync('dist/auth-extended.js','utf8');const index=fs.readFileSync('dist/index.html','utf8');
test('auth UI uses existing Supabase flows',()=>{for(const token of ['signUp','signInWithPassword','signInWithOtp','shouldCreateUser:false','resetPasswordForEmail','updateUser','PASSWORD_RECOVERY','60000'])assert.ok(auth.includes(token),token);assert.ok(index.includes('auth-extended.js'));});
