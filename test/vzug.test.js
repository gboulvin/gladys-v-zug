import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getIdentity, getStatus, parseDurationSeconds, parseStatus } from '../src/vzug.js';

const reply =
  (body, status = 200) =>
  async () =>
    new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });

test('parseDurationSeconds understands seconds and clock strings', () => {
  assert.equal(parseDurationSeconds(90), 90);
  assert.equal(parseDurationSeconds('120'), 120);
  assert.equal(parseDurationSeconds('01:30:00'), 5400);
  assert.equal(parseDurationSeconds('45:10'), 2710);
  assert.equal(parseDurationSeconds('soon'), 0);
  assert.equal(parseDurationSeconds(undefined), 0);
});

test('parseStatus reads a running appliance', () => {
  const status = parseStatus({
    DeviceName: 'Dishwasher',
    Inactive: 'false',
    Program: 'Eco',
    ProgramEnd: { End: '01:05:00' },
  });
  assert.deepEqual(status, {
    name: 'Dishwasher',
    active: true,
    state: 'running',
    program: 'Eco',
    remainingSeconds: 3900,
  });
});

test('parseStatus reads a standby appliance and tolerates junk', () => {
  assert.equal(parseStatus({ Inactive: true, Program: 'Eco' }).program, '');
  assert.equal(parseStatus({ Inactive: true }).state, 'standby');
  assert.equal(parseStatus(null).state, 'running');
  assert.equal(parseStatus('oops').remainingSeconds, 0);
});

test('getStatus queries the local API of the host', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', reply({ Inactive: true }));
  const status = await getStatus('192.168.1.40');
  assert.equal(status.state, 'standby');
  assert.equal(
    fetchMock.mock.calls[0].arguments[0],
    'http://192.168.1.40/ai?command=getDeviceStatus',
  );
});

test('an HTTP error fails the request', async (t) => {
  t.mock.method(globalThis, 'fetch', reply('nope', 500));
  await assert.rejects(getStatus('192.168.1.40'), /HTTP 500/);
});

test('getIdentity derives the platform id from the MAC address', async (t) => {
  t.mock.method(globalThis, 'fetch', reply({ MAC: 'AA:BB:CC:00:11:22' }));
  assert.deepEqual(await getIdentity('h'), { platformId: 'aabbcc001122' });
  t.mock.method(globalThis, 'fetch', reply('AA-BB-CC-00-11-22'));
  assert.deepEqual(await getIdentity('h'), { platformId: 'aabbcc001122' });
});

test('getIdentity refuses a reply without MAC address', async (t) => {
  t.mock.method(globalThis, 'fetch', reply({ foo: 'bar' }));
  await assert.rejects(getIdentity('h'), /MAC/);
});
