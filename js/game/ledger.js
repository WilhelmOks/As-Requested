// The money that changes hands, by what it changed hands for, as it happens. Whoever shows where
// the money goes takes it off here. It is a running report rather than part of the game, so it is
// not saved.

/** @typedef {import('./state.js').GameState} GameState */

/**
 * What money changed hands for: ducks sold, a machine sold back, or a purchase of one kind.
 * @typedef {'sale' | 'resale' | 'supply' | 'material' | 'machine' | 'pattern' | 'package' | 'requisition'} AccountKind
 */

/**
 * @typedef {object} Booking
 * @property {AccountKind} kind
 * @property {string} id  which thing of its kind; for a sale, which ducks, or what buyers paid on top for
 * @property {number} amount  money in, or out where it is below zero
 */

/** @type {WeakMap<GameState, Map<string, Booking>>} */
const open = new WeakMap();

/**
 * Books money in, or out where the amount is below zero, against an account.
 * @param {GameState} state @param {AccountKind} kind @param {string} id @param {number} amount
 */
export function book(state, kind, id, amount) {
  let bookings = open.get(state);
  if (!bookings) open.set(state, bookings = new Map());
  const key = `${kind}:${id}`;
  const booking = bookings.get(key);
  if (booking) booking.amount += amount;
  else bookings.set(key, { kind, id, amount });
}

/**
 * Takes what was booked since the last take, an account once each.
 * @param {GameState} state
 * @returns {Booking[]}
 */
export function takeBooked(state) {
  const bookings = open.get(state);
  if (!bookings) return [];
  open.delete(state);
  return [...bookings.values()];
}
