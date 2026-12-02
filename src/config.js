// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the `config_schema` of
// the manifest. This module provides the defaults and normalizes the received
// object, so the rest of the code never has to deal with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest (`hosts` has none: the user must fill it in).
export const DEFAULT_CONFIG = {
  hosts: '',
  // Seconds between two reads of an appliance. Gladys polls at most once a
  // minute: slower intervals are applied by skipping polls (see createPoller).
  poll_frequency: 300,
};

// A host name or an IPv4 address, with an optional port. Anything else
// (a URL, a path, a query) is refused: the value ends up in an HTTP request.
const HOST_PATTERN = /^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:\d{1,5})?$/;

/**
 * Split the `hosts` text field (commas, semicolons, spaces or new lines) into
 * a de-duplicated list of valid hosts. `http://` prefixes are tolerated.
 * @param {unknown} value
 * @returns {string[]}
 */
export function parseHosts(value) {
  const hosts = String(value ?? '')
    .split(/[\s,;]+/)
    .map((host) => host.replace(/^http:\/\//i, '').replace(/\/+$/, ''))
    .filter((host) => HOST_PATTERN.test(host));
  return [...new Set(hosts)];
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const pollFrequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    hosts: String(raw.hosts ?? DEFAULT_CONFIG.hosts),
    hostList: parseHosts(raw.hosts),
    // Forced to a number: config may arrive as strings from a form.
    poll_frequency: Number.isFinite(pollFrequency) ? pollFrequency : DEFAULT_CONFIG.poll_frequency,
  };
}
