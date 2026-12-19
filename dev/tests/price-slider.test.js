import { test } from 'node:test';
import assert from 'node:assert/strict';

import { percentAt, SLIDER_STEPS, stepOf } from '../js/ui/price-slider.js';
import { isPrice } from '../js/game/derived.js';
import { tuning } from '../js/data/tuning.js';

test('the slider runs from the lowest price to the highest, with the fair one in its middle', () => {
  assert.equal(percentAt(0), tuning.pricePercent.lowest);
  assert.equal(percentAt(SLIDER_STEPS), tuning.pricePercent.highest);
  assert.equal(percentAt(SLIDER_STEPS / 2), 100);
});

test('every place on the slider is a price the shop can ask, and none is lower than the one before', () => {
  for (let step = 0; step <= SLIDER_STEPS; step++) {
    assert.ok(isPrice(percentAt(step)), `${percentAt(step)} at step ${step}`);
    if (step > 0) assert.ok(percentAt(step) >= percentAt(step - 1));
  }
});

test('a price set a percent at a time stands on the slider next to where it would be set by hand', () => {
  for (let percent = tuning.pricePercent.lowest; percent <= tuning.pricePercent.highest; percent++) {
    const step = stepOf(percent);
    assert.ok(step >= 0 && step <= SLIDER_STEPS);
    const off = Math.abs(percentAt(step) - percent) / percent;
    assert.ok(off < 0.02, `${percent} % stands at ${percentAt(step)} %`);
  }
});
