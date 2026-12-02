// -----------------------------------------------------------------------------
// Device type: V-ZUG APPLIANCE (oven, dishwasher, washing machine, dryer...).
// One device per appliance, read through its local API (see src/vzug.js):
// running or standby, current program, time left.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const APPLIANCE_TYPE = 'appliance';

// Feature keys are forever: Gladys keys history and scenes on them.
export const FEATURE = {
  RUNNING: 'running',
  STATE: 'state',
  PROGRAM: 'program',
  REMAINING: 'remaining-time',
};

// Upper bound of the time left: a day.
const MAX_REMAINING_SECONDS = 24 * 3600;

/**
 * Discovery payload of an appliance. `platformId` is its MAC address.
 * @param {string} name display name only, never an identifier
 */
export function buildDevice(gladys, { platformId, name }) {
  const ids = gladys.externalIds(APPLIANCE_TYPE, platformId);
  return {
    name,
    external_id: ids.device,
    // Gladys polls once a minute at most; the config interval is applied by
    // skipping polls (see createPoller).
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      {
        name: 'Running',
        external_id: ids.feature(FEATURE.RUNNING),
        category: DEVICE_FEATURE_CATEGORIES.SWITCH,
        type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
        min: 0,
        max: 1,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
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
        name: 'Current program',
        external_id: ids.feature(FEATURE.PROGRAM),
        category: DEVICE_FEATURE_CATEGORIES.TEXT,
        type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
        min: 0,
        max: 0,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        name: 'Remaining time',
        external_id: ids.feature(FEATURE.REMAINING),
        category: DEVICE_FEATURE_CATEGORIES.DURATION,
        type: DEVICE_FEATURE_TYPES.DURATION.INTEGER,
        unit: DEVICE_FEATURE_UNITS.SECONDS,
        min: 0,
        max: MAX_REMAINING_SECONDS,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
    ],
  };
}

/**
 * The states to publish for a normalized status (see parseStatus).
 */
export function buildStates(gladys, platformId, status) {
  const ids = gladys.externalIds(APPLIANCE_TYPE, platformId);
  return [
    { device_feature_external_id: ids.feature(FEATURE.RUNNING), state: status.active ? 1 : 0 },
    { device_feature_external_id: ids.feature(FEATURE.STATE), text: status.state },
    { device_feature_external_id: ids.feature(FEATURE.PROGRAM), text: status.program },
    {
      device_feature_external_id: ids.feature(FEATURE.REMAINING),
      state: Math.min(status.remainingSeconds, MAX_REMAINING_SECONDS),
    },
  ];
}
