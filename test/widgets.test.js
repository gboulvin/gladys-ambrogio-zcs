import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { forgetReadings, refreshMower } from '../src/mowers.js';
import { MOWER_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { CONFIG, fakeCloud, thing } from './helpers.js';

const widget = WIDGETS[MOWER_STATUS_WIDGET];
const getContent = (gladys, config = CONFIG, settings = {}) =>
  widget.get(gladys, { settings, language: 'en', units: 'metric', config });

test.beforeEach(() => forgetReadings());

test('the widget asks for the configuration when it is empty', async () => {
  const content = await getContent(createFakeGladys(), { ...CONFIG, mowers: [] });
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('the widget waits for the first reading, then shows the state', async (t) => {
  const gladys = createFakeGladys();
  const waiting = await getContent(gladys);
  assert.deepEqual(validateWidgetContent(waiting), []);
  assert.ok(!waiting.components.some((c) => c.type === 'status'));

  fakeCloud(t, {
    111: thing(8, { alarms: { robot_state: { state: 4, msg: 9, lat: 48.1, lng: 2.1 } } }),
  });
  await refreshMower(gladys, CONFIG, '111');
  const content = await getContent(gladys);
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.ok(
    status.items.some((item) => item.color === 'danger'),
    'an error is shown in red',
  );
  assert.ok(status.items.some((item) => item.icon === 'map-pin'));
});

test('the live tile references a feature the integration publishes', async () => {
  const gladys = createFakeGladys();
  const featureIds = new Set(
    buildDiscoveredDevices(gladys, CONFIG).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tile = (await getContent(gladys)).components.find((c) => c.device_feature);
  assert.ok(featureIds.has(tile.device_feature));
});

test('the widget follows the mower chosen in its settings', async () => {
  const gladys = createFakeGladys();
  const config = { ...CONFIG, mowers: ['111', '222'] };
  const second = buildDiscoveredDevices(gladys, config)[1];
  const content = await getContent(gladys, config, { device: second.external_id });
  const button = content.components.find((c) => c.type === 'button');
  assert.equal(button.action.params.device, second.external_id);
});

test('every button action is handled and answers a short toast', async (t) => {
  const calls = fakeCloud(t, { 111: thing(1) });
  const gladys = createFakeGladys();
  const buttons = (await getContent(gladys)).components.filter((c) => c.type === 'button');
  assert.equal(buttons.length, 2);
  for (const { action } of buttons) {
    const message = await widget.action(gladys, {
      actionKey: action.key,
      params: action.params,
      settings: {},
      config: CONFIG,
    });
    assert.ok(message.en && message.en.length <= 200);
  }
  const methods = calls.filter((c) => c.command === 'method.exec').map((c) => c.params.method);
  assert.deepEqual(methods, ['work_now', 'charge_now']);
});

test('an unknown widget action or mower fails, so the user sees the error', async () => {
  const gladys = createFakeGladys();
  const run = (actionKey, params = {}) =>
    widget.action(gladys, { actionKey, params, settings: {}, config: CONFIG });
  await assert.rejects(run('unknown'), /Unknown widget action/);
  await assert.rejects(run('work_now', { device: 'nope' }), /Unknown mower/);
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
