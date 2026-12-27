// Day and night in the game's pictures, which go by the clock of the device it is played on.

/** @typedef {'day' | 'night'} Look */

/** The hours at which the day begins and ends. */
const DAWN = 7, DUSK = 19;

/** @param {Date} time @returns {Look} */
export const lookAt = time => time.getHours() >= DAWN && time.getHours() < DUSK ? 'day' : 'night';
