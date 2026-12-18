import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyAdminRequest } from './admin-auth-policy.mjs';

const confirmedAdmin = { email: 'Admin@looperleap.com', email_confirmed_at: '2026-01-01T00:00:00Z' };
const successLookup = async (token) => ({ data: { user: { ...confirmedAdmin, token } }, error: null });

 test('admin authorization rejects missing, malformed and empty bearer tokens', async () => {
  for (const authorization of ['', 'Basic abc', 'Bearer ', 'Bearer    ']) {
    assert.equal(await verifyAdminRequest({ authorization, allowedEmails: 'admin@looperleap.com', getUser: successLookup }), false);
  }
});

test('admin authorization rejects empty allowlists without calling auth lookup', async () => {
  let called = false;
  const result = await verifyAdminRequest({ authorization: 'Bearer token', allowedEmails: ' , ', getUser: async () => { called = true; return { data: { user: confirmedAdmin } }; } });
  assert.equal(result, false);
  assert.equal(called, false);
});

test('admin authorization accepts only a confirmed user in the case-insensitive email allowlist', async () => {
  assert.equal(await verifyAdminRequest({ authorization: 'Bearer token', allowedEmails: 'ops@example.in, ADMIN@LOOPERLEAP.COM', getUser: successLookup }), true);
  assert.equal(await verifyAdminRequest({ authorization: 'Bearer token', allowedEmails: 'other@example.in', getUser: successLookup }), false);
});

test('admin authorization rejects unconfirmed users, auth errors and thrown lookup failures', async () => {
  const unconfirmed = async () => ({ data: { user: { email: 'admin@looperleap.com', email_confirmed_at: null } }, error: null });
  const failed = async () => ({ data: { user: confirmedAdmin }, error: new Error('invalid token') });
  const thrown = async () => { throw new Error('provider unavailable'); };
  for (const getUser of [unconfirmed, failed, thrown]) {
    assert.equal(await verifyAdminRequest({ authorization: 'Bearer token', allowedEmails: 'admin@looperleap.com', getUser }), false);
  }
});
