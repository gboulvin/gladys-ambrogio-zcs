// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration.
//
// Role of this file: wire the SDK to the mower devices (src/devices/). It holds
// NO hardware logic: all the control "work" lives in the device modules. This
// file only:
//   1. instantiates the SDK (connection, auth, reconnection: handled for you);
//   2. registers the event handlers BEFORE connect();
//   3. connects and publishes the discovered devices.
//
// Environment variables provided by the Gladys supervisor to the container:
//   - GLADYS_HOST_API_URL         (host API URL)
//   - GLADYS_INTEGRATION_TOKEN    (integration-scoped JWT)
//   - GLADYS_INTEGRATION_SELECTOR (integration identifier)
// The SDK reads them automatically: `new GladysIntegration()` is enough.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { hasCredentials, normalizeConfig } from './src/config.js';
import { buildDiscoveredDevices, createPoller, findImei, mower } from './src/devices/index.js';
import { COMMANDS, sendCommand } from './src/mowers.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';
import { clientFor } from './src/zcs.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
});

// --- Command: the user acts on a controllable feature ------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  const imei = findImei(gladys, config, device);
  if (!imei) {
    // Throw: the SDK sends a success:false acknowledgement to Gladys.
    throw new Error(`No command handler for ${device.external_id}`);
  }
  await mower.setValue(gladys, config, imei, feature, value);
});

// --- Polling: Gladys asks to refresh a device --------------------------------
// Gladys polls once a minute; the poller reads at the interval of the config.
const pollDevice = createPoller();
gladys.onPoll(async (device) => {
  if (!hasCredentials(config)) {
    logger.debug('onPoll skipped: no credentials');
    return;
  }
  if (!(await pollDevice(gladys, device, config))) {
    logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
  }
});

// --- Manifest actions: buttons in the Configuration screen -------------------
gladys.onAction('test_connection', async () => {
  if (!hasCredentials(config)) {
    return {
      en: 'Fill in the client key and the application token first.',
      fr: "Renseignez d'abord la clé client et le jeton d'application.",
      de: 'Trage zuerst Client-Key und Anwendungs-Token ein.',
      es: 'Indica primero la clave de cliente y el token de la aplicación.',
    };
  }
  let found = 0;
  for (const imei of config.mowers) {
    await clientFor(config).findMower(imei);
    found += 1;
  }
  return {
    en: `ZCS cloud OK: ${found} mower(s) reached.`,
    fr: `Cloud ZCS OK : ${found} tondeuse(s) jointe(s).`,
    de: `ZCS-Cloud OK: ${found} Mäher erreicht.`,
    es: `Nube ZCS OK: ${found} cortacésped(es) alcanzado(s).`,
  };
});

gladys.onAction('wake_up', async (fields) => {
  const imei = findImei(gladys, config, fields.device);
  if (!imei) {
    throw new Error('Unknown mower');
  }
  await sendCommand(gladys, config, imei, 'wake_up');
  return COMMANDS.wake_up.label;
});

// --- Scene actions (see src/scenes.js) ---------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}

// --- Dashboard widgets (see src/widgets.js) ----------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, config }),
    );
  }
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  // The IMEI list drives the devices: publishDiscoveredDevices is idempotent.
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  await reportStatus();
  refreshWidgets(gladys);
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
    await reportStatus();
    // Nudges sent while the socket was down were dropped: re-sync dashboards.
    refreshWidgets(gladys);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgeschlagen, prüfe die Logs der Integration.',
        es: 'La inicialización falló, revisa los registros de la integración.',
      })
      .catch(() => {});
  }
});

// Application-level status shown in the Configuration screen: the container
// can be RUNNING while the ZCS account is not configured yet.
async function reportStatus() {
  if (hasCredentials(config) && config.mowers.length > 0) {
    await gladys.setConnectionStatus(true);
    return;
  }
  await gladys.setConnectionStatus(false, {
    en: 'Fill in the client key, the application token and the mower IMEI.',
    fr: "Renseignez la clé client, le jeton d'application et l'IMEI de la tondeuse.",
    de: 'Trage Client-Key, Anwendungs-Token und IMEI des Mähers ein.',
    es: 'Indica la clave de cliente, el token de la aplicación y el IMEI del cortacésped.',
  });
}

// --- Graceful shutdown -------------------------------------------------------
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

// --- Startup -----------------------------------------------------------------
logger.info('Starting the Ambrogio (ZCS) integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
