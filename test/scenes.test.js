import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { forgetReadings } from '../src/mowers.js';
import { CONFIG, fakeCloud, thing } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);
const declaration = (key) => manifest.scene_actions.find((a) => a.key === key);

const deviceId = (gladys) => buildDiscoveredDevices(gladys, CONFIG)[0].external_id;

test.beforeEach(() => forgetReadings());

test('send_command runs the chosen command and returns the declared outputs', async (t) => {
  const calls = fakeCloud(t, { 111: thing(1) });
  const gladys = createFakeGladys();
  const outputs = await SCENE_ACTIONS.send_command(gladys, {
    fields: { device: deviceId(gladys), command: 'border_cut' },
    config: CONFIG,
  });
  assert.deepEqual(outputs, { sent: true });
  assert.equal(calls.find((c) => c.command === 'method.exec').params.method, 'border_cut');
  for (const key of Object.keys(outputs)) {
    assert.ok(keysOf(declaration('send_command').outputs).includes(key));
  }
});

test('send_command fails for an unknown mower, command, or missing credentials', async () => {
  const gladys = createFakeGladys();
  const run = (fields, config = CONFIG) => SCENE_ACTIONS.send_command(gladys, { fields, config });
  await assert.rejects(run({ device: 'nope', command: 'work_now' }), /Unknown mower/);
  await assert.rejects(
    run({ device: deviceId(gladys), command: 'dance' }),
    /Unknown mower command/,
  );
  await assert.rejects(
    run({ device: deviceId(gladys), command: 'work_now' }, { ...CONFIG, client_key: '' }),
    /not configured/,
  );
});

test('refresh_mower returns only declared outputs', async (t) => {
  fakeCloud(t, { 111: thing(2) });
  const gladys = createFakeGladys();
  const outputs = await SCENE_ACTIONS.refresh_mower(gladys, {
    fields: { device: deviceId(gladys) },
    config: CONFIG,
  });
  assert.deepEqual(outputs, { state: 'work', error_code: 0, connected: true });
  const declared = keysOf(declaration('refresh_mower').outputs);
  for (const key of Object.keys(outputs)) {
    assert.ok(declared.includes(key), `output "${key}" would be dropped by the core`);
  }
});

test('trigger data only carries keys the triggers declare', async (t) => {
  const things = { 111: thing(1) };
  fakeCloud(t, things);
  const gladys = createFakeGladys();
  const { refreshMower } = await import('../src/mowers.js');
  await refreshMower(gladys, CONFIG, '111');
  things[111] = thing(2, {
    connected: false,
    alarms: { robot_state: { state: 2, msg: 9 } },
  });
  await refreshMower(gladys, CONFIG, '111');
  assert.equal(gladys.fake.sceneEvents.length, 3);
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((entry) => entry.key === key);
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const [name, value] of Object.entries(data)) {
      assert.ok(declared.includes(name), `${key}: data.${name} is not declared`);
      assert.ok(value === null || typeof value !== 'object');
    }
    assert.equal(data.device, deviceId(gladys));
  }
});
