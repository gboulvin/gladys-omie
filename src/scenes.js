// -----------------------------------------------------------------------------
// Scene actions (SDK v0.14+, Gladys 5.1+), declared in the manifest
// `scene_actions` and registered by index.js with `gladys.onSceneAction`.
//
// Scene TRIGGERS are fired by the device, see src/devices/omiePrices.js.
//
// Rules: `fields` arrive resolved; resolve the declared scalar `outputs`;
// throwing fails this action only; never fire a scene event as a consequence of
// an action (a scene bound to it would loop).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { loadPrices, summarize } from './prices.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Download the prices again from OMIE and return the current figures. The
  // device states follow at its next poll.
  async refresh_prices(gladys, { config }) {
    logger.info('Scene action refresh_prices');
    const summary = summarize(await loadPrices({ force: true }), config.zone);
    return {
      current_price: summary.current,
      min_price: summary.today.min,
      max_price: summary.today.max,
      average_price: summary.today.average,
      level: summary.level,
      tomorrow_available: summary.tomorrow !== null,
    };
  },
};
