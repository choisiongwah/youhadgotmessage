import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminAuth } from '../src/admin-auth.js';
test('issues a signed HttpOnly admin cookie and rejects invalid sessions',()=>{const auth=createAdminAuth({password:'a-long-test-password',secret:'a-long-session-secret'});const token=auth.login('a-long-test-password');assert.ok(token);assert.match(auth.setCookie(token),/HttpOnly/);assert.match(auth.setCookie(token),/SameSite=Strict/);let next=false;const response={status(code){this.code=code;return this;},json(value){this.body=value;return this;}};auth.requireAdmin({headers:{cookie:'yhm_admin='+token}},response,()=>{next=true;});assert.equal(next,true);auth.requireAdmin({headers:{cookie:'yhm_admin=forged'}},response,()=>{next=true;});assert.equal(response.code,401);});
test('rejects weak configured passwords',()=>{assert.throws(()=>createAdminAuth({password:'short'}),/at least 12/);});
