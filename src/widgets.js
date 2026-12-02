// -----------------------------------------------------------------------------
// Dashboard widget: the state of every V-ZUG appliance at a glance, with a
// button to read them all now. The content is declarative (no HTML): the core
// renders it with its own theme and translations.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { listAppliances, pollAppliance } from './devices/index.js';

const logger = createLogger({ name: 'widgets' });

// Widget key, as declared in the manifest `widgets` field.
export const APPLIANCES_WIDGET = 'appliances_status';

const ACTIONS = { REFRESH: 'refresh' };

const STANDBY = { en: 'Standby', fr: 'Veille', de: 'Standby', es: 'En espera' };
const UNREACHABLE = {
  en: 'Unreachable',
  fr: 'Injoignable',
  de: 'Nicht erreichbar',
  es: 'Inaccesible',
};

function formatRemaining(seconds) {
  const minutes = Math.ceil(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours} h ${String(minutes % 60).padStart(2, '0')}` : `${minutes} min`;
}

// One row per appliance, from the last read (the poll keeps it fresh).
function statusItem(appliance) {
  const base = { label: appliance.name.slice(0, 40), icon: 'activity' };
  if (appliance.reachable === false) {
    return { ...base, value: UNREACHABLE, color: WIDGET_COLORS.DANGER };
  }
  const status = appliance.last;
  if (!status) {
    return { ...base, value: '…', color: WIDGET_COLORS.NEUTRAL };
  }
  if (!status.active) {
    return { ...base, value: STANDBY, color: WIDGET_COLORS.NEUTRAL };
  }
  const parts = [
    status.program,
    status.remainingSeconds > 0 && formatRemaining(status.remainingSeconds),
  ];
  return {
    ...base,
    value: parts.filter(Boolean).join(' · ').slice(0, 60) || 'ON',
    color: WIDGET_COLORS.SUCCESS,
  };
}

export const WIDGETS = {
  [APPLIANCES_WIDGET]: {
    async get() {
      logger.debug(`onWidgetGet <- ${APPLIANCES_WIDGET}`);
      const appliances = listAppliances().slice(0, 10);
      const components = [];
      if (appliances.length === 0) {
        components.push({
          type: 'text',
          text: {
            en: 'No appliance yet: add the addresses in the configuration.',
            fr: 'Aucun appareil : ajoutez les adresses dans la configuration.',
            de: 'Noch kein Gerät: Adressen in der Konfiguration eintragen.',
            es: 'Ningún aparato: añada las direcciones en la configuración.',
          },
        });
      } else {
        components.push({ type: 'status', items: appliances.map(statusItem) });
        components.push({
          type: 'button',
          label: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
          icon: 'refresh-cw',
          style: 'secondary',
          action: { key: ACTIONS.REFRESH },
        });
      }
      return { ttl_seconds: 60, components };
    },

    async action(gladys, { actionKey }) {
      logger.info(`onWidgetAction <- ${APPLIANCES_WIDGET}.${actionKey}`);
      if (actionKey !== ACTIONS.REFRESH) {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      await Promise.all(listAppliances().map((appliance) => pollAppliance(gladys, appliance)));
      return {
        en: 'Appliances refreshed.',
        fr: 'Appareils actualisés.',
        de: 'Geräte aktualisiert.',
        es: 'Aparatos actualizados.',
      };
    },
  },
};

/**
 * Freshness nudge: ask the core to re-pull every widget now instead of waiting
 * for the content TTL (after a discovery, a config change, a connection).
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
