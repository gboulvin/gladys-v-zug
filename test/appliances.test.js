import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateWidgetContent, DEVICE_TRANSPORTS } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { normalizeConfig } from '../src/config.js';
import {
  APPLIANCE_UNREACHABLE_TRIGGER,
  PROGRAM_FINISHED_TRIGGER,
  PROGRAM_STARTED_TRIGGER,
  createPoller,
  discoverAppliances,
  findAppliance,
  listAppliances,
  resetAppliances,
} from '../src/devices/index.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { APPLIANCES_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ hosts: '10.0.0.5' });

// Fake appliance: `appliance.status` is what getDeviceStatus answers, null = down.
const appliance = { status: { DeviceName: 'Oven', Inactive: true } };
function mockAppliance(t) {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (appliance.status === null) throw new Error('timeout');
    const body = url.includes('getMacAddress') ? { MAC: 'AA:BB:CC:00:11:22' } : appliance.status;
    return new Response(JSON.stringify(body));
  });
}

beforeEach(() => {
  resetAppliances();
  appliance.status = { DeviceName: 'Oven', Inactive: true };
});

async function setup(t) {
  mockAppliance(t);
  const gladys = createFakeGladys();
  const devices = await discoverAppliances(gladys, config);
  return { gladys, devices, device: devices[0] };
}

const keysOf = (list) => (list ?? []).map((entry) => entry.key);

test('discovery builds one stable device per reachable appliance, accepted by Gladys', async (t) => {
  const { gladys, devices } = await setup(t);
  assert.equal(devices.length, 1);
  assert.equal(devices[0].name, 'Oven');
  assert.ok(devices[0].external_id.includes('aabbcc001122'), 'keyed on the MAC, not the IP');
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  for (const feature of devices[0].features) {
    assert.equal(typeof feature.name, 'string');
    assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max));
    assert.ok(feature.min <= feature.max);
    assert.equal(typeof feature.read_only, 'boolean');
    assert.equal(typeof feature.has_feedback, 'boolean');
  }
});

test('an unreachable appliance is skipped at discovery', async (t) => {
  appliance.status = null;
  const { devices } = await setup(t);
  assert.deepEqual(devices, []);
  assert.equal(listAppliances().length, 0);
});

test('a poll publishes the states and the local transport', async (t) => {
  const { gladys, device } = await setup(t);
  appliance.status = { Inactive: 'false', Program: 'Eco', ProgramEnd: { End: 1800 } };
  const poll = createPoller();
  assert.equal(await poll(gladys, device, config), true);
  const state = (key) => gladys.fake.lastState(`${device.external_id}:${key}`);
  assert.equal(state('running'), 1);
  assert.equal(state('state'), 'running');
  assert.equal(state('program'), 'Eco');
  assert.equal(state('remaining-time'), 1800);
  assert.equal(gladys.fake.transports.at(-1).transport, DEVICE_TRANSPORTS.LOCAL);
});

test('the poller skips reads that are not due yet', async (t) => {
  const { gladys, device } = await setup(t);
  const poll = createPoller();
  assert.equal(await poll(gladys, device, config), true);
  assert.equal(await poll(gladys, device, config), false);
  assert.equal(await poll(gladys, { external_id: 'unknown' }, config), false);
});

test('start and finish fire one event each, none on the very first read', async (t) => {
  appliance.status = { DeviceName: 'Oven', Inactive: false, Program: 'Bake' };
  const { gladys, device } = await setup(t);
  const poll = createPoller();
  const run = (status, cfg = config) => {
    appliance.status = status;
    return poll(gladys, device, { ...cfg, poll_frequency: 0 });
  };
  await run({ DeviceName: 'Oven', Inactive: false, Program: 'Bake' });
  assert.equal(gladys.fake.sceneEvents.length, 0, 'first read is not a start');
  await run({ DeviceName: 'Oven', Inactive: true });
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    [PROGRAM_FINISHED_TRIGGER],
  );
  assert.equal(gladys.fake.sceneEvents[0].data.program, 'Bake');
  await run({ DeviceName: 'Oven', Inactive: false, Program: 'Grill' });
  assert.equal(gladys.fake.sceneEvents.at(-1).key, PROGRAM_STARTED_TRIGGER);
  assert.equal(gladys.fake.sceneEvents.length, 2);
});

test('an outage fires one event and marks the device unreachable', async (t) => {
  const { gladys, device } = await setup(t);
  const poll = createPoller();
  const cfg = { ...config, poll_frequency: 0 };
  await poll(gladys, device, cfg);
  appliance.status = null;
  await poll(gladys, device, cfg);
  await poll(gladys, device, cfg);
  const outages = gladys.fake.sceneEvents.filter((e) => e.key === APPLIANCE_UNREACHABLE_TRIGGER);
  assert.equal(outages.length, 1);
  assert.equal(gladys.fake.transports.at(-1).transport, DEVICE_TRANSPORTS.UNREACHABLE);
});

test('scene trigger data only carries declared keys, and every trigger is declared', async (t) => {
  const { gladys, device } = await setup(t);
  const poll = createPoller();
  const cfg = { ...config, poll_frequency: 0 };
  await poll(gladys, device, cfg);
  appliance.status = { Inactive: false, Program: 'Eco' };
  await poll(gladys, device, cfg);
  const [{ key, data }] = gladys.fake.sceneEvents;
  const trigger = manifest.scene_triggers.find((entry) => entry.key === key);
  const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
  for (const name of Object.keys(data)) assert.ok(declared.includes(name), name);
  assert.equal(data.device, device.external_id);
});

test('refresh_appliance reads now and returns the declared outputs', async (t) => {
  const { gladys, device } = await setup(t);
  appliance.status = { Inactive: false, Program: 'Eco', ProgramEnd: { End: 600 } };
  const outputs = await SCENE_ACTIONS.refresh_appliance(gladys, {
    fields: { device: device.external_id },
  });
  assert.deepEqual(outputs, {
    reachable: true,
    state: 'running',
    program: 'Eco',
    remaining_seconds: 600,
  });
  const declared = keysOf(manifest.scene_actions[0].outputs);
  assert.deepEqual(Object.keys(outputs).sort(), [...declared].sort());
});

test('refresh_appliance reports an unknown or silent appliance through its outputs', async (t) => {
  const { gladys, device } = await setup(t);
  const unknown = await SCENE_ACTIONS.refresh_appliance(gladys, { fields: { device: 'nope' } });
  assert.equal(unknown.reachable, false);
  appliance.status = null;
  const down = await SCENE_ACTIONS.refresh_appliance(gladys, {
    fields: { device: device.external_id },
  });
  assert.equal(down.reachable, false);
});

test('the widget content is valid for every appliance state', async (t) => {
  const { gladys, device } = await setup(t);
  const widget = WIDGETS[APPLIANCES_WIDGET];
  const content = () =>
    widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config });
  assert.deepEqual(validateWidgetContent(await content()), []);

  const poll = createPoller();
  const cfg = { ...config, poll_frequency: 0 };
  appliance.status = { Inactive: false, Program: 'Eco', ProgramEnd: { End: 4000 } };
  await poll(gladys, device, cfg);
  assert.deepEqual(validateWidgetContent(await content()), []);
  assert.match(JSON.stringify(await content()), /Eco · 1 h 07/);

  appliance.status = null;
  await poll(gladys, device, cfg);
  assert.deepEqual(validateWidgetContent(await content()), []);
});

test('the widget is valid with no appliance, and its refresh button works', async (t) => {
  const { gladys } = await setup(t);
  resetAppliances();
  const widget = WIDGETS[APPLIANCES_WIDGET];
  assert.deepEqual(validateWidgetContent(await widget.get(gladys, { config })), []);

  await discoverAppliances(gladys, config);
  const { components } = await widget.get(gladys, { config });
  const button = components.find((c) => c.type === 'button');
  const toast = await widget.action(gladys, { actionKey: button.action.key, params: {}, config });
  assert.ok(toast.en && toast.fr && toast.de && toast.es);
  assert.ok(findAppliance(listAppliances()[0].externalId).last);
  await assert.rejects(widget.action(gladys, { actionKey: 'nope', params: {}, config }), /Unknown/);
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
