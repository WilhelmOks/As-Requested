// How the map of the world and that of a sector turn into each other. Both lie in one measure, that of the world. The
// map of the sector comes up in the very place and shape the world has it in, and takes on its own shape on the way;
// back to the world it goes the other way round. Nobody can stay in between: the way is gone to its end (see viewport.js).

import { fieldsOf } from '../../data/fields.js';
import { extents, WORLD } from './measure.js';
import { placements } from './placements.js';
import { frame } from './tiles.js';
import { outlines } from './world-shapes.js';

/** @typedef {import('./viewport.js').Box} Box */
/** @typedef {import('./viewport.js').Point} Point */
/** A matrix as SVG takes it. @typedef {number[]} Matrix */

/** How many pixels one unit of a map takes at the nearest: of that of a sector, and of that of the world. */
const NEAREST = 3.2, WORLD_NEAREST = 1.6;
/** How many times as wide as all of a sector is what the world shows where the two maps meet. */
const MEET = 1.6;
/** How far the maps have turned by the time the land of the sector is all there. Until then that of the world stays, for nothing to show through both. */
const RISEN = .6;

/** Where a matrix takes a place. @param {Matrix} matrix @param {Point} place @returns {Point} */
const taken = ([a, b, c, d, e, f], { x, y }) => ({ x: a * x + c * y + e, y: b * x + d * y + f });
/** The matrix that takes back what one does. @param {Matrix} matrix @returns {Matrix} */
function undone([a, b, c, d, e, f]) {
  const size = a * d - b * c;
  return [d / size, -b / size, -c / size, a / size, (c * f - d * e) / size, (b * e - a * f) / size];
}
/** What one matrix does after another. @param {Matrix} last @param {Matrix} first @returns {Matrix} */
function after(last, first) {
  const { x, y } = taken(last, { x: first[4], y: first[5] }), [a, b, c, d] = last;
  return [a * first[0] + c * first[1], b * first[0] + d * first[1], a * first[2] + c * first[3], b * first[2] + d * first[3], x, y];
}

/** @param {string} sector */
function placementOf(sector) {
  const found = placements[sector];
  if (!found) throw new Error(`Nothing says where the map of "${sector}" lies on that of the world; run tools/placements.mjs.`);
  return found;
}

/** A part of the map of a sector, in the measure of the world. @param {string} sector @param {Box} box @returns {Box} */
export function placed(sector, [left, top, width, height]) {
  const [size, east, south] = placementOf(sector).even;
  return [size * left + east, size * top + south, size * width, size * height];
}

/** How much sea there is to see at the least above and below all land of the world, so that the ring round it has room. */
const SEA = 14;
/** The map of the world as wide as its picture, and as high as there is land on it. @type {Box} */
const world = (() => {
  const [left, , width] = extents[WORLD];
  let [top, foot] = [Infinity, -Infinity];
  for (const ring of Object.values(outlines).flat()) for (let i = 1; i < ring.length; i += 2) [top, foot] = [Math.min(top, ring[i]), Math.max(foot, ring[i])];
  return [left, top - SEA, width, foot - top + 2 * SEA];
})();
/** All there is to see on a map, in the measure of the world. @param {string} map @returns {Box} */
export const wholeOf = map => (map === WORLD ? world : placed(map, frame(fieldsOf.get(map) ?? [])));

/** The part of the map of the world where that turns into the map of a sector: nobody comes nearer to the sector on it. @param {string} sector @returns {Box} */
export function meetingAt(sector) {
  const [left, top, width, height] = wholeOf(sector);
  return [left - width * (MEET - 1) / 2, top - height * (MEET - 1) / 2, width * MEET, height * MEET];
}

export class Crossing {
  /** @param {string} map  the one to begin with: the id of a sector, or that of the world */
  constructor(map) {
    /** The map that is there, or is on its way. */
    this.map = map;
    /** The sector whose map is seen; none on that of the world alone. @type {string | null} */
    this.sector = map === WORLD ? null : map;
    /** How far the world has turned into it: from none of it to one. */
    this.turned = this.sector ? 1 : 0;
  }

  /** Sets out for the other map. @param {string} to */
  begin(to) {
    if (to !== WORLD && this.sector) throw new Error(`There is no way to the map of "${to}" but over that of the world.`);
    this.map = to;
    if (to !== WORLD) this.sector = to;
  }

  /** @param {number} part  how much of the way there is behind, from none of it to one */
  turn(part) {
    this.turned = this.map === WORLD ? 1 - part : part;
    if (this.map === WORLD && part === 1) this.sector = null;
  }

  get isUnderWay() {
    return this.turned > 0 && this.turned < 1;
  }

  /** All there is to see on the map. */
  get whole() {
    return wholeOf(this.map);
  }

  /** How many pixels one unit of the measure takes at the nearest. */
  get nearest() {
    return this.map === WORLD ? WORLD_NEAREST : NEAREST / this.size;
  }

  /** How large one unit of the map of the sector is in the measure of the world. */
  get size() {
    return this.sector ? placementOf(this.sector).even[0] : 1;
  }

  /** What takes the map of the sector to where it lies now. @returns {Matrix} */
  get ofSector() {
    if (!this.sector) throw new Error('There is no sector on the map of the world alone.');
    const { bent, even: [size, east, south] } = placementOf(this.sector);
    return [size, 0, 0, size, east, south].map((end, i) => bent[i] + (end - bent[i]) * this.turned);
  }

  /** The same for that of the world. @returns {Matrix} */
  get ofWorld() {
    return this.sector && this.turned > 0 ? after(this.ofSector, undone(placementOf(this.sector).bent)) : [1, 0, 0, 1, 0, 0];
  }

  /** How much is seen of the land of the sector, and of that of the world under it. */
  get seen() {
    return { sector: Math.min(1, this.turned / RISEN), world: 1 - Math.max(0, (this.turned - RISEN) / (1 - RISEN)) };
  }

  /** The place on the map of the sector that lies at one in the measure of the world. @param {Point} place */
  onSector(place) {
    return taken(undone(this.ofSector), place);
  }
}
