// Where a price stands on the shop's slider. A step along it makes the price a set factor higher, not
// a set amount, so that halving the fair price is as far from the middle as doubling it.

import { tuning } from '../data/tuning.js';

/**
 * Steps from the slider's lowest price to its highest; an even number, so that one of them lies in
 * the middle. More are finer to set, and slower to go through with the arrow keys.
 */
export const SLIDER_STEPS = 240;

const { lowest, highest } = tuning.pricePercent;

/** The price at a place on the slider, in whole percent of the fair one. @param {number} step */
export function percentAt(step) {
  return Math.round(lowest * (highest / lowest) ** (step / SLIDER_STEPS));
}

/** The place on the slider nearest a price. @param {number} percent */
export function stepOf(percent) {
  return Math.round(SLIDER_STEPS * Math.log(percent / lowest) / Math.log(highest / lowest));
}
