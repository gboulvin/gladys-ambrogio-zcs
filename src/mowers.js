// -----------------------------------------------------------------------------
// Mower domain: states, commands, parsing of the cloud answer, last known
// reading, scene events. No Gladys wiring here (see src/devices/mower.js).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { ZcsError, clientFor, wait } from './zcs.js';

const logger = createLogger({ name: 'mowers' });

export const DEVICE_TYPE = 'mower';

// Scene trigger keys, as declared in the manifest `scene_triggers` field.
export const STATE_CHANGED_TRIGGER = 'mower_state_changed';
export const ERROR_TRIGGER = 'mower_error';
export const OFFLINE_TRIGGER = 'mower_offline';

const text = (en, fr, de, es) => ({ en, fr, de, es });

// The robot state is an index in this list (the cloud sends `robot_state.state`
// as a number): never reorder it. `working` states are those where the blade
// may spin or the mower is on its way.
export const STATES = [
  { key: 'unknown', working: false, label: text('Unknown', 'Inconnu', 'Unbekannt', 'Desconocido') },
  { key: 'charge', working: false, label: text('Charging', 'En charge', 'Lädt', 'Cargando') },
  { key: 'work', working: true, label: text('Mowing', 'Tonte en cours', 'Mäht', 'Cortando') },
  { key: 'pause', working: false, label: text('Paused', 'En pause', 'Pausiert', 'En pausa') },
  { key: 'fail', working: false, label: text('Error', 'Erreur', 'Fehler', 'Error') },
  {
    key: 'nosignal',
    working: false,
    label: text('No signal', 'Pas de signal', 'Kein Signal', 'Sin señal'),
  },
  {
    key: 'gotostation',
    working: true,
    label: text(
      'Returning to the station',
      'Retour à la station',
      'Fährt zur Station',
      'Volviendo a la estación',
    ),
  },
  {
    key: 'gotoarea',
    working: true,
    label: text(
      'Going to the mowing area',
      'Rejoint la zone de tonte',
      'Fährt zur Mähfläche',
      'Yendo a la zona de corte',
    ),
  },
  {
    key: 'bordercut',
    working: true,
    label: text('Cutting the border', 'Tonte de la bordure', 'Mäht den Rand', 'Cortando el borde'),
  },
  {
    key: 'expired',
    working: false,
    label: text('Plan expired', 'Abonnement expiré', 'Abo abgelaufen', 'Plan caducado'),
  },
  {
    key: 'renewed',
    working: false,
    label: text('Plan renewed', 'Abonnement renouvelé', 'Abo verlängert', 'Plan renovado'),
  },
  {
    key: 'work_standby',
    working: true,
    label: text('Mowing (standby)', 'Tonte (veille)', 'Mäht (Standby)', 'Cortando (espera)'),
  },
  {
    key: 'hot_temperature',
    working: false,
    label: text('Too hot', 'Trop chaud', 'Zu heiß', 'Demasiado calor'),
  },
  {
    key: 'mapping_started',
    working: false,
    label: text(
      'Mapping started',
      'Cartographie démarrée',
      'Kartierung gestartet',
      'Mapeo iniciado',
    ),
  },
  {
    key: 'mapping_ended',
    working: false,
    label: text('Mapping ended', 'Cartographie terminée', 'Kartierung beendet', 'Mapeo terminado'),
  },
  { key: 'migrated', working: false, label: text('Migrated', 'Migré', 'Migriert', 'Migrado') },
];

// Commands a user can send. `method` is the name the mower understands;
// `wake_up` is an SMS, not a method.
export const COMMANDS = {
  work_now: {
    method: 'work_now',
    label: text('Mow now', 'Tondre maintenant', 'Jetzt mähen', 'Cortar ahora'),
  },
  charge_now: {
    method: 'charge_now',
    label: text(
      'Back to the station',
      'Retour à la station',
      'Zurück zur Station',
      'Volver a la estación',
    ),
  },
  border_cut: {
    method: 'border_cut',
    label: text('Cut the border', 'Tondre la bordure', 'Rand mähen', 'Cortar el borde'),
  },
  wake_up: {
    method: null,
    label: text(
      'Wake up the mower',
      'Réveiller la tondeuse',
      'Mäher aufwecken',
      'Despertar el cortacésped',
    ),
  },
};

// A sleeping mower needs a few minutes to answer after the wake-up SMS.
const WAKE_ATTEMPTS = 12;
const WAKE_DELAY_MS = 10_000;

/**
 * Turn the answer of `thing.find` into a flat reading.
 * Parsed defensively: the cloud omits what the mower never reported.
 */
export function parseMower(imei, thing = {}) {
  const robotState = thing.alarms?.robot_state ?? {};
  const index = Number(robotState.state);
  const state = STATES[Number.isInteger(index) && index >= 0 ? index : 0] ?? STATES[0];
  const errorCode = Number(robotState.msg);
  const latitude = Number(robotState.lat);
  const longitude = Number(robotState.lng);
  const hasPosition =
    Number.isFinite(latitude) && Number.isFinite(longitude) && (latitude !== 0 || longitude !== 0);
  return {
    imei,
    state: state.key,
    working: state.working,
    errorCode: Number.isFinite(errorCode) && errorCode > 0 ? errorCode : 0,
    connected: Boolean(thing.connected),
    lastCommunication: thing.lastCommunication ?? null,
    latitude: hasPosition ? latitude : null,
    longitude: hasPosition ? longitude : null,
    serial: thing.attrs?.robot_serial?.value ?? null,
  };
}

export const stateOf = (key) => STATES.find((entry) => entry.key === key) ?? STATES[0];

// Last reading of each mower: read by the widget, compared by the triggers.
const readings = new Map();

export const lastReading = (imei) => readings.get(imei);

export function forgetReadings() {
  readings.clear();
}

/** Feature keys, shared by discovery and publication. */
export const FEATURE = { MOWING: 'mowing', STATE: 'state', ERROR: 'error' };

async function publishReading(gladys, reading) {
  const ids = gladys.externalIds(DEVICE_TYPE, reading.imei);
  await gladys.publishStates([
    { device_feature_external_id: ids.feature(FEATURE.MOWING), state: reading.working ? 1 : 0 },
    { device_feature_external_id: ids.feature(FEATURE.STATE), text: reading.state },
    { device_feature_external_id: ids.feature(FEATURE.ERROR), text: String(reading.errorCode) },
  ]);
}

// A trigger that fails to publish must not break the poll: the states are
// already published, and the next change fires again.
async function fire(gladys, key, data) {
  try {
    await gladys.publishSceneEvent(key, data);
  } catch (err) {
    logger.error(`Could not fire ${key}`, err);
  }
}

async function fireTriggers(gladys, previous, reading) {
  // The first reading after a start is a baseline, not a change.
  if (!previous) {
    return;
  }
  const device = gladys.externalIds(DEVICE_TYPE, reading.imei).device;
  if (previous.state !== reading.state) {
    await fire(gladys, STATE_CHANGED_TRIGGER, {
      device,
      state: reading.state,
      previous_state: previous.state,
      error_code: reading.errorCode,
    });
  }
  if (reading.errorCode > 0 && reading.errorCode !== previous.errorCode) {
    await fire(gladys, ERROR_TRIGGER, {
      device,
      error_code: reading.errorCode,
      state: reading.state,
    });
  }
  if (previous.connected && !reading.connected) {
    await fire(gladys, OFFLINE_TRIGGER, {
      device,
      last_communication: reading.lastCommunication ?? '',
    });
  }
}

/**
 * Read a mower from the cloud, publish its states, fire the triggers.
 * Resolves the reading.
 */
export async function refreshMower(gladys, config, imei) {
  const thing = await clientFor(config).findMower(imei);
  const reading = parseMower(imei, thing);
  const previous = readings.get(imei);
  readings.set(imei, reading);
  await publishReading(gladys, reading);
  await fireTriggers(gladys, previous, reading);
  return reading;
}

// Wake a sleeping mower and wait until it answers.
async function wakeAndWait(client, imei) {
  await client.wakeUp(imei);
  for (let attempt = 0; attempt < WAKE_ATTEMPTS; attempt += 1) {
    await wait.sleep(WAKE_DELAY_MS);
    if ((await client.findMower(imei)).connected) {
      return;
    }
  }
  throw new ZcsError('The mower did not answer to the wake-up');
}

/**
 * Send a command (key of COMMANDS) to a mower. A mower that is not connected
 * is woken up first. Resolves once the cloud accepted it.
 */
export async function sendCommand(gladys, config, imei, command) {
  const definition = COMMANDS[command];
  if (!definition) {
    throw new Error(`Unknown mower command: ${command}`);
  }
  const client = clientFor(config);
  if (command === 'wake_up') {
    await client.wakeUp(imei);
    return;
  }
  if (!(await client.findMower(imei)).connected) {
    await wakeAndWait(client, imei);
  }
  await client.runMethod(imei, definition.method);
  // Best effort: the new state may not be visible yet, the next poll catches up.
  await refreshMower(gladys, config, imei).catch((err) =>
    logger.warn(`Refresh after ${command} failed: ${err.message}`),
  );
}
