import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { clearPriceCache, loadPrices, summarize } from '../src/prices.js';
import { fakeFetch, marginalFile } from '../test-support/fixtures.js';

// 10:30 in Madrid (UTC+1) on 15 January 2026.
const NOW = Date.parse('2026-01-15T09:30:00Z');

beforeEach(() => clearPriceCache());

test('summarize gives the current, next, min, max and average prices in EUR/kWh', async () => {
  const fetchImpl = fakeFetch({ '2026-01-15': marginalFile('2026-01-15') });
  const summary = summarize(await loadPrices({ now: NOW, fetchImpl }), 'es', NOW);
  // 10:30 is period 11: 50 + 11 EUR/MWh.
  assert.equal(summary.current, 0.061);
  assert.equal(summary.next, 0.062);
  assert.equal(summary.today.min, 0.051);
  assert.equal(summary.today.max, 0.074);
  assert.equal(summary.today.average, 0.0625);
  assert.equal(summary.tomorrow, null);
  assert.equal(summary.level, 'below_average');
});

test('the zone picks the Portugal column', async () => {
  const fetchImpl = fakeFetch({ '2026-01-15': marginalFile('2026-01-15') });
  assert.equal(summarize(await loadPrices({ now: NOW, fetchImpl }), 'pt', NOW).current, 0.111);
});

test('the level is lowest / highest at the extremes', async () => {
  const fetchImpl = fakeFetch({ '2026-01-15': marginalFile('2026-01-15') });
  const prices = await loadPrices({ now: NOW, fetchImpl });
  assert.equal(summarize(prices, 'es', Date.parse('2026-01-14T23:10:00Z')).level, 'lowest');
  assert.equal(summarize(prices, 'es', Date.parse('2026-01-15T22:10:00Z')).level, 'highest');
  assert.equal(summarize(prices, 'es', Date.parse('2026-01-15T15:00:00Z')).level, 'above_average');
});

test('the period after the last one of today is the first of tomorrow', async () => {
  const fetchImpl = fakeFetch({
    '2026-01-15': marginalFile('2026-01-15'),
    '2026-01-16': marginalFile('2026-01-16'),
  });
  const prices = await loadPrices({ now: NOW, fetchImpl });
  const summary = summarize(prices, 'es', Date.parse('2026-01-15T22:30:00Z'));
  assert.equal(summary.next, 0.051);
  assert.equal(summary.tomorrow.max, 0.074);
  assert.equal(summary.series.length, 48);
});

test('prices are cached, and a missing tomorrow is retried only after a while', async () => {
  const fetchImpl = fakeFetch({ '2026-01-15': marginalFile('2026-01-15') });
  await loadPrices({ now: NOW, fetchImpl });
  await loadPrices({ now: NOW + 60_000, fetchImpl });
  assert.equal(fetchImpl.calls.length, 2, 'today and tomorrow, once each');
  await loadPrices({ now: NOW + 20 * 60_000, fetchImpl });
  assert.equal(fetchImpl.calls.length, 3, 'tomorrow asked again');
  await loadPrices({ now: NOW + 60_000, force: true, fetchImpl });
  assert.equal(fetchImpl.calls.length, 5, 'force downloads both again');
});

test('no price for today is an error, a failing tomorrow is not', async () => {
  await assert.rejects(loadPrices({ now: NOW, fetchImpl: fakeFetch({}) }), /no price/);
  clearPriceCache();
  const fetchImpl = async (url) => {
    if (url.includes('20260116')) throw new Error('network down');
    return { ok: true, status: 200, text: async () => marginalFile('2026-01-15') };
  };
  assert.equal((await loadPrices({ now: NOW, fetchImpl })).tomorrow, null);
});
