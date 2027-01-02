// Whether things beside each other take more than one row, for the stylesheet to go by. That depends on how wide each of
// them is and how wide what they stand in, so it is found out again whenever one of those changes.

import { whenResized } from './resized.js';

/**
 * Keeps `box` marked while the things in it take more than one row, until `signal` aborts.
 * @param {HTMLElement} box @param {AbortSignal} signal
 * @returns {(now: HTMLElement[]) => void}  to be told what those things are, in order, once they are on the page, and again whenever they are others
 */
export function markRows(box, signal) {
  /** @type {HTMLElement[]} */
  let things = [];
  function mark() {
    // Out of sight nothing has a place, and the mark stays what it was for when it comes back.
    if (things.length === 0 || things[0].offsetHeight === 0) return;
    box.classList.toggle('has-rows', things[things.length - 1].offsetTop > things[0].offsetTop);
  }
  const watch = whenResized(mark, signal);
  return now => {
    things = now;
    watch([box, ...things]);
    mark();
  };
}
