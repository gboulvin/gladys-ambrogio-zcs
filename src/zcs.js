// -----------------------------------------------------------------------------
// Client of the ZCS cloud (Telit deviceWise "TR50" HTTP API), the service the
// Ambrogio / Techline / Wiper "Connect" modules report to.
//
// Every request is a JSON POST. A session is opened with `api.authenticate`
// (the user's client key doubles as app id and thing key; the application
// token is given by the user), then each command carries the session id.
// Never log the token or the session id.
// -----------------------------------------------------------------------------

export const API_ENDPOINT = 'https://api-de.devicewise.com/api';

// Seconds the cloud waits for the mower to acknowledge a method.
const ACK_TIMEOUT_SECONDS = 30;
const REQUEST_TIMEOUT_MS = 60_000;

// Indirection so the tests replace the network without touching globals.
export const transport = {
  fetch: (...args) => globalThis.fetch(...args),
};

// Same idea for the waits between two attempts.
export const wait = {
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

export class ZcsError extends Error {}

function errorsOf(body) {
  const messages = body?.errorMessages ?? body?.data?.errorMessages ?? body?.auth?.errorMessages;
  return Array.isArray(messages) ? messages.join('; ') : '';
}

function succeeded(body, key) {
  return Boolean(body?.[key]?.success ?? body?.success);
}

/**
 * Create a client for one ZCS account.
 * @param {{ clientKey: string, appToken: string, endpoint?: string }} options
 */
export function createClient({ clientKey, appToken, endpoint = API_ENDPOINT }) {
  let sessionId = null;

  async function post(body) {
    const response = await transport.fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new ZcsError(`ZCS cloud answered HTTP ${response.status}`);
    }
    return response.json();
  }

  async function authenticate() {
    if (!clientKey || !appToken) {
      throw new ZcsError('Client key and application token are required');
    }
    const body = await post({
      auth: {
        command: 'api.authenticate',
        params: { appId: clientKey, appToken, thingKey: clientKey },
      },
    });
    sessionId = body?.auth?.params?.sessionId ?? null;
    if (!succeeded(body, 'auth') || !sessionId) {
      sessionId = null;
      throw new ZcsError(`ZCS authentication failed: ${errorsOf(body) || 'unknown error'}`);
    }
  }

  /**
   * Run one command and resolve its `params`.
   * An expired session is renewed once, transparently.
   */
  async function execute(command, params, renewed = false) {
    if (!sessionId) {
      await authenticate();
    }
    const data = { command };
    if (params !== undefined) {
      data.params = params;
    }
    const body = await post({ auth: { sessionId }, data });
    if (!succeeded(body, 'data')) {
      const message = errorsOf(body);
      if (!renewed && message.includes('Authentication session is invalid')) {
        sessionId = null;
        return execute(command, params, true);
      }
      throw new ZcsError(`ZCS command ${command} failed: ${message || 'unknown error'}`);
    }
    return body.data?.params ?? {};
  }

  return {
    /** Read one mower: connection, alarms (robot_state), attrs. */
    findMower: (imei) => execute('thing.find', { imei }),
    /** Wake a sleeping mower with the SMS the ZCS apps send. */
    wakeUp: (imei) => execute('sms.send', { coding: 'SEVEN_BIT', imei, message: 'UP' }),
    /** Ask the mower to run a method (work_now, charge_now...). */
    runMethod: (imei, method, params) =>
      execute('method.exec', {
        method,
        imei,
        ...(params ? { params } : {}),
        ackTimeout: ACK_TIMEOUT_SECONDS,
        singleton: true,
      }),
  };
}

// One client per account, so the session is reused across polls.
const clients = new Map();

/** The client of the configured account. */
export function clientFor(config) {
  const cacheKey = `${config.client_key}\n${config.app_token}`;
  if (!clients.has(cacheKey)) {
    clients.clear();
    clients.set(
      cacheKey,
      createClient({ clientKey: config.client_key, appToken: config.app_token }),
    );
  }
  return clients.get(cacheKey);
}
