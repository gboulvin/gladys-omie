// -----------------------------------------------------------------------------
// Price cache and statistics (current price, min/max, next period, tomorrow).
//
// Prices are kept in EUR/MWh as published by OMIE and exposed in EUR/kWh, the
// unit electricity is billed in. Only the market days "today" and "tomorrow"
// (Madrid time) are held in memory: nothing is written on disk.
// -----------------------------------------------------------------------------

import { fetchDayPrices, marketDate, nextMarketDate } from './omie.js';

// Tomorrow's prices come out around 13:00: until then OMIE answers 404. The
// absence is remembered this long, so the poll does not hammer the service.
const RETRY_MISSING_MS = 15 * 60_000;

const cache = new Map(); // date -> { periods: array | null, checkedAt: ms }

/** Forget everything (tests, and a forced refresh). */
export function clearPriceCache() {
  cache.clear();
}

// `throttle`: remember an absence for a while (tomorrow). Today's is retried at
// every call, since without it there is nothing to show.
async function ensureDay(date, now, { force, throttle, fetchImpl }) {
  const known = cache.get(date);
  if (
    !force &&
    known &&
    (known.periods || (throttle && now - known.checkedAt < RETRY_MISSING_MS))
  ) {
    return known.periods;
  }
  const periods = await fetchDayPrices(date, fetchImpl);
  cache.set(date, { periods, checkedAt: now });
  return periods;
}

/**
 * Load the prices of today and tomorrow (Madrid time), from the cache when
 * possible. Throws when today's prices cannot be had: there is nothing to show.
 *
 * @returns {Promise<{ today: object[], tomorrow: object[] | null, date: string }>}
 */
export async function loadPrices({ now = Date.now(), force = false, fetchImpl } = {}) {
  const date = marketDate(now);
  const tomorrowDate = nextMarketDate(date);
  for (const key of cache.keys()) {
    if (key !== date && key !== tomorrowDate) {
      cache.delete(key);
    }
  }
  const today = await ensureDay(date, now, { force, fetchImpl });
  if (!today) {
    throw new Error(`OMIE has no price for ${date}`);
  }
  // A failure on tomorrow's file must not hide today's prices.
  const tomorrow = await ensureDay(tomorrowDate, now, { force, throttle: true, fetchImpl }).catch(
    () => null,
  );
  return { today, tomorrow, date };
}

// EUR/MWh -> EUR/kWh, rounded to 5 decimals (0.1 EUR/MWh = 0.0001 EUR/kWh).
export const toKwh = (mwh) => Math.round(mwh * 100) / 100_000;

function stats(periods, zone) {
  const prices = periods.map((p) => p[zone]);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return {
    min,
    max,
    average: prices.reduce((sum, p) => sum + p, 0) / prices.length,
    minAt: periods[prices.indexOf(min)].start,
    maxAt: periods[prices.indexOf(max)].start,
  };
}

/** Where the current price sits among today's prices. */
export const PRICE_LEVELS = ['lowest', 'below_average', 'above_average', 'highest'];

function levelOf(price, { min, max, average }) {
  if (price === min) return 'lowest';
  if (price === max) return 'highest';
  return price < average ? 'below_average' : 'above_average';
}

/**
 * Summarize the loaded prices for a zone ('es' | 'pt') at an instant. All the
 * prices of the result are in EUR/kWh.
 */
export function summarize({ today, tomorrow }, zone, now = Date.now()) {
  const index = today.findIndex((p) => p.start <= now && now < p.end);
  if (index === -1) {
    throw new Error('OMIE has no price for the current period');
  }
  const todayStats = stats(today, zone);
  const upcoming = today[index + 1] ?? tomorrow?.[0];
  const tomorrowStats = tomorrow ? stats(tomorrow, zone) : null;
  const convert = (s) =>
    s && {
      min: toKwh(s.min),
      max: toKwh(s.max),
      average: toKwh(s.average),
      minAt: s.minAt,
      maxAt: s.maxAt,
    };
  return {
    periodStart: today[index].start,
    current: toKwh(today[index][zone]),
    level: levelOf(today[index][zone], todayStats),
    next: upcoming ? toKwh(upcoming[zone]) : null,
    nextStart: upcoming?.start ?? null,
    today: convert(todayStats),
    tomorrow: convert(tomorrowStats),
    // Chart data: today then tomorrow.
    series: [...today, ...(tomorrow ?? [])].map((p) => ({
      t: new Date(p.start).toISOString(),
      v: toKwh(p[zone]),
    })),
  };
}
