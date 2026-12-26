// -----------------------------------------------------------------------------
// OMIE client: the day-ahead electricity market of Spain and Portugal.
//
// OMIE publishes, for every day, a public text file "marginalpdbc" holding the
// marginal price (EUR/MWh) of each period, for Portugal and for Spain. No
// account, no API key. The prices of day D+1 appear around 13:00 (Madrid time).
//
// Since October 2025 the market runs in 15-minute periods (92 to 100 per day);
// before that, in hourly ones (23 to 25). Both are handled: the length of a
// period is deduced from the number of periods of the file.
// -----------------------------------------------------------------------------

export const MARKET_TIME_ZONE = 'Europe/Madrid';
const FETCH_TIMEOUT_MS = 15_000;

const pad = (n) => String(n).padStart(2, '0');

// Built once: each Intl.DateTimeFormat holds native memory the GC does not
// see, and this runs for every period of every download.
const MADRID_PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: MARKET_TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

// Offset (ms) of the Madrid time zone from UTC at a given instant.
function offsetMs(utcMs) {
  const parts = Object.fromEntries(
    MADRID_PARTS.formatToParts(new Date(utcMs)).map((p) => [p.type, Number(p.value)]),
  );
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/** The market day (`YYYY-MM-DD`, Madrid time) of an instant. */
export function marketDate(utcMs) {
  const local = new Date(utcMs + offsetMs(utcMs));
  return `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}`;
}

/** The market day after a `YYYY-MM-DD` day. */
export function nextMarketDate(date) {
  const [y, m, d] = date.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}

/** The UTC instant (ms) of 00:00 Madrid time on a `YYYY-MM-DD` day. */
export function marketMidnight(date) {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d);
  return guess - offsetMs(guess - offsetMs(guess));
}

/**
 * Parse a "marginalpdbc" file.
 * Lines look like `2025;10;01;1;105.30;105.30;` (year;month;day;period;price
 * Portugal;price Spain), the others (header, final `*`) are ignored.
 *
 * @param {string} text file content
 * @param {string} date the `YYYY-MM-DD` market day the file is expected to hold
 * @returns {{ start: number, end: number, es: number, pt: number }[]} the periods
 *   (UTC ms, EUR/MWh), empty when the file holds no price of that day
 */
export function parseMarginalPrices(text, date) {
  const rows = [];
  for (const line of String(text).split(/\r?\n/)) {
    const cells = line.trim().split(';');
    if (cells.length < 6 || !/^\d{4}$/.test(cells[0])) {
      continue;
    }
    const [year, month, day, period] = cells.slice(0, 4).map(Number);
    const pt = Number(cells[4].replace(',', '.'));
    const es = Number(cells[5].replace(',', '.'));
    if (`${year}-${pad(month)}-${pad(day)}` !== date || !Number.isFinite(pt + es) || period < 1) {
      continue;
    }
    rows.push({ period, es, pt });
  }
  rows.sort((a, b) => a.period - b.period);
  // 23 to 25 periods: hourly market; 92 to 100: quarter-hourly market.
  const length = (rows.at(-1)?.period ?? 0) > 30 ? 15 * 60_000 : 60 * 60_000;
  const midnight = marketMidnight(date);
  return rows.map(({ period, es, pt }) => {
    const start = midnight + (period - 1) * length;
    return { start, end: start + length, es, pt };
  });
}

/**
 * Download the prices of a market day.
 * @returns the periods, or `null` when OMIE has not published that day yet
 */
export async function fetchDayPrices(date, fetchImpl = globalThis.fetch) {
  const url = `https://www.omie.es/en/file-download?parents=marginalpdbc&filename=marginalpdbc_${date.replaceAll('-', '')}.1`;
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`OMIE answered HTTP ${response.status}`);
  }
  const periods = parseMarginalPrices(await response.text(), date);
  return periods.length > 0 ? periods : null;
}
