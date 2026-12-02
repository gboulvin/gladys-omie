import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { clearPriceCache } from '../src/prices.js';
import { normalizeConfig } from '../src/config.js';
import {
  NEW_PRICE_PERIOD_TRIGGER,
  TOMORROW_PRICES_TRIGGER,
  omiePrices,
  resetAnnouncements,
} from '../src/devices/omiePrices.js';
import { fakeFetch, marginalFile } from '../test-support/fixtures.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig();
const keysOf = (list) => (list ?? []).map((entry) => entry.key);
const NOW = Date.parse('2026-01-15T09:30:00Z');

beforeEach(() => {
  clearPriceCache();
  resetAnnouncements();
});

test('refresh_prices downloads again and returns only declared outputs', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  const serve = fakeFetch({ '2026-01-15': marginalFile('2026-01-15') });
  t.mock.method(globalThis, 'fetch', serve);
  const gladys = createFakeGladys();
  const outputs = await SCENE_ACTIONS.refresh_prices(gladys, { fields: {}, config });
  assert.equal(outputs.current_price, 0.061);
  assert.equal(outputs.level, 'below_average');
  assert.equal(outputs.tomorrow_available, false);
  const declared = keysOf(manifest.scene_actions.find((a) => a.key === 'refresh_prices').outputs);
  assert.deepEqual(Object.keys(outputs).sort(), [...declared].sort());
  assert.equal(gladys.fake.sceneEvents.length, 0, 'an action never fires a scene event');
});

test('refresh_prices fails when OMIE has no price', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  t.mock.method(globalThis, 'fetch', fakeFetch({}));
  await assert.rejects(SCENE_ACTIONS.refresh_prices(createFakeGladys(), { fields: {}, config }));
});

test('trigger data only carries keys the manifest declares', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  t.mock.method(
    globalThis,
    'fetch',
    fakeFetch({
      '2026-01-15': marginalFile('2026-01-15'),
      '2026-01-16': marginalFile('2026-01-16'),
    }),
  );
  const gladys = createFakeGladys();
  // The first poll only records the state, the next period then fires.
  await omiePrices.onPoll(gladys, config);
  t.mock.timers.tick(60 * 60_000);
  await omiePrices.onPoll(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 1);

  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((tr) => tr.key === key);
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const [name, value] of Object.entries(data)) {
      assert.ok(declared.includes(name), `data.${name} is not declared in ${key}`);
      assert.ok(value === null || typeof value !== 'object');
    }
  }
  assert.deepEqual(
    keysOf(manifest.scene_triggers).sort(),
    [NEW_PRICE_PERIOD_TRIGGER, TOMORROW_PRICES_TRIGGER].sort(),
  );
  const levels = manifest.scene_triggers[0].fields[0].options.map((o) => o.value);
  assert.ok(levels.includes(gladys.fake.sceneEvents[0].data.level));
});

test('tomorrow_prices_published data only carries declared variables', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  const files = { '2026-01-15': marginalFile('2026-01-15') };
  t.mock.method(globalThis, 'fetch', fakeFetch(files));
  const gladys = createFakeGladys();
  await omiePrices.onPoll(gladys, config);
  files['2026-01-16'] = marginalFile('2026-01-16');
  t.mock.timers.tick(20 * 60_000);
  await omiePrices.onPoll(gladys, config);
  const [{ key, data }] = gladys.fake.sceneEvents;
  assert.equal(key, TOMORROW_PRICES_TRIGGER);
  const trigger = manifest.scene_triggers.find((tr) => tr.key === key);
  assert.deepEqual(Object.keys(data).sort(), keysOf(trigger.variables).sort());
});
