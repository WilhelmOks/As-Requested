// The languages the game is written in, and the locale each formats numbers with.
// The first is the default: used when the browser prefers none of the others.

/** @typedef {{ id: string, locale: string }} Language */

/** @type {Language[]} */
export const languages = [
  { id: 'en', locale: 'en-US' },
  { id: 'de', locale: 'de-DE' },
];
