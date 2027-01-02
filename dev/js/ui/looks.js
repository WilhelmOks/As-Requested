// What the player looks at: the tab open on a phone and what the maps show. It goes with the game that was looked at,
// but is kept beside it, as nothing in the game hangs on it. What is shown on the fields goes on to whatever game is put in
// place of that one.

import { fieldsOf } from '../data/fields.js';
import { WORLD } from './map/measure.js';

/**
 * @typedef {object} MapLooks
 * @property {string | null} shown  the map shown: that of a sector, by its id, or that of the world; null before the first look
 * @property {string | null} visited  the sector looked at last, which the way in from the map of the world leads back to
 * @property {Record<string, string>} picks  the field picked in every sector that was looked at
 * @property {import('./map/signs.js').Lens[]} lenses  what the map of a sector shows on its fields, over what stands there; only that where there is none
 * @property {'near' | 'whole' | null} kept  the part of the map that is kept in sight as the land grows; null once the map was moved by hand
 */

/**
 * @typedef {object} Looks
 * @property {string | null} tab  the column a phone shows, by its id; null for the one the page starts on
 * @property {MapLooks} map
 */

/** What there is to see before the player has chosen anything. @returns {Looks} */
export const firstLooks = () => ({ tab: null, map: { shown: null, visited: null, picks: {}, lenses: [], kept: 'near' } });

/** What there is to see in a game put in place of another: as at the start, but with the same shown on the fields. @param {Looks} looks  those at the other @returns {Looks} */
export function looksAtNext({ map: { lenses } }) {
  const first = firstLooks();
  return { ...first, map: { ...first.map, lenses } };
}

/**
 * What was looked at last, from the text it was kept as: that from the start where there is none, as for the maps in a
 * game from before those. Sectors and fields that the game has no more are left out.
 * @param {string | null | undefined} text @returns {Looks}
 */
export function looksFrom(text) {
  const first = firstLooks();
  if (!text) return first;
  /** @type {Looks} */
  const { tab, map = first.map } = JSON.parse(text);
  const { shown, visited, picks } = map;
  return {
    tab,
    map: {
      ...first.map, ...map,
      shown: shown === WORLD || fieldsOf.has(shown ?? '') ? shown : null,
      visited: fieldsOf.has(visited ?? '') ? visited : null,
      picks: Object.fromEntries(Object.entries(picks).filter(([sector, field]) => fieldsOf.get(sector)?.includes(field))),
    },
  };
}
