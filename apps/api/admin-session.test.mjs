import test from 'node:test';
import assert from 'node:assert/strict';
import {newSessionToken,hashSessionToken,resolveAdminSession} from './admin-session.mjs';
test('opaque token and hash',()=>{const a=newSessionToken(),b=newSessionToken();assert.notEqual(a,b);assert.match(hashSessionToken(a),/^[a-f0-9]{64}$/);assert.equal(hashSessionToken('bad'),null)});
test('reject invalid token without database access',async()=>{assert.equal(await resolveAdminSession({query(){throw Error('unexpected query')}},'bad'),null)});
test('derive role only from active database session',async()=>{const token=newSessionToken();const db={async query(sql,args){assert.match(sql,/revoked_at IS NULL/);assert.match(sql,/expires_at > now/);assert.match(sql,/disabled = false/);assert.deepEqual(args,[hashSessionToken(token)]);return {rows:[{auth_subject:'verified-user',role:'catalog_editor'}]}}};assert.deepEqual(await resolveAdminSession(db,token),{verified:true,disabled:false,subject:'verified-user',role:'catalog_editor'})});
test('reject absent or unknown role',async()=>{for(const rows of [[],[{auth_subject:'x',role:'superuser'}]])assert.equal(await resolveAdminSession({query:async()=>({rows})},newSessionToken()),null)});
