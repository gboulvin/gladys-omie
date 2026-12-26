// -----------------------------------------------------------------------------
// Dashboard widgets (SDK v0.14+, Gladys 5.1+), declared in the manifest
// `widgets` and registered by index.js (`onWidgetGet` / `onWidgetAction`).
// The content is declarative: the core renders it with its own theme.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, featureExternalId } from './devices/omiePrices.js';
import { loadPrices, summarize } from './prices.js';

const logger = createLogger({ name: 'widgets' });

// Widget key, as declared in the manifest `widgets` field.
export const PRICES_WIDGET = 'omie_prices';
const ACTIONS = { REFRESH: 'refresh' };

const LEVELS = {
  lowest: {
    color: WIDGET_COLORS.SUCCESS,
    value: {
      en: 'Cheapest of the day',
      fr: 'Le moins cher du jour',
      de: 'Günstigster des Tages',
      es: 'El más barato del día',
    },
  },
  below_average: {
    color: WIDGET_COLORS.INFO,
    value: {
      en: 'Below average',
      fr: 'Sous la moyenne',
      de: 'Unter dem Durchschnitt',
      es: 'Por debajo de la media',
    },
  },
  above_average: {
    color: WIDGET_COLORS.WARNING,
    value: {
      en: 'Above average',
      fr: 'Au-dessus de la moyenne',
      de: 'Über dem Durchschnitt',
      es: 'Por encima de la media',
    },
  },
  highest: {
    color: WIDGET_COLORS.DANGER,
    value: {
      en: 'Most expensive of the day',
      fr: 'Le plus cher du jour',
      de: 'Teuerster des Tages',
      es: 'El más caro del día',
    },
  },
};

// Built once: each Intl.DateTimeFormat holds native memory the GC does not see.
const TIME_FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Madrid',
  hour: '2-digit',
  minute: '2-digit',
});

const time = (ms) => TIME_FORMAT.format(new Date(ms));

const refreshButton = {
  type: 'button',
  label: {
    en: 'Refresh prices',
    fr: 'Actualiser les prix',
    de: 'Preise aktualisieren',
    es: 'Actualizar precios',
  },
  icon: 'refresh-cw',
  style: 'secondary',
  action: { key: ACTIONS.REFRESH },
};

export const WIDGETS = {
  [PRICES_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${PRICES_WIDGET}`);
      let summary;
      try {
        summary = summarize(await loadPrices(), config.zone);
      } catch (err) {
        logger.error('Widget: prices unavailable', err);
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'status',
              items: [
                {
                  label: { en: 'OMIE', fr: 'OMIE', de: 'OMIE', es: 'OMIE' },
                  icon: 'alert-triangle',
                  value: {
                    en: 'Prices unavailable',
                    fr: 'Prix indisponibles',
                    de: 'Preise nicht verfügbar',
                    es: 'Precios no disponibles',
                  },
                  color: WIDGET_COLORS.DANGER,
                },
              ],
            },
            refreshButton,
          ],
        };
      }
      const level = LEVELS[summary.level];
      const tomorrow = summary.tomorrow
        ? {
            value: `${summary.tomorrow.min} – ${summary.tomorrow.max} €/kWh`,
            color: WIDGET_COLORS.NEUTRAL,
          }
        : {
            value: {
              en: 'Not published yet',
              fr: 'Pas encore publiés',
              de: 'Noch nicht veröffentlicht',
              es: 'Aún no publicados',
            },
            color: WIDGET_COLORS.NEUTRAL,
          };
      return {
        ttl_seconds: 300,
        components: [
          // Live tile: follows the published state of the device.
          {
            type: 'value',
            label: {
              en: 'Current price',
              fr: 'Prix actuel',
              de: 'Aktueller Preis',
              es: 'Precio actual',
            },
            icon: 'zap',
            device_feature: featureExternalId(gladys, FEATURE.CURRENT),
          },
          {
            type: 'status',
            items: [
              {
                label: { en: 'Level', fr: 'Niveau', de: 'Stufe', es: 'Nivel' },
                icon: 'trending-up',
                ...level,
              },
              {
                label: {
                  en: 'Cheapest period today',
                  fr: 'Période la moins chère',
                  de: 'Günstigste Phase heute',
                  es: 'Periodo más barato hoy',
                },
                icon: 'arrow-down',
                value: `${time(summary.today.minAt)} · ${summary.today.min} €/kWh`,
                color: WIDGET_COLORS.SUCCESS,
              },
              {
                label: {
                  en: 'Dearest period today',
                  fr: 'Période la plus chère',
                  de: 'Teuerste Phase heute',
                  es: 'Periodo más caro hoy',
                },
                icon: 'arrow-up',
                value: `${time(summary.today.maxAt)} · ${summary.today.max} €/kWh`,
                color: WIDGET_COLORS.DANGER,
              },
              {
                label: { en: 'Tomorrow', fr: 'Demain', de: 'Morgen', es: 'Mañana' },
                icon: 'calendar',
                ...tomorrow,
              },
            ],
          },
          {
            type: 'chart',
            title: { en: 'Prices', fr: 'Prix', de: 'Preise', es: 'Precios' },
            unit: '€/kWh',
            now_marker: true,
            series: [{ name: 'OMIE', points: summary.series.slice(0, 300) }],
          },
          refreshButton,
        ],
      };
    },

    async action(gladys, { actionKey }) {
      logger.info(`onWidgetAction <- ${PRICES_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await loadPrices({ force: true });
        return {
          en: 'Prices updated.',
          fr: 'Prix mis à jour.',
          de: 'Preise aktualisiert.',
          es: 'Precios actualizados.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/**
 * Freshness nudge: ask the core to re-pull every widget now instead of waiting
 * for the content TTL (config change, reconnection).
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
