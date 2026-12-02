// -----------------------------------------------------------------------------
// Client of the V-ZUG appliances' LOCAL HTTP API (the one the V-ZUG-Home app
// and the Home Assistant integration use on the home network): no account, no
// cloud, one GET per question on `http://<host>/ai?command=<name>`.
//
// The replies are parsed defensively: firmwares differ in the shape of their
// JSON, so a missing or odd field degrades to "unknown" instead of throwing.
// -----------------------------------------------------------------------------

const REQUEST_TIMEOUT_MS = 8000;
const MAC_PATTERN = /(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}/i;

/**
 * Ask an appliance one question of its local API.
 * @param {string} host host name or address, optionally `:port`
 * @param {string} command API command, e.g. `getDeviceStatus`
 * @returns {Promise<unknown>} the decoded JSON reply
 */
export async function vzugRequest(host, command) {
  const url = `http://${host}/ai?command=${encodeURIComponent(command)}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`${host} answered HTTP ${response.status} to ${command}`);
  }
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    // Some commands answer a bare string.
    return text.trim();
  }
}

/**
 * Turn a duration reply into seconds: a number of seconds, or `HH:MM:SS` /
 * `MM:SS`. Anything else is 0 (nothing running).
 * @param {unknown} value
 * @returns {number}
 */
export function parseDurationSeconds(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.round(value));
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d+$/.test(trimmed)) {
      return Number(trimmed);
    }
    if (/^\d+(:\d{1,2}){1,2}$/.test(trimmed)) {
      return trimmed.split(':').reduce((total, part) => total * 60 + Number(part), 0);
    }
  }
  return 0;
}

const isTrue = (value) => value === true || value === 1 || String(value).toLowerCase() === 'true';

/**
 * Normalize a `getDeviceStatus` reply.
 * @param {Record<string, unknown>} raw
 * @returns {{ name: string, active: boolean, state: 'running'|'standby', program: string, remainingSeconds: number }}
 */
export function parseStatus(raw) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const active = !isTrue(data.Inactive);
  const end =
    data.ProgramEnd && typeof data.ProgramEnd === 'object' ? data.ProgramEnd.End : undefined;
  return {
    name: typeof data.DeviceName === 'string' ? data.DeviceName.trim() : '',
    active,
    state: active ? 'running' : 'standby',
    program: active && typeof data.Program === 'string' ? data.Program.trim() : '',
    remainingSeconds: active ? parseDurationSeconds(end) : 0,
  };
}

/** Read the current status of an appliance. */
export async function getStatus(host) {
  return parseStatus(await vzugRequest(host, 'getDeviceStatus'));
}

/**
 * Read what identifies an appliance for good: its MAC address, the unique id
 * Gladys keys the device on (never the IP, which DHCP may change).
 * @returns {Promise<{ platformId: string }>}
 */
export async function getIdentity(host) {
  const reply = await vzugRequest(host, 'getMacAddress');
  const match = JSON.stringify(reply).match(MAC_PATTERN);
  if (!match) {
    throw new Error(`${host} did not report a MAC address`);
  }
  return { platformId: match[0].toLowerCase().replace(/[^0-9a-f]/g, '') };
}
