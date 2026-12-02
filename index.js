// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration.
//
// Role of this file: wire the SDK to the device catalog (src/devices/). It holds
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
import { normalizeConfig } from './src/config.js';
import {
  createPoller,
  discoverAppliances,
  listAppliances,
  pollAppliance,
} from './src/devices/index.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// Identify the configured appliances and publish them (idempotent upsert).
async function publishAppliances() {
  const devices = await discoverAppliances(gladys, config);
  await gladys.publishDiscoveredDevices(devices);
  refreshWidgets(gladys);
}

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await publishAppliances();
});

// The appliances are read-only: no onSetValue, no camera.

// --- Polling: Gladys asks to refresh a device --------------------------------
// Gladys polls the devices published with a `poll_frequency` once a minute;
// the poller reads them at the interval the user chose in the config.
const pollDevice = createPoller();
gladys.onPoll(async (device) => {
  if (!(await pollDevice(gladys, device, config))) {
    logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
  }
});

// --- Manifest actions: buttons in the Configuration screen -------------------
// `test_connection`: reach every configured address and say what answers.
gladys.onAction('test_connection', async () => {
  if (config.hostList.length === 0) {
    return {
      en: 'No address configured.',
      fr: 'Aucune adresse configurée.',
      de: 'Keine Adresse konfiguriert.',
      es: 'Ninguna dirección configurada.',
    };
  }
  await publishAppliances();
  const found = listAppliances().length;
  return {
    en: `${found} of ${config.hostList.length} appliance(s) answered.`,
    fr: `${found} appareil(s) sur ${config.hostList.length} ont répondu.`,
    de: `${found} von ${config.hostList.length} Gerät(en) haben geantwortet.`,
    es: `${found} de ${config.hostList.length} aparato(s) han respondido.`,
  };
});

// --- Scene actions: operations a scene author placed in a scene -------------
// Each action declared in the `scene_actions` field of the manifest is
// registered per key (SDK v0.14+, Gladys 5.1+). The handler receives the
// RESOLVED fields and returns the declared outputs (see src/scenes.js). Scene
// TRIGGERS need no handler: the devices fire them with publishSceneEvent (see
// src/devices/index.js).
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}

// --- Dashboard widgets -------------------------------------------------------
// Each widget declared in the `widgets` field of the manifest is registered
// per key (SDK v0.14+, Gladys 5.1+): Gladys pulls its content (ack awaited
// under 15 s) and relays the taps on its `button` actions (see src/widgets.js).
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
  await publishAppliances();
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await publishAppliances();
    // First read right away, so states are not empty until the next poll.
    await Promise.all(listAppliances().map((appliance) => pollAppliance(gladys, appliance)));
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgeschlagen, siehe Protokolle der Integration.',
        es: 'La inicialización falló, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

// --- Graceful shutdown -------------------------------------------------------
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

// --- Startup -----------------------------------------------------------------
logger.info('Starting the V-ZUG integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
