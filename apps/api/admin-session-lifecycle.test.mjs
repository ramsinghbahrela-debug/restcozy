import test from 'node:test';
import assert from 'node:assert/strict';
import { issueAdminSession, revokeAdminSession } from './admin-session-lifecycle.mjs';
import { hashSessionToken } from './admin-session.mjs';
test('issuance stores only token hash and checks enabled account', async () => {
  let args;
  const db = {query: async (...a) => {args=a;return {rows:[{expires_at:'expiry'}]}}};
  const s = await issueAdminSession(db,'verified-subject',600);
  assert.match(s.token,/^[A-Za-z0-9_-]{43}$/);
  assert.deepEqual(args[1],['verified-subject',hashSessionToken(s.token),600]);
  assert.match(args[0],/disabled = false/);
  assert.equal(s.expiresAt,'expiry');
});
test('unknown account cannot issue a session', async () => {
  assert.equal(await issueAdminSession({query:async()=>({rows:[]})},'unknown'),null);
});
test('invalid parameters never reach database', async () => {
  const db={query:async()=>{throw Error('unexpected query')}};
  await assert.rejects(issueAdminSession(db,'',600),TypeError);
  await assert.rejects(issueAdminSession(db,'subject',28801),TypeError);
  assert.equal(await revokeAdminSession(db,'invalid'),false);
});
test('revocation hashes token and is idempotent', async () => {
  const token='a'.repeat(43); let count=1;
  const db={query:async(sql,params)=>{
    assert.match(sql,/revoked_at IS NULL/);
    assert.deepEqual(params,[hashSessionToken(token)]);
    return {rowCount:count--};
  }};
  assert.equal(await revokeAdminSession(db,token),true);
  assert.equal(await revokeAdminSession(db,token),false);
});
