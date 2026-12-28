// The map of the world, on which the sectors lie as coasts and borders have them: which of them are the
// factory's as a whole, which it can take land in, what they are called, and where cables cross the sea.
// It has no fields; a tap on a sector leads to the map of that (see card.js).

import { SEA_CABLE } from '../../data/improvements.js';
import { sectors } from '../../data/sectors.js';
import { isFoundOut } from '../../game/improvements.js';
import { isWhole } from '../../game/land.js';
import { isInReach } from '../../game/reach.js';
import { tr } from '../../lang.js';
import { extents, WORLD } from './measure.js';
import { borders, names, outlines, seaways } from './world-shapes.js';

/** @typedef {import('../../game/state.js').GameState} GameState */
/** @typedef {{ x: number, y: number }} Point */

/** How far from a sector a tap still means it, for the sake of islands and narrow land. */
const MEANT = 18;
/** The size of a name's letters, as in map.css, how wide one is on average, and how high the plate under them is. */
const LETTERS = 21, LETTER = 11.6, PLATE = 34;
/** How large the letters have to be on the screen to be read, in pixels. */
const READABLE = 12;
/** How wide the ring round a whole sector is, and the shade it lies on: how far each reaches to either side, and how much of that is left out inside. */
const RING = { gold: 19.5, inside: 12 }, SHADE = { gold: 23, inside: 9 };

/** @param {number[]} along  east, south, east, south... */
const way = along => `M${along.join(' ')}`;
/** @type {Map<string, string>} */
const shapes = new Map(sectors.map(({ id }) => {
  if (!outlines[id] || !names[id]) throw new Error(`The map of the world does not know sector "${id}"; draw it again with tools/landscape.mjs.`);
  return [id, outlines[id].map(ring => `${way(ring)}Z`).join('')];
}));
const frontiers = borders.map(way).join(''), crossings = seaways.map(way).join('');

/** Whether there is a map of a sector to go to: there is land in it, and the AI has or could take some. @param {GameState} state @param {string} id */
export const isOpen = (state, id) => sectors.some(sector => sector.id === id && sector.land) && (isWhole(state, id) || isInReach(state, id));

/** How much larger than drawn a name has to be to be read. @param {number} scale  how many pixels one unit of the map takes */
export const nameScale = scale => Math.max(1, READABLE / (LETTERS * scale));

/** The part of the map a sector lies in. @param {string} id @returns {[number, number, number, number]} */
export function boxOf(id) {
  const along = outlines[id].flat(), xs = along.filter((_, i) => i % 2 === 0), ys = along.filter((_, i) => i % 2 === 1);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return [left, top, Math.max(...xs) - left, Math.max(...ys) - top];
}

/** Whether a place lies within an outline. @param {number[]} ring @param {Point} place */
function isWithin(ring, { x, y }) {
  let isIn = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [x1, y1, x2, y2] = [ring[i], ring[i + 1], ring[j], ring[j + 1]];
    if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) isIn = !isIn;
  }
  return isIn;
}

/** The sector at a place, or the nearest one unless even that is too far off. @param {Point} place @returns {string | null} */
export function sectorAt(place) {
  // One that lies all round another has a hole there, so that an even number of outlines is as good as none.
  const holds = sectors.find(({ id }) => outlines[id].filter(ring => isWithin(ring, place)).length % 2 === 1);
  if (holds) return holds.id;
  let near = null, least = MEANT;
  for (const { id } of sectors) for (const ring of outlines[id]) for (let i = 0; i < ring.length; i += 2) {
    const off = Math.hypot(ring[i] - place.x, ring[i + 1] - place.y);
    if (off < least) [near, least] = [id, off];
  }
  return near;
}

/** A ring of even width round some shapes, which leaves out all that lies within them. @param {string} name @param {string} drawn @param {{ gold: number, inside: number }} wide */
function ring(name, drawn, { gold, inside }) {
  const [x, y, width, height] = extents[WORLD], all = `x="${x}" y="${y}" width="${width}" height="${height}"`;
  return `<mask id="map-${name}" maskUnits="userSpaceOnUse" ${all}><rect ${all} fill="#fff"/><path d="${drawn}" fill="#000" stroke="#000" stroke-width="${inside}" stroke-linejoin="round"/></mask>`
    + `<g mask="url(#map-${name})"><path class="${name}" stroke-width="${gold}" d="${drawn}"/></g>`;
}

/** What lies on the land and the sea: borders, a shade over all that cannot be taken yet, a ring round what is the factory's as a whole, and the ways over the sea once there is a cable for them. @param {GameState} state */
export function drawSectors(state) {
  const far = sectors.filter(({ id }) => !isOpen(state, id)).map(({ id }) => shapes.get(id)).join('');
  const whole = sectors.filter(({ id }) => isWhole(state, id)).map(({ id }) => shapes.get(id)).join('');
  const oversea = isFoundOut(state, SEA_CABLE) ? `<path class="seaway-back" d="${crossings}"/><path class="seaway" d="${crossings}"/>` : '';
  return `<path class="veil" d="${far}"/><path class="frontier" d="${frontiers}"/>${oversea}${whole ? ring('ring-back', whole, SHADE) + ring('ring', whole, RING) : ''}`;
}

/** The name of every sector. @param {GameState} state */
export function drawNames(state) {
  return sectors.map(({ id, name }) => {
    const [x, y] = names[id], words = tr(name), wide = +(words.length * LETTER + PLATE * .8).toFixed(1);
    const kind = isWhole(state, id) ? ' is-whole' : isOpen(state, id) ? '' : ' is-far';
    return `<g transform="translate(${x} ${y})"><g class="sector-name${kind}"><rect x="${-wide / 2}" y="${-PLATE / 2}" width="${wide}" height="${PLATE}" rx="${PLATE / 2}"/><text y="${(LETTERS * .35).toFixed(1)}">${words}</text></g></g>`;
  }).join('');
}
