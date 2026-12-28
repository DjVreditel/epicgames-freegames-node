import assert from 'node:assert/strict';
import { test } from 'node:test';

import { findPendingEmail } from '../common/panel-state.ts';

const logins = {
  'a@example.com': { url: 'https://x.test/epic-login/aaa', since: '2026-12-28T00:00:00.000Z' },
  'b@example.com': { url: 'https://x.test/epic-login/bbb', since: '2026-12-28T00:00:00.000Z' },
};

await test('finds the account by its login link token', () => {
  assert.equal(findPendingEmail(logins, 'bbb'), 'b@example.com');
  assert.equal(findPendingEmail(logins, 'bb'), undefined);
  assert.equal(findPendingEmail(logins, 'epic-login/bbb'), undefined);
});
