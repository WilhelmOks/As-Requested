// Developer mode: while it is on, a warning in red says so, and holding Shift presses a
// greyed-out button anyway, taking whatever it lacks on credit. Like the language, the page asks
// here; keeping the player's choice is main.js's job.

/** Whether developer mode is on where nobody has chosen. */
let on = true;

export function devMode() {
  return on;
}

/** @param {boolean} value */
export function setDevMode(value) {
  on = value;
}
