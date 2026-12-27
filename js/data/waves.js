// What the wave test meets on the open sea: what the waves are like for a while, and what is in the
// bubbles over them. What riding them pays is in tuning.js. Lengths are in units a little shorter
// than the duck, heights are above the water at rest.

/** @typedef {import('../lang.js').Localized} Localized */

/**
 * @typedef {object} Weather
 * @property {Localized} name
 * @property {number} likely  how often it comes, against the others
 * @property {[number, number]} waves  how many it lasts, from and to
 * @property {[number, number]} length  from a trough to its crest
 * @property {[number, number]} height  of a crest
 * @property {number} gloom  how dark the sky is over it, from none (0) to a storm's (1)
 */

/** The ride begins in the first of them. @type {Weather[]} */
export const weathers = [
  { name: { en: 'Calm sea', de: 'Ruhige See' }, likely: 3, waves: [3, 5], length: [7, 9], height: [2.6, 3.4], gloom: 0 },
  { name: { en: 'Long swell', de: 'Lange Dünung' }, likely: 3, waves: [3, 5], length: [10, 13], height: [4.4, 6], gloom: .1 },
  { name: { en: 'Choppy sea', de: 'Kabbelige See' }, likely: 2, waves: [4, 7], length: [4.5, 6.5], height: [1.6, 2.8], gloom: .3 },
  { name: { en: 'Storm', de: 'Sturm' }, likely: 2, waves: [4, 7], length: [8, 11], height: [5.4, 8], gloom: 1 },
  { name: { en: 'Giant wave', de: 'Riesenwelle' }, likely: 1, waves: [1, 1], length: [18, 21], height: [13, 16], gloom: .5 },
];

/**
 * @typedef {object} Prize  what is in a bubble, which shows only when it bursts
 * @property {Localized} name
 * @property {number} likely  how often it is in one, against the others
 * @property {number} bonus  what it adds to the bonus of the flight
 */

/** The least of them is worth more than most flights, or no one would go out of their way for one. @type {Prize[]} */
export const prizes = [
  { name: { en: 'Passing trade', de: 'Laufkundschaft' }, likely: 50, bonus: 1 },
  { name: { en: 'Bulk order', de: 'Großbestellung' }, likely: 24, bonus: 2 },
  { name: { en: 'Headline', de: 'Schlagzeile' }, likely: 18, bonus: 3 },
  { name: { en: 'Government contract', de: 'Staatsauftrag' }, likely: 7, bonus: 5 },
  { name: { en: 'Worldwide duck shortage', de: 'Weltweiter Entenmangel' }, likely: 1, bonus: 9 },
];

/** How much more a golden bubble holds. They float where only a long flight gets to. */
export const GOLDEN = 3;
