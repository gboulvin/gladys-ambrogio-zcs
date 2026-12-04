// -----------------------------------------------------------------------------
// Scene actions, declared in the manifest `scene_actions` field and registered
// by index.js with `gladys.onSceneAction(key, ...)`.
//
// Scene TRIGGERS are the other direction: they are fired from src/mowers.js
// when a poll sees a change. Never fire a trigger as a consequence of an
// action received here: a scene bound to it would loop.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { findImei } from './devices/index.js';
import { hasCredentials } from './config.js';
import { COMMANDS, refreshMower, sendCommand } from './mowers.js';

const logger = createLogger({ name: 'scenes' });

function resolveMower(gladys, config, externalId) {
  if (!hasCredentials(config)) {
    throw new Error('Client key and application token are not configured');
  }
  const imei = findImei(gladys, config, externalId);
  if (!imei) {
    throw new Error(`Unknown mower: ${externalId}`);
  }
  return imei;
}

export const SCENE_ACTIONS = {
  // Throwing fails THIS action only: the scene logs it and goes on.
  async send_command(gladys, { fields, config }) {
    logger.info(`Scene action send_command <- ${fields.command}`);
    if (!COMMANDS[fields.command]) {
      throw new Error(`Unknown mower command: ${fields.command}`);
    }
    const imei = resolveMower(gladys, config, fields.device);
    await sendCommand(gladys, config, imei, fields.command);
    return { sent: true };
  },

  async refresh_mower(gladys, { fields, config }) {
    logger.info('Scene action refresh_mower');
    const imei = resolveMower(gladys, config, fields.device);
    const reading = await refreshMower(gladys, config, imei);
    return {
      state: reading.state,
      error_code: reading.errorCode,
      connected: reading.connected,
    };
  },
};
