// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a scene, declared in the
// manifest `scene_actions` and handled here by the same `key`.
// Scene TRIGGERS are fired by src/devices/index.js (pollAppliance).
//
// A scene action is never a condition: it returns outputs, and the scene
// author gates the following actions on them. Never fire a scene event as a
// consequence of an action: a scene bound to it would loop.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { findAppliance, pollAppliance } from './devices/index.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Read an appliance right now instead of waiting for the next poll.
  async refresh_appliance(gladys, { fields }) {
    logger.info(`Scene action refresh_appliance <- ${fields.device}`);
    const appliance = findAppliance(fields.device);
    const status = appliance ? await pollAppliance(gladys, appliance) : null;
    if (!status) {
      return { reachable: false, state: 'unknown', program: '', remaining_seconds: 0 };
    }
    return {
      reachable: true,
      state: status.state,
      program: status.program,
      remaining_seconds: status.remainingSeconds,
    };
  },
};
