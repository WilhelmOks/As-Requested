// What the land of a sector is drawn from where it follows the real coasts: these, seen from above its
// middle so that all of it has its true size, the fields as the game says they are, and what the earth is
// like round them. Every such sector says for itself where it is seen from and what is special about it.

import { fieldById, fieldsOf } from '../../js/data/fields.js';
import { extents, FIELD } from '../../js/ui/map/measure.js';
import { townsOn } from '../../js/ui/map/towns.js';
import { bySector, outlinesOf, shoreGrid } from './coasts.js';
import { kindsAt, lakes, ranges, rivers, UNIT } from './earth.js';

/** @typedef {import('./earth.js').Spot} Spot */
/** @typedef {import('./coasts.js').Piece} Piece */
/** @typedef {import('./relief.js').Ground} Ground */
/** @typedef {import('./relief.js').Kind} Kind */

/**
 * @typedef {object} Sight
 * @property {string} sector  its id
 * @property {number} wide  how many thousands of kilometres a field is wide
 * @property {Spot} above  where the map is seen from, in degrees
 * @property {[number, number]} aboveAt  where that is on it, in fields
 * @property {number} slim  how wide its mountains are next to how the map of the world has them, which makes much of narrow ones
 * @property {typeof rivers} moreRivers  what the earth has none of on the map of the world, as it would be too small there
 * @property {typeof lakes} moreLakes  the same, in the measure of the map of the world as those are
 * @property {string[]} [without]  the sectors whose land is left out, where the edge of the picture would only cut a piece off it
 * @property {Pick<Ground, 'warmth' | 'dryness' | 'needles' | 'frost'>} weather
 */

/** The radius of the earth in thousands of kilometres. */
const EARTH = 6.371;
const RADIANS = Math.PI / 180;
/** How much wider rivers are than on the map of the world. */
const SWOLLEN = 1.3;
/** How far from any field what the earth is like counts, as the fields themselves say what they are like. */
const ELSEWHERE = .75 * FIELD;
/** How far a kind of land reaches into the next. */
const BLEND = 17;
/** How far from where it is seen from there is still land to draw, in degrees: round the point opposite, the projection has no place for any. */
const IN_SIGHT = 150;

/** @param {Sight} sight @returns {{ ground: Ground, gridsOf: (land: Piece[]) => Pick<Ground, 'shore' | 'abroad'>, project: import('./coasts.js').Projection }} */
export function seen({ sector, wide, above, aboveAt, slim, moreRivers, moreLakes, without = [], weather }) {
  const extent = extents[sector], [left, top, width, height] = extent;
  const middle = above[1] * RADIANS;
  /** One for the place it is seen from, and less than nothing for the half of the earth beyond. @param {number} lon @param {number} lat */
  const facing = (lon, lat) => Math.sin(middle) * Math.sin(lat * RADIANS) + Math.cos(middle) * Math.cos(lat * RADIANS) * Math.cos((lon - above[0]) * RADIANS);

  /** Lambert's equal-area projection, in the measure of the map. @type {import('./coasts.js').Projection} */
  const project = (lon, lat) => {
    const across = (lon - above[0]) * RADIANS, up = lat * RADIANS, k = EARTH * Math.sqrt(2 / (1 + facing(lon, lat)));
    const east = k * Math.cos(up) * Math.sin(across), south = -k * (Math.cos(middle) * Math.sin(up) - Math.sin(middle) * Math.cos(up) * Math.cos(across));
    return [(east / wide + aboveAt[0]) * FIELD, (south / wide + aboveAt[1]) * FIELD];
  };

  /** How much larger things are here than on the map of the world. */
  const larger = FIELD / wide / UNIT;
  /** The ways of some things over the earth, on the map. @template {{ along: Spot[] }} T @param {T[]} things @returns {T[]} */
  const onMap = things => things.map(thing => ({ ...thing, along: thing.along.map(([lon, lat]) => project(lon, lat)) }));
  /** Whether a place is near enough to the picture to be seen in it. @param {[number, number]} at @param {number} room */
  const isNear = ([x, y], room) => x > left - room && x < left + width + room && y > top - room && y < top + height + room;

  const own = (fieldsOf.get(sector) ?? []).map(fieldById)
    .flatMap(({ x, y, terrain }) => (terrain === 'sea' ? [] : [{ x: x * FIELD, y: y * FIELD, kind: terrain }]));
  const others = /** @type {[Kind, Spot[]][]} */ (Object.entries(kindsAt)).flatMap(([kind, spots]) => spots.map(([lon, lat]) => {
    const [x, y] = project(lon, lat);
    return { x, y, kind };
  })).filter(({ x, y }) => isNear([x, y], 300) && own.every(field => Math.hypot(field.x - x, field.y - y) > ELSEWHERE));

  return {
    project,
    ground: {
      extent,
      places: [...own, ...others],
      weigh: (off, least) => Math.exp((Math.sqrt(least) - Math.sqrt(off)) / BLEND),
      shore: null, abroad: null,
      ranges: onMap(ranges).filter(({ along }) => along.some(at => isNear(at, 200))).map(range => ({ ...range, wide: range.wide * larger * slim })),
      rivers: onMap([...rivers, ...moreRivers]).filter(({ along }) => along.some(at => isNear(at, 0))).map(river => ({ ...river, from: river.from * SWOLLEN, to: river.to * SWOLLEN })),
      lakes: [...lakes, ...moreLakes].flatMap(([lon, lat, across, high, turn = 0]) => {
        const at = project(lon, lat), [east, south] = project(lon + 1, lat);
        return isNear(at, 60) ? [{ rounds: [/** @type {[number, number, number, number, number]} */ ([...at, across * larger, high * larger, turn + Math.atan2(south - at[1], east - at[0])])] }] : [];
      }),
      towns: townsOn(sector),
      grain: { sway: [[15, 6], [6, 2]], pond: [11, 4.4], aside: [48, 28], inland: 11, crest: [46, 53], height: [4.5, 34], snowFrom: 18, beach: [1.6, 1, 2.2] },
      ...weather,
    },

    /** What of it comes from the coasts: how far the sea is, and whose land it is. */
    gridsOf(land) {
      const sorted = bySector(land), leftOut = new Set(without.flatMap(id => sorted.get(id) ?? [])), ours = sorted.get(sector) ?? [];
      const inSight = land.filter(piece => !leftOut.has(piece) && piece.rings[0].every(([lon, lat]) => facing(lon, lat) > Math.cos(IN_SIGHT * RADIANS)));
      // The way along the pole that closes the coast of the Antarctic (see coasts.js) is no way at all here, where that is one place in the middle of it.
      const onto = (/** @type {Piece[]} */ pieces) => outlinesOf(pieces).map(ring => ring.filter(([, lat]) => lat > -89.9)).map(ring => ring.flatMap(([lon, lat], i) => {
        // A border along a parallel is one long edge in the file, and bends here.
        const [end, nextLat] = ring[(i + 1) % ring.length], nextLon = end - 360 * Math.round((end - lon) / 360), steps = Math.max(1, Math.ceil(Math.hypot(nextLon - lon, nextLat - lat)));
        return Array.from({ length: steps }, (_, k) => project(lon + (nextLon - lon) * k / steps, lat + (nextLat - lat) * k / steps));
      }));
      const shore = shoreGrid(onto(inSight), extent);
      const toOwn = shoreGrid(onto(ours), extent), toOthers = shoreGrid(onto(inSight.filter(piece => !ours.includes(piece))), extent);
      // Half and half along the border, and all of one of them soon on either side of it.
      const abroad = { ...toOwn, values: new Float32Array(new SharedArrayBuffer(toOwn.values.length * 4)) };
      for (let i = 0; i < abroad.values.length; i++) {
        const [farFromOwn, farFromOthers] = [Math.max(0, -toOwn.values[i]), Math.max(0, -toOthers.values[i])];
        abroad.values[i] = Math.max(0, Math.min(1, .5 + (farFromOwn - farFromOthers) / 24));
      }
      return { shore, abroad };
    },
  };
}
