// -----------------------------------------------------------------------------
// Device type: OMIE PRICES
// One virtual device carrying the Spain-Portugal day-ahead electricity price:
// current price, today's min/max/average, next period and tomorrow's min/max.
// It also fires the scene triggers `new_price_period` and
// `tomorrow_prices_published`.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { loadPrices, summarize, toKwh } from '../prices.js';
import { fetchDayPrices, marketDate } from '../omie.js';

const DEVICE_TYPE = 'omie-prices';
const logger = createLogger({ name: DEVICE_TYPE });

// The market is a single one: this id is unique and stable. The zone (Spain or
// Portugal) is a configuration choice, not part of the identity.
const PLATFORM_DEVICE_ID = 'spain-portugal-day-ahead';

// Feature keys: forever, Gladys keys the history on them.
export const FEATURE = {
  CURRENT: 'current-price',
  NEXT: 'next-price',
  MIN: 'today-min',
  MAX: 'today-max',
  AVERAGE: 'today-average',
  TOMORROW_MIN: 'tomorrow-min',
  TOMORROW_MAX: 'tomorrow-max',
};

export const NEW_PRICE_PERIOD_TRIGGER = 'new_price_period';
export const TOMORROW_PRICES_TRIGGER = 'tomorrow_prices_published';

// [key, name]: all are read-only prices in EUR/kWh.
const FEATURES = [
  [FEATURE.CURRENT, 'Current price (€/kWh)'],
  [FEATURE.NEXT, 'Next period price (€/kWh)'],
  [FEATURE.MIN, "Today's lowest price (€/kWh)"],
  [FEATURE.MAX, "Today's highest price (€/kWh)"],
  [FEATURE.AVERAGE, "Today's average price (€/kWh)"],
  [FEATURE.TOMORROW_MIN, "Tomorrow's lowest price (€/kWh)"],
  [FEATURE.TOMORROW_MAX, "Tomorrow's highest price (€/kWh)"],
];

// What the last poll announced, so a trigger fires once per event. `undefined`
// = nothing seen yet: the first poll after a start only records, it does not
// fire (a restart is not a new price period).
let announcedPeriod;
let announcedTomorrow;

export function resetAnnouncements() {
  announcedPeriod = undefined;
  announcedTomorrow = undefined;
}

/** External id of one feature of the price device (live dashboard tiles). */
export function featureExternalId(gladys, key) {
  return gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID).feature(key);
}

export const omiePrices = {
  key: DEVICE_TYPE,

  sceneTriggers: [NEW_PRICE_PERIOD_TRIGGER, TOMORROW_PRICES_TRIGGER],

  deviceExternalId(gladys) {
    return gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID).device;
  },

  buildDevice(gladys) {
    const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
    return {
      name: 'OMIE electricity price',
      external_id: ids.device,
      // Gladys polls once a minute at most; the user's own interval is applied
      // by the poll dispatcher (createPoller in ./index.js).
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: FEATURES.map(([key, name]) => ({
        name,
        external_id: ids.feature(key),
        // No price category in Gladys: the generic decimal sensor.
        category: DEVICE_FEATURE_CATEGORIES.UNKNOWN,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.EURO,
        // Spot prices can be negative; the harmonized cap is 4 EUR/kWh.
        min: -1,
        max: 5,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      })),
    };
  },

  // Manifest actions: buttons of the Configuration screen. The message is
  // displayed under the button.
  actions: {
    async test_omie(gladys, { config }) {
      logger.info('Action test_omie -> live request to OMIE');
      const date = marketDate(Date.now());
      const periods = await fetchDayPrices(date);
      if (!periods) {
        return {
          en: `OMIE answers but has no price for ${date} yet.`,
          fr: `OMIE répond mais n'a pas encore de prix pour le ${date}.`,
          de: `OMIE antwortet, hat aber noch keinen Preis für den ${date}.`,
          es: `OMIE responde pero aún no tiene precio para el ${date}.`,
        };
      }
      const now = Date.now();
      const current = periods.find((p) => p.start <= now && now < p.end) ?? periods[0];
      const price = toKwh(current[config.zone]);
      return {
        en: `OMIE OK: ${price} €/kWh right now.`,
        fr: `OMIE OK : ${price} €/kWh actuellement.`,
        de: `OMIE OK: derzeit ${price} €/kWh.`,
        es: `OMIE OK: ${price} €/kWh ahora mismo.`,
      };
    },
  },

  async onPoll(gladys, config) {
    const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
    const summary = summarize(await loadPrices(), config.zone);

    const states = [
      [FEATURE.CURRENT, summary.current],
      [FEATURE.NEXT, summary.next],
      [FEATURE.MIN, summary.today.min],
      [FEATURE.MAX, summary.today.max],
      [FEATURE.AVERAGE, summary.today.average],
      [FEATURE.TOMORROW_MIN, summary.tomorrow?.min],
      [FEATURE.TOMORROW_MAX, summary.tomorrow?.max],
    ]
      .filter(([, value]) => typeof value === 'number')
      .map(([key, state]) => ({ device_feature_external_id: ids.feature(key), state }));
    await gladys.publishStates(states);
    logger.info(`Published ${states.length} prices, current: ${summary.current} EUR/kWh`);

    // One event per transition, never one per poll (the core admits 300 per
    // minute); `data` only carries the keys the manifest declares.
    if (announcedPeriod !== undefined && announcedPeriod !== summary.periodStart) {
      await gladys.publishSceneEvent(NEW_PRICE_PERIOD_TRIGGER, {
        level: summary.level,
        price: summary.current,
        next_price: summary.next,
        min_price: summary.today.min,
        max_price: summary.today.max,
      });
    }
    announcedPeriod = summary.periodStart;

    const tomorrowDate = summary.tomorrow ? marketDate(summary.tomorrow.minAt) : null;
    if (summary.tomorrow && announcedTomorrow !== undefined && announcedTomorrow !== tomorrowDate) {
      await gladys.publishSceneEvent(TOMORROW_PRICES_TRIGGER, {
        min_price: summary.tomorrow.min,
        max_price: summary.tomorrow.max,
        average_price: summary.tomorrow.average,
      });
    }
    // `null` (not yet published) differs from `undefined` (never polled).
    announcedTomorrow = tomorrowDate;
  },
};
