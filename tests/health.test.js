import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from '../functions/api/health.js';

test('health endpoint reports D1, required tables and secret presence without values', async () => {
  const env = {
    DB: { prepare: () => ({ all: async () => ({ results: [{name:'users'},{name:'sessions'},{name:'auth_codes'},{name:'rate_limits'},{name:'auth_locks'}] }) }) },
    EMAIL_BRIDGE_URL: 'https://bridge.invalid',
    EMAIL_BRIDGE_SECRET: 'do-not-return-this',
    GOOGLE_CLIENT_ID: 'client-id-value',
  };
  const response = await onRequest({ request: new Request('https://homa.test/api/health'), env });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.database.connected, true);
  assert.ok(Object.values(body.database.tables).every(Boolean));
  assert.deepEqual(body.secrets, { emailBridgeUrl: true, emailBridgeSecret: true, googleClientId: true });
  assert.doesNotMatch(JSON.stringify(body), /do-not-return-this|client-id-value|bridge\.invalid/);
});

test('health endpoint reports missing tables and missing secrets without leaking values', async () => {
  const env = { DB: { prepare: () => ({ all: async () => ({ results: [{name:'users'}] }) }) } };
  const response = await onRequest({ request: new Request('https://homa.test/api/health'), env });
  const body = await response.json();
  assert.equal(body.ok, false);
  assert.equal(body.database.tables.users, true);
  assert.equal(body.database.tables.sessions, false);
  assert.deepEqual(body.secrets, { emailBridgeUrl: false, emailBridgeSecret: false, googleClientId: false });
});


test('health returns a safe SECRET_MISSING reason when D1 tables exist but mail secrets do not', async () => {
  const env = { DB: { prepare: () => ({ all: async () => ({ results: ['users','sessions','auth_codes','rate_limits','auth_locks'].map(name=>({name})) }) }) } };
  const response = await onRequest({ request: new Request('https://homa.test/api/health'), env });
  const body = await response.json();
  assert.equal(body.reasonCode, 'SECRET_MISSING');
  assert.equal(body.ok, false);
  assert.deepEqual(body.secrets, { emailBridgeUrl: false, emailBridgeSecret: false, googleClientId: false });
});
