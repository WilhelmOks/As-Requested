// What the player looks at. It goes with the game that was looked at, but is kept beside it, as nothing in the game
// hangs on it.

/**
 * @typedef {object} Looks
 * @property {string | null} tab  the column a phone shows, by its id; null for the one the page starts on
 */

/** What there is to see before the player has chosen anything. @returns {Looks} */
export const firstLooks = () => ({ tab: null });

/** What was looked at last, from the text it was kept as: that from the start where there is none. @param {string | null | undefined} text @returns {Looks} */
export const looksFrom = text => (text ? JSON.parse(text) : firstLooks());
