// The fields of the map as tiles. Everything a page shows on the map is laid out in the measure used
// here, in which a field is FIELD wide.

import { abroad, fields, lakes } from './fields.js';
import { scenery } from './scenery.js';
import { yieldOf } from './yields.js';

/** Width of a field on the drawing. */
export const FIELD = 100;
/** How far a field's corners are from its middle. */
export const CORNER = FIELD / Math.sqrt(3);
/** The gap between two tiles. */
const GAP = 2;
/** Room left round what is shown. */
const MARGIN = 14;
/** The least that is shown of the map, so that a few fields do not fill the screen. */
const LEAST_WIDE = 3.5 * FIELD;
/** How big the icon of a yield is. */
const ICON = 19;
/** How many pixels such an icon needs on the screen to be told apart from the others. */
const READABLE = 16;

/** Whether the icons of the yields are big enough to be read. @param {number} scale  how many pixels one unit of the map takes */
export const canReadYields = scale => ICON * scale >= READABLE;

/** @param {string} id */
export function middle(id) {
  const field = fields.get(id);
  if (!field) throw new Error(`The map has no field ${id}.`);
  return { x: field.x * FIELD, y: field.y * FIELD };
}

/** The part of the map that holds some fields. @param {Iterable<string>} ids @returns {[number, number, number, number]} as a view box */
export function frame(ids) {
  const at = [...ids].map(middle);
  const [left, right] = [Math.min(...at.map(p => p.x)) - FIELD / 2, Math.max(...at.map(p => p.x)) + FIELD / 2];
  const [top, foot] = [Math.min(...at.map(p => p.y)) - CORNER, Math.max(...at.map(p => p.y)) + CORNER];
  const more = Math.max(0, LEAST_WIDE - (right - left)) / 2;
  return [left - more - MARGIN, top - MARGIN, right - left + 2 * (more + MARGIN), foot - top + 2 * MARGIN];
}

/** The corners of a tile round its middle, from the top on clockwise. @param {number} size  one for a whole field */
const corners = size => [[0, -1], [.5, -.5], [.5, .5], [0, 1], [-.5, .5], [-.5, -.5]]
  .map(([x, y]) => ({ x: x * FIELD * size, y: y * CORNER * size }));
/** @param {number} size */
const outline = size => corners(size).map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
const TILE = 1 - GAP / FIELD;

/** What the drawings refer to; once on every page that shows tiles. */
export const defs = `<defs><clipPath id="tile"><polygon points="${outline(TILE)}"/></clipPath>
  <radialGradient id="light"><stop class="light" offset="0"/><stop class="light-end" offset="1"/></radialGradient></defs>`;

/** @param {{ x: number, y: number }} at  in widths of a field @param {string} drawn */
const put = (at, drawn) => `<g transform="translate(${(at.x * FIELD).toFixed(1)} ${(at.y * FIELD).toFixed(1)})">${drawn}</g>`;

/** The shallows along the coast, the lakes, and the land of others. */
export function surroundings() {
  const land = [...fields.values(), ...abroad, ...lakes];
  return land.map(at => put(at, `<polygon class="shallows" points="${outline(1.24)}"/>`)).join('')
    + abroad.map(at => put(at, `<polygon class="abroad" points="${outline(TILE)}"/>`)).join('')
    + lakes.map(at => put(at, `<polygon class="lake" points="${outline(TILE)}"/>`
      + [[-18, -16], [12, -2], [-10, 16]].map(([x, y]) => `<path class="wave" d="M${x - 14} ${y}q7-6 14 0t14 0"/>`).join(''))).join('');
}

/** A field with all that is on it. @param {string} id @param {{ kind?: string, showsYields?: boolean }} [how] */
export function tile(id, { kind = '', showsYields = true } = {}) {
  const field = fields.get(id);
  if (!field) throw new Error(`The map has no field ${id}.`);
  return put(field, `<g class="tile ${kind}"><g clip-path="url(#tile)"><polygon class="ground ground-${field.terrain}" points="${outline(1)}"/>${scenery(field)}</g>`
    + `${showsYields ? badge(field.yields) : ''}</g>`);
}

/** @param {string[]} ids */
function badge(ids) {
  if (ids.length === 0) return '';
  const wide = ids.length * (ICON + 1) + 7;
  return `<g class="yields"><rect class="badge" x="${-wide / 2}" y="11" width="${wide}" height="${ICON + 4}" rx="${(ICON + 4) / 2}"/>`
    + ids.map((id, i) => `<g class="yield" transform="translate(${-wide / 2 + 4 + i * (ICON + 1)} 13) scale(${(ICON / 24).toFixed(3)})">${yieldOf(id).icon}</g>`).join('') + '</g>';
}

/** The line round some fields taken together. @param {Set<string>} ids */
export function border(ids) {
  const at = corners(1);
  const edges = [...ids].flatMap(id => {
    const here = middle(id);
    return at.flatMap((from, i) => {
      const to = at[(i + 1) % at.length];
      // The neighbour across an edge lies as far beyond the middle of the edge as this field lies before it.
      const beyond = { x: here.x + from.x + to.x, y: here.y + from.y + to.y };
      if ([...ids].some(other => Math.hypot(middle(other).x - beyond.x, middle(other).y - beyond.y) < 1)) return [];
      return [`M${(here.x + from.x).toFixed(1)} ${(here.y + from.y).toFixed(1)}L${(here.x + to.x).toFixed(1)} ${(here.y + to.y).toFixed(1)}`];
    });
  });
  return `<path class="border" d="${edges.join('')}"/>`;
}

/** The mark on the field picked. @param {string} id */
export function pick(id) {
  return put(/** @type {import('./fields.js').Field} */ (fields.get(id)), `<polygon class="pick" points="${outline(TILE - .03)}"/>`);
}
