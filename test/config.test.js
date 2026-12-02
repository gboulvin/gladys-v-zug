import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, parseHosts, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults and no host with no argument', () => {
  const config = normalizeConfig();
  assert.equal(config.poll_frequency, DEFAULT_CONFIG.poll_frequency);
  assert.deepEqual(config.hostList, []);
});

test('normalizeConfig coerces the interval and falls back on junk', () => {
  assert.equal(normalizeConfig({ poll_frequency: '600' }).poll_frequency, 600);
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 300);
});

test('parseHosts splits, cleans and de-duplicates', () => {
  assert.deepEqual(parseHosts('192.168.1.40, http://oven.local/ ;192.168.1.40\n10.0.0.2:8080'), [
    '192.168.1.40',
    'oven.local',
    '10.0.0.2:8080',
  ]);
});

test('parseHosts drops anything that is not a host', () => {
  assert.deepEqual(parseHosts('a/b, x?y=1, @evil, ok-host'), ['ok-host']);
  assert.deepEqual(parseHosts(undefined), []);
});
