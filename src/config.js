// -----------------------------------------------------------------------------
// Integration configuration.
//
// Filled in by the user in Gladys from the `config_schema` of the manifest. The
// SDK fetches it (`gladys.getConfig()`) and notifies every change
// (`gladys.onConfigUpdated()`). This module provides the defaults and
// normalizes the received object, so the rest of the code never meets
// `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  client_key: '',
  app_token: '',
  imeis: '',
  // Seconds between two reads of a mower. Gladys polls at most once a minute:
  // slower intervals are applied by skipping polls (see createPoller).
  poll_frequency: 300,
  // Derived from `imeis`, never stored by the user.
  mowers: [],
};

/**
 * Split the free-text IMEI list ("123, 456\n789") into unique, trimmed ids.
 * @param {unknown} raw text typed by the user
 */
export function parseImeis(raw) {
  const ids = String(raw ?? '')
    .split(/[\s,;]+/)
    .map((id) => id.trim())
    .filter(Boolean);
  return [...new Set(ids)];
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const pollFrequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    client_key: String(raw.client_key ?? '').trim(),
    app_token: String(raw.app_token ?? '').trim(),
    imeis: String(raw.imeis ?? ''),
    // Force the type: config may arrive as a string from a form.
    poll_frequency: Number.isFinite(pollFrequency) ? pollFrequency : DEFAULT_CONFIG.poll_frequency,
    mowers: parseImeis(raw.imeis),
  };
}

/** True when the credentials needed to reach the ZCS cloud are filled in. */
export function hasCredentials(config) {
  return Boolean(config.client_key && config.app_token);
}
