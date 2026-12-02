import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  createPoller,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import {
  FEATURE,
  NEW_PRICE_PERIOD_TRIGGER,
  TOMORROW_PRICES_TRIGGER,
  omiePrices,
  resetAnnouncements,
} from '../src/devices/omiePrices.js';
import { clearPriceCache } from '../src/prices.js';
import { normalizeConfig } from '../src/config.js';
import { fakeFetch, marginalFile } from '../test-support/fixtures.js';

const gladys = createFakeGladys();
const config = normalizeConfig();

beforeEach(() => {
  clearPriceCache();
  resetAnnouncements();
});

// Serve the OMIE files through the global fetch, at a mocked "now".
function mockMarket(t, now, files) {
  t.mock.timers.enable({ apis: ['Date'], now });
  const serve = fakeFetch(files);
  t.mock.method(globalThis, 'fetch', serve);
  return serve;
}

const TODAY = marginalFile('2026-01-15');
const TOMORROW = marginalFile('2026-01-16');
const NOW = Date.parse('2026-01-15T09:30:00Z'); // 10:30 in Madrid

test('Gladys accepts the discovery payload', async () => {
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, config));
  assert.equal(fresh.fake.discoveredDevices.length, DEVICE_BLUEPRINTS.length);
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const device of buildDiscoveredDevices(gladys, config)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min`);
      assert.ok(Number.isFinite(feature.max), `${where}: max`);
      assert.ok(feature.min <= feature.max, `${where}: min must not exceed max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('the device is polled once a minute, and its external_ids are unique', () => {
  const [device] = buildDiscoveredDevices(gladys, config);
  assert.equal(device.should_poll, true);
  assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  const ids = device.features.map((f) => f.external_id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(findBlueprintByDevice(gladys, device), omiePrices);
  assert.equal(findBlueprintByDevice(gladys, { external_id: 'nope' }), undefined);
});

test('a poll publishes the prices of the chosen zone', async (t) => {
  mockMarket(t, NOW, { '2026-01-15': TODAY });
  const fresh = createFakeGladys();
  await omiePrices.onPoll(fresh, normalizeConfig({ zone: 'pt' }));
  const id = (key) => `${omiePrices.deviceExternalId(fresh)}:${key}`;
  assert.equal(fresh.fake.lastState(id(FEATURE.CURRENT)), 0.111);
  assert.equal(fresh.fake.lastState(id(FEATURE.MIN)), 0.101);
  assert.equal(fresh.fake.lastState(id(FEATURE.TOMORROW_MIN)), undefined, 'not published yet');
});

test('the first poll fires nothing, a new period fires one event', async (t) => {
  mockMarket(t, NOW, { '2026-01-15': TODAY });
  const fresh = createFakeGladys();
  await omiePrices.onPoll(fresh, config);
  await omiePrices.onPoll(fresh, config);
  assert.equal(fresh.fake.sceneEvents.length, 0, 'a restart is not a new period');

  t.mock.timers.tick(60 * 60_000);
  await omiePrices.onPoll(fresh, config);
  await omiePrices.onPoll(fresh, config);
  assert.equal(fresh.fake.sceneEvents.length, 1, 'one event per period');
  const [{ key, data }] = fresh.fake.sceneEvents;
  assert.equal(key, NEW_PRICE_PERIOD_TRIGGER);
  assert.equal(data.price, 0.062);
  assert.equal(data.level, 'below_average');
});

test('publishing tomorrow fires one event', async (t) => {
  const files = { '2026-01-15': TODAY };
  mockMarket(t, NOW, files);
  const fresh = createFakeGladys();
  await omiePrices.onPoll(fresh, config);
  files['2026-01-16'] = TOMORROW;
  t.mock.timers.tick(20 * 60_000);
  await omiePrices.onPoll(fresh, config);
  await omiePrices.onPoll(fresh, config);
  const events = fresh.fake.sceneEvents.filter((e) => e.key === TOMORROW_PRICES_TRIGGER);
  assert.equal(events.length, 1);
  assert.deepEqual(events[0].data, { min_price: 0.051, max_price: 0.074, average_price: 0.0625 });
  assert.equal(
    fresh.fake.lastState(`${omiePrices.deviceExternalId(fresh)}:${FEATURE.TOMORROW_MAX}`),
    0.074,
  );
});

test('the test_omie action reports the current price', async (t) => {
  mockMarket(t, NOW, { '2026-01-15': TODAY });
  const message = await omiePrices.actions.test_omie(gladys, { config });
  assert.match(message.en, /0\.061 €\/kWh/);
  assert.ok(message.fr && message.de && message.es);
});

test('the test_omie action says when OMIE has no price yet', async (t) => {
  mockMarket(t, NOW, {});
  assert.match((await omiePrices.actions.test_omie(gladys, { config })).en, /no price/);
});

test('the poller reads at the refresh interval of the config', async (t) => {
  mockMarket(t, NOW, { '2026-01-15': TODAY });
  const fresh = createFakeGladys();
  const pollDevice = createPoller();
  const device = { external_id: omiePrices.deviceExternalId(fresh) };
  const everyFiveMinutes = normalizeConfig({ poll_frequency: 300 });

  assert.equal(await pollDevice(fresh, device, everyFiveMinutes), true);
  for (let minute = 1; minute < 5; minute += 1) {
    t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
    assert.equal(await pollDevice(fresh, device, everyFiveMinutes), false);
  }
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES - 50);
  assert.equal(await pollDevice(fresh, device, everyFiveMinutes), true);
});

test('the poller retries a failed read and ignores unknown devices', async (t) => {
  mockMarket(t, NOW, {});
  const pollDevice = createPoller();
  const device = { external_id: omiePrices.deviceExternalId(gladys) };
  await assert.rejects(pollDevice(gladys, device, config), /no price/);
  globalThis.fetch.mock.mockImplementation(fakeFetch({ '2026-01-15': TODAY }));
  assert.equal(await pollDevice(gladys, device, config), true, 'not delayed by the failure');
  assert.equal(await pollDevice(gladys, { external_id: 'nope' }, config), false);
});
