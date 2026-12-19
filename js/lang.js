// Which language the page speaks, and the one door every piece of player text goes through.

import { languages } from './data/languages.js';

/**
 * Player text in every language, keyed by language id. Each value is the text itself, or a
 * function that builds it from parameters. Every language in data/languages.js must be present;
 * a test walks the catalogs to hold that.
 * @typedef {Record<string, string | ((params: any) => string)>} Localized
 */

let current = languages[0];

/**
 * The first of the browser's preferred languages that the game is written in, or the default.
 * @param {readonly string[]} preferences  language tags, most preferred first (navigator.languages)
 */
export function pickLanguage(preferences) {
  for (const tag of preferences) {
    const primary = tag.toLowerCase().split('-')[0];
    const match = languages.find(lang => lang.id === primary);
    if (match) return match.id;
  }
  return languages[0].id;
}

/** @param {string} id */
export function setLanguage(id) {
  const match = languages.find(lang => lang.id === id);
  if (!match) throw new Error(`The game is not written in "${id}".`);
  current = match;
}

export function language() {
  return current.id;
}

/** The locale numbers are formatted in. */
export function locale() {
  return current.locale;
}

/**
 * @param {Localized} localized
 * @param {object} [params]  for text that is built from values
 */
export function tr(localized, params = {}) {
  const value = localized[current.id];
  if (value === undefined) throw new Error(`No ${current.id} text in ${JSON.stringify(localized)}.`);
  return typeof value === 'function' ? value(params) : value;
}
