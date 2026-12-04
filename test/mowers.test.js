import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, createPoller, findImei, mower } from '../src/devices/index.js';
import {
  ERROR_TRIGGER,
  OFFLINE_TRIGGER,
  STATE_CHANGED_TRIGGER,
  STATES,
  forgetReadings,
  parseMower,
  refreshMower,
  sendCommand,
} from '../src/mowers.js';
import { wait } from '../src/zcs.js';
import { CONFIG, fakeCloud, thing } from './helpers.js';

const WORK = STATES.findIndex((s) => s.key === 'work');
const CHARGE = STATES.findIndex((s) => s.key === 'charge');

test.beforeEach(() => forgetReadings());

test('parseMower flattens the cloud answer and tolerates a bare one', () => {
  const reading = parseMower(
    '111',
    thing(WORK, { alarms: { robot_state: { state: WORK, msg: 12, lat: 1.5, lng: 2.5 } } }),
  );
  assert.equal(reading.state, 'work');
  assert.equal(reading.working, true);
  assert.equal(reading.errorCode, 12);
  assert.equal(reading.latitude, 1.5);
  assert.equal(reading.serial, 'AM020D0001');
  const bare = parseMower('111', {});
  assert.equal(bare.state, 'unknown');
  assert.equal(bare.connected, false);
  assert.equal(bare.latitude, null);
  assert.equal(parseMower('111', thing(999)).state, 'unknown');
});

test('Gladys accepts the discovery payload, one device per IMEI', async () => {
  const gladys = createFakeGladys();
  const config = { ...CONFIG, mowers: ['111', '222'] };
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  assert.equal(gladys.fake.discoveredDevices.length, 2);
  const ids = gladys.fake.discoveredDevices.map((d) => d.external_id);
  assert.equal(new Set(ids).size, 2);
});

test('every feature carries the columns Gladys needs to create it', () => {
  const gladys = createFakeGladys();
  for (const device of buildDiscoveredDevices(gladys, CONFIG)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(feature.name, `${where}: name`);
      assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max), `${where}: range`);
      assert.ok(feature.min <= feature.max, `${where}: min <= max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('findImei routes an external_id back to its IMEI', () => {
  const gladys = createFakeGladys();
  const [device] = buildDiscoveredDevices(gladys, CONFIG);
  assert.equal(findImei(gladys, CONFIG, device), '111');
  assert.equal(findImei(gladys, CONFIG, device.external_id), '111');
  assert.equal(findImei(gladys, CONFIG, { external_id: 'nope' }), undefined);
});

test('refreshMower publishes the three states and fires nothing on the first reading', async (t) => {
  fakeCloud(t, { 111: thing(WORK) });
  const gladys = createFakeGladys();
  await refreshMower(gladys, CONFIG, '111');
  const published = gladys.fake.states.slice(-3);
  assert.equal(published.length, 3);
  assert.equal(published.find((s) => s.state === 1)?.state, 1);
  assert.ok(published.some((s) => s.text === 'work'));
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('a state change, a new error and a lost connection fire their triggers', async (t) => {
  const things = { 111: thing(CHARGE) };
  fakeCloud(t, things);
  const gladys = createFakeGladys();
  await refreshMower(gladys, CONFIG, '111');

  things[111] = thing(WORK);
  await refreshMower(gladys, CONFIG, '111');
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    [STATE_CHANGED_TRIGGER],
  );
  assert.equal(gladys.fake.sceneEvents[0].data.state, 'work');
  assert.equal(gladys.fake.sceneEvents[0].data.previous_state, 'charge');

  things[111] = thing(WORK, { connected: false });
  await refreshMower(gladys, CONFIG, '111');
  assert.equal(gladys.fake.sceneEvents.at(-1).key, OFFLINE_TRIGGER);

  things[111] = thing(WORK, { alarms: { robot_state: { state: WORK, msg: 7 } } });
  await refreshMower(gladys, CONFIG, '111');
  assert.equal(gladys.fake.sceneEvents.at(-1).key, ERROR_TRIGGER);
  assert.equal(gladys.fake.sceneEvents.at(-1).data.error_code, 7);

  const count = gladys.fake.sceneEvents.length;
  await refreshMower(gladys, CONFIG, '111');
  assert.equal(gladys.fake.sceneEvents.length, count, 'nothing changed, nothing fired');
});

test('sendCommand runs the method on a connected mower', async (t) => {
  const calls = fakeCloud(t, { 111: thing(CHARGE) });
  const gladys = createFakeGladys();
  await sendCommand(gladys, CONFIG, '111', 'work_now');
  const exec = calls.find((c) => c.command === 'method.exec');
  assert.equal(exec.params.method, 'work_now');
  assert.equal(
    calls.find((c) => c.command === 'sms.send'),
    undefined,
  );
});

test('sendCommand wakes a sleeping mower first, then gives up if it never answers', async (t) => {
  const things = { 111: thing(CHARGE, { connected: false }) };
  const calls = fakeCloud(t, things);
  const originalSleep = wait.sleep;
  t.after(() => {
    wait.sleep = originalSleep;
  });
  // The mower answers at the second check.
  let sleeps = 0;
  wait.sleep = async () => {
    sleeps += 1;
    if (sleeps === 2) {
      things[111] = thing(CHARGE);
    }
  };
  const gladys = createFakeGladys();
  await sendCommand(gladys, CONFIG, '111', 'charge_now');
  assert.ok(calls.some((c) => c.command === 'sms.send'));
  assert.ok(calls.some((c) => c.command === 'method.exec'));

  things[111] = thing(CHARGE, { connected: false });
  await assert.rejects(sendCommand(gladys, CONFIG, '111', 'charge_now'), /did not answer/);
});

test('sendCommand refuses an unknown command', async () => {
  await assert.rejects(sendCommand(createFakeGladys(), CONFIG, '111', 'dance'), /Unknown/);
});

test('writing the mowing feature starts or stops the mower, other features are read-only', async (t) => {
  const calls = fakeCloud(t, { 111: thing(CHARGE) });
  const gladys = createFakeGladys();
  const [device] = buildDiscoveredDevices(gladys, CONFIG);
  const [mowing, state] = device.features;
  await mower.setValue(gladys, CONFIG, '111', mowing, 1);
  await mower.setValue(gladys, CONFIG, '111', mowing, 0);
  const methods = calls.filter((c) => c.command === 'method.exec').map((c) => c.params.method);
  assert.deepEqual(methods, ['work_now', 'charge_now']);
  await assert.rejects(mower.setValue(gladys, CONFIG, '111', state, 1), /read-only/);
});

test('the poller reads at the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const calls = fakeCloud(t, { 111: thing(CHARGE) });
  const gladys = createFakeGladys();
  const [device] = buildDiscoveredDevices(gladys, CONFIG);
  const poll = createPoller();
  assert.equal(await poll(gladys, device, CONFIG), true);
  t.mock.timers.tick(60_000);
  assert.equal(await poll(gladys, device, CONFIG), false, 'too early');
  t.mock.timers.tick(240_000);
  assert.equal(await poll(gladys, device, CONFIG), true);
  assert.equal(calls.filter((c) => c.command === 'thing.find').length, 2);
  assert.equal(await poll(gladys, { external_id: 'nope' }, CONFIG), false);
});
