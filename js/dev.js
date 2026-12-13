// Developer mode: while it is on, a warning in red says so, and holding Shift presses any button,
// greyed out or not: a purchase costs nothing, and crafting or shipping takes what it lacks on
// credit. It is off unless chosen, and its
// switch in the settings stays out of sight until the passphrase is typed there. Settings opened
// while it is on show the switch too, so it can be turned off; either way the switch stays until
// they close. Like the language, the page asks here; keeping the player's choice is main.js's job.

/** Typed while the settings are open, in any case, it brings the switch into sight. */
export const DEV_PASSPHRASE = 'MARVIN';

let on = false;
let found = false;

export function devMode() {
  return on;
}

/** @param {boolean} value */
export function setDevMode(value) {
  on = value;
}

/** Whether settings opening now show the switch: developer mode is on, or the passphrase was typed since the page loaded. */
export function devModeSwitchShown() {
  return on || found;
}

export function findDevMode() {
  found = true;
}
