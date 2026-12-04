// Shared by the tests: a fake ZCS cloud behind `transport.fetch`, no network.
import { transport } from '../src/zcs.js';

export const CONFIG = {
  client_key: 'key',
  app_token: 'token',
  imeis: '111',
  poll_frequency: 300,
  mowers: ['111'],
};

/**
 * Replace the network by a fake cloud. `things` maps an IMEI to the answer of
 * thing.find (mutable: a test changes it between two polls).
 * Resolves the recorded calls.
 */
export function fakeCloud(t, things = {}) {
  const calls = [];
  const original = transport.fetch;
  transport.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    if (body.auth?.command === 'api.authenticate') {
      calls.push({ command: 'api.authenticate', params: body.auth.params });
      return json({ auth: { success: true, params: { sessionId: 'session-1' } } });
    }
    const { command, params } = body.data;
    calls.push({ command, params, sessionId: body.auth.sessionId });
    if (command === 'thing.find') {
      return json({ data: { success: true, params: things[params.imei] ?? {} } });
    }
    return json({ data: { success: true, params: {} } });
  };
  t.after(() => {
    transport.fetch = original;
  });
  return calls;
}

export const json = (body, status = 200) => ({
  ok: status === 200,
  status,
  json: async () => body,
});

export const thing = (state, extra = {}) => ({
  connected: true,
  lastCommunication: '2026-12-04T10:00:00Z',
  alarms: { robot_state: { state, msg: 0, lat: 48.85, lng: 2.35 } },
  attrs: { robot_serial: { value: 'AM020D0001' } },
  ...extra,
});
