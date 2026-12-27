// Keeps a map in the colours of the hour.

import { lookAt } from '../daylight.js';

/** @typedef {import('../daylight.js').Look} Look */

/** How often the clock is looked at, in ms. Waiting for the hour itself would miss it on a device that slept meanwhile. */
const EVERY = 30_000;

/**
 * @param {Element} map
 * @param {(look: Look) => void} draw  draws what is a different picture by day and by night; called at once and at every change
 * @param {AbortSignal} signal  stops looking at the clock
 */
export function followClock(map, draw, signal) {
  let shown = /** @type {Look | null} */ (null);
  const check = () => {
    const look = lookAt(new Date());
    if (look === shown) return;
    shown = look;
    map.classList.toggle('is-day', look === 'day');
    map.classList.toggle('is-night', look === 'night');
    draw(look);
  };
  check();
  const watch = setInterval(check, EVERY);
  signal.addEventListener('abort', () => clearInterval(watch));
}
