import test from 'node:test';
import assert from 'node:assert/strict';
import { flagDomain, syncSignedInFlag } from './signedInFlag.js';

// Minimal cookie jar: remembers name=value and honours Max-Age=0.
const jar = () => {
  const store = new Map();
  const writes = [];
  return {
    writes,
    get cookie() { return [...store].map(([k, v]) => `${k}=${v}`).join('; '); },
    set cookie(line) {
      writes.push(line);
      const [pair, ...attrs] = line.split('; ');
      const [name, value] = pair.split('=');
      if (attrs.includes('Max-Age=0')) store.delete(name); else store.set(name, value);
    },
  };
};

test('only the setx.in family of hosts gets a flag', () => {
  assert.equal(flagDomain('www.setx.in'), '.setx.in');
  assert.equal(flagDomain('setx.in'), '.setx.in');
  assert.equal(flagDomain('localhost'), null);
  assert.equal(flagDomain('workflow-managment-production.up.railway.app'), null);
  assert.equal(flagDomain('setx-wine.vercel.app'), null);
  assert.equal(flagDomain('evilsetx.in'), null);
  assert.equal(flagDomain('setx.in.evil.com'), null);
});

test('signing in writes a domain-wide flag with the session lifetime', () => {
  const doc = jar();
  syncSignedInFlag('signed-in', 'founder', doc, 'www.setx.in');
  assert.equal(doc.cookie, 'setx_in=founder');
  assert.match(doc.writes[0], /Domain=\.setx\.in; Path=\/; SameSite=Lax; Secure; Max-Age=28800$/);
  const e = jar();
  syncSignedInFlag('signed-in', 'employee', e, 'www.setx.in');
  assert.match(e.writes[0], /Max-Age=604800$/);
});

test('the flag is written once per login, not on every refresh', () => {
  const doc = jar();
  syncSignedInFlag('signed-in', 'founder', doc, 'www.setx.in');
  syncSignedInFlag('signed-in', 'founder', doc, 'www.setx.in');
  assert.equal(doc.writes.length, 1);
});

test('signing out (or an expired session) removes it', () => {
  const doc = jar();
  syncSignedInFlag('signed-in', 'founder', doc, 'www.setx.in');
  syncSignedInFlag('signed-out', 'founder', doc, 'www.setx.in');
  assert.equal(doc.cookie, '');
  assert.match(doc.writes[1], /Max-Age=0$/);
});

test('signed-out in one app does not remove the other app\'s flag', () => {
  const doc = jar();
  syncSignedInFlag('signed-in', 'founder', doc, 'www.setx.in');
  syncSignedInFlag('signed-out', 'employee', doc, 'www.setx.in');
  assert.equal(doc.cookie, 'setx_in=founder');
});

test('transient states leave the flag alone', () => {
  const doc = jar();
  syncSignedInFlag('signed-in', 'founder', doc, 'www.setx.in');
  for (const state of ['checking', 'load-failed']) syncSignedInFlag(state, 'founder', doc, 'www.setx.in');
  assert.equal(doc.cookie, 'setx_in=founder');
  assert.equal(doc.writes.length, 1);
});

test('nothing is written on other hosts or without a document', () => {
  const doc = jar();
  syncSignedInFlag('signed-in', 'founder', doc, 'localhost');
  syncSignedInFlag('signed-in', 'founder', doc, 'workflow-managment-production.up.railway.app');
  syncSignedInFlag('signed-in', 'founder', null, 'www.setx.in');
  syncSignedInFlag('signed-in', 'client', doc, 'www.setx.in');
  assert.equal(doc.writes.length, 0);
});
