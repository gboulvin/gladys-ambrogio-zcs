// -----------------------------------------------------------------------------
// Device registry: the mowers listed in the config, and the dispatch helpers
// used by index.js, the scene actions and the widget.
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { mower } from './mower.js';
import { DEVICE_TYPE } from '../mowers.js';

export { mower };

/** Discovery payload: one device per configured IMEI. */
export function buildDiscoveredDevices(gladys, config) {
  return config.mowers.map((imei) => mower.buildDevice(gladys, imei));
}

/**
 * Find the IMEI of a device, from its external_id (or the device object Gladys
 * sends). Resolves `undefined` for a device this integration does not own.
 */
export function findImei(gladys, config, deviceOrExternalId) {
  const externalId =
    typeof deviceOrExternalId === 'string' ? deviceOrExternalId : deviceOrExternalId?.external_id;
  return config.mowers.find((imei) => gladys.externalIds(DEVICE_TYPE, imei).device === externalId);
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * Create the `onPoll` dispatcher: read the mower at the refresh interval the
 * user chose (`poll_frequency`, in seconds), skipping the polls in between.
 *
 * Resolves `true` when the device was read, `false` when the poll was skipped.
 * A read that throws is retried at the next poll.
 */
export function createPoller() {
  const lastReads = new Map();
  return async function pollDevice(gladys, device, config) {
    const imei = findImei(gladys, config, device);
    if (!imei) {
      return false;
    }
    const now = Date.now();
    const lastRead = lastReads.get(imei);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await mower.poll(gladys, config, imei);
    lastReads.set(imei, now);
    return true;
  };
}
