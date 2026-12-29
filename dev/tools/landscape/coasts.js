// The coasts and borders of the earth, out of the countries of Natural Earth (public domain), which are
// no part of this project: whoever draws a map that needs them says where the file is.

import { existsSync, readFileSync } from 'node:fs';
import { sectors } from '../../js/data/sectors.js';

/** @typedef {[number, number]} Point */
/** @typedef {(lon: number, lat: number) => Point} Projection  onto a map, in thousands of kilometres east and south */
/** @typedef {{ country: string, region: string, rings: Point[][] }} Piece  a stretch of land of one country, in degrees: its coast, and the holes in it */
/** @typedef {import('./relief.js').Grid} Grid */

const SOURCE = 'https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson';

/** The degree of longitude along which the map of the world is cut, through the Bering Strait. */
export const CUT = -169;
/** The same degree, counted from the cut on. @param {number} lon */
export const fromCut = lon => ((lon - CUT) % 360 + 360) % 360 + CUT;

/** Which countries belong to which sector, looked through in this order; whoever is in none so far belongs to the first that takes it. @type {[string, (piece: Piece) => boolean][]} */
const belongs = [
  // Alaska and Hawaii belong to nobody, as the map of the USA has neither.
  ['usa', ({ country, rings: [[[lon, lat]]] }) => country === 'USA' && lon > -128 && lat > 24],
  ['canada', ({ country }) => ['CAN', 'SPM', 'GRL'].includes(country)],
  ['latin-america', ({ region }) => ['Central America', 'Caribbean', 'South America'].includes(region)],
  ['russia', ({ country }) => country === 'RUS'],
  ['europe', ({ region }) => region.includes('Europe')],
  ['africa', ({ region }) => region.includes('Africa')],
  ['western-asia', ({ country, region }) => ['Western Asia', 'Central Asia'].includes(region) || ['IRN', 'AFG'].includes(country)],
  ['southern-asia', ({ region }) => ['Southern Asia', 'South-Eastern Asia'].includes(region)],
  ['eastern-asia', ({ region }) => region === 'Eastern Asia'],
  ['australia', ({ region }) => ['Australia and New Zealand', 'Melanesia'].includes(region)],
  ['antarctica', ({ country }) => country === 'ATA'],
];
if (sectors.some(({ id }) => !belongs.some(([sector]) => sector === id)) || belongs.length !== sectors.length) throw new Error('The sectors are not those there are countries for.');

/** All land there is. @param {string | undefined} file  the countries @returns {Piece[]} */
export function readLand(file) {
  if (!file || !existsSync(file)) throw new Error(`The coasts are missing${file ? `: there is no ${file}` : ''}. Say where the countries of Natural Earth are; they are to be had at ${SOURCE}.`);
  /** @type {{ features: { properties: Record<string, string>, geometry: { type: string, coordinates: any } }[] }} */
  const { features } = JSON.parse(readFileSync(file, 'utf8'));
  return features.flatMap(({ properties: { ADM0_A3: id, SUBREGION: sub }, geometry: { type, coordinates } }) =>
    /** @type {Point[][][]} */ (type === 'Polygon' ? [coordinates] : coordinates).map(rings => {
      const [lon, lat] = rings[0][0];
      // What lies far from the rest of its country goes with what is round it, and Crimea with Ukraine.
      if (id === 'RUS' && lon > 32 && lon < 37 && lat > 44 && lat < 46.5) return { country: 'UKR', region: 'Eastern Europe', rings };
      if (id === 'FRA' && lat < 20) return { country: 'GUF', region: lon > 0 ? 'Eastern Africa' : lon > -56 ? 'South America' : 'Caribbean', rings };
      return { country: id, region: sub, rings };
    })).filter(({ country, rings }) => country !== 'USA' || fromCut(rings[0][0][0]) < 150); // the last of the Aleutians lie beyond the cut
}

/** The land of each sector. @param {Piece[]} land @returns {Map<string, Piece[]>} */
export function bySector(land) {
  /** @type {Map<string, Piece[]>} */
  const sorted = new Map(belongs.map(([id]) => [id, []]));
  for (const piece of land) {
    const at = belongs.find(([, holds]) => holds(piece));
    if (at) sorted.get(at[0])?.push(piece);
  }
  return sorted;
}

/** @param {Point} at */
const key = ([x, y]) => `${x.toFixed(4)} ${y.toFixed(4)}`;

/** Whether a longitude is that of the date line, along which the file cuts land in two. @param {number} lon */
const isDateLine = lon => Math.abs(Math.abs(lon) - 180) < .001;

/** A ring with a place on the date line wherever any land has one there, so that both sides of a cut have the same edges. @param {Point[]} ring @param {number[]} cuts  the latitudes of those, from the south */
const cutAlike = (ring, cuts) => ring.flatMap(([lon, lat], i) => {
  const [before, from] = ring[i - 1] ?? [0, 0];
  if (!isDateLine(lon) || !isDateLine(before)) return [/** @type {Point} */ ([lon, lat])];
  const between = cuts.filter(cut => cut > Math.min(from, lat) && cut < Math.max(from, lat));
  return [...(from < lat ? between : between.reverse()), lat].map(cut => /** @type {Point} */ ([lon, cut]));
});

/** The outlines of some land taken together: every edge two pieces share falls away. In degrees, counted from the cut on. @param {Piece[]} land @returns {Point[][]} */
export function outlinesOf(land) {
  /** @type {Map<string, [Point, Point]>} */
  const edges = new Map();
  const cuts = [...new Set(land.flatMap(({ rings }) => rings.flat()).filter(([lon]) => isDateLine(lon)).map(([, lat]) => lat))].sort((a, b) => a - b);
  for (const { country, rings } of land) for (const ring of rings) {
    const along = country === 'ATA' && ring.length > 1000 ? closedAtPole(ring) : cutAlike(ring, cuts).map(([lon, lat]) => /** @type {Point} */ ([fromCut(lon), lat]));
    for (let i = 1; i < along.length; i++) {
      const [a, b] = [key(along[i - 1]), key(along[i])];
      if (a === b || Math.abs(along[i][0] - along[i - 1][0]) > 180) continue;
      if (!edges.delete(`${b}|${a}`)) edges.set(`${a}|${b}`, [along[i - 1], along[i]]);
    }
  }
  /** @type {Map<string, [Point, Point][]>} */
  const from = new Map();
  for (const edge of edges.values()) {
    const at = key(edge[0]);
    if (!from.has(at)) from.set(at, []);
    from.get(at)?.push(edge);
  }
  /** @type {Point[][]} */
  const outlines = [];
  for (const outs of from.values()) while (outs.length > 0) {
    const ring = [];
    for (let edge = outs.pop(); edge; edge = from.get(key(edge[1]))?.pop()) ring.push(edge[0]);
    outlines.push(ring);
  }
  return outlines;
}

/** The coast of the Antarctic, which is open in the file where that is cut, closed along the pole. @param {Point[]} ring */
function closedAtPole(ring) {
  const coast = ring.filter(([lon, lat]) => lat > -89.9 && Math.abs(lon) < 179.99).map(([lon, lat]) => /** @type {Point} */ ([fromCut(lon), lat]));
  const cut = coast.findIndex(([lon], i) => i > 0 && Math.abs(lon - coast[i - 1][0]) > 180);
  const along = cut < 0 ? coast : [...coast.slice(cut), ...coast.slice(0, cut)];
  const [first, last] = [along[0], along[along.length - 1]];
  const pole = Array.from({ length: 61 }, (_, i) => /** @type {Point} */ ([last[0] + (first[0] - last[0]) * i / 60, -90]));
  return [...along, ...pole, first];
}

/** How large a ring is; less than nothing for one that runs the other way round. @param {Point[]} ring */
export const areaOf = ring => ring.reduce((sum, [x, y], i) => {
  const [nextX, nextY] = ring[(i + 1) % ring.length];
  return sum + x * nextY - nextX * y;
}, 0) / 2;

/** A way with as few points as it takes to stray no more than `most` from it. @param {Point[]} way @param {number} most */
export function thinned(way, most) {
  const kept = new Set([0, way.length - 1]);
  /** @type {[number, number][]} */
  const todo = [[0, way.length - 1]];
  for (let span = todo.pop(); span; span = todo.pop()) {
    const [a, b] = span, [ax, ay] = way[a], [bx, by] = way[b], long = Math.hypot(bx - ax, by - ay);
    let far = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = way[i];
      const off = long < 1e-6 ? Math.hypot(x - ax, y - ay) : Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / long;
      if (off > far) [far, at] = [off, i];
    }
    if (far > most) {
      kept.add(at);
      todo.push([a, at], [at, b]);
    }
  }
  return way.filter((_, i) => kept.has(i));
}

/** How finely the shore is known, in the measure of a map. */
const CELL = .5;
/** How far beyond the picture. */
const ROOM = 64;
const FAR = 1e9;

/** The squares of the distances along one line to the nearest place that counts (after Felzenszwalb and Huttenlocher). @param {Float64Array} f @param {number} n @param {Float64Array} d @param {Int32Array} v @param {Float64Array} z */
function spread(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -FAR;
  z[1] = FAR;
  for (let q = 1; q < n; q++) {
    let s;
    do {
      const r = v[k];
      s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r);
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = FAR;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) ** 2 + f[v[k]];
  }
}

/**
 * How far every place is from the edge of some land, more than nothing on it and less beyond.
 * @param {Point[][]} rings  the land, in the measure of the map @param {[number, number, number, number]} extent  of the picture @returns {Grid}
 */
export function shoreGrid(rings, [left, top, width, height]) {
  const x = left - ROOM, y = top - ROOM, wide = (width + 2 * ROOM) / CELL, high = (height + 2 * ROOM) / CELL;
  const isLand = new Uint8Array(wide * high);
  /** @type {number[][]} */
  const crossings = Array.from({ length: high }, () => []);
  for (const ring of rings) for (let i = 0; i < ring.length; i++) {
    let [[x0, y0], [x1, y1]] = [ring[i], ring[(i + 1) % ring.length]];
    if (y0 === y1) continue;
    if (y0 > y1) [x0, y0, x1, y1] = [x1, y1, x0, y0];
    for (let j = Math.max(0, Math.ceil((y0 - y) / CELL)); j < high && y + j * CELL < y1; j++) crossings[j].push(x0 + (x1 - x0) * (y + j * CELL - y0) / (y1 - y0));
  }
  const column = (/** @type {number} */ at) => Math.max(0, Math.min(wide, Math.ceil((at - x) / CELL)));
  crossings.forEach((at, j) => {
    at.sort((a, b) => a - b);
    for (let k = 0; k + 1 < at.length; k += 2) isLand.fill(1, j * wide + column(at[k]), j * wide + column(at[k + 1]));
  });
  /** How far it is to the nearest place that is land, or none. @param {number} kind */
  const farTo = kind => {
    const f = Float64Array.from(isLand, is => (is === kind ? 0 : 1e7));
    const most = Math.max(wide, high), a = new Float64Array(most), d = new Float64Array(most), v = new Int32Array(most), z = new Float64Array(most + 1);
    for (let i = 0; i < wide; i++) {
      for (let j = 0; j < high; j++) a[j] = f[j * wide + i];
      spread(a, high, d, v, z);
      for (let j = 0; j < high; j++) f[j * wide + i] = d[j];
    }
    for (let j = 0; j < high; j++) {
      for (let i = 0; i < wide; i++) a[i] = f[j * wide + i];
      spread(a, wide, d, v, z);
      for (let i = 0; i < wide; i++) f[j * wide + i] = Math.sqrt(d[i]) * CELL;
    }
    return f;
  };
  const toLand = farTo(1), toSea = farTo(0);
  const values = new Float32Array(new SharedArrayBuffer(wide * high * 4));
  for (let i = 0; i < values.length; i++) values[i] = isLand[i] ? toSea[i] - CELL / 2 : CELL / 2 - toLand[i];
  // Close to the edge as exact as the outline itself.
  const close = 3, near = new Float32Array(wide * high).fill(close);
  for (const ring of rings) for (let i = 0; i < ring.length; i++) {
    const [[x0, y0], [x1, y1]] = [ring[i], ring[(i + 1) % ring.length]], dx = x1 - x0, dy = y1 - y0, long = dx * dx + dy * dy || 1;
    const [i0, i1] = [Math.max(0, Math.floor((Math.min(x0, x1) - close - x) / CELL)), Math.min(wide - 1, Math.ceil((Math.max(x0, x1) + close - x) / CELL))];
    const [j0, j1] = [Math.max(0, Math.floor((Math.min(y0, y1) - close - y) / CELL)), Math.min(high - 1, Math.ceil((Math.max(y0, y1) + close - y) / CELL))];
    for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) {
      const px = x + k * CELL - x0, py = y + j * CELL - y0, t = Math.max(0, Math.min(1, (px * dx + py * dy) / long));
      near[j * wide + k] = Math.min(near[j * wide + k], Math.hypot(px - dx * t, py - dy * t));
    }
  }
  for (let i = 0; i < values.length; i++) if (near[i] < close) values[i] = isLand[i] ? near[i] : -near[i];
  return { x, y, step: CELL, wide, high, values };
}
