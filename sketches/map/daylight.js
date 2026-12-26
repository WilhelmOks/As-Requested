// Day and night on the map, which go by the clock of the device it is shown on.

/** @typedef {'day' | 'night'} Look */

/** The hours at which the day begins and ends. */
const DAWN = 7, DUSK = 19;
/** How often the clock is looked at, in ms. Waiting for the hour itself would miss it on a device that slept meanwhile. */
const EVERY = 30_000;

/** @param {Date} time @returns {Look} */
export const lookAt = time => time.getHours() >= DAWN && time.getHours() < DUSK ? 'day' : 'night';

/**
 * Keeps a map in the colours of the hour.
 * @param {Element} map
 * @param {(look: Look) => void} draw  draws what is a different picture by day and by night; called at once and at every change
 */
export function followClock(map, draw) {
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
  setInterval(check, EVERY);
}
