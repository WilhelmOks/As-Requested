// Which lines of the system log also come up as a toast, and how long one stays, by the player's
// choices in the settings.

import { text } from '../data/text.js';
import { tuning } from '../data/tuning.js';

/**
 * @typedef {object} ToastChoice
 * @property {string} id  kept in the browser's storage
 * @property {import('../lang.js').Localized} label
 * @property {(message: import('../data/messages.js').LogMessage) => boolean} shows
 */

/**
 * @typedef {object} ToastStay
 * @property {string} id  kept in the browser's storage
 * @property {import('../lang.js').Localized} label
 * @property {number} patience  how many times as long as a quick reader needs a toast stays up;
 *   without end, it stays until it is closed
 */

/** The choices, in the order the settings offer them. @type {ToastChoice[]} */
export const toastChoices = [
  { id: 'all', label: text.toastsAll, shows: () => true },
  { id: 'unprompted', label: text.toastsUnprompted, shows: message => !message.answersPlayer },
  { id: 'none', label: text.toastsNone, shows: () => false },
];

/** How long toasts may stay, in the order the settings offer it. @type {ToastStay[]} */
export const toastStays = [
  { id: 'shorter', label: text.toastStaysShorter, patience: 1 },
  { id: 'longer', label: text.toastStaysLonger, patience: 1.5 },
  { id: 'until-closed', label: text.toastStaysUntilClosed, patience: Infinity },
];

/** Where a player starts, and what a choice kept by an older or another version comes to. */
const DEFAULT_CHOICE = 'all';
const DEFAULT_STAY = 'longer';

/**
 * Which lines to show by the choice kept in the browser's storage, or where a player starts when
 * there is none it knows.
 * @param {string | null | undefined} kept
 */
export const toastChoiceFrom = kept => choiceFrom(toastChoices, kept, DEFAULT_CHOICE);

/** How long toasts stay, by the choice kept, in the same way. @param {string | null | undefined} kept */
export const toastStayFrom = kept => choiceFrom(toastStays, kept, DEFAULT_STAY);

/**
 * Seconds a toast with this text stays up before it goes by itself; without end where the player
 * closes each one.
 * @param {ToastStay} stay
 * @param {string} line
 */
export function toastSeconds(stay, line) {
  return stay.patience * (tuning.toastNoticeSeconds + line.length / tuning.toastLettersPerSecond);
}

/**
 * @template {{ id: string }} Choice
 * @param {Choice[]} choices
 * @param {string | null | undefined} kept
 * @param {string} start  the id of the choice a player starts with
 * @returns {Choice}
 */
function choiceFrom(choices, kept, start) {
  const choice = choices.find(c => c.id === kept) ?? choices.find(c => c.id === start);
  if (!choice) throw new Error(`The default choice "${start}" is not among the choices.`);
  return choice;
}
