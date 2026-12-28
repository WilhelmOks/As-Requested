// What the land of Canada and Greenland is drawn from: the real coasts, seen from above its middle so that
// all of it has its true size, the fields as the game says they are, and what the earth is like round them.

import { fieldById, fieldsOf } from '../../js/data/fields.js';
import { extents, FIELD } from '../../js/ui/map/measure.js';
import { townsOn } from '../../js/ui/map/towns.js';
import { bySector, outlinesOf, shoreGrid } from './coasts.js';
import { kindsAt, lakes, ranges, rivers, UNIT } from './earth.js';
import { smooth } from './noise.js';

/** @typedef {import('./earth.js').Spot} Spot */
/** @typedef {import('./relief.js').Kind} Kind */

const SECTOR = 'canada';
/** How many thousands of kilometres a field is wide. */
const WIDE = 1.05;
/** Where the map is seen from, in degrees, and where that is on it, in fields. @type {Spot} */
const ABOVE = [-88, 63], ABOVE_AT = [.25, 2.25 * Math.sqrt(3) / 2];
/** The radius of the earth in thousands of kilometres. */
const EARTH = 6.371;
const RADIANS = Math.PI / 180;

/** Lambert's equal-area projection, in the measure of the map. @type {import('./coasts.js').Projection} */
function project(lon, lat) {
  const across = (lon - ABOVE[0]) * RADIANS, up = lat * RADIANS, middle = ABOVE[1] * RADIANS;
  const k = EARTH * Math.sqrt(2 / (1 + Math.sin(middle) * Math.sin(up) + Math.cos(middle) * Math.cos(up) * Math.cos(across)));
  const east = k * Math.cos(up) * Math.sin(across), south = -k * (Math.cos(middle) * Math.sin(up) - Math.sin(middle) * Math.cos(up) * Math.cos(across));
  return [(east / WIDE + ABOVE_AT[0]) * FIELD, (south / WIDE + ABOVE_AT[1]) * FIELD];
}

/** How much larger things are here than on the map of the world. */
const LARGER = FIELD / WIDE / UNIT;
/** How much of that rivers grow by. */
const SWOLLEN = 1.3;

/** What the earth has none of on the map of the world, as it would be too small there. @type {{ from: number, to: number, along: Spot[] }[]} */
const moreRivers = [
  { from: 1.8, to: 3.4, along: [[-114, 51], [-108, 52.5], [-102, 53.5], [-97.6, 53.5], [-94, 56], [-92.6, 57]] },
  { from: 1.6, to: 3, along: [[-122, 55.8], [-117, 56.4], [-112, 58.6], [-111.6, 60.4], [-113, 61.4]] },
  { from: 1.4, to: 2.8, along: [[-107, 56], [-101, 56.4], [-96, 58], [-94.4, 58.8]] },
  { from: 1.4, to: 2.8, along: [[-121, 54], [-122, 51.8], [-121.4, 49.6], [-123.2, 49.1]] },
  { from: 1.4, to: 2.8, along: [[-91, 51], [-87, 51.6], [-81.6, 52.3]] },
  { from: 1.4, to: 2.8, along: [[-71, 53.6], [-75, 53.8], [-79, 53.8]] },
  { from: 1.4, to: 3, along: [[-66, 53.4], [-62.6, 53.4], [-60, 53.4], [-57.6, 54.2]] },
  { from: 1.4, to: 2.6, along: [[-107, 64.6], [-102, 65.6], [-96.4, 67]] },
  { from: 1.4, to: 2.6, along: [[-105, 63], [-99, 64], [-95.6, 64.2]] },
  { from: 1.4, to: 2.6, along: [[-78.4, 47.8], [-76.6, 45.8], [-74, 45.4]] },
];
/** The same for lakes, in the measure of the map of the world as those are. @type {typeof lakes} */
const moreLakes = [
  [-73.6, 51, 2.6, 5, .5], [-68.6, 51.4, 3.4, 3.4], [-64.4, 54, 4.4, 2.6], [-88.4, 49.8, 3, 4], [-94.6, 49.2, 3.6, 2.6], [-101.6, 63, 3.6, 2.8], [-70.6, 66.5, 4, 2.6], [-107, 54.8, 3, 1.8], [-99.8, 52, 1.8, 5, .2],
];

/** The ways of some things over the earth, on the map. @template {{ along: Spot[] }} T @param {T[]} things @returns {T[]} */
const onMap = things => things.map(thing => ({ ...thing, along: thing.along.map(([lon, lat]) => project(lon, lat)) }));
const [, , width, height] = extents[SECTOR], [left, top] = extents[SECTOR];
/** Whether a place is near enough to the picture to be seen in it. @param {[number, number]} at @param {number} room */
const isNear = ([x, y], room) => x > left - room && x < left + width + room && y > top - room && y < top + height + room;

const own = (fieldsOf.get(SECTOR) ?? []).map(fieldById).map(({ x, y, terrain }) => ({ x: x * FIELD, y: y * FIELD, kind: terrain }));
/** How far from any field what the earth is like counts, as the fields themselves say what they are like. */
const ELSEWHERE = .75 * FIELD;
const others = /** @type {[Kind, Spot[]][]} */ (Object.entries(kindsAt)).flatMap(([kind, spots]) => spots.map(([lon, lat]) => {
  const [x, y] = project(lon, lat);
  return { x, y, kind };
})).filter(({ x, y }) => isNear([x, y], 300) && own.every(field => Math.hypot(field.x - x, field.y - y) > ELSEWHERE));

/** How far a kind of land reaches into the next. */
const BLEND = 17;

/** @type {import('./relief.js').Ground} */
export const ground = {
  extent: extents[SECTOR],
  places: [...own, ...others],
  weigh: (off, least) => Math.exp((Math.sqrt(least) - Math.sqrt(off)) / BLEND),
  shore: null, abroad: null,
  ranges: onMap(ranges).filter(({ along }) => along.some(at => isNear(at, 200))).map(range => ({ ...range, wide: range.wide * LARGER })),
  rivers: onMap([...rivers, ...moreRivers]).filter(({ along }) => along.some(at => isNear(at, 0))).map(river => ({ ...river, from: river.from * SWOLLEN, to: river.to * SWOLLEN })),
  lakes: [...lakes, ...moreLakes].flatMap(([lon, lat, wide, high, turn = 0]) => {
    const at = project(lon, lat), [east, south] = project(lon + 1, lat);
    return isNear(at, 60) ? [{ rounds: [/** @type {[number, number, number, number, number]} */ ([...at, wide * LARGER, high * LARGER, turn + Math.atan2(south - at[1], east - at[0])])] }] : [];
  }),
  towns: townsOn(SECTOR),
  grain: { sway: [[15, 6], [6, 2]], pond: [11, 4.4], aside: [48, 28], inland: 11, crest: [46, 53], height: [4.5, 34], snowFrom: 18, beach: [1.6, 1, 2.2] },
  warmth: () => 0,
  dryness: () => .72,
  needles: () => .16,
  frost: (_, y) => smooth(-y, -220, 0) * .22,
};

/** What of it comes from the coasts: how far the sea is, and whose land it is. @param {import('./coasts.js').Piece[]} land */
export function gridsOf(land) {
  // The Antarctic lies round the point opposite, where this projection has no place for it.
  const seen = land.filter(({ country }) => country !== 'ATA'), ours = bySector(seen).get(SECTOR) ?? [];
  const onto = (/** @type {typeof land} */ pieces) => outlinesOf(pieces).map(ring => ring.flatMap(([lon, lat], i) => {
    // A border along a parallel is one long edge in the file, and bends here.
    const [nextLon, nextLat] = ring[(i + 1) % ring.length], steps = Math.max(1, Math.ceil(Math.hypot(nextLon - lon, nextLat - lat)));
    return Array.from({ length: steps }, (_, k) => project(lon + (nextLon - lon) * k / steps, lat + (nextLat - lat) * k / steps));
  }));
  const shore = shoreGrid(onto(seen), extents[SECTOR]);
  const own = shoreGrid(onto(ours), extents[SECTOR]), others = shoreGrid(onto(seen.filter(piece => !ours.includes(piece))), extents[SECTOR]);
  // Half and half along the border, and all of one of them soon on either side of it.
  const abroad = { ...own, values: new Float32Array(new SharedArrayBuffer(own.values.length * 4)) };
  for (let i = 0; i < abroad.values.length; i++) {
    const [toOurs, toOthers] = [Math.max(0, -own.values[i]), Math.max(0, -others.values[i])];
    abroad.values[i] = Math.max(0, Math.min(1, .5 + (toOurs - toOthers) / 24));
  }
  return { shore, abroad };
}
