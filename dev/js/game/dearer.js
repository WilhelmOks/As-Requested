// How much dearer things get the more of them there are, whether machines and works or land.

/**
 * @typedef {object} Dearer  how much more each one there is makes the next one cost
 * @property {number} growth   how many times as much, for each of the first ones
 * @property {number} [until]  how many those are; all there will ever be if left out
 * @property {number} [after]  how many times as much, for each one beyond them. Less than `growth` keeps those in
 *                             reach of which many are wanted, and leaves the prices of the beginning as they are
 */

/** How many times as much as the very first the next one costs. @param {Dearer} dearer @param {number} had  how many there are by now */
export const timesDearer = ({ growth, until = Infinity, after = growth }, had) => growth ** Math.min(had, until) * after ** Math.max(0, had - until);
