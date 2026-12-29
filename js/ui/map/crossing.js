// How the map of the world and that of a sector turn into each other as the player goes nearer or farther off.
// Both lie in one measure, that of the world. From far off there is only the world; nearer by, the map of the
// sector gone to comes up in the very place and shape the world has it in, and takes on its own shape until all of
// it just fits on the screen. From there on in there is only that.

import { fieldsOf } from '../../data/fields.js';
import { sectors } from '../../data/sectors.js';
import { isWhole } from '../../game/land.js';
import { extents, WORLD } from './measure.js';
import { placements } from './placements.js';
import { frame } from './tiles.js';
import { isOpen, sectorAt } from './world.js';

/** @typedef {import('./viewport.js').Box} Box */
/** @typedef {import('./viewport.js').Point} Point */
/** @typedef {import('./viewport.js').Screen} Screen */
/** Between which two scales one map turns into the other. @typedef {{ from: number, to: number }} Stretch */
/** A matrix as SVG takes it. @typedef {number[]} Matrix */

/** How many pixels one unit of a map takes at the nearest: of that of a sector, and of that of the world. */
const NEAREST = 3.2, WORLD_NEAREST = 1.6;
/** How many times farther off than where all of a sector fits on the screen its map begins to show. */
const LONG = 2.4;
/** How many times nearer than all of the world that is at the least, so that the world is there without it too. */
const AWAY = 1.1;
/** How many times nearer one has to go at the least for the one to become the other, where one is near the sector already. */
const SHORT = 1.6;
/** How near to its beginning or its end turning counts as not begun or done, as no scale comes out quite even. */
const EVEN = 1e-4;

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

/** All there is to see on the map of a sector, in the measure of the world. @param {string} sector */
export const wholeOf = sector => placed(sector, frame(fieldsOf.get(sector) ?? []));

/** The scale at which a box just fits on the screen. @param {Box} box @param {Screen} screen */
const scaleFor = ([, , wide, high], { width, height }) => Math.min(width / wide, height / high);

/** From where to where the world usually turns into a sector. @param {string} sector @param {Screen} screen @returns {Stretch} */
function stretchOf(sector, screen) {
  const to = scaleFor(wholeOf(sector), screen);
  return { from: Math.max(AWAY * scaleFor(extents[WORLD], screen), Math.min(WORLD_NEAREST, to / LONG)), to };
}

/** Between which places the middle of the screen may lie, along one side of a box. @param {number} start @param {number} all @param {number} long  how much of it the screen shows */
const middles = (start, all, long) => (long >= all ? [start + all / 2, start + all / 2] : [start + long / 2, start + all - long / 2]);

export class Crossing {
  /** From where to where it turns this time, if that is not where it usually does. @type {Stretch | null} */
  #stretch = null;

  /** @param {import('../../game/state.js').GameState} state @param {string} map  the one to begin with */
  constructor(state, map) {
    this.state = state;
    /** The open sector the player last went nearer to on the map of the world. @type {string | null} */
    this.meant = null;
    this.turnTo(map);
  }

  /** Goes over to a map at once. @param {string} map  the id of a sector, or that of the world */
  turnTo(map) {
    /** The sector whose map is there, or comes up; none on that of the world alone. @type {string | null} */
    this.sector = map === WORLD ? null : map;
    /** How far the world has turned into it: from none of it to one. */
    this.turned = this.sector ? 1 : 0;
    this.#stretch = null;
  }

  /** Whether there is a map of the world to go to yet: once a sector is the factory's as a whole. */
  get hasWorld() {
    return sectors.some(({ id }) => isWhole(this.state, id));
  }

  /** The map there is more of now. @returns {string} */
  get map() {
    return this.sector && this.turned >= .5 ? this.sector : WORLD;
  }

  /** How large one unit of the map of the sector is in the measure of the world. */
  get size() {
    return this.sector ? placementOf(this.sector).even[0] : 1;
  }

  /** What takes the map of the sector to where it lies now. @returns {Matrix} */
  get ofSector() {
    return this.#lying(this.turned);
  }

  /** The same for that of the world. @returns {Matrix} */
  get ofWorld() {
    return this.sector && this.turned > 0 ? after(this.ofSector, undone(placementOf(this.sector).bent)) : [1, 0, 0, 1, 0, 0];
  }

  /** The place on the map of the sector that lies at one on the screen's. @param {Point} place */
  onSector(place) {
    return taken(undone(this.ofSector), place);
  }

  /** The same on that of the world. @param {Point} place */
  onWorld(place) {
    return taken(undone(this.ofWorld), place);
  }

  /** How far off and how near one may come. @param {Screen} screen */
  scales(screen) {
    return {
      farthest: scaleFor(this.sector && !this.hasWorld ? wholeOf(this.sector) : extents[WORLD], screen),
      // On a very large screen all of a sector may be larger than that already.
      nearest: this.sector ? Math.max(NEAREST / this.size, (this.#stretch ?? stretchOf(this.sector, screen)).to) : WORLD_NEAREST,
    };
  }

  /** The part of the map the screen has to stay in: the nearer a sector, the more only that. @param {number} scale @param {Screen} screen @returns {Box} */
  room(scale, screen) {
    const turned = this.#turnedAt(scale, screen), [width, height] = [screen.width / scale, screen.height / scale];
    const world = extents[WORLD], own = this.sector ? wholeOf(this.sector) : world;
    const [[left, right], [top, foot]] = [[0, width], [1, height]].map(([side, long]) => {
      const [far, near] = [world, own].map(box => middles(box[side], box[side + 2], long));
      return far.map((end, i) => end + (near[i] - end) * turned);
    });
    return [left - width / 2, top - height / 2, right - left + width, foot - top + height];
  }

  /**
   * Goes nearer to a place, or farther off, and from the world to the sector there where that is what it comes to.
   * @param {Point} place @param {number} from  the scale now @param {number} to  the one asked for @param {Screen} screen
   * @returns {{ scale: number, place: Point }}  the scale that is allowed, and where what lies at the place lies then
   */
  go(place, from, to, screen) {
    if (to > from && this.turned === 0) this.#enter(place, from, to, screen);
    const { farthest, nearest } = this.scales(screen), scale = Math.max(farthest, Math.min(nearest, to));
    return { scale, place: this.sector ? taken(this.#lying(this.#turnedAt(scale, screen)), this.onSector(place)) : place };
  }

  /** Takes note of the scale the map is shown at. @param {number} scale @param {Screen} screen */
  settle(scale, screen) {
    this.turned = this.#turnedAt(scale, screen);
    if (this.turned === 0) this.sector = null;
    if (this.turned === 0 || this.turned === 1) this.#stretch = null;
  }

  /** @param {Point} place @param {number} from @param {number} to @param {Screen} screen */
  #enter(place, from, to, screen) {
    // Out at sea the nearest land is meant.
    const near = sectorAt(place, Infinity);
    this.meant = near && isOpen(this.state, near) ? near : null;
    this.sector = null;
    if (!this.meant) return;
    const usual = stretchOf(this.meant, screen);
    if (to <= usual.from) return;
    this.sector = this.meant;
    // Whoever comes over from a sector that shows later is nearer already than where this one begins to.
    this.#stretch = from > usual.from ? { from, to: Math.max(usual.to, from * SHORT) } : null;
  }

  /** @param {number} scale @param {Screen} screen */
  #turnedAt(scale, screen) {
    if (!this.sector) return 0;
    if (!this.hasWorld) return 1;
    const { from, to } = this.#stretch ?? stretchOf(this.sector, screen);
    const part = Math.max(0, Math.min(1, Math.log(scale / from) / Math.log(to / from)));
    return part < EVEN ? 0 : part > 1 - EVEN ? 1 : part * part * (3 - 2 * part);
  }

  /** What takes the map of the sector to where it lies when it has turned so far. @param {number} turned @returns {Matrix} */
  #lying(turned) {
    if (!this.sector) throw new Error('There is no sector on the map of the world alone.');
    const { bent, even: [size, east, south] } = placementOf(this.sector);
    return [size, 0, 0, size, east, south].map((end, i) => bent[i] + (end - bent[i]) * turned);
  }
}
