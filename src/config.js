// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of `gladys-assistant-integration.json`. The SDK fetches it
// (`gladys.getConfig()`) and notifies every change (`gladys.onConfigUpdated()`).
//
// This module provides the defaults and normalizes the received object, so the
// rest of the code never has to deal with `undefined`.
// -----------------------------------------------------------------------------

export const ZONES = ['es', 'pt'];

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // Bidding zone whose price is published: 'es' (Spain) or 'pt' (Portugal).
  zone: 'es',
  // Seconds between two reads. Gladys polls at most once a minute: slower
  // intervals are applied by skipping polls (see createPoller in
  // src/devices/index.js). A new price period starts every 15 or 60 minutes.
  poll_frequency: 60,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const poll = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    zone: ZONES.includes(raw.zone) ? raw.zone : DEFAULT_CONFIG.zone,
    // Forced to a number: config may arrive as strings from a form.
    poll_frequency: Number.isFinite(poll) ? poll : DEFAULT_CONFIG.poll_frequency,
  };
}
