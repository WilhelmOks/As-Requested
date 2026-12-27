// Bubbles in the air over the waves. What is in one shows only when it bursts.

/** @typedef {import('../map/chance.js').Chance} Chance */
/**
 * @typedef {object} Prize
 * @property {string} name
 * @property {number} likely  how often it is in a bubble, against the others
 * @property {number} bonus  what it adds to the bonus of the flight
 */
/** @typedef {{ x: number, y: number, golden: boolean, prize: Prize }} Bubble */

/** The least of them is worth more than most flights, or no one would go out of their way for one. @type {Prize[]} */
const prizes = [
  { name: 'Laufkundschaft', likely: 50, bonus: 1 },
  { name: 'Großbestellung', likely: 24, bonus: 2 },
  { name: 'Schlagzeile', likely: 18, bonus: 3 },
  { name: 'Staatsauftrag', likely: 7, bonus: 5 },
  { name: 'Weltweiter Entenmangel', likely: 1, bonus: 9 },
];

/** How much more a golden bubble holds. They float where only a long flight gets to. */
export const GOLDEN = 3;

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
