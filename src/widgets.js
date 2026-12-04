// -----------------------------------------------------------------------------
// Dashboard widget: the state of a mower, with shortcuts to command it.
//
// The content is DECLARATIVE (`value`, `status`, `button`...): the core renders
// it with its own theme and translations. The live tile follows the published
// states by itself; the computed rows come from the last reading.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { findImei } from './devices/index.js';
import { hasCredentials } from './config.js';
import { COMMANDS, DEVICE_TYPE, FEATURE, lastReading, sendCommand, stateOf } from './mowers.js';

const logger = createLogger({ name: 'widgets' });

// Widget key, as declared in the manifest `widgets` field.
export const MOWER_STATUS_WIDGET = 'mower_status';

// Keys of the `button` actions of the content (a subset of COMMANDS).
const BUTTON_COMMANDS = ['work_now', 'charge_now'];

const text = (en, fr, de, es) => ({ en, fr, de, es });

function stateColor(key) {
  if (key === 'fail' || key === 'hot_temperature' || key === 'nosignal') {
    return WIDGET_COLORS.DANGER;
  }
  if (key === 'pause' || key === 'expired') {
    return WIDGET_COLORS.WARNING;
  }
  return stateOf(key).working ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.INFO;
}

// The widget shows the mower chosen in its settings, else the first one.
function targetImei(gladys, config, settings) {
  return (settings?.device && findImei(gladys, config, settings.device)) || config.mowers[0];
}

export const WIDGETS = {
  [MOWER_STATUS_WIDGET]: {
    async get(gladys, { settings, config }) {
      logger.debug(`onWidgetGet <- ${MOWER_STATUS_WIDGET}`);
      if (!hasCredentials(config) || config.mowers.length === 0) {
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'text',
              text: text(
                'Fill in your ZCS client key, token and mower IMEI in the configuration.',
                'Renseignez la clé client ZCS, le jeton et l’IMEI de la tondeuse dans la configuration.',
                'Trage Client-Key, Token und IMEI des Mähers in der Konfiguration ein.',
                'Indica la clave de cliente ZCS, el token y el IMEI del cortacésped en la configuración.',
              ),
            },
          ],
        };
      }
      const imei = targetImei(gladys, config, settings);
      const ids = gladys.externalIds(DEVICE_TYPE, imei);
      const reading = lastReading(imei);
      const components = [
        // LIVE tile: follows the published states, no TTL involved.
        {
          type: 'value',
          label: text('Mowing', 'Tonte', 'Mähen', 'Corte'),
          icon: 'scissors',
          device_feature: ids.feature(FEATURE.MOWING),
        },
      ];
      if (reading) {
        const items = [
          {
            label: text('State', 'État', 'Status', 'Estado'),
            icon: 'activity',
            value: stateOf(reading.state).label,
            color: stateColor(reading.state),
          },
          {
            label: text('Connection', 'Connexion', 'Verbindung', 'Conexión'),
            icon: 'wifi',
            value: reading.connected
              ? text('Online', 'En ligne', 'Online', 'En línea')
              : text(
                  'Asleep or offline',
                  'En veille ou hors ligne',
                  'Schläft oder offline',
                  'En reposo o sin conexión',
                ),
            color: reading.connected ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
          },
        ];
        if (reading.errorCode > 0) {
          items.push({
            label: text('Error code', 'Code erreur', 'Fehlercode', 'Código de error'),
            icon: 'alert-triangle',
            value: String(reading.errorCode),
            color: WIDGET_COLORS.DANGER,
          });
        }
        if (reading.latitude !== null) {
          items.push({
            label: text('Position', 'Position', 'Position', 'Posición'),
            icon: 'map-pin',
            value: `${reading.latitude.toFixed(5)}, ${reading.longitude.toFixed(5)}`,
            color: WIDGET_COLORS.NEUTRAL,
          });
        }
        components.push({ type: 'status', items });
      } else {
        components.push({
          type: 'text',
          text: text(
            'Waiting for the first reading...',
            'En attente de la première lecture...',
            'Warte auf die erste Messung...',
            'Esperando la primera lectura...',
          ),
          variant: 'caption',
        });
      }
      // `params` are declared HERE and sent back as-is: the handler never
      // receives user input (a dashboard can hang on a public wall).
      for (const command of BUTTON_COMMANDS) {
        components.push({
          type: 'button',
          label: COMMANDS[command].label,
          icon: command === 'work_now' ? 'play' : 'home',
          style: command === 'work_now' ? 'primary' : 'secondary',
          action: { key: command, params: { device: ids.device } },
        });
      }
      return { ttl_seconds: 120, components };
    },

    async action(gladys, { actionKey, params, config }) {
      logger.info(`onWidgetAction <- ${MOWER_STATUS_WIDGET}.${actionKey}`);
      if (!BUTTON_COMMANDS.includes(actionKey)) {
        // Throwing acks the action as failed: the message reaches the user.
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      const imei = findImei(gladys, config, params.device);
      if (!imei) {
        throw new Error(`Unknown mower: ${params.device}`);
      }
      await sendCommand(gladys, config, imei, actionKey);
      return text(
        'Command sent to the mower.',
        'Commande envoyée à la tondeuse.',
        'Befehl an den Mäher gesendet.',
        'Comando enviado al cortacésped.',
      );
    },
  },
};

/**
 * Freshness nudge: ask the core to re-pull every widget now instead of waiting
 * for the content TTL (nudges are fire-and-forget, dropped while disconnected).
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
