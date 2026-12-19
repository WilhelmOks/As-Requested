// The languages the game is written in: the name each goes by in itself, for the picker, and
// the locale each formats numbers with. The first is the default: used when neither the player
// nor the browser prefers one of the others.

/** @typedef {{ id: string, name: string, locale: string }} Language */

/** @type {Language[]} */
export const languages = [
  { id: 'en', name: 'English', locale: 'en-US' },
  { id: 'de', name: 'Deutsch', locale: 'de-DE' },
];
