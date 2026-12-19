// Which lines of the system log also come up as a toast, by the player's choice in the settings.

import { text } from '../data/text.js';

/**
 * @typedef {object} ToastChoice
 * @property {string} id  kept in the browser's storage
 * @property {import('../lang.js').Localized} label
 * @property {(message: import('../data/messages.js').LogMessage) => boolean} shows
 */

/** The choices, in the order the settings offer them. @type {ToastChoice[]} */
export const toastChoices = [
  { id: 'all', label: text.toastsAll, shows: () => true },
  { id: 'unprompted', label: text.toastsUnprompted, shows: message => !message.answersPlayer },
  { id: 'none', label: text.toastsNone, shows: () => false },
];

/** Where a player starts, and what a choice kept by an older or another version comes to. */
const DEFAULT_CHOICE = 'all';

/**
 * The choice kept in the browser's storage, or where a player starts when there is none it knows.
 * @param {string | null | undefined} kept
 * @returns {ToastChoice}
 */
export function toastChoiceFrom(kept) {
  const choice = toastChoices.find(c => c.id === kept) ?? toastChoices.find(c => c.id === DEFAULT_CHOICE);
  if (!choice) throw new Error(`The default toast choice "${DEFAULT_CHOICE}" is not among the choices.`);
  return choice;
}
