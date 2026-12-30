// How the map of every sector lies on that of the world. Both are flat pictures of a round earth, each bent in
// its own way, so that no two lie on each other quite; this finds what comes nearest over the fields.

import { fieldById, fieldsOf } from '../../js/data/fields.js';
import { sectors } from '../../js/data/sectors.js';
import { FIELD, middle } from '../../js/ui/map/measure.js';
import { sectorAt } from '../../js/ui/map/world.js';
import * as africa from './africa.js';
import * as antarctica from './antarctica.js';
import * as asia from './asia.js';
import * as australia from './australia.js';
import * as europe from './europe.js';
import * as northAmerica from './north-america.js';
import * as russia from './russia.js';
import * as southAmerica from './south-america.js';
import { at } from './world.js';

/** @typedef {import('./coasts.js').Point} Point */
/** @typedef {import('../../js/ui/map/placements.js').Placement} Placement */

/** The projection of every sector's map. @type {Record<string, import('./coasts.js').Projection>} */
const projections = {
  africa: africa.project, antarctica: antarctica.project, asia: asia.project, australia: australia.project, europe: europe.project,
  'north-america': northAmerica.project, russia: russia.project, 'south-america': southAmerica.project,
};
/** How many degrees lie between the places looked at, on the equator, and how near a field one has to be to count. */
const STEP = 1, NEAR = .5 * FIELD;

/** Places on the map of a sector, and where each is on that of the world. @param {string} sector @returns {[Point, Point][]} */
function pairsOf(sector) {
  const project = projections[sector], fields = (fieldsOf.get(sector) ?? []).filter(id => fieldById(id).terrain !== 'sea').map(middle);
  if (!project) throw new Error(`Nothing says how the map of "${sector}" is seen.`);
  /** @type {[Point, Point][]} */
  const pairs = [];
  for (let lat = -80; lat <= 85; lat += STEP) for (let lon = -180; lon < 180; lon += STEP / Math.cos(lat * Math.PI / 180)) {
    const [x, y] = project(lon, lat), [east, south] = at([lon, lat]);
    // Whatever belongs to another sector may lie at the other end of the world, where the map of that is cut open.
    if (fields.some(field => Math.hypot(field.x - x, field.y - y) <= NEAR) && sectorAt({ x: east, y: south }) === sector) pairs.push([[x, y], [east, south]]);
  }
  return pairs;
}

/** The factors that bring sums of some values nearest to what they are to be, by least squares. @param {number[][]} rows  the values of each sum @param {number[]} sums */
function nearest(rows, sums) {
  const n = rows[0].length;
  const lines = Array.from({ length: n }, (_, i) => [...Array.from({ length: n }, (_, j) => rows.reduce((sum, row) => sum + row[i] * row[j], 0)), rows.reduce((sum, row, k) => sum + row[i] * sums[k], 0)]);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (j === i) continue;
    const share = lines[j][i] / lines[i][i];
    for (let k = i; k <= n; k++) lines[j][k] -= share * lines[i][k];
  }
  return lines.map((line, i) => line[n] / line[i]);
}

/** @param {number} value @param {number} digits */
const rounded = (value, digits) => Number(value.toFixed(digits));

/**
 * Whether one of the poles lies in a sector. Seen from above, its land lies round that; on the map of the world it is
 * a strip along the edge, and no bending takes the one onto the other. @param {string} sector
 */
const isRoundPole = sector => [-90, 90].some(lat => {
  const [x, y] = projections[sector](0, lat);
  return (fieldsOf.get(sector) ?? []).map(middle).some(field => Math.hypot(field.x - x, field.y - y) <= NEAR);
});

/** How every sector lies on the map of the world. One round a pole keeps its own shape there. @returns {Record<string, Placement>} */
export function placements() {
  return Object.fromEntries(sectors.map(({ id }) => {
    const pairs = pairsOf(id), rows = pairs.map(([[x, y]]) => [x, y, 1]);
    const [a, c, e] = nearest(rows, pairs.map(([, [x]]) => x)), [b, d, f] = nearest(rows, pairs.map(([, [, y]]) => y));
    const [size, left, top] = nearest(pairs.flatMap(([[x, y]]) => [[x, 1, 0], [y, 0, 1]]), pairs.flatMap(([, on]) => on));
    const bent = isRoundPole(id) ? [size, 0, 0, size, left, top] : [a, b, c, d, e, f];
    return [id, { bent: bent.map((value, i) => rounded(value, i < 4 ? 5 : 2)), even: [rounded(size, 5), rounded(left, 2), rounded(top, 2)] }];
  }));
}
