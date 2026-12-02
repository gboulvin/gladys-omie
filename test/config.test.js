import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values over the defaults', () => {
  const config = normalizeConfig({ zone: 'pt', poll_frequency: 120 });
  assert.equal(config.zone, 'pt');
  assert.equal(config.poll_frequency, 120);
});

test('normalizeConfig coerces numeric strings coming from a form', () => {
  assert.equal(normalizeConfig({ poll_frequency: '600' }).poll_frequency, 600);
});

test('normalizeConfig falls back to the defaults on invalid values', () => {
  const config = normalizeConfig({ zone: 'fr', poll_frequency: 'soon' });
  assert.equal(config.zone, DEFAULT_CONFIG.zone);
  assert.equal(config.poll_frequency, DEFAULT_CONFIG.poll_frequency);
});
