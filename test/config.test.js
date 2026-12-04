import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG, parseImeis, hasCredentials } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('parseImeis splits on commas, spaces and lines, and drops duplicates', () => {
  assert.deepEqual(parseImeis('111, 222\n333;111  444'), ['111', '222', '333', '444']);
  assert.deepEqual(parseImeis(undefined), []);
});

test('normalizeConfig derives the mower list and trims the credentials', () => {
  const config = normalizeConfig({ client_key: ' key ', app_token: 'tok', imeis: '1,2' });
  assert.equal(config.client_key, 'key');
  assert.deepEqual(config.mowers, ['1', '2']);
  assert.equal(hasCredentials(config), true);
  assert.equal(hasCredentials(normalizeConfig({ client_key: 'key' })), false);
});

test('normalizeConfig coerces the refresh interval and falls back on garbage', () => {
  assert.equal(normalizeConfig({ poll_frequency: '600' }).poll_frequency, 600);
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 300);
});
