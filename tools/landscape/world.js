// What the map of the world is drawn from: the real coasts and what the earth is like, seen in Robinson's
// projection; and the shapes of the sectors on it, which the game marks and has tapped.

import { extents, WORLD } from '../../js/ui/map/measure.js';
import { onWorld } from '../../js/ui/map/towns.js';
import { areaOf, bySector, CUT, fromCut, outlinesOf, shoreGrid, thinned } from './coasts.js';
import { cities, kindsAt, lakes, ranges, rivers, UNIT } from './earth.js';
import { smooth } from './noise.js';

/** @typedef {import('./earth.js').Spot} Spot */
/** @typedef {import('./coasts.js').Point} Point */
/** @typedef {import('./relief.js').Kind} Kind */

/** The radius of the earth in thousands of kilometres. */
const EARTH = 6.371;
/** Robinson's table: for every five degrees from the equator on, how long the parallel is and how far up it lies. */
const LONG = [1, .9986, .9954, .99, .9822, .973, .96, .9427, .9216, .8962, .8679, .835, .7986, .7597, .7186, .6732, .6213, .5722, .5322];
const HIGH = [0, .062, .124, .186, .248, .31, .372, .434, .4958, .5571, .6176, .6769, .7346, .7903, .8435, .8936, .9394, .9761, 1];

/** A table at any latitude, as a smooth curve through its values. @param {number[]} table @param {number} lat @param {number} mirrored  what it does beyond the equator: one, or less than nothing where its sign turns there */
function read(table, lat, mirrored) {
  const last = table.length - 1, at = Math.abs(lat) / 5, i = Math.min(last - 1, Math.floor(at)), f = at - i;
  const [a, b, c, d] = [i === 0 ? mirrored * table[1] : table[i - 1], table[i], table[i + 1], i + 2 > last ? 2 * table[last] - table[last - 1] : table[i + 2]];
  return b + f / 2 * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
}

/** Robinson's projection, in the measure of the map. @param {number} lon  counted from the cut on @param {number} lat @returns {Point} */
const project = (lon, lat) => [
  .8487 * EARTH * read(LONG, lat, 1) * (lon - CUT - 180) * Math.PI / 180 * UNIT,
  -1.3523 * EARTH * read(HIGH, lat, -1) * Math.sign(lat) * UNIT,
];
/** @param {Spot} spot */
export const at = ([lon, lat]) => project(fromCut(lon), lat);
/** @template {{ along: Spot[] }} T @param {T[]} things @returns {T[]} */
const onMap = things => things.map(thing => ({ ...thing, along: thing.along.map(at) }));

/** How far a kind of land reaches into the next. */
const BLEND = 8.75;

/** @type {import('./relief.js').Ground} */
export const ground = {
  extent: extents[WORLD],
  places: /** @type {[Kind, Spot[]][]} */ (Object.entries(kindsAt)).flatMap(([kind, spots]) => spots.map(at).map(([x, y]) => ({ x, y, kind }))),
  weigh: (off, least) => Math.exp((Math.sqrt(least) - Math.sqrt(off)) / BLEND),
  shore: null, abroad: null,
  ranges: onMap(ranges), rivers: onMap(rivers),
  lakes: lakes.map(([lon, lat, ...round]) => ({ rounds: [/** @type {[number, number, number, number, number?]} */ ([...at([lon, lat]), ...round])] })),
  towns: cities.map(([lon, lat, people]) => {
    const [x, y] = at([lon, lat]);
    return { id: `${lon} ${lat}`, x, y, reach: onWorld[/** @type {import('../../js/data/fields.js').People} */ (people)].reach };
  }),
  grain: { sway: [[13, 4.5], [5, 1.6]], pond: [9, 2.6], aside: [34, 17], inland: 8, crest: [40, 46], height: [4, 30], snowFrom: 15, beach: [1.4, .5, 1.5] },
  warmth: (_, y) => (1 - smooth(Math.abs(y), 170, 330)) * 4,
  dryness: () => .72,
  needles: () => .12,
  frost: (_, y) => smooth(Math.abs(y), 380, 500) * .22,
};

/** Smaller islands are left out of the picture, in square units of the map. */
const SMALLEST = 4.3;
/** How the Antarctic goes on where it meets the edge of the world, so that it does not end in a straight cut: steps outwards and down. */
const BEND = [[8, 5], [17, 9], [22, 17], [31, 24], [33, 36], [41, 47], [43, 62], [52, 78], [55, 140]];

/** What of it comes from the coasts: how far the sea is. @param {import('./coasts.js').Piece[]} land */
export function gridsOf(land) {
  const rings = outlinesOf(land).map(ring => ring.map(([lon, lat]) => project(lon, lat))).filter(ring => ring.length > 2 && Math.abs(areaOf(ring)) > SMALLEST);
  const foot = Math.max(...rings.flat().map(([, y]) => y)), south = rings.findIndex(ring => ring.some(([, y]) => y === foot));
  const coast = rings[south].filter(([, y]) => y < foot - .01), first = coast[0], last = coast[coast.length - 1], out = first[0] < last[0] ? -1 : 1;
  rings[south] = [
    ...coast,
    ...BEND.map(([a, b]) => /** @type {Point} */ ([last[0] - out * a, last[1] + b])),
    ...BEND.map(([a, b]) => /** @type {Point} */ ([first[0] + out * a, first[1] + b])).reverse(),
  ];
  return { shore: shoreGrid(rings, extents[WORLD]), abroad: null };
}

/** Where the name of each sector stands. @type {Record<string, Spot>} */
const names = {
  usa: [-99, 38], canada: [-104, 58], 'latin-america': [-57, -12], europe: [17, 50], russia: [98, 62], africa: [20, 6], 'western-asia': [55, 33],
  'southern-asia': [88, 19], 'eastern-asia': [108, 34], australia: [134, -25], antarctica: [62, -74],
};
/** The ways cables take over the sea, by the two sectors they join: each from a place past another to a third, with longitudes counted from the cut on, and beyond it for one that leaves the map. @type {[string, string, [Spot, Spot, Spot][]][]} */
const seaways = [
  ['usa', 'russia', [[[-156, 57], [-166, 50], [-204, 49]], [[226, 49], [178, 48], [161, 54]]]],
  ['canada', 'europe', [[[-41, 63.6], [-33, 60.5], [-22.6, 63.8]], [[-14.4, 64.2], [-10, 60.5], [-4.6, 58.4]]]],
  ['latin-america', 'africa', [[[-35.2, -6.4], [-27, 4], [-13.4, 8.6]]]],
  ['latin-america', 'antarctica', [[[-67, -55.4], [-58, -59], [-59, -63.2]]]],
  ['europe', 'africa', [[[5, 43.2], [7, 40], [4, 36.9]]]],
];
/** From how many places such a way is drawn. */
const BENDS = 12;
/** How far an outline and a border may stray from the real ones, and which islands are too small to be marked, in units and square units. */
const STRAYS = 1.2, UNMARKED = 25;

/** @param {number} value */
const n = value => Math.round(value * 10) / 10;
/** @param {Point[]} way */
const flat = way => thinned(way, STRAYS).flatMap(([x, y]) => [n(x), n(y)]);

/** The shapes on the map of the world as the text of the file the game has them from. @param {import('./coasts.js').Piece[]} land */
export function shapesOf(land) {
  const sorted = [...bySector(land)].map(([id, pieces]) => ({ id, rings: outlinesOf(pieces) }));
  /** @type {Record<string, number[][]>} */
  const outlines = Object.fromEntries(sorted.map(({ id, rings }) => [id, rings.map(ring => ring.map(([lon, lat]) => project(lon, lat)))
    .filter(ring => ring.length > 2 && Math.abs(areaOf(ring)) > UNMARKED).map(flat)]));
  // Where the outline of one runs back along that of another, they share a border.
  const key = (/** @type {Point} */ [lon, lat]) => `${lon.toFixed(4)} ${lat.toFixed(4)}`;
  /** @type {Map<string, string>} */
  const owners = new Map();
  for (const { id, rings } of sorted) for (const ring of rings) ring.forEach((from, i) => owners.set(`${key(from)}|${key(ring[(i + 1) % ring.length])}`, id));
  /** @type {number[][]} */
  const borders = [];
  /** @type {Set<string>} */
  const pairs = new Set();
  for (const { id, rings } of sorted) for (const ring of rings) {
    const beyond = ring.map((from, i) => owners.get(`${key(ring[(i + 1) % ring.length])}|${key(from)}`) ?? '');
    const start = Math.max(0, beyond.findIndex((other, i) => other !== beyond[(i + ring.length - 1) % ring.length]));
    for (let i = 0; i < ring.length;) {
      const other = beyond[(start + i) % ring.length], way = [ring[(start + i) % ring.length]];
      while (i < ring.length && beyond[(start + i) % ring.length] === other) way.push(ring[(start + ++i) % ring.length]);
      if (!other || other <= id) continue;
      pairs.add(`${id}|${other}`);
      borders.push(flat(way.map(([lon, lat]) => project(lon, lat))));
    }
  }
  const crossings = seaways.flatMap(([, , ways]) => ways.map(way => {
    const [from, past, to] = way.map(([lon, lat]) => project(lon, lat));
    return Array.from({ length: BENDS + 1 }, (_, i) => i / BENDS).flatMap(t => [0, 1].map(c => n((1 - t) ** 2 * from[c] + 2 * t * (1 - t) * past[c] + t * t * to[c])));
  }));
  const lines = (/** @type {number[][]} */ ways, /** @type {string} */ indent) => ways.map(way => `${indent}[${way.join(',')}],\n`).join('');
  return {
    pairs, crossed: seaways.map(([from, to]) => `${from}|${to}`),
    text: `// The shapes on the map of the world, in its measure. Made by tools/landscape.mjs out of the countries of
// Natural Earth (public domain) and of tools/landscape/earth.js; not to be changed by hand.

/** The outlines of every sector, by its id, each as the places along it: east, south, east, south... @type {Record<string, number[][]>} */
export const outlines = {
${Object.entries(outlines).map(([id, rings]) => `  '${id}': [\n${lines(rings, '    ')}  ],\n`).join('')}};

/** The borders between two sectors, as places along them likewise. */
export const borders = [
${lines(borders, '  ')}];

/** The ways of the cables over the sea, as places along them likewise. */
export const seaways = [
${lines(crossings, '  ')}];

/** The towns: where they stand, and how many live there (see \`People\` in js/data/fields.js). @type {[number, number, number][]} */
export const cities = [
${lines(cities.map(([lon, lat, people]) => [...at([lon, lat]).map(n), people]), '  ')}];

/** Where the name of each sector stands. @type {Record<string, [number, number]>} */
export const names = {
${Object.entries(names).map(([id, spot]) => `  '${id}': [${at(spot).map(n).join(', ')}],\n`).join('')}};
`,
  };
}
