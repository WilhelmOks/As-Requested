// The styled and packed ducks waiting in the shop, counted by kind: ducks in the same style and the
// same package are one kind. A plain duck with no package is not among them.

import { styleKinds } from '../data/styles.js';

/** @typedef {import('./state.js').ShelvedDuck} ShelvedDuck */
/** @typedef {import('./state.js').ShelvedKind} ShelvedKind */

/**
 * Adds ducks of one kind to those waiting.
 * @param {ShelvedKind[]} shelf @param {ShelvedDuck} duck @param {number} [n]
 */
export function putOnShelf(shelf, { style, packedIn }, n = 1) {
  const there = shelf.find(kind => kind.packedIn === packedIn && styleKinds.every(({ id }) => kind.style[id] === style[id]));
  if (there) there.n += n;
  else shelf.push({ style: { ...style }, ...(packedIn !== undefined && { packedIn }), n });
}

/**
 * Takes a duck of any kind there is, each kind as likely as any other, however many wait of it: what
 * is new sells from the start, and the few left of a kind no longer made are soon gone.
 * @param {ShelvedKind[]} shelf  at least one duck
 * @returns {ShelvedDuck}
 */
export function takeFromShelf(shelf) {
  const place = Math.floor(Math.random() * shelf.length);
  const kind = shelf[place];
  if (!kind) throw new Error('A duck was to be taken from an empty shelf.');
  kind.n -= 1;
  if (kind.n === 0) shelf.splice(place, 1);
  return kind;
}

/**
 * Which of the kinds waiting stand on show, where there is room for only so many: those there are
 * most of. One on show already gives way only to one there are more of, or the shelf would change
 * with every duck, and one the player has picked does not give way.
 * @template {ShelvedKind & { place: number }} T
 * @param {T[]} waiting  every kind, in the shop's order
 * @param {number} room  how many can stand on show
 * @param {Set<number>} onShow  the places of those on show until now
 * @param {number | null} picked  the place of the one the player has picked; null for none
 * @returns {T[]}  in the shop's order
 */
export function kindsOnShow(waiting, room, onShow, picked) {
  if (waiting.length <= room) return waiting;
  const isPicked = (/** @type {T} */ kind) => Number(kind.place === picked);
  const isOnShow = (/** @type {T} */ kind) => Number(onShow.has(kind.place));
  const foremost = [...waiting].sort((a, b) => isPicked(b) - isPicked(a) || b.n - a.n || isOnShow(b) - isOnShow(a));
  const taken = new Set(foremost.slice(0, room));
  return waiting.filter(kind => taken.has(kind));
}

/** How many ducks wait. @param {ShelvedKind[]} shelf */
export function countOnShelf(shelf) {
  return shelf.reduce((sum, kind) => sum + kind.n, 0);
}
