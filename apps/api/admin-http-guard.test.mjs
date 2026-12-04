import test from 'node:test';
import assert from 'node:assert/strict';
import {sessionCookie,clearSessionCookie,readSessionCookie,authorizeAdminRequest,cookieName} from './admin-http-guard.mjs';
const token='a'.repeat(43), origin='https://preview.example.com';
const options={expectedOrigin:origin,roles:['owner']};
const req=(method='POST',o=origin,c=cookieName+'='+token)=>new Request(origin,{method,headers:{origin:o,cookie:c}});
const db={query:async()=>({rows:[{auth_subject:'subject',role:'owner'}]})};
test('secure host cookie and duplicate rejection',()=>{
 assert.match(sessionCookie(token),/Path=\/; Secure; HttpOnly; SameSite=Strict/);
 assert.match(clearSessionCookie(),/Max-Age=0/);
 assert.equal(readSessionCookie(cookieName+'='+token),token);
 assert.equal(readSessionCookie(cookieName+'='+token+'; '+cookieName+'='+token),null);
 assert.throws(()=>sessionCookie('bad'));
});
test('mutation requires exact configured origin before database access',async()=>{
 const never={query:async()=>{throw Error('unexpected query')}};
 assert.equal((await authorizeAdminRequest(never,req('POST','https://evil.example'),options)).status,403);
 assert.equal((await authorizeAdminRequest(never,req(),{roles:['owner']})).status,403);
});
test('session and explicit role required',async()=>{
 assert.equal((await authorizeAdminRequest(db,req(),options)).status,200);
 assert.equal((await authorizeAdminRequest(db,req(),{...options,roles:['admin']})).status,403);
 assert.equal((await authorizeAdminRequest(db,req('GET',origin,''),options)).status,401);
 assert.equal((await authorizeAdminRequest({query:async()=>({rows:[]})},req(),options)).status,401);
});
