import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';

import {
  consumeBrowserLink,
  createBrowserLink,
  createSession,
  verifyInitData,
  verifySession,
} from './auth.ts';

const BOT_TOKEN = '123:test-token';
const NOW = 1_800_000_000;

function signedInitData(fields: Record<string, string>, token = BOT_TOKEN): string {
  const check = Object.entries(fields)
    .map(([key, value]) => `${key}=${value}`)
    .toSorted()
    .join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  const hash = createHmac('sha256', secret).update(check).digest('hex');
  return new URLSearchParams({ ...fields, hash }).toString();
}

const fields = {
  auth_date: String(NOW - 60),
  query_id: 'q1',
  user: JSON.stringify({ id: 42, first_name: 'Vlad' }),
};

await test('accepts initData signed with the bot token', () => {
  assert.deepEqual(verifyInitData(signedInitData(fields), BOT_TOKEN, NOW), {
    id: 42,
    name: 'Vlad',
  });
});

await test('rejects initData signed with another token, tampered or too old', () => {
  assert.equal(verifyInitData(signedInitData(fields, '999:other'), BOT_TOKEN, NOW), undefined);
  const tampered = signedInitData(fields).replace('42', '43');
  assert.equal(verifyInitData(tampered, BOT_TOKEN, NOW), undefined);
  assert.equal(
    verifyInitData(signedInitData(fields), BOT_TOKEN, NOW + 2 * 24 * 60 * 60),
    undefined,
  );
});

await test('session cookie round trip, forgery and expiry', () => {
  const session = createSession(42, BOT_TOKEN, NOW);
  assert.deepEqual(verifySession(session, BOT_TOKEN, NOW), { id: 42 });
  assert.equal(verifySession(session.replace(/^42/, '43'), BOT_TOKEN, NOW), undefined);
  assert.equal(verifySession(session, '999:other', NOW), undefined);
  assert.equal(verifySession(session, BOT_TOKEN, NOW + 31 * 24 * 60 * 60), undefined);
});

await test('browser link works once', () => {
  const token = createBrowserLink(42);
  assert.equal(consumeBrowserLink(token), 42);
  assert.equal(consumeBrowserLink(token), undefined);
});
