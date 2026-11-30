import test from 'node:test';
import assert from 'node:assert/strict';
import { actionFor, cleanEvent, cleanUrl } from './analyticsRules.js';

test('only allowlisted successful writes become events, named without ids', () => {
  assert.equal(actionFor('POST', '/api/founder/projects'), 'project_created');
  assert.equal(actionFor('POST', '/api/founder/projects/PRJ-1/tasks'), 'task_added');
  assert.equal(actionFor('POST', '/api/founder/decision-requests/abc/approve'), 'decision_approve');
  assert.equal(actionFor('POST', '/api/employee/projects/PRJ-1/team-chat'), 'team_chat_sent');
  assert.equal(actionFor('POST', '/api/auth/google/sign-in'), 'signed_in');
});

test('reads, unknown routes and look-alike paths are never events', () => {
  assert.equal(actionFor('GET', '/api/founder/projects'), null);
  assert.equal(actionFor('POST', '/api/founder/projects/PRJ-1/tasks/extra'), null);
  assert.equal(actionFor('POST', '/api/founder/employees/EMP-1/password'), null);
  assert.equal(actionFor('POST', '/api/founder/decision-requests/abc/delete'), null);
  assert.equal(actionFor('PATCH', '/api/founder/projects'), null);
});

test('page addresses keep the screen but drop ids, fragments and client tokens', () => {
  assert.equal(
    cleanUrl('https://www.setx.in/?section=projects&project=PRJ-9&tab=tasks&task=T-3#note'),
    'https://www.setx.in/?section=projects&tab=tasks',
  );
  assert.equal(cleanUrl('https://www.setx.in/'), 'https://www.setx.in/');
  assert.equal(cleanUrl('https://www.setx.in/c/SECRETtoken123?x=1'), 'https://www.setx.in/c/[token]');
  assert.equal(cleanUrl('$direct'), '$direct');
});

test('before_send cleans every URL field, including person properties', () => {
  const event = cleanEvent({
    event: '$pageview',
    properties: {
      $current_url: 'https://www.setx.in/?section=chat&conversation=C-1',
      $referrer: '$direct',
      $set_once: { $initial_current_url: 'https://www.setx.in/?project=PRJ-9' },
    },
  });
  assert.equal(event.properties.$current_url, 'https://www.setx.in/?section=chat');
  assert.equal(event.properties.$referrer, '$direct');
  assert.equal(event.properties.$set_once.$initial_current_url, 'https://www.setx.in/');
  assert.equal(cleanEvent(null), null);
});
