import test from 'node:test';
import assert from 'node:assert/strict';
import { askedLabel, groupRequests, matchingProfile } from './accessRequests.js';

const person = (id, status, extra) => ({ id, kind: 'employee', claimed: true, status, ...extra });

test('only people who signed in are listed, newest request first, declined apart', () => {
  const { waiting, declined } = groupRequests([
    person('old', 'Pending', { requestedAt: '2026-12-01T00:00:00.000Z' }),
    person('no', 'Rejected'),
    person('new', 'Pending', { requestedAt: '2026-12-02T00:00:00.000Z' }),
    person('in', 'Approved'),
    person('unused-invite', 'Rejected', { claimed: false }),
    { ...person('boss', 'Approved'), kind: 'founder' },
  ]);
  assert.deepEqual(waiting.map((a) => a.id), ['new', 'old']);
  assert.deepEqual(declined.map((a) => a.id), ['no']);
});

test('a request matches the active profile with its email, whatever the letter case', () => {
  const account = { email: 'neha@gmail.com' };
  const profile = { id: 'e1', email: 'Neha@Gmail.com' };
  assert.equal(matchingProfile(account, [{ id: 'e0' }, profile]), profile);
  assert.equal(matchingProfile(account, [{ ...profile, active: false }]), undefined);
  assert.equal(matchingProfile(account, []), undefined);
});

test('request time reads as a sentence', () => {
  const now = new Date('2026-12-28T12:00:00.000Z');
  assert.equal(askedLabel('2026-12-28T11:59:50.000Z', now), 'asked just now');
  assert.equal(askedLabel('2026-12-28T11:15:00.000Z', now), 'asked 45m ago');
  assert.match(askedLabel('2026-11-01T12:00:00.000Z', now), /^asked .*Nov/);
  assert.equal(askedLabel(undefined, now), '');
});
