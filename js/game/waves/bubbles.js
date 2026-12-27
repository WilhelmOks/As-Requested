// Bubbles in the air over the waves, and where they float.

import { prizes } from '../../data/waves.js';

/** @typedef {import('../chance.js').Chance} Chance */
/** @typedef {import('../../data/waves.js').Prize} Prize */
/** @typedef {{ x: number, y: number, golden: boolean, prize: Prize }} Bubble */

/** How many crests have a bubble over them, and how many of those a golden one. */
const OFTEN = .45, GOLDEN_OFTEN = .3;
/**
 * How far before the crest they float, and how far over it. A duck that passes there comes over the
 * wave and can land well on its far side; behind the crest a bubble would draw it into the next wave.
 * None is low enough for a duck that only swims.
 */
const BEFORE = [2, 7], LOW = [5, 8], HIGH = [9, 14];

/** @param {{ x: number, h: number }} crest @param {Chance} chance @returns {Bubble | null} */
export function bubbleOver(crest, chance) {
  if (chance() > OFTEN) return null;
  const golden = chance() < GOLDEN_OFTEN, [from, to] = golden ? HIGH : LOW;
  return { x: crest.x - BEFORE[0] - (BEFORE[1] - BEFORE[0]) * chance(), y: crest.h + from + (to - from) * chance(), golden, prize: draw(chance) };
}

/** @param {Chance} chance */
function draw(chance) {
  let at = chance() * prizes.reduce((sum, { likely }) => sum + likely, 0);
  return prizes.find(({ likely }) => (at -= likely) < 0) ?? prizes[0];
}
