// -----------------------------------------------------------------------------
// Device type: ROBOTIC MOWER (one device per IMEI listed in the config).
//
// The IMEI is the id the ZCS cloud gives the Connect module of the mower: it
// never changes, so it is the platform id of the external ids.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { DEVICE_TYPE, FEATURE, refreshMower, sendCommand } from '../mowers.js';

export const mower = {
  key: DEVICE_TYPE,

  buildDevice(gladys, imei) {
    const ids = gladys.externalIds(DEVICE_TYPE, imei);
    return {
      name: `Ambrogio ${imei}`,
      external_id: ids.device,
      // Gladys polls once a minute at most; the user's refresh interval is
      // applied by the poll dispatcher (createPoller in ./index.js).
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        {
          // 1 = the mower works (or is on its way), 0 = it rests. Writing 1
          // starts mowing, writing 0 sends it back to the station.
          name: 'Mowing',
          external_id: ids.feature(FEATURE.MOWING),
          category: DEVICE_FEATURE_CATEGORIES.SWITCH,
          type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
          min: 0,
          max: 1,
          read_only: false,
          has_feedback: true,
          keep_history: true,
        },
        {
          // Key of the robot state (see STATES in src/mowers.js).
          name: 'State',
          external_id: ids.feature(FEATURE.STATE),
          category: DEVICE_FEATURE_CATEGORIES.TEXT,
          type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
          min: 0,
          max: 0,
          read_only: true,
          has_feedback: false,
          keep_history: true,
        },
        {
          // Error code reported by the mower, "0" when none.
          name: 'Error code',
          external_id: ids.feature(FEATURE.ERROR),
          category: DEVICE_FEATURE_CATEGORIES.TEXT,
          type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
          min: 0,
          max: 0,
          read_only: true,
          has_feedback: false,
          keep_history: true,
        },
      ],
    };
  },

  poll: (gladys, config, imei) => refreshMower(gladys, config, imei),

  async setValue(gladys, config, imei, feature, value) {
    const ids = gladys.externalIds(DEVICE_TYPE, imei);
    if (feature.external_id !== ids.feature(FEATURE.MOWING)) {
      throw new Error(`Feature ${feature.external_id} is read-only`);
    }
    await sendCommand(gladys, config, imei, value ? 'work_now' : 'charge_now');
  },
};
