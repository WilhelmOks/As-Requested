// The landscape under the fields, worked out as one relief: how high every place is and what colour
// it has, lit the way the ducks are (see js/ui/raymarch.js) and seen from above at a slant. What a field
// is like is taken from js/data/fields.js and flows into its neighbours; what runs across fields comes from
// geography.js. A picture can be made in pieces, which fit together.

import { abroad, fields, lakes as lakeFields } from '../../js/data/fields.js';
import { EXTENT, FIELD, LIGHT, RISE, unit } from '../../js/ui/map/measure.js';
import { towns } from '../../js/ui/map/towns.js';
import { bays, lakes, ranges, rivers } from './geography.js';
import { hash, layered, noise, ridged } from './noise.js';

/** @typedef {[number, number, number]} Colour  red, green and blue, up to 255 */

/** @param {number} value @param {number} from @param {number} to */
const smooth = (value, from, to) => {
  const part = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return part * part * (3 - 2 * part);
};
/** @param {number} a @param {number} b @param {number} part */
const mix = (a, b, part) => a + (b - a) * part;
/** @param {number} hex @returns {Colour} */
const rgb = hex => [hex >> 16, hex >> 8 & 255, hex & 255];

// ---------- What every place is like, on a coarse grid ----------

/** The distance between two places of the coarse grid. */
const STEP = 4;
/** How far beyond the picture the coarse grid goes. */
const ROOM = 80;
const GRID = { x: EXTENT[0] - ROOM, y: EXTENT[1] - ROOM, wide: Math.ceil((EXTENT[2] + 2 * ROOM) / STEP) + 1, high: Math.ceil((EXTENT[3] + 2 * ROOM) / STEP) + 1 };
/** How far a field reaches into its neighbours, for its kind of land and for being land at all. */
const BLEND = 52, LAND_REACH = 55;
/** How much land there has to be round a place for it to lie dry. */
const SHORE = .47;

const KINDS = /** @type {const} */ (['mountains', 'desert', 'plains', 'farmland', 'forest']);

/** What the land of others is like, for which there are no fields. @param {{ x: number, y: number }} at @returns {typeof KINDS[number]} */
function kindAbroad({ x, y }) {
  if (y > 0) return y > 5 && x > -2.6 ? 'forest' : 'desert';
  if (x < -4.6) return 'forest';
  if (x < -2.2) return 'mountains';
  return y > -1.5 && x < 0 ? 'plains' : 'forest';
}

/** A way through some places, rounded off, as places at most a unit apart. @param {[number, number][]} along */
function rounded(along) {
  /** @type {[number, number][]} */
  const way = [];
  for (let i = 0; i + 1 < along.length; i++) {
    const [p0, p1, p2, p3] = [along[Math.max(0, i - 1)], along[i], along[i + 1], along[Math.min(along.length - 1, i + 2)]];
    const steps = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const at = (/** @type {0 | 1} */ c) => .5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t);
      way.push([at(0), at(1)]);
    }
  }
  way.push(along[along.length - 1]);
  return way;
}

/** How near the way through some places every place of the coarse grid is: one on it, zero from `wide` off. @param {[number, number][]} along @param {number} wide @param {(at: number, near: number) => void} mark */
function nearWay(along, wide, mark) {
  /** @type {Map<number, number>} */
  const best = new Map();
  const reach = Math.ceil(wide / STEP);
  for (const [x, y] of rounded(along)) {
    const i0 = Math.round((x - GRID.x) / STEP), j0 = Math.round((y - GRID.y) / STEP);
    for (let j = Math.max(0, j0 - reach); j <= Math.min(GRID.high - 1, j0 + reach); j++) for (let i = Math.max(0, i0 - reach); i <= Math.min(GRID.wide - 1, i0 + reach); i++) {
      const near = 1 - Math.hypot(GRID.x + i * STEP - x, GRID.y + j * STEP - y) / wide;
      const at = j * GRID.wide + i;
      if (near > (best.get(at) ?? 0)) best.set(at, near);
    }
  }
  for (const [at, near] of best) mark(at, near);
}

/** The layers of the coarse grid: how much it is land, how much of each kind, how much abroad, and how much a range lies there. */
function survey() {
  const size = GRID.wide * GRID.high;
  const layer = () => new Float32Array(size);
  const out = { land: layer(), kinds: KINDS.map(layer), abroad: layer(), range: layer() };
  const places = [
    ...[...fields.values()].map(field => ({ x: field.x, y: field.y, kind: field.terrain, isAbroad: false })),
    ...lakeFields.map(at => ({ ...at, kind: /** @type {const} */ ('forest'), isAbroad: false })),
    ...abroad.map(at => ({ ...at, kind: kindAbroad(at), isAbroad: true })),
  ].map(place => ({ ...place, x: place.x * FIELD, y: place.y * FIELD, k: KINDS.indexOf(place.kind) }));
  // As much as there is in the middle of endless land.
  const full = Math.PI * LAND_REACH ** 2 / (FIELD * FIELD * Math.sqrt(3) / 2);
  for (let j = 0; j < GRID.high; j++) for (let i = 0; i < GRID.wide; i++) {
    const at = j * GRID.wide + i, x = GRID.x + i * STEP, y = GRID.y + j * STEP;
    let land = 0, all = 0, foreign = 0;
    for (const place of places) {
      const off = (place.x - x) ** 2 + (place.y - y) ** 2;
      land += Math.exp(-off / LAND_REACH ** 2);
      const weight = Math.exp(-off / BLEND ** 2);
      out.kinds[place.k][at] += weight;
      if (place.isAbroad) foreign += weight;
      all += weight;
    }
    out.land[at] = land / full;
    out.abroad[at] = foreign / (all + 1e-12);
    for (const kind of out.kinds) kind[at] /= all + 1e-12;
  }
  for (const bay of bays) nearWay(bay.along, bay.wide * 2, (at, near) => { out.land[at] = Math.min(out.land[at], Math.max(SHORE - .16, out.land[at] - smooth(near, 0, 1) * 1.1)); });
  for (const range of ranges) nearWay(range.along, range.wide * 1.5, (at, near) => { out.range[at] = Math.max(out.range[at], range.height * smooth(near, 0, .75)); });
  return out;
}

/** @type {ReturnType<typeof survey> | null} */
let surveyed = null;

/** A layer of the coarse grid at any place. @param {Float32Array} layer @param {number} x @param {number} y */
function read(layer, x, y) {
  const gx = Math.max(0, Math.min(GRID.wide - 1.001, (x - GRID.x) / STEP)), gy = Math.max(0, Math.min(GRID.high - 1.001, (y - GRID.y) / STEP));
  const i = gx | 0, j = gy | 0, u = gx - i, v = gy - j, at = j * GRID.wide + i;
  return (layer[at] * (1 - u) + layer[at + 1] * u) * (1 - v) + (layer[at + GRID.wide] * (1 - u) + layer[at + GRID.wide + 1] * u) * v;
}

/** How far from the water it still matters how far it is. */
const REACH = 20;

/** The rivers as places along their way, with half their width there, winding as they go. */
const streams = rivers.map(({ from, to, along }, salt) => {
  const way = rounded(along);
  return way.map(([x, y], i) => {
    const part = i / (way.length - 1);
    const [before, after] = [way[Math.max(0, i - 1)], way[Math.min(way.length - 1, i + 1)]];
    const [dx, dy] = [after[0] - before[0], after[1] - before[1]];
    const long = Math.hypot(dx, dy) || 1;
    const sway = (noise(i / 17, 0, 400 + salt) * 7 + noise(i / 7, 0, 430 + salt) * 2.4) * smooth(Math.min(part, 1 - part), 0, .08);
    return { x: x - dy / long * sway, y: y + dx / long * sway, half: mix(from, to, part) / 2 * smooth(part, -.03, .14) };
  });
});

/**
 * How far it is to the bank of a river or the shore of a lake, less than nothing in the water and never
 * more than REACH. Worked out on a grid finer than any bend and coarser than the picture.
 * @param {number} left @param {number} top @param {number} width @param {number} height
 * @returns {(x: number, y: number) => number}
 */
function banksOf(left, top, width, height) {
  const step = .5;
  const w = Math.ceil(width / step) + 2, h = Math.ceil(height / step) + 2;
  const off = new Float32Array(w * h).fill(REACH);
  /** @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 @param {(x: number, y: number) => number} far */
  const nearer = (x0, y0, x1, y1, far) => {
    const i0 = Math.max(0, Math.floor((x0 - left) / step)), i1 = Math.min(w - 1, Math.ceil((x1 - left) / step));
    const j0 = Math.max(0, Math.floor((y0 - top) / step)), j1 = Math.min(h - 1, Math.ceil((y1 - top) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) off[j * w + i] = Math.min(off[j * w + i], far(left + i * step, top + j * step));
  };
  for (const stream of streams) for (let i = 0; i + 1 < stream.length; i++) {
    const [p, q] = [stream[i], stream[i + 1]];
    const [dx, dy] = [q.x - p.x, q.y - p.y], long = dx * dx + dy * dy || 1, room = REACH + p.half;
    nearer(Math.min(p.x, q.x) - room, Math.min(p.y, q.y) - room, Math.max(p.x, q.x) + room, Math.max(p.y, q.y) + room, (x, y) => {
      const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (y - p.y) * dy) / long));
      return Math.hypot(x - p.x - dx * t, y - p.y - dy * t) - p.half - (q.half - p.half) * t;
    });
  }
  for (const { rounds } of lakes) {
    const room = Math.max(...rounds.map(([, , rx, ry]) => Math.max(rx, ry))) + REACH;
    const [xs, ys] = [rounds.map(r => r[0]), rounds.map(r => r[1])];
    nearer(Math.min(...xs) - room, Math.min(...ys) - room, Math.max(...xs) + room, Math.max(...ys) + room, (x, y) => {
      const wx = x + noise(x / 13, y / 13, 71) * 6, wy = y + noise(x / 13, y / 13, 72) * 6;
      return Math.min(...rounds.map(([cx, cy, rx, ry]) => (Math.hypot((wx - cx) / rx, (wy - cy) / ry) - 1) * Math.min(rx, ry)));
    });
  }
  return (x, y) => {
    const gx = (x - left) / step, gy = (y - top) / step, i = gx | 0, j = gy | 0, u = gx - i, v = gy - j, at = j * w + i;
    return (off[at] * (1 - u) + off[at + 1] * u) * (1 - v) + (off[at + w] * (1 - u) + off[at + w + 1] * u) * v;
  };
}

// ---------- Colours ----------

const LOOK = {
  grass: rgb(0xA3CC5A), meadow: rgb(0xC3CF63), dry: rgb(0xD9C56E), wood: rgb(0x6DAA50),
  sand: rgb(0xF1CC83), dune: rgb(0xE9BB6B), beach: rgb(0xF6E2A9), mesa: rgb(0xDB8450), strata: rgb(0xB95A35), cap: rgb(0xEBAA70),
  rock: rgb(0xB3A59C), cliff: rgb(0x8C8288), snow: rgb(0xFFFFFF), alp: rgb(0x8FB65A),
  shallow: rgb(0x86DCEF), sea: rgb(0x47AFE6), deep: rgb(0x2F8AD0), river: rgb(0x55BDEE), foam: rgb(0xE4F8FD),
  town: rgb(0xD8D3C8),
};
const CROPS = [rgb(0xEBCB55), rgb(0xDDB64A), rgb(0xA9CC52), rgb(0x86B947), rgb(0xCFA763), rgb(0xF0DB84), rgb(0x6FAE4C)];
const ROUND_TREES = [rgb(0x4FA64C), rgb(0x62B653), rgb(0x3F9550), rgb(0x7DBD4E)], POINTED_TREES = [rgb(0x2F8A5B), rgb(0x3A9A62), rgb(0x277A57)];

// ---------- The relief ----------

/** The highest there can be, and with it how far a piece has to look beyond its edge. */
const TOP = 46;
/** Towards the viewer, and halfway between there and the light, where things shine. */
const TOWARD = unit([0, .62, .78]);
const HALF = unit([LIGHT[0] + TOWARD[0], LIGHT[1] + TOWARD[1], LIGHT[2] + TOWARD[2]]);
/** The size of a square of farmland. */
const CROP = { wide: 15, high: 10.5 };
/** How far round onto the unlit side the light reaches; how much comes from the sky and how much from the light. */
const WRAP = .3, SKY = .3, LAMP = .62;
/** The brightness at which a thing has its own colour, and how much more makes it brightest. */
const BASE_AT = .7, LIGHT_SPAN = .42;

/** Places are looked up a little beside where they are, so that no edge of a field shows. @param {number} x @param {number} y @param {number} salt */
const aside = (x, y, salt) => layered(x / 62, y / 62, 3, salt) * 42;

/** How far it is to the sea, less than nothing in it. @param {number} x @param {number} y */
function coastAt(x, y) {
  const { land } = surveyed ??= survey();
  return (read(land, x + layered(x / 46, y / 46, 4, 21) * 34, y + layered(x / 46, y / 46, 4, 31) * 34) - SHORE) * 92;
}

/** How mountainous a place is, up to one. @param {number} x @param {number} y */
export function mountainsAt(x, y) {
  const { kinds, range } = surveyed ??= survey();
  const wx = x + aside(x, y, 1), wy = y + aside(x, y, 11);
  return Math.max(smooth(read(kinds[0], wx, wy), .22, .85) * .92, read(range, (wx + x) / 2, (wy + y) / 2));
}

/** How much a place belongs to a town: one inside, zero well outside. @param {number} x @param {number} y */
function townAt(x, y) {
  let most = 0;
  for (const { x: tx, y: ty, reach } of towns) {
    if (Math.abs(x - tx) < reach * 2 && Math.abs(y - ty) < reach * 2) most = Math.max(most, 1 - smooth(Math.hypot(x - tx, (y - ty) * 1.35) / reach, 1, 1.45));
  }
  return most;
}

/**
 * A piece of the picture by day and by night, as red, green and blue one pixel after another.
 * @param {{ x: number, y: number, wide: number, high: number, fine: number }} piece  left and top in the measure of the map, width and height in pixels, and pixels to a unit
 */
export function renderPiece({ x: left, y: top, wide, high, fine }) {
  surveyed ??= survey();
  const { kinds, abroad: foreign } = surveyed;
  const px = 1 / fine;
  const margin = Math.ceil((TOP + 6) * fine);
  const w = wide + 2 * margin, h = high + 2 * margin;
  const x0 = left - margin * px, y0 = top - margin * px;
  const size = w * h;
  const height = new Float32Array(size), shore = new Float32Array(size), woods = new Float32Array(size), rocky = new Float32Array(size), colour = new Uint8ClampedArray(size * 3);
  /** Where a tree stands, which shines a little, as the ducks do. */
  const shine = new Uint8Array(size);

  const banks = banksOf(x0, y0, w * px, h * px);
  const bank = new Float32Array(size);

  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const at = j * w + i, x = x0 + (i + .5) * px, y = y0 + (j + .5) * px;
    bank[at] = banks(x, y);
    const coast = coastAt(x, y);
    const water = Math.min(coast, bank[at]);
    shore[at] = water;
    const abroadHere = read(foreign, x, y);
    if (water < 0) {
      height[at] = 0;
      const isSea = coast < 0 && coast <= bank[at] + 2;
      const deep = isSea ? smooth(-coast, 4, 46) : smooth(-water, 1, 14) * .7;
      const near = isSea ? smooth(-coast, 0, 9) : smooth(-water, 0, 3);
      const swell = layered(x / 38, y / 16, 2, 91);
      const line = isSea ? Math.max(1 - smooth(-coast, .4, 1.7), (1 - smooth(Math.abs(-coast - 6.4 - swell * 2), .3, 1)) * .5) : (1 - smooth(-water, .15, .9)) * .6;
      for (let c = 0; c < 3; c++) {
        const body = isSea ? mix(mix(LOOK.shallow[c], LOOK.sea[c], near), LOOK.deep[c], deep) : mix(mix(LOOK.shallow[c], LOOK.river[c], near), LOOK.sea[c], deep);
        // Calm towards the edge of the picture, where the page goes on in one colour.
        colour[at * 3 + c] = mix(body, LOOK.foam[c], line * .75) + (isSea ? swell * 9 * smooth(-coast, 90, 20) : 0);
      }
      continue;
    }
    const wx = x + aside(x, y, 1), wy = y + aside(x, y, 11);
    const town = townAt(x, y);
    const d = read(kinds[1], wx, wy), p = read(kinds[2], wx, wy), a = read(kinds[3], wx, wy), f = read(kinds[4], wx, wy);
    const mask = mountainsAt(x, y) * (1 - town);
    rocky[at] = mask;
    // Rivers cut into the land, and the land comes down to the sea.
    const valley = smooth(bank[at], 0, 5 + 13 * mask) * smooth(coast, 0, 14);
    const lowland = 1.1 * smooth(water, 0, 2.2) + (2.2 + layered(x / 34, y / 34, 2, 41) * 5) * valley * smooth(water, 0, 14);
    const crest = ridged(x / 52 + 3, y / 60, 4, 51);
    const mountain = mask > 0 ? mask * smooth(mask, 0, .08) * (5 + 37 * crest ** .9 * (.55 + .45 * mask)) * valley : 0;
    const dry = smooth(d, .42, .75);
    let ground = lowland + mountain;

    // Table mountains in the desert, in two steps, and dunes between them.
    let plateau = 0, dune = 0;
    if (dry > 0) {
      const table = layered(x / 30 + 9, y / 24, 3, 61) - .02 * mask;
      plateau = (smooth(table, .17, .215) * 7 + smooth(table, .3, .335) * 6) * smooth(dry, .3, .9) * smooth(bank[at], 1, 4) * smooth(coast, 6, 16) * (1 - smooth(mask, .15, .45)) * (1 - town);
      const wave = (x * .35 + y + layered(x / 40, y / 40, 2, 65) * 26) / 9;
      const phase = wave - Math.floor(wave);
      dune = (phase < .72 ? phase / .72 : (1 - phase) / .28) ** 1.5 * 1.9 * dry * smooth(noise(x / 44, y / 44, 67), -.25, .25) * valley * (1 - smooth(mask, .1, .4)) * (1 - smooth(plateau, 0, 2)) * (1 - town);
      ground += plateau + dune;
    }
    height[at] = ground;

    // The colour of the ground.
    const patch = layered(x / 19, y / 19, 3, 81);
    const tone = smooth(p + patch * .35, .3, .8);
    const drought = smooth(p * smooth(-x, -40, 160) + patch * .3 + d * .9, .4, 1.05);
    const clearing = smooth(layered(x / 40, y / 32, 2, 83), .06, .2);
    const wood = smooth(f + patch * .3, .35, .75) * (1 - clearing);
    for (let c = 0; c < 3; c++) {
      let v = mix(LOOK.grass[c], LOOK.meadow[c], tone);
      v = mix(v, LOOK.dry[c], drought * .8);
      v = mix(v, LOOK.wood[c], wood * .85);
      v = mix(v, mix(LOOK.sand[c], LOOK.dune[c], smooth(patch, -.2, .3)), dry);
      colour[at * 3 + c] = v;
    }
    woods[at] = Math.max(f * smooth(patch, -.55, -.1) * (1 - .94 * clearing), .75 * smooth(mask, .06, .2) * (1 - smooth(mask, .5, .75)) * (1 - dry)) * (1 - .8 * dry) * (1 - town);

    // Farmland is squares, each as a whole or not at all.
    if (a > .12) {
      const turn = .16, u = x * Math.cos(turn) - y * Math.sin(turn), v = x * Math.sin(turn) + y * Math.cos(turn);
      const row = Math.floor(v / CROP.high), shift = hash(row, 3, 101) - .5, across = u / CROP.wide + shift, col = Math.floor(across);
      const [mu, mv] = [(col + .5 - shift) * CROP.wide, (row + .5) * CROP.high];
      const sx = mu * Math.cos(turn) + mv * Math.sin(turn), sy = -mu * Math.sin(turn) + mv * Math.cos(turn);
      const share = read(kinds[3], sx + aside(sx, sy, 1), sy + aside(sx, sy, 11));
      if (share + (hash(row, col, 103) - .5) * .5 > .5 && mask < .12 && townAt(sx, sy) < .1) {
        const kind = hash(row, col, 104);
        const crop = CROPS[kind * CROPS.length | 0];
        const [ex, ey] = [Math.min(across - col, 1 - across + col) * CROP.wide, Math.min(v / CROP.high - row, 1 - v / CROP.high + row) * CROP.high];
        const edge = Math.min(ex, ey);
        const inside = smooth(edge, .5, .95) * smooth(water, 1.6, 2.6);
        const drill = .5 + .5 * Math.sin((hash(row, col, 105) < .5 ? u : v) * 4.4);
        for (let c = 0; c < 3; c++) colour[at * 3 + c] = mix(colour[at * 3 + c], crop[c] * (.93 + .07 * drill), inside);
        height[at] += inside * (.5 + kind * 1.1);
        woods[at] *= 1 - inside;
      }
    }

    // Bare rock where it is high, and snow above.
    const bare = smooth(mountain + patch * 5, 9, 17), snow = smooth(mountain + patch * 4 - smooth(y, 60, 300) * 5, 21, 25);
    const rust = dry * .75;
    for (let c = 0; c < 3; c++) {
      let v = mix(colour[at * 3 + c], mix(LOOK.alp[c], LOOK.sand[c], rust), smooth(mountain, 2, 9) * .7);
      v = mix(v, mix(LOOK.rock[c], LOOK.mesa[c], rust * .8), bare);
      v = mix(v, LOOK.snow[c], snow);
      if (plateau > .3) {
        const layer = .5 + .5 * Math.sin((ground + noise(x / 12, y / 12, 68) * .8) * 2.1);
        const isTop = smooth(plateau, 6, 6.9) * (1 - smooth(plateau, 7.05, 7.6)) + smooth(plateau, 12.2, 12.9);
        v = mix(v, mix(mix(LOOK.mesa[c], LOOK.strata[c], layer), LOOK.cap[c], Math.min(1, isTop)), smooth(plateau, .3, 1.4));
      }
      if (coast < 4 && bank[at] > coast) v = mix(LOOK.beach[c], v, smooth(coast + patch * 2, 1.6, 3.4));
      colour[at * 3 + c] = mix(v, LOOK.town[c], smooth(town, .1, .8) * .8);
    }
  }

  // Trees, as rounds and points standing on the ground.
  /** @param {number} cx @param {number} cy @param {number} r @param {(dx: number, dy: number, at: number) => void} each */
  const around = (cx, cy, r, each) => {
    const i0 = Math.max(0, Math.floor((cx - r - x0) * fine)), i1 = Math.min(w - 1, Math.ceil((cx + r - x0) * fine));
    const j0 = Math.max(0, Math.floor((cy - r - y0) * fine)), j1 = Math.min(h - 1, Math.ceil((cy + r - y0) * fine));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) each(x0 + (i + .5) * px - cx, y0 + (j + .5) * px - cy, j * w + i);
  };
  const apart = 5.4;
  for (let gj = Math.floor((y0 - 8) / apart); gj <= Math.ceil((y0 + h * px + 8) / apart); gj++) for (let gi = Math.floor((x0 - 8) / apart); gi <= Math.ceil((x0 + w * px + 8) / apart); gi++) {
    const tx = (gi + .5 + (hash(gi, gj, 201) - .5) * .8) * apart, ty = (gj + .5 + (hash(gi, gj, 202) - .5) * .8) * apart;
    const i = Math.floor((tx - x0) * fine), j = Math.floor((ty - y0) * fine);
    if (i < 1 || j < 1 || i >= w - 1 || j >= h - 1) continue;
    const at = j * w + i;
    if (shore[at] < 2.4 || height[at] > 19 || hash(gi, gj, 203) > woods[at] * 1.05 + .015) continue;
    const slope = Math.hypot(height[at + 1] - height[at - 1], height[at + w] - height[at - w]) * fine / 2;
    if (slope > 1.5) continue;
    const isPointed = hash(gi, gj, 204) < smooth(-tx, -60, 330) * .75 + smooth(-ty, -90, 60) * .5 + rocky[at];
    const r = 2.5 + hash(gi, gj, 205) * 1.4, tall = isPointed ? r * 2.7 : r * 1.5, foot = height[at];
    const paints = isPointed ? POINTED_TREES : ROUND_TREES, paint = paints[hash(gi, gj, 206) * paints.length | 0];
    around(tx, ty, r, (dx, dy, here) => {
      const off = Math.sqrt(dx * dx + dy * dy) / r;
      if (off >= 1) return;
      const up = foot + (isPointed ? tall * (1 - off) * (1 + .1 * Math.sin(off * 14)) : r * .5 + tall * Math.sqrt(1 - off * off) * .8);
      if (up <= height[here]) return;
      height[here] = up;
      shine[here] = 1;
      for (let c = 0; c < 3; c++) colour[here * 3 + c] = paint[c];
    });
  }

  const { day, night } = light({ w, h, fine, height, colour, shine, shore, x0, y0, foreign });
  return { day: slanted(day, height, w, h, margin, wide, high, fine), night: slanted(night, height, w, h, margin, wide, high, fine) };
}

/** How far it is to any water, less than nothing in it, for the places of a part of the map. @param {number} left @param {number} top @param {number} width @param {number} height */
export function shoreOf(left, top, width, height) {
  const banks = banksOf(left, top, width, height);
  return (/** @type {number} */ x, /** @type {number} */ y) => Math.min(banks(x, y), coastAt(x, y));
}

/** Values smoothed over a square. @param {Float32Array} from @param {number} w @param {number} h @param {number} reach  in pixels */
function blurred(from, w, h, reach) {
  const across = new Float32Array(from.length), out = new Float32Array(from.length), long = 2 * reach + 1;
  for (let j = 0; j < h; j++) {
    let sum = 0;
    for (let i = -reach; i <= reach; i++) sum += from[j * w + Math.max(0, i)];
    for (let i = 0; i < w; i++) {
      across[j * w + i] = sum / long;
      sum += from[j * w + Math.min(w - 1, i + reach + 1)] - from[j * w + Math.max(0, i - reach)];
    }
  }
  for (let i = 0; i < w; i++) {
    let sum = 0;
    for (let j = -reach; j <= reach; j++) sum += across[Math.max(0, j) * w + i];
    for (let j = 0; j < h; j++) {
      out[j * w + i] = sum / long;
      sum += across[Math.min(h - 1, j + reach + 1) * w + i] - across[Math.max(0, j - reach) * w + i];
    }
  }
  return out;
}

/** Lights the relief, by day and by the moon. @param {{ w: number, h: number, fine: number, height: Float32Array, colour: Uint8ClampedArray, shine: Uint8Array, shore: Float32Array, x0: number, y0: number, foreign: Float32Array }} relief */
function light({ w, h, fine, height, colour, shine, shore, x0, y0, foreign }) {
  const day = new Uint8ClampedArray(w * h * 3), night = new Uint8ClampedArray(w * h * 3);
  const near = blurred(height, w, h, Math.round(2 * fine)), wideOff = blurred(height, w, h, Math.round(7 * fine));
  const flat = Math.hypot(LIGHT[0], LIGHT[1]), climb = LIGHT[2] / flat;
  const [sx, sy] = [LIGHT[0] / flat, LIGHT[1] / flat];
  /** How far towards the light something is looked for that stands in its way, in units. */
  const looks = [.5, 1, 1.7, 2.6, 3.8, 5.4, 7.5, 10, 13, 17, 22, 28, 35];
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const at = j * w + i, here = height[at];
    const gx = (height[at - 1] - height[at + 1]) * fine / 2, gy = (height[at - w] - height[at + w]) * fine / 2;
    const long = Math.sqrt(gx * gx + gy * gy + 1), nx = gx / long, ny = gy / long, nz = 1 / long;
    let shade = 0;
    for (const off of looks) {
      const si = i + Math.round(sx * off * fine), sj = j + Math.round(sy * off * fine);
      if (si < 0 || sj < 0 || si >= w || sj >= h) break;
      const over = height[sj * w + si] - here - climb * off;
      if (over > 0) shade = Math.max(shade, Math.min(1, over / (.25 + off * .09)));
    }
    const hollow = Math.max(-.6, Math.min(1, (near[at] - here) * .16 + (wideOff[at] - here) * .055));
    const open = Math.max(0, Math.min(1.25, 1 - hollow * .7));
    const lamp = Math.max(0, (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2] + WRAP) / (1 + WRAP)) * (1 - .62 * shade);
    const b = SKY * (.5 + .5 * nz) * (.3 + .7 * open) + LAMP * lamp * (.5 + .5 * open);
    const facing = Math.max(0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]);
    const isWater = shore[at] < 0 && here === 0;
    const gloss = isWater ? 0 : (shine[at] ? facing ** 22 * .34 : facing ** 40 * .07) * (1 - shade);
    const theirs = smooth(read(foreign, x0 + (i + .5) / fine, y0 + (j + .5) / fine), .4, .6) * (isWater ? 0 : 1);
    const [r, g, bl] = [colour[at * 3], colour[at * 3 + 1], colour[at * 3 + 2]], grey = r * .3 + g * .55 + bl * .15;
    for (let c = 0; c < 3; c++) {
      const own = mix(colour[at * 3 + c], mix(grey, [226, 219, 204][c], .55), theirs * .72);
      const dark = own * [.42, .42, .56][c];
      const bright = own + (255 - own) * .42;
      const lit = b <= BASE_AT ? mix(dark, own, Math.max(0, b) / BASE_AT) : mix(own, bright, Math.min(1, (b - BASE_AT) / LIGHT_SPAN));
      day[at * 3 + c] = lit + (255 - lit) * gloss;
      const calm = mix(grey, colour[at * 3 + c], .74) * [.3, .37, .56][c];
      const moon = calm * (.32 + .95 * Math.max(0, b) / BASE_AT) + Math.max(0, b - BASE_AT) * [26, 34, 52][c];
      night[at * 3 + c] = mix(moon * (isWater ? .62 : 1), [15, 18, 28][c], theirs * .6) + 255 * gloss * .28;
    }
  }
  return { day, night };
}

/** Seen at a slant: what is high moves up the picture and hides what lies behind it. @param {Uint8ClampedArray} from @param {Float32Array} height @param {number} w @param {number} h @param {number} margin @param {number} wide @param {number} high @param {number} fine */
function slanted(from, height, w, h, margin, wide, high, fine) {
  const out = new Uint8ClampedArray(wide * high * 3);
  const inward = Math.round(.5 * fine);
  for (let i = 0; i < wide; i++) {
    let reached = h;
    for (let j = h - 2; j > 0; j--) {
      const at = j * w + i + margin;
      const up = Math.round(j - height[at] * RISE * fine);
      // The very edge of a tree is lit unevenly, so its front takes the light from a little further in.
      const inner = at - inward * w;
      const lit = (reached - up > 2 && j > inward && Math.abs(height[inner] - height[at]) < 2.5 ? inner : at) * 3;
      for (let row = Math.min(reached - 1, margin + high - 1); row >= up && row >= margin; row--) {
        const to = ((row - margin) * wide + i) * 3;
        out[to] = from[lit]; out[to + 1] = from[lit + 1]; out[to + 2] = from[lit + 2];
      }
      if (up < reached) reached = up;
    }
  }
  return out;
}
