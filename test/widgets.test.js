import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { PRICES_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { clearPriceCache } from '../src/prices.js';
import { normalizeConfig } from '../src/config.js';
import { fakeFetch, marginalFile } from '../test-support/fixtures.js';

const gladys = createFakeGladys();
const config = normalizeConfig();
const widget = WIDGETS[PRICES_WIDGET];
const NOW = Date.parse('2026-01-15T09:30:00Z');

beforeEach(() => clearPriceCache());

function mockMarket(t, files) {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  t.mock.method(globalThis, 'fetch', fakeFetch(files));
}

const getContent = () =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config });

test('the content is rendered exactly as sent, with and without tomorrow', async (t) => {
  mockMarket(t, { '2026-01-15': marginalFile('2026-01-15') });
  assert.deepEqual(validateWidgetContent(await getContent()), []);
  clearPriceCache();
  globalThis.fetch.mock.mockImplementation(
    fakeFetch({
      '2026-01-15': marginalFile('2026-01-15'),
      '2026-01-16': marginalFile('2026-01-16'),
    }),
  );
  const content = await getContent();
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components.find((c) => c.type === 'chart').series[0].points.length, 48);
});

test('the live tile references a feature the integration publishes', async (t) => {
  mockMarket(t, { '2026-01-15': marginalFile('2026-01-15') });
  const featureIds = new Set(
    buildDiscoveredDevices(gladys, config).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tiles = (await getContent()).components.filter((c) => c.device_feature);
  assert.ok(tiles.length > 0);
  for (const tile of tiles) assert.ok(featureIds.has(tile.device_feature));
});

test('unavailable prices give a valid error content with a refresh button', async (t) => {
  mockMarket(t, {});
  const content = await getContent();
  assert.deepEqual(validateWidgetContent(content), []);
  assert.ok(content.components.some((c) => c.type === 'button'));
});

test('the refresh button downloads the prices and answers a short toast', async (t) => {
  mockMarket(t, { '2026-01-15': marginalFile('2026-01-15') });
  const message = await widget.action(gladys, { actionKey: 'refresh', params: {}, config });
  assert.ok(message.en && message.en.length <= 200);
  assert.ok(globalThis.fetch.mock.callCount() >= 1);
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    widget.action(gladys, { actionKey: 'unknown', params: {}, config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
