// -----------------------------------------------------------------------------
// Appliance registry: the appliances the user listed in the configuration,
// identified (MAC address) at discovery, then read on every poll.
//
// The device external_id comes from the MAC address; the host (IP) is only how
// we reach it and may change, so the registry is rebuilt on every discovery.
// -----------------------------------------------------------------------------

import {
  DEVICE_POLL_FREQUENCIES,
  DEVICE_TRANSPORTS,
  createLogger,
} from '@gladysassistant/integration-sdk';
import { getIdentity, getStatus } from '../vzug.js';
import { APPLIANCE_TYPE, buildDevice, buildStates } from './appliance.js';

const logger = createLogger({ name: 'appliances' });

// Scene trigger keys, as declared in the manifest `scene_triggers`. Keys are
// forever: scenes store them.
export const PROGRAM_STARTED_TRIGGER = 'program_started';
export const PROGRAM_FINISHED_TRIGGER = 'program_finished';
export const APPLIANCE_UNREACHABLE_TRIGGER = 'appliance_unreachable';
export const SCENE_TRIGGER_KEYS = [
  PROGRAM_STARTED_TRIGGER,
  PROGRAM_FINISHED_TRIGGER,
  APPLIANCE_UNREACHABLE_TRIGGER,
];

const HEARTBEAT_MS = 30 * 60 * 1000;

/**
 * Known appliances, keyed by device external_id.
 * `last` is the last status read (null until the first one), `reachable` the
 * outcome of the last read (null until the first one).
 * @type {Map<string, { host: string, platformId: string, name: string, externalId: string, last: object|null, reachable: boolean|null }>}
 */
const appliances = new Map();

/** Forget every appliance (tests). */
export function resetAppliances() {
  appliances.clear();
}

/** The appliances known right now. */
export function listAppliances() {
  return [...appliances.values()];
}

/** The appliance behind a Gladys device (or an external_id), if any. */
export function findAppliance(deviceOrId) {
  const externalId = typeof deviceOrId === 'string' ? deviceOrId : deviceOrId?.external_id;
  return appliances.get(externalId);
}

/**
 * Identify every configured appliance and build the discovery payload.
 * An unreachable appliance is skipped (and logged): without its MAC address it
 * cannot get a stable external_id. Resolves the devices found.
 */
export async function discoverAppliances(gladys, config) {
  const results = await Promise.allSettled(
    config.hostList.map(async (host) => {
      const { platformId } = await getIdentity(host);
      const status = await getStatus(host).catch(() => null);
      return { host, platformId, name: status?.name || `V-ZUG ${host}`, status };
    }),
  );
  const devices = [];
  const seen = new Set();
  results.forEach((result, index) => {
    if (result.status === 'rejected') {
      logger.warn(`Appliance ${config.hostList[index]} skipped: ${result.reason.message}`);
      return;
    }
    const { host, platformId, name, status } = result.value;
    const device = buildDevice(gladys, { platformId, name });
    seen.add(device.external_id);
    const previous = appliances.get(device.external_id);
    appliances.set(device.external_id, {
      host,
      platformId,
      name,
      externalId: device.external_id,
      last: status ?? previous?.last ?? null,
      // Left unset on a first discovery: the first poll publishes the transport.
      reachable: previous?.reachable ?? null,
    });
    devices.push(device);
  });
  // An appliance removed from the config stops being polled.
  for (const externalId of [...appliances.keys()]) {
    if (!seen.has(externalId)) {
      appliances.delete(externalId);
    }
  }
  return devices;
}

/**
 * Read an appliance now, publish its states and fire the scene triggers for
 * what changed since the previous read.
 * Resolves the status read, or `null` when the appliance did not answer.
 */
export async function pollAppliance(gladys, appliance) {
  let status;
  try {
    status = await getStatus(appliance.host);
  } catch (err) {
    logger.warn(`Appliance ${appliance.name} unreachable: ${err.message}`);
    const wasReachable = appliance.reachable;
    appliance.reachable = false;
    if (wasReachable !== false) {
      await gladys.publishTransports([
        { external_id: appliance.externalId, transport: DEVICE_TRANSPORTS.UNREACHABLE },
      ]);
    }
    // One event per outage: a first read that fails (null) is not a change.
    if (wasReachable === true) {
      await fireTrigger(gladys, APPLIANCE_UNREACHABLE_TRIGGER, appliance, appliance.last);
    }
    return null;
  }

  const previous = appliance.last;
  const wasReachable = appliance.reachable;
  appliance.last = status;
  appliance.reachable = true;
  // The device name follows the one set on the appliance, display only.
  if (status.name) {
    appliance.name = status.name;
  }

  await gladys.publishChangedStates(buildStates(gladys, appliance.platformId, status), {
    heartbeat: HEARTBEAT_MS,
  });
  if (wasReachable !== true) {
    await gladys.publishTransports([
      { external_id: appliance.externalId, transport: DEVICE_TRANSPORTS.LOCAL },
    ]);
  }

  // Events on the TRANSITION only, and never on the very first read: starting
  // the integration while a program runs is not a new start.
  if (previous) {
    if (!previous.active && status.active) {
      await fireTrigger(gladys, PROGRAM_STARTED_TRIGGER, appliance, status);
    } else if (previous.active && !status.active) {
      await fireTrigger(gladys, PROGRAM_FINISHED_TRIGGER, appliance, previous);
    }
  }
  return status;
}

// `data` keys must be declared in the trigger's `fields` or `variables`.
async function fireTrigger(gladys, key, appliance, status) {
  try {
    await gladys.publishSceneEvent(key, {
      device: appliance.externalId,
      device_name: appliance.name,
      program: status?.program ?? '',
    });
  } catch (err) {
    logger.error(`Scene event ${key} failed`, err);
  }
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * Create the `onPoll` dispatcher: read the appliance at the interval the user
 * chose (`poll_frequency`, seconds), skipping the polls in between.
 * Resolves `true` when the appliance was read, `false` when skipped.
 */
export function createPoller() {
  const lastReads = new Map();
  return async function pollDevice(gladys, device, config) {
    const appliance = findAppliance(device);
    if (!appliance) {
      return false;
    }
    const now = Date.now();
    const lastRead = lastReads.get(appliance.externalId);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    lastReads.set(appliance.externalId, now);
    await pollAppliance(gladys, appliance);
    return true;
  };
}

export { APPLIANCE_TYPE };
