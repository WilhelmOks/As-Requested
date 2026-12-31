// Developer mode: while it is on, a mark beside the version says so, and holding Shift presses any
// button, greyed out or not, for free: it costs no money and uses up no material. It is off unless
// chosen, and its switch in the settings stays out of sight until the passphrase is typed there.
// Settings opened while it is on show the switch too, so it can be turned off; either way the
// switch stays until they close. Like the language, the page asks here; keeping the player's
// choice is main.js's job.
//
// The version in development has it on for good, with no switch. There a greyed-out button needs no
// Shift, which a phone does not have: what can be paid for is paid for, and the rest is free.
//
// That things come free is a choice of its own wherever it is on, so that the game can be played as it is.

/** Typed while the settings are open, in any case, it brings the switch into sight. */
export const DEV_PASSPHRASE = 'MARVIN';

let on = false;
let found = false;
/** Whether it is on whatever the player chose. */
let forGood = false;
/** Whether things come free while it is on. */
let givesFree = true;

export function devMode() {
  return on || forGood;
}

/** Turns it on for good, as the version in development does. */
export function keepDevModeOn() {
  forGood = true;
}

/** Whether developer mode has things come free. */
export const freeClicks = () => givesFree;

/** @param {boolean} value */
export function setFreeClicks(value) {
  givesFree = value;
}

/** Whether Shift has to be held for that. */
export const freeNeedsShift = () => !forGood;

/**
 * Whether developer mode lets a press on a button through for free.
 * @param {{ shift: boolean, greyed: boolean }} press  whether Shift was held, and whether the button was greyed out
 */
export function pressedFree({ shift, greyed }) {
  return devMode() && givesFree && (shift || (greyed && !freeNeedsShift()));
}

/** @param {boolean} value */
export function setDevMode(value) {
  on = value;
}

/** Whether settings opening now show the switch: developer mode is on, or the passphrase was typed since the page loaded; never where it is on for good. */
export function devModeSwitchShown() {
  return !forGood && (on || found);
}

export function findDevMode() {
  found = true;
}
