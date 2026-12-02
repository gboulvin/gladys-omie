import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchDayPrices,
  marketDate,
  marketMidnight,
  nextMarketDate,
  parseMarginalPrices,
} from '../src/omie.js';
import { fakeFetch, marginalFile } from '../test-support/fixtures.js';

test('marketMidnight follows the Madrid time zone, summer and winter', () => {
  assert.equal(new Date(marketMidnight('2026-07-01')).toISOString(), '2026-06-30T22:00:00.000Z');
  assert.equal(new Date(marketMidnight('2026-01-15')).toISOString(), '2026-01-14T23:00:00.000Z');
});

test('marketDate is the Madrid day, not the UTC one', () => {
  assert.equal(marketDate(Date.parse('2026-06-30T22:30:00Z')), '2026-07-01');
  assert.equal(marketDate(Date.parse('2026-01-14T22:30:00Z')), '2026-01-14');
  assert.equal(nextMarketDate('2026-12-31'), '2027-01-01');
});

test('an hourly file yields one-hour periods, PT then ES column', () => {
  const periods = parseMarginalPrices(marginalFile('2026-01-15', 24), '2026-01-15');
  assert.equal(periods.length, 24);
  assert.equal(periods[0].pt, 101);
  assert.equal(periods[0].es, 51);
  assert.equal(periods[1].start - periods[0].start, 3_600_000);
  assert.equal(new Date(periods[0].start).toISOString(), '2026-01-14T23:00:00.000Z');
});

test('a quarter-hourly file yields 15-minute periods', () => {
  const periods = parseMarginalPrices(marginalFile('2026-01-15', 96), '2026-01-15');
  assert.equal(periods.length, 96);
  assert.equal(periods[1].start - periods[0].start, 900_000);
});

test('the 25-hour day of the clock change ends at the next midnight', () => {
  const periods = parseMarginalPrices(marginalFile('2026-10-25', 25), '2026-10-25');
  assert.equal(periods.at(-1).end, marketMidnight('2026-10-26'));
});

test('comma decimals, other days and garbage lines are handled', () => {
  const text = '2026;01;15;1;1,5;2,5;\n2026;01;16;1;9;9;\nnonsense\n*';
  const periods = parseMarginalPrices(text, '2026-01-15');
  assert.equal(periods.length, 1);
  assert.equal(periods[0].es, 2.5);
});

test('fetchDayPrices returns null on 404, throws on a server error', async () => {
  assert.equal(await fetchDayPrices('2026-01-15', fakeFetch({})), null);
  await assert.rejects(
    fetchDayPrices('2026-01-15', async () => ({ ok: false, status: 500 })),
    /HTTP 500/,
  );
});

test('fetchDayPrices returns null for a file without any price', async () => {
  const empty = fakeFetch({ '2026-01-15': 'MARGINALPDBC;\n*' });
  assert.equal(await fetchDayPrices('2026-01-15', empty), null);
});
