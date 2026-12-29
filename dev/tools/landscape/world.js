// What the map of the world is drawn from: the real coasts and what the earth is like, seen in Robinson's
// projection; and the shapes of the sectors on it, which the game marks and has tapped.

import { extents, WORLD } from '../../js/ui/map/measure.js';
import { onWorld } from '../../js/ui/map/towns.js';
import { areaOf, bySector, CUT, fromCut, outlinesOf, shoreGrid, thinned } from './coasts.js';
import { cities, kindsAt, lakes, ranges, rivers, UNIT } from './earth.js';
import { layered, smooth } from './noise.js';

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
/** How far south the pole lies, which is a whole line on this map. */
const POLE = project(0, -90)[1];
/**
 * The coast the Antarctic is given beyond that line, as it would end there in a straight cut: how far south it lies,
 * how much it winds, how long a winding is, how far from its ends it takes to get there, and how far apart its places are.
 */
const SOUTH = { off: 14, winds: 44, long: 130, round: 90, step: 1 };

/** The outlines of some land on the map, with a coast in place of the line of the pole. @param {import('./coasts.js').Piece[]} land @returns {Point[][]} */
const coastsOf = land => outlinesOf(land).map(ring => ring.map(([lon, lat]) => project(lon, lat))).map(ring => {
  const coast = ring.filter(([, y]) => y < POLE - .01);
  if (coast.length === ring.length) return ring;
  const [from, to] = [coast[coast.length - 1], coast[0]], steps = Math.round(Math.abs(to[0] - from[0]) / SOUTH.step);
  return [...coast, ...Array.from({ length: steps - 1 }, (_, i) => {
    const part = (i + 1) / steps, x = from[0] + (to[0] - from[0]) * part, near = Math.min(1, Math.min(part, 1 - part) * steps * SOUTH.step / SOUTH.round);
    const start = from[1] + (to[1] - from[1]) * part, there = POLE + SOUTH.off + layered(x / SOUTH.long, 0, 7, 40) * SOUTH.winds;
    return /** @type {Point} */ ([x, start + (there - start) * Math.sqrt(1 - (1 - near) ** 2)]);
  })];
});

/** What of it comes from the coasts: how far the sea is. @param {import('./coasts.js').Piece[]} land */
export const gridsOf = land => ({ shore: shoreGrid(coastsOf(land).filter(ring => ring.length > 2 && Math.abs(areaOf(ring)) > SMALLEST), extents[WORLD]), abroad: null });

/** Where the name of each sector stands. @type {Record<string, Spot>} */
const names = {
  usa: [-99, 38], canada: [-104, 58], 'latin-america': [-57, -12], europe: [17, 50], russia: [98, 62], africa: [20, 6], 'western-asia': [55, 33],
  'southern-asia': [88, 19], 'eastern-asia': [108, 34], australia: [134, -25], antarctica: [62, -80],
};
/** How far an outline and a border may stray from the real ones, and which islands are too small to be marked, in units and square units. */
const STRAYS = 1.2, UNMARKED = 25;

/** @param {number} value */
const n = value => Math.round(value * 10) / 10;
/** @param {Point[]} way */
const flat = way => thinned(way, STRAYS).flatMap(([x, y]) => [n(x), n(y)]);

/** The shapes on the map of the world as the text of the file the game has them from. @param {import('./coasts.js').Piece[]} land */
export function shapesOf(land) {
  const sorted = [...bySector(land)].map(([id, pieces]) => ({ id, pieces, rings: outlinesOf(pieces) }));
  /** @type {Record<string, number[][]>} */
  const outlines = Object.fromEntries(sorted.map(({ id, pieces }) => [id, coastsOf(pieces)
    .filter(ring => ring.length > 2 && Math.abs(areaOf(ring)) > UNMARKED).map(flat)]));
  // Where the outline of one runs back along that of another, they share a border.
  const key = (/** @type {Point} */ [lon, lat]) => `${lon.toFixed(4)} ${lat.toFixed(4)}`;
  /** @type {Map<string, string>} */
  const owners = new Map();
  for (const { id, rings } of sorted) for (const ring of rings) ring.forEach((from, i) => owners.set(`${key(from)}|${key(ring[(i + 1) % ring.length])}`, id));
  /** @type {number[][]} */
  const borders = [];
  for (const { id, rings } of sorted) for (const ring of rings) {
    const beyond = ring.map((from, i) => owners.get(`${key(ring[(i + 1) % ring.length])}|${key(from)}`) ?? '');
    const start = Math.max(0, beyond.findIndex((other, i) => other !== beyond[(i + ring.length - 1) % ring.length]));
    for (let i = 0; i < ring.length;) {
      const other = beyond[(start + i) % ring.length], way = [ring[(start + i) % ring.length]];
      while (i < ring.length && beyond[(start + i) % ring.length] === other) way.push(ring[(start + ++i) % ring.length]);
      if (!other || other <= id) continue;
      borders.push(flat(way.map(([lon, lat]) => project(lon, lat))));
    }
  }
  const lines = (/** @type {number[][]} */ ways, /** @type {string} */ indent) => ways.map(way => `${indent}[${way.join(',')}],\n`).join('');
  return `// The shapes on the map of the world, in its measure. Made by tools/landscape.mjs out of the countries of
// Natural Earth (public domain) and of tools/landscape/earth.js; not to be changed by hand.

/** The outlines of every sector, by its id, each as the places along it: east, south, east, south... @type {Record<string, number[][]>} */
export const outlines = {
${Object.entries(outlines).map(([id, rings]) => `  '${id}': [\n${lines(rings, '    ')}  ],\n`).join('')}};

/** The borders between two sectors, as places along them likewise. */
export const borders = [
${lines(borders, '  ')}];

/** The towns: where they stand, and how many live there (see \`People\` in js/data/fields.js). @type {[number, number, number][]} */
export const cities = [
${lines(cities.map(([lon, lat, people]) => [...at([lon, lat]).map(n), people]), '  ')}];

/** Where the name of each sector stands. @type {Record<string, [number, number]>} */
export const names = {
${Object.entries(names).map(([id, spot]) => `  '${id}': [${at(spot).map(n).join(', ')}],\n`).join('')}};
`;
}
