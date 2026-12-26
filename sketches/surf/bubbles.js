// Bubbles in the air over the waves. What is in one shows only when it bursts.

/** @typedef {import('../map/chance.js').Chance} Chance */
/**
 * @typedef {object} Prize
 * @property {string} name
 * @property {number} likely  how often it is in a bubble, against the others
 * @property {number} [seconds]  worth of takings it brings at once
 * @property {number} [hype]  what it adds to what buyers pay
 */
/** @typedef {{ x: number, y: number, golden: boolean, prize: Prize }} Bubble */

/** @type {Prize[]} */
const prizes = [
  { name: 'Laufkundschaft', likely: 50, seconds: 2 },
  { name: 'Großbestellung', likely: 24, seconds: 6 },
  { name: 'Schlagzeile', likely: 18, hype: .6 },
  { name: 'Staatsauftrag', likely: 7, seconds: 30 },
  { name: 'Weltweiter Entenmangel', likely: 1, seconds: 200 },
];

/** How much more a golden bubble holds. They float where only a long flight gets to. */
export const GOLDEN = 3;

/** How many crests have a bubble over them, and how many of those a golden one. */
const OFTEN = .45, GOLDEN_OFTEN = .3;
/** How far over the crest they float. */
const LOW = [3.4, 6], HIGH = [7, 14];

/** @param {{ x: number, h: number }} crest @param {Chance} chance @returns {Bubble | null} */
export function bubbleOver(crest, chance) {
  if (chance() > OFTEN) return null;
  const golden = chance() < GOLDEN_OFTEN, [from, to] = golden ? HIGH : LOW;
  // Past the crest, where a duck that left it is in the air.
  return { x: crest.x + 4 + 8 * chance(), y: crest.h + from + (to - from) * chance(), golden, prize: draw(chance) };
}

/** @param {Chance} chance */
function draw(chance) {
  let at = chance() * prizes.reduce((sum, { likely }) => sum + likely, 0);
  return prizes.find(({ likely }) => (at -= likely) < 0) ?? prizes[0];
}
