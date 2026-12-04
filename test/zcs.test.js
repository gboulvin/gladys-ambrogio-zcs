import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ZcsError, createClient, transport } from '../src/zcs.js';
import { fakeCloud, json } from './helpers.js';

test('the client authenticates once, then reuses the session', async (t) => {
  const calls = fakeCloud(t);
  const client = createClient({ clientKey: 'key', appToken: 'token' });
  await client.findMower('111');
  await client.findMower('222');
  assert.deepEqual(
    calls.map((c) => c.command),
    ['api.authenticate', 'thing.find', 'thing.find'],
  );
  assert.deepEqual(calls[0].params, { appId: 'key', appToken: 'token', thingKey: 'key' });
  assert.equal(calls[1].sessionId, 'session-1');
});

test('runMethod and wakeUp send the expected commands', async (t) => {
  const calls = fakeCloud(t);
  const client = createClient({ clientKey: 'key', appToken: 'token' });
  await client.runMethod('111', 'work_now');
  await client.wakeUp('111');
  const [, exec, sms] = calls;
  assert.equal(exec.command, 'method.exec');
  assert.deepEqual(exec.params, {
    method: 'work_now',
    imei: '111',
    ackTimeout: 30,
    singleton: true,
  });
  assert.deepEqual(sms.params, { coding: 'SEVEN_BIT', imei: '111', message: 'UP' });
});

test('an expired session is renewed once', async (t) => {
  const original = transport.fetch;
  t.after(() => {
    transport.fetch = original;
  });
  let sessions = 0;
  let expired = true;
  transport.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    if (body.auth?.command === 'api.authenticate') {
      sessions += 1;
      return json({ auth: { success: true, params: { sessionId: `s${sessions}` } } });
    }
    if (expired) {
      expired = false;
      return json({
        data: { success: false, errorMessages: ['Authentication session is invalid: s1'] },
      });
    }
    return json({ data: { success: true, params: { ok: true } } });
  };
  const client = createClient({ clientKey: 'key', appToken: 'token' });
  assert.deepEqual(await client.findMower('111'), { ok: true });
  assert.equal(sessions, 2);
});

test('a refused authentication and an HTTP error are reported without the token', async (t) => {
  const original = transport.fetch;
  t.after(() => {
    transport.fetch = original;
  });
  transport.fetch = async () => json({ auth: { success: false, errorMessages: ['bad token'] } });
  const client = createClient({ clientKey: 'key', appToken: 'secret-token' });
  await assert.rejects(client.findMower('111'), (err) => {
    assert.ok(err instanceof ZcsError);
    assert.match(err.message, /bad token/);
    assert.doesNotMatch(err.message, /secret-token/);
    return true;
  });
  transport.fetch = async () => json({}, 500);
  await assert.rejects(client.findMower('111'), /HTTP 500/);
});

test('missing credentials fail before any request', async (t) => {
  const calls = fakeCloud(t);
  await assert.rejects(createClient({ clientKey: '', appToken: '' }).findMower('1'), ZcsError);
  assert.equal(calls.length, 0);
});
