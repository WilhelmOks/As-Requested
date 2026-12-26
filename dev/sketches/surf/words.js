// What the sketch says about the ride. It has no game behind it, so the money is an example.

/** @typedef {import('./ride.js').Event} Event */

/** What the game of the example takes in without the ride, in dollars a second. */
export const TAKINGS = 1000;

const whole = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
const tenths = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** @param {number} seconds  worth of takings */
export const money = seconds => `${whole.format(seconds * TAKINGS)} $`;
/** A multiple of the price, or what is added to it. @param {number} times */
export const times = times => tenths.format(times);
/** @param {number} share */
export const percent = share => `${whole.format(share * 100)} %`;
/** @param {number} number */
export const count = number => whole.format(number);

/** @param {Event} event @returns {{ text: string, colour: string }} */
export function said({ kind, more, seconds, name }) {
  switch (kind) {
    case 'perfect': return { text: `Perfekt! Preis +${times(more ?? 0)}`, colour: '#FFE27A' };
    case 'clean': return { text: `Sauber: Preis +${times(more ?? 0)}`, colour: '#FFFFFF' };
    case 'rough': return { text: 'Schief gelandet: kein Bonus', colour: '#C9D6E4' };
    case 'flop': return { text: 'Bauchplatscher: Preis wieder normal', colour: '#FFB4A6' };
    case 'bubble': return { text: `${name}: ${more === undefined ? `+${money(seconds ?? 0)}` : `Preis +${times(more)}`}`, colour: '#B9FFD9' };
    case 'weather': return { text: name ?? '', colour: '#FFFFFF' };
  }
}
