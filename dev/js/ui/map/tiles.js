// The land, and the fields as plates lying over it, which only mark where one ends and the next begins.

import { fieldById } from '../../data/fields.js';
import { CORNER, extents, FIELD, middle } from './measure.js';
import { drawTowns } from './towns.js';

/** The gap between two tiles. */
const GAP = 2;
/** Room left round what is shown. */
const MARGIN = 14;
/** The least that is shown of the map, so that a few fields do not fill the screen. */
const LEAST_WIDE = 3.5 * FIELD;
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
/** The same, as an SVG polygon takes them. @param {number} size */
export const outline = size => corners(size).map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
const TILE = 1 - GAP / FIELD;

/** What the drawings refer to; once on the page. */
export const defs = `<defs><radialGradient id="map-light"><stop class="light" offset="0"/><stop class="light-end" offset="1"/></radialGradient>
  <linearGradient id="map-side"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".34"/><stop offset=".3" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="1" stop-color="#1A1030" stop-opacity=".34"/></linearGradient></defs>`;

/** The land without any fields, made by tools/landscape.mjs. @param {string} map @param {import('../daylight.js').Look} look */
const landUrl = (map, look) => new URL(`../../../pictures/map/${map}-${look}.webp`, import.meta.url).href;

/** The land and the towns on it. @param {string} map  the id of a sector, or that of the world @param {import('../daylight.js').Look} look */
export function land(map, look) {
  const [x, y, width, height] = extents[map];
  return `<image href="${landUrl(map, look)}" x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="none"/>${drawTowns(map)}`;
}

/** The pictures of the land that were asked for before they are shown, by where they are; kept so that they stay there. @type {Map<string, HTMLImageElement>} */
const fetched = new Map();
/** Has the picture of a map's land there by the time it is shown. @param {string} map @param {import('../daylight.js').Look} look */
export function fetchLand(map, look) {
  const url = landUrl(map, look), had = fetched.get(url);
  if (had) return had;
  const picture = new Image();
  picture.src = url;
  fetched.set(url, picture);
  return picture;
}

/** How far in from its edges the picture of a sector fades out while it lies over that of the world. */
const SOFT = 120;
/** What lets the picture of a sector fade out towards its edges: across it, and over that down it. The last of it lifts that again as the world goes. @param {string} map */
export function softEdge(map) {
  const [x, y, width, height] = extents[map], all = `x="${x}" y="${y}" width="${width}" height="${height}"`;
  /** @param {string} id @param {string} way @param {number} long @param {(isIn: boolean) => string} paint */
  const fade = (id, way, long, paint) => `<linearGradient id="${id}" ${way}>${[[0, false], [SOFT / long, true], [1 - SOFT / long, true], [1, false]]
    .map(([offset, isIn]) => `<stop offset="${Number(offset).toFixed(3)}" ${paint(Boolean(isIn))}/>`).join('')}</linearGradient>`;
  return fade('map-soft-across', 'x2="1" y2="0"', width, isIn => `stop-color="${isIn ? '#fff' : '#000'}"`)
    + fade('map-soft-down', 'x2="0" y2="1"', height, isIn => `stop-color="#000" stop-opacity="${isIn ? 0 : 1}"`)
    + `<mask id="map-soft" maskUnits="userSpaceOnUse" ${all}><rect ${all} fill="url(#map-soft-across)"/><rect ${all} fill="url(#map-soft-down)"/><rect ${all} class="soft-lift"/></mask>`;
}

/** @param {{ x: number, y: number }} at  in widths of a field @param {string} drawn */
const put = (at, drawn) => `<g transform="translate(${(at.x * FIELD).toFixed(1)} ${(at.y * FIELD).toFixed(1)})">${drawn}</g>`;

/** A field's plate. @param {string} id @param {boolean} isFar  whether it is out of reach */
export const tile = (id, isFar) => `<g class="${isFar ? 'is-far' : ''}">${put(fieldById(id), `<polygon class="plate" points="${outline(TILE)}"/>`)}</g>`;

/** How far beyond the fields the shade goes, so that no screen shows its end. */
const BEYOND = 20 * FIELD;

/** A shade over all the map but some fields. @param {Iterable<string>} ids */
export function veil(ids) {
  const around = corners(1);
  const holes = [...new Set(ids)].map(middle).map(({ x, y }) => `M${around.map(p => `${(x + p.x).toFixed(1)} ${(y + p.y).toFixed(1)}`).join('L')}Z`).join('');
  return `<path class="veil" d="M${-BEYOND} ${-BEYOND}H${BEYOND}V${BEYOND}H${-BEYOND}Z${holes}"/>`;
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
  const way = edges.join('');
  return `<path class="border-back" d="${way}"/><path class="border" d="${way}"/>`;
}

/** The mark on the field picked. @param {string} id */
export function pick(id) {
  return put(fieldById(id), `<polygon class="pick" points="${outline(TILE - .03)}"/>`);
}
