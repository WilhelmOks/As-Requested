// What stands on the AI's land, as small models: a pit with its headframe, a pump, a power plant of
// each kind, a data centre in the cold, the factory, the generator beside it, and what sends the power of another sector there. They are drawn the way the ducks are (see solid.js), at the slant of the land and in its light.
// +x is east, +y is north, and each stands round the middle of its field.

import { workById, works } from '../../data/works.js';
import { yieldById } from '../../data/yields.js';
import { add, cross, dir, scale } from '../../vec3.js';
import { camera, mix, render } from '../solid.js';
import { LIGHT } from './measure.js';

/** @typedef {import('../../vec3.js').Vec3} Vec3 */
/** @typedef {import('../solid.js').Solid} Solid */
/** @typedef {import('../solid.js').Material} Material */
/** @typedef {import('../daylight.js').Look} Look */

/** Turned a little, so that two sides of a building show. */
const VIEW = camera(-62, 42);
/** How far the levelled ground reaches round the middle of the field. */
const SITE = 17;
/** How much of the map a unit of the models takes. */
const SIZE = 1.18;
/** How high a storey is, for whatever stands below to have room under it. */
const STOREY = 33;
/** The same on the map, in the size the models are made in: how far up the picture what stands on it is. */
export const LIFT = STOREY * SIZE * VIEW.up[2];
/** What the night does to a colour: how far it goes towards which. */
const NIGHT = '#1B2B5C', DIM = .3;

/** @param {Look} look */
function paintsOf(look) {
  /** @param {string} colour */
  const seen = colour => look === 'night' ? mix(colour, NIGHT, DIM) : colour;
  /** @param {string} base @returns {Material} */
  const mat = base => ({ base: seen(base), light: seen(mix(base, '#FFFFFF', .3)), dark: seen(mix(base, '#2B1B3A', .45)) });
  return {
    mat,
    ground: mat('#B4AFA6'), wall: mat('#F1E7D3'), roof: mat('#D9583F'), steel: mat('#5D7396'), dark: mat('#3C4250'),
    concrete: mat('#EDE8DE'), hall: mat('#FFC93C'), steam: mat('#FFFFFF'), soot: mat('#8F929C'), sign: seen('#1E2025'),
    cells: mat('#2F59AE'), grid: seen('#C9DAFA'), fission: mat('#8FC93A'), water: mat('#4FA9E8'), foam: seen('#E9F6FF'), bank: mat('#7FA45C'),
    // What shines of itself keeps its colour by night.
    window: look === 'night' ? '#FFD76A' : '#4B6485', lights: '#5FE3C0', plasma: { base: '#C65BF0', light: '#F9D3FF' },
  };
}
/** @typedef {ReturnType<typeof paintsOf>} Paints */

// ---------- Parts ----------

/** An upright block between two corners. @param {Vec3} from @param {Vec3} to @param {Material} mat @returns {Solid} */
const block = (from, to, mat) => ({
  type: 'box', c: scale(add(from, to), .5), mat,
  e: [[(to[0] - from[0]) / 2, 0, 0], [0, (to[1] - from[1]) / 2, 0], [0, 0, (to[2] - from[2]) / 2]],
});
/** A round bar from one point to another. @param {Vec3} from @param {Vec3} to @param {number} r @param {Material} mat @returns {Solid} */
const bar = (from, to, r, mat) => ({ type: 'cylinder', c: from, axis: add(to, scale(from, -1)), r, mat });
/** A lump of what is dug up, turned one way or another. @param {Vec3} c @param {number} r @param {number} yaw @param {Material} mat @returns {Solid} */
function lump(c, r, yaw, mat) {
  const [a, b] = [dir(yaw, 25), dir(yaw + 90, 0)];
  return { type: 'box', c, e: [scale(a, r), scale(b, r * .85), scale(cross(a, b), r * .75)], mat, bias: 9 };
}

/** A house with its ridge from west to east. @param {[number, number]} x @param {[number, number]} y @param {number} tall @param {number} ridge  how high above the walls @param {Paints} paints @returns {Solid[]} */
function house([west, east], [south, north], tall, ridge, { wall, roof, window }) {
  const mid = (south + north) / 2, over = .8, half = (north - south) / 2 + over;
  const drop = ridge * over / (half - over);
  const pane = (/** @type {number} */ x) => /** @type {Solid} */ ({
    type: 'panel', normal: [0, -1, 0], colour: window, bias: 8,
    points: [[x, south, tall * .35], [x + 1.5, south, tall * .35], [x + 1.5, south, tall * .78], [x, south, tall * .78]],
  });
  const panes = Math.floor((east - west - 1) / 2.6), left = (west + east - panes * 2.6 + 1.1) / 2;
  return [
    block([west, south, 0], [east, north, tall], wall),
    { type: 'panel', normal: [1, 0, 0], mat: wall, bias: 3, points: [[east, south, tall], [east, north, tall], [east, mid, tall + ridge]] },
    { type: 'panel', normal: [0, ridge, half], mat: roof, bias: 4, points: [[west - over, mid, tall + ridge], [east + over, mid, tall + ridge], [east + over, mid + half, tall - drop], [west - over, mid + half, tall - drop]] },
    { type: 'panel', normal: [0, -ridge, half], mat: roof, bias: 6, points: [[west - over, mid, tall + ridge], [east + over, mid, tall + ridge], [east + over, mid - half, tall - drop], [west - over, mid - half, tall - drop]] },
    ...Array.from({ length: panes }, (_, i) => pane(left + i * 2.6)),
  ];
}

/** The sign of power on something facing south. @param {Vec3} c  its middle @param {number} size @param {string} colour @returns {Solid} */
const bolt = ([x, y, z], size, colour) => ({
  type: 'panel', normal: [0, -1, 0], colour, bias: 12,
  points: [[1.2, 4], [-3, -.5], [-.3, -.5], [-1.5, -4], [3, .7], [.3, .7]].map(([east, up]) => [x + east * size, y, z + up * size]),
});

/** A round chimney in bands. @param {Vec3} foot @param {{ bands: number, tall: number, r: number, slim: number }} shape  `tall` is one band, and `slim` how much narrower the next is @param {Paints} paints @returns {Solid[]} */
const chimney = (foot, { bands, tall, r, slim }, { roof, concrete }) => Array.from({ length: bands }, (_, i) => (
  { type: 'cylinder', c: add(foot, [0, 0, i * tall]), axis: [0, 0, tall], r0: r - i * slim, r1: r - (i + 1) * slim, mat: i % 2 ? roof : concrete, bias: i * .01 }));

/** A cooling tower. @param {Vec3} foot @param {number[][]} profile  its outline from the foot up: how high, and how wide there @param {Paints} paints @returns {Solid[]} */
const coolingTower = ([x, y, z], profile, { concrete }) => profile.slice(1).map(([top, r1], i) => {
  const [foot, r0] = profile[i];
  return { type: 'cylinder', c: [x, y, z + foot], axis: [0, 0, top - foot], r0, r1, mat: concrete, hollow: i === profile.length - 2, bias: i * .01 };
});

/** Puffs of what rises from a chimney or tower. @param {number[][]} places  where each is, and its size @param {Material} mat @returns {Solid[]} */
const puffs = (places, mat) => places.map(([x, y, z, r], i) => ({ type: 'ellipsoid', c: [x, y, z], r: [r * 1.15, r, r * .85], mat, shine: 0, bias: i }));

/** The slices a wheel is drawn in, from the far side to the near one. */
const SLICES = 6;

/**
 * An upright wheel facing south, on an axle held by a post before and behind it.
 * Its rim is drawn in whole slices: a ring would come apart into a near and a far half, with the frame between them.
 * @param {Vec3} c @param {number} r @param {number} foot  how high the posts stand @param {Paints} paints @returns {Solid[]}
 */
function wheel([x, y, z], r, foot, { steel, dark }) {
  const rim = r * .26, half = r * .15, post = r * .13, gap = half + post * 1.6;
  const round = (/** @type {number} */ size, /** @type {number} */ at) => Array.from({ length: 48 }, (_, i) => {
    const angle = i * Math.PI / 24;
    return /** @type {Vec3} */ ([x + size * Math.cos(angle), at, z + size * Math.sin(angle)]);
  });
  const upright = (/** @type {number} */ at) => block([x - post, at - post * .6, foot], [x + post, at + post * .6, z + post], steel);
  return [
    upright(y + gap),
    ...Array.from({ length: SLICES }, (_, i) => {
      const at = y + half - 2 * half * i / (SLICES - 1);
      const face = i === SLICES - 1 ? { colour: dark.base, edge: dark.light, width: r * .05 } : { colour: dark.dark };
      return /** @type {Solid} */ ({ type: 'panel', ...face, points: round(r, at), holes: [round(r - rim, at)] });
    }),
    ...[0, 60, 120].map(deg => {
      const [across, up] = [Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180)].map(part => part * (r - rim / 2));
      return /** @type {Solid} */ ({ type: 'line', colour: dark.base, width: r * .13, points: [[x - across, y, z - up], [x + across, y, z + up]] });
    }),
    // It stands lower than the wheel it is in front of.
    { ...upright(y - gap), bias: r },
  ];
}

// ---------- Works ----------

/** A pit: the headframe with its wheel, the house it is wound from, and a heap of what comes up. @param {Paints} paints @param {string} heap @returns {Solid[]} */
function pit(paints, heap) {
  const { steel, mat } = paints, raw = mat(heap);
  const top = 21, at = /** @type {Vec3} */ ([-5, 2, top]);
  const feet = /** @type {Vec3[]} */ ([[-9.5, -2, 0], [-9.5, 6, 0], [-1, -2, 0], [-1, 6, 0]]);
  return [
    ...house([2, 14], [3, 11], 6, 3.4, paints),
    ...feet.map(foot => bar(foot, [at[0] + Math.sign(foot[0] - at[0]) * 1.3, at[1] + Math.sign(foot[1] - at[1]) * 1.6, top], .85, steel)),
    // The stay that takes up the pull of the rope, on the side of the house.
    bar([5, 2, 0], [at[0] + 1, at[1], top - 1], .85, steel),
    bar([-7.6, -.4, 9.5], [-2.6, -.4, 9.5], .6, steel),
    block([at[0] - 2.8, at[1] - 2.6, top - 1], [at[0] + 2.8, at[1] + 2.6, top], steel),
    ...wheel([at[0], at[1], top + 5.2], 4.8, top, paints),
    { type: 'cylinder', c: [6, -7, 0], axis: [0, 0, 6.6], r0: 8, r1: 1.2, mat: raw, bias: 4 },
    lump([6, -7, 6.4], 1.9, 20, raw), lump([3.6, -9.4, 4], 1.7, 65, raw), lump([8.4, -9.8, 3.4], 1.8, 40, raw),
    lump([1.4, -11.6, 1.2], 1.6, 10, raw), lump([6.4, -13.2, 1.3], 1.9, 75, raw), lump([12.2, -11.6, 1.2], 1.5, 50, raw),
  ];
}

/** A pump that nods over its well, and the tank it fills. @param {Paints} paints @param {string} heap @returns {Solid[]} */
function pump(paints, heap) {
  const { roof, steel, dark, mat } = paints;
  const pivot = /** @type {Vec3} */ ([-2, -3, 15]), head = /** @type {Vec3} */ ([-12, -3, 17.5]), tail = /** @type {Vec3} */ ([7, -3, 12.7]);
  return [
    // The tank, with a band in the colour of what is in it.
    { type: 'cylinder', c: [7, 8, .8], axis: [0, 0, 9], r: 6.2, mat: paints.concrete },
    { type: 'cylinder', c: [7, 8, 3.4], axis: [0, 0, 3], r: 6.3, mat: mat(heap), sleeve: true, bias: 2 },
    block([-6, -5, .8], [11, -1, 2.2], dark),
    ...[-6, 2].flatMap(x => [-4.6, -1.4].map(y => bar([x, y, 2], [pivot[0], pivot[1] + (y + 3) * .5, pivot[2]], .8, steel))),
    { type: 'box', c: scale(add(head, tail), .5), e: [scale(add(tail, scale(head, -1)), .5), [0, 1.2, 0], [.25, 0, 1.3]], mat: roof, bias: 8 },
    // The head the rod hangs from.
    { type: 'cylinder', c: [-11.6, -4.3, 15.6], axis: [0, 2.6, 0], r: 3.6, mat: roof, bias: 9 },
    { type: 'line', points: [[-14.6, -3, 15], [-14.6, -3, 1.5]], colour: dark.base, width: .8, bias: 6 },
    { type: 'cylinder', c: [-14.6, -3, .5], axis: [0, 0, 3], r: 1.5, mat: dark, bias: 6 },
    // The crank with its weight, and the rod between it and the tail of the beam.
    bar([7, -4.8, 5.5], tail, .6, steel),
    { type: 'cylinder', c: [7, -5.8, 5], axis: [0, 1.6, 0], r: 3.4, mat: dark, bias: 9 },
  ];
}

/** A plant that burns what is solid: the hall under the sign of power, a cooling tower and a chimney. @param {Paints} paints @returns {Solid[]} */
function combustionPlant(paints) {
  const { hall, concrete, window, sign } = paints;
  const [south, east] = [-11, 5];
  /** @param {number[][]} points  on the front of the hall, east and up @param {string} colour @returns {Solid} */
  const onFront = (points, colour) => ({ type: 'panel', normal: [0, -1, 0], colour, bias: 12, points: points.map(([x, z]) => [x, south, z]) });
  return [
    ...coolingTower([5, 6, 0], [[.8, 9], [4, 8], [8, 7], [12, 6.3], [16, 6], [19, 6.1], [22, 6.6]], paints),
    ...chimney([-11, 5, .8], { bands: 5, tall: 4.8, r: 1.9, slim: .12 }, paints),
    block([-13, south, .8], [east, -2, 10], hall),
    block([-10, -9, 10], [-5, -5, 12], concrete),
    bolt([-4.4, south, 5.4], 1, sign),
    ...[-12, -9.6, 0, 2.4].map(x => onFront([[x, 4], [x + 1.5, 4], [x + 1.5, 7.4], [x, 7.4]], window)),
  ];
}

/** An oil plant: the hall between its two tanks and a tall chimney. @param {Paints} paints @returns {Solid[]} */
function oilPlant(paints) {
  const { hall, concrete, dark, steel, sign, window } = paints, south = -8;
  /** @param {number} x @param {number} y @param {number} r @param {number} tall @returns {Solid[]} */
  const tank = (x, y, r, tall) => [
    { type: 'cylinder', c: [x, y, .8], axis: [0, 0, tall], r, mat: concrete },
    { type: 'cylinder', c: [x, y, 2.6], axis: [0, 0, 2.6], r: r + .1, mat: dark, sleeve: true, bias: 2 },
    { type: 'cylinder', c: [x, y, .8 + tall], axis: [0, 0, 1.4], r0: r, r1: r * .3, mat: steel, bias: 3 },
  ];
  return [
    ...chimney([8.5, 7, .8], { bands: 7, tall: 4.2, r: 2.2, slim: .13 }, paints),
    ...tank(-8.5, 6, 6.2, 8),
    block([-3, -1, .8], [12, 4, 7], concrete),
    block([-3, south, .8], [13, -1, 11], hall),
    bolt([5, south, 5.9], 1, sign),
    ...[-1.6, 9.8].map(x => /** @type {Solid} */ ({ type: 'panel', normal: [0, -1, 0], colour: window, bias: 12, points: [[x, south, 4.4], [x + 1.8, south, 4.4], [x + 1.8, south, 8], [x, south, 8]] })),
    ...tank(-9, -7, 4.6, 6).map(solid => ({ ...solid, bias: (solid.bias ?? 0) + 6 })),
    // The pipe from the tank to the hall.
    bar([-5.4, -9, 3], [-2.6, -7.4, 3], .7, steel),
  ];
}

/** A solar park: rows of panels tilted to the south, and the store that gives by night. @param {Paints} paints @returns {Solid[]} */
function solarPark(paints) {
  const { cells, grid, steel, hall, sign } = paints, deep = 2.5, slope = 32 * Math.PI / 180;
  const rise = /** @type {Vec3} */ ([0, Math.cos(slope), Math.sin(slope)]), up = /** @type {Vec3} */ ([0, -Math.sin(slope), Math.cos(slope)]);
  /** One row, from west to east. @param {number} west @param {number} east @param {number} y @param {number} bias @returns {Solid[]} */
  const row = (west, east, y, bias) => {
    const c = /** @type {Vec3} */ ([(west + east) / 2, y, 4]), half = (east - west) / 2;
    /** @param {number} x  from its middle @param {number} along  up its slope @returns {Vec3} */
    const on = (x, along) => add(add(c, [x, 0, 0]), add(scale(rise, along), scale(up, .4)));
    const count = Math.round(half * 2 / 3.6);
    return [
      ...[-half + 1.6, half - 1.6].flatMap(x => [bar([c[0] + x, y - 1.6, .8], [c[0] + x, y - 1.6, 3], .5, steel), bar([c[0] + x, y + 2, .8], [c[0] + x, y + 2, 5], .5, steel)]),
      { type: 'box', c, e: [[half, 0, 0], scale(rise, deep), scale(up, .35)], mat: cells, bias },
      ...Array.from({ length: count - 1 }, (_, i) => /** @type {Solid} */ ({ type: 'line', colour: grid, width: .35, bias: bias + 1, points: [on(-half + (i + 1) * half * 2 / count, -deep), on(-half + (i + 1) * half * 2 / count, deep)] })),
      { type: 'line', colour: grid, width: .35, bias: bias + 1, points: [on(-half, 0), on(half, 0)] },
    ];
  };
  return [
    block([5, 8, .8], [13, 12, 7], hall),
    bolt([9, 8, 3.9], .7, sign),
    ...row(-11.4, 3, 9, 1), ...row(-15, 15, .4, 3), ...row(-12.6, 12.6, -8.2, 5),
  ];
}

/** A wind park: three turbines facing south, each with its blades at another angle. @param {Paints} paints @returns {Solid[]} */
function windPark(paints) {
  const { steam: white, concrete, roof, hall, sign } = paints;
  /** @param {number} x @param {number} y @param {number} tall @param {number} angle  of the first blade, in degrees @returns {Solid[]} */
  const turbine = (x, y, tall, angle) => {
    const hub = /** @type {Vec3} */ ([x, y - 2.2, tall]), long = 10.4;
    return [
      { type: 'cylinder', c: [x, y, 0], axis: [0, 0, 1.4], r: 2.6, mat: concrete },
      { type: 'cylinder', c: [x, y, 1.2], axis: [0, 0, tall - 1.2], r0: 1.5, r1: .95, mat: white, bias: 1 },
      block([x - 1, y - 1.6, tall - 1], [x + 1, y + 2.4, tall + 1], concrete),
      ...[0, 120, 240].flatMap(turn => {
        const way = dir(angle + turn, 0), along = /** @type {Vec3} */ ([way[0], 0, way[1]]), across = /** @type {Vec3} */ ([-way[1], 0, way[0]]);
        /** @param {number} from @param {number} to @param {number} wide @param {number} narrow @param {Material} mat @returns {Solid} */
        const blade = (from, to, wide, narrow, mat) => ({
          type: 'panel', normal: [0, -1, 0], mat, bias: 8,
          points: [[from, -wide * .3], [from, wide * .7], [to, narrow * .7], [to, -narrow * .3]].map(([out, off]) => add(hub, add(scale(along, out), scale(across, off)))),
        });
        return [blade(.6, long * .78, 2.7, 1.5, white), blade(long * .78, long, 1.5, 1, roof)];
      }),
      { type: 'ellipsoid', c: add(hub, [0, -.5, 0]), r: [1.25, 1.25, 1.25], mat: hall, shine: 0, bias: 10 },
    ];
  };
  return [
    ...turbine(-9.5, 6, 25, 80), ...turbine(8.5, 8, 28, 20), ...turbine(1, -7, 21, 50),
    block([-13, -8.4, .8], [-6.6, -4, 5.6], hall),
    bolt([-9.8, -8.4, 3.2], .5, sign),
  ];
}

/** A hydroelectric plant: a lake between hills, the dam that holds it, the water that falls over that, and the hall at its foot. @param {Paints} paints @returns {Solid[]} */
function hydroPlant(paints) {
  const { concrete, water, foam, bank, hall, sign } = paints, crest = 13, level = 11.4, r = 15;
  /** A place on the dam, which bulges down the valley. @param {number} deg  from south, to the east @param {number} out  from its crest @param {number} z @returns {Vec3} */
  const at = (deg, out, z) => {
    const [x, y] = dir(deg - 90, 0);
    return [x * (r + out), 8 + y * (r + out), z];
  };
  const parts = 7, reach = 49, step = reach * 2 / parts, spills = [1, 3];
  /** The outline of a hill from the foot up: how high, and how wide there, as shares of the whole. */
  const slope = [[0, 1], [.3, .9], [.58, .74], [.8, .52], [.94, .28], [1, 0]];
  /** @param {number} x @param {number} y @param {number} wide @param {number} tall @param {number} bias @returns {Solid[]} */
  const hill = (x, y, wide, tall, bias) => slope.slice(1).map(([up, r1], i) => (
    { type: 'cylinder', c: [x, y, slope[i][0] * tall], axis: [0, 0, (up - slope[i][0]) * tall], r0: slope[i][1] * wide, r1: r1 * wide, mat: bank, bias: bias + i * .01 }));
  return [
    ...hill(3, 14, 9, 17, -42), ...hill(-6, 13, 9, 19, -40), ...hill(-12, 3, 7.5, 17, -30),
    { type: 'panel', normal: [0, 0, 1], colour: water.base, bias: -20, points: [at(-reach, -.5, level), at(-30, -.5, level), at(0, -.5, level), at(30, -.5, level), at(reach, -.5, level), [12, 6, level], [9, 11, level], [2, 13, level], [-6, 11, level], [-9, 6, level]] },
    { type: 'line', colour: foam, width: .5, bias: -19, points: [[-4, 7.5, level], [1, 7.5, level]] },
    ...Array.from({ length: parts }, (_, i) => {
      const [a, b] = [i * step - reach, (i + 1) * step - reach], mid = (a + b) / 2, isSpill = spills.includes(i), top = isSpill ? level : crest;
      const facing = /** @type {Vec3} */ (dir(mid - 90, 0));
      /** @type {Solid[]} */
      const wall = [
        { type: 'panel', normal: facing, mat: concrete, bias: 4, points: [at(a, 2.6, 0), at(b, 2.6, 0), at(b, 0, top), at(a, 0, top)] },
        { type: 'panel', normal: [0, 0, 1], mat: concrete, bias: 5, points: [at(a, 0, top), at(b, 0, top), at(b, -1.8, top), at(a, -1.8, top)] },
      ];
      if (!isSpill) return wall;
      return [...wall,
        { type: 'panel', colour: water.light, bias: 7, points: [at(a + 1.5, 2.8, .4), at(b - 1.5, 2.8, .4), at(b - 1.5, .1, top), at(a + 1.5, .1, top)] },
        { type: 'panel', colour: foam, bias: 8, points: [at(mid - 2.4, 2.9, .4), at(mid + 2.4, 2.9, .4), at(mid + 2.4, .2, top), at(mid - 2.4, .2, top)] },
        { type: 'ellipsoid', c: at(mid, 3.6, .6), r: [3.2, 1.8, 1.3], mat: { base: foam }, shine: 0, bias: 9 },
      ];
    }).flat(),
    ...hill(12.6, 3, 7, 15.5, 8),
    { ...block([3.6, -14, 0], [11, -8.4, 7], hall), bias: 11 },
    bolt([7.3, -14, 3.6], .72, sign),
  ];
}

/** A nuclear plant: two cooling towers, and before them the dome over the reactor, with a band in the colour of its fuel, and the hall. @param {Paints} paints @returns {Solid[]} */
function nuclearPlant(paints) {
  const { hall, steam: white, fission, window, sign } = paints, south = -12;
  const profile = [[.8, 7.6], [4, 6.9], [8, 6], [13, 5.3], [18, 5], [22, 5.1], [25.5, 5.6]];
  const dome = /** @type {Vec3} */ ([-7, -6.4, .8]), r = 6.2, wall = 7;
  /** The outline of its top: how high, and how wide there, as shares of its radius. */
  const round = [0, 18, 36, 54, 72, 90].map(deg => [Math.sin(deg * Math.PI / 180), Math.cos(deg * Math.PI / 180)]);
  return [
    ...coolingTower([-6.6, 8, 0], profile, paints), ...coolingTower([8.6, 6.4, 0], profile, paints),
    { type: 'cylinder', c: dome, axis: [0, 0, wall], r, mat: white, bias: 6 },
    { type: 'cylinder', c: add(dome, [0, 0, 3.4]), axis: [0, 0, 2.2], r: r + .1, mat: fission, sleeve: true, bias: 7 },
    ...round.slice(1).map(([up, r1], i) => /** @type {Solid} */ ({
      type: 'cylinder', c: add(dome, [0, 0, wall + round[i][0] * r * .8]), axis: [0, 0, (up - round[i][0]) * r * .8], r0: round[i][1] * r, r1: r1 * r, mat: white, bias: 8 + i * .01,
    })),
    { ...block([1.2, south, .8], [14, -3.6, 9], hall), bias: 5 },
    bolt([7.6, south, 5], .95, sign),
    ...[2.4, 11].map(x => /** @type {Solid} */ ({ type: 'panel', normal: [0, -1, 0], colour: window, bias: 12, points: [[x, south, 3.6], [x + 1.8, south, 3.6], [x + 1.8, south, 6.8], [x, south, 6.8]] })),
  ];
}

/** A fusion plant: the glowing ring held by its coils, a small cooling tower, and the hall. @param {Paints} paints @returns {Solid[]} */
function fusionPlant(paints) {
  const { concrete, steel, hall, steam: white, plasma, sign } = paints;
  const [x, y] = [-4, 1], r = 11, inner = 3, wall = 7, coils = 8, south = -14;
  /** A place round the ring. @param {number} deg @param {number} out  from its middle @param {number} z @returns {Vec3} */
  const at = (deg, out, z) => {
    const [east, north] = dir(deg, 0);
    return [x + east * out, y + north * out, z];
  };
  const round = (/** @type {number} */ out, /** @type {number} */ z) => Array.from({ length: 40 }, (_, i) => at(i * 9, out, z));
  return [
    ...coolingTower([10.4, 9.4, 0], [[.8, 5.6], [4, 5], [8, 4.5], [12, 4.3], [15, 4.7]], paints),
    { type: 'cylinder', c: [x, y, .8], axis: [0, 0, wall], r, mat: white },
    { type: 'cylinder', c: [x, y, 2.6], axis: [0, 0, 1.6], r: r + .1, mat: steel, sleeve: true, bias: 1 },
    // What shines out from between the coils.
    { type: 'panel', normal: [0, 0, 1], colour: plasma.base, bias: 4, points: round(r - 1.6, wall + .8), holes: [round(inner, wall + .8)] },
    { type: 'panel', normal: [0, 0, 1], colour: plasma.light, bias: 5, points: round(r - 3.6, wall + .8), holes: [round(inner + 2, wall + .8)] },
    { type: 'cylinder', c: [x, y, wall], axis: [0, 0, 4.4], r: inner, mat: concrete, bias: 8 },
    ...Array.from({ length: coils }, (_, i) => {
      // From the wall over the ring to the middle; those on the far side stand behind it.
      const deg = 8 + i * 360 / coils, isNear = Math.sin((deg - 28) * Math.PI / 180) < 0, wide = 1.1;
      const side = scale(/** @type {Vec3} */ (dir(deg + 90, 0)), wide), up = /** @type {Vec3} */ ([0, 0, .9]);
      /** @param {Vec3} from @param {Vec3} to @param {Vec3} thick @returns {Solid} */
      const beam = (from, to, thick) => ({ type: 'box', c: scale(add(from, to), .5), e: [scale(add(to, scale(from, -1)), .5), side, thick], mat: steel, bias: isNear ? 11 : 6 });
      return [beam(at(deg, r, 1), at(deg, r, wall + 3.4), scale(/** @type {Vec3} */ (dir(deg, 0)), .9)), beam(at(deg, r + .9, wall + 3.6), at(deg, inner - 1, wall + 3.6), up)];
    }).flat(),
    { type: 'cylinder', c: [x, y, wall + 4], axis: [0, 0, 1.6], r: inner + .4, mat: hall, bias: 14 },
    { ...block([3, south, .8], [14, -6, 7.4], hall), bias: 16 },
    { ...bolt([8.5, south, 4.1], .78, sign), bias: 20 },
  ];
}

/** A data centre out in the cold: two long halls with snow on their roofs and rows of lights, a fan at the end of each, and blocks of ice about them. @param {Paints} paints @returns {Solid[]} */
function iceCentre(paints) {
  const { steam: snow, steel, dark, lights, mat } = paints, walls = mat('#C9DCEA'), ice = mat('#A9DDF8');
  /** @param {[number, number]} x @param {[number, number]} y @param {number} tall @param {number} near  how far before what stands behind it @returns {Solid[]} */
  const hall = ([west, east], [south, north], tall, near) => {
    const racks = 5, wide = (east - west - 2) / racks, mid = (south + north) / 2;
    return [
      { ...block([west, south, 0], [east, north, tall], walls), bias: near },
      { ...block([west - .7, south - .7, tall], [east + .7, north + .7, tall + 1.8], snow), bias: near + 2 },
      ...Array.from({ length: racks }, (_, i) => {
        const x = west + 1.4 + i * wide, to = x + wide - 1;
        return /** @type {Solid[]} */ ([
          { type: 'panel', normal: [0, -1, 0], colour: dark.base, bias: near + 4, points: [[x, south, 1.2], [to, south, 1.2], [to, south, tall - 1.2], [x, south, tall - 1.2]] },
          ...[.32, .62].map(up => ({ type: 'panel', normal: [0, -1, 0], colour: lights, bias: near + 6, points: [[x + .6, south, tall * up], [to - .6, south, tall * up], [to - .6, south, tall * up + .9], [x + .6, south, tall * up + .9]] })),
        ]);
      }).flat(),
      { type: 'cylinder', c: [east, mid, tall * .5], axis: [.9, 0, 0], r: 2.5, mat: steel, bias: near + 4 },
      { type: 'cylinder', c: [east + .9, mid, tall * .5], axis: [.2, 0, 0], r: 1.7, mat: dark, bias: near + 5 },
      ...[.25, .55].map(along => /** @type {Solid} */ ({ type: 'cylinder', c: [west + (east - west) * along, mid, tall + 1.8], axis: [0, 0, 2], r: 1.4, mat: steel, bias: near + 7 })),
    ];
  };
  return [
    ...hall([-14, 9], [3, 11], 9, 0),
    ...hall([-10, 13], [-11, -3], 8, 12),
    { ...lump([-14, -7, 1.6], 2.7, 24, ice), bias: 14 }, { ...lump([-13, -11.4, 1], 1.7, 60, ice), bias: 16 }, { ...lump([13.4, 6, 1.4], 2.3, 40, ice), bias: 3 },
  ];
}

/** A breaking yard: a ship drawn up on the beach and cut off amidships, the crane that takes it apart, and heaps of what comes of it. @param {Paints} paints @returns {Solid[]} */
function breakingYard(paints) {
  const { steam: white, steel, dark, concrete, hall, roof, window, mat } = paints, rust = mat('#A8553C'), plate = mat('#8FA6BC');
  const [south, north, stern, cut, deck, line] = [-3, 9, -17, 3, 9.5, 4.6];
  /** On the side of the ship that is seen. @param {number[][]} points  east and up @param {string | Material} paint @param {number} bias @returns {Solid} */
  const onSide = (points, paint, bias) => ({
    type: 'panel', normal: [0, -1, 0], bias, points: points.map(([x, z]) => [x, south, z]), ...(typeof paint === 'string' ? { colour: paint } : { mat: paint }),
  });
  /** Across the ship where it is cut off. @param {number[][]} points  north and up @param {string} colour @param {number} bias @returns {Solid} */
  const onCut = (points, colour, bias) => ({ type: 'panel', normal: [1, 0, 0], colour, bias, points: points.map(([y, z]) => [cut, y, z]) });
  const mast = /** @type {Vec3} */ ([9.5, 6, 0]), top = 25, tip = /** @type {Vec3} */ ([-2, -2, 22]);
  return [
    { ...block([stern + 2, south, 0], [cut, north, deck], rust), bias: 0 },
    // The stern leans out over the ground.
    onSide([[stern, deck], [stern + 2, deck], [stern + 2, 0], [stern + 1.4, 2]], rust, 2),
    onSide([[stern, deck], [cut, deck], [cut, line], [stern + .9, line]], dark, 3),
    { type: 'panel', normal: [0, 0, 1], colour: plate.base, bias: 3, points: [[stern, south, deck], [cut, south, deck], [cut, north, deck], [stern + 1, north, deck]] },
    // What is inside shows where it is cut: the decks, and what is left of its sides.
    onCut([[south + .8, 1], [north - .8, 1], [north - .8, deck - .9], [south + .8, deck - .9]], dark.dark, 4),
    onCut([[south + .8, 4.7], [north - .8, 4.7], [north - .8, 5.5], [south + .8, 5.5]], rust.light, 5),
    onCut([[2.6, 1], [3.4, 1], [3.4, deck - .9], [2.6, deck - .9]], rust.light, 5),
    // Its bridge and funnel, still standing.
    { ...block([-14.5, 0, deck], [-8, 7, deck + 7], white), bias: 6 },
    ...[1.6, 4.4].map(up => /** @type {Solid} */ ({ type: 'panel', normal: [0, -1, 0], colour: window, bias: 12, points: [[-13.6, 0, deck + up], [-8.9, 0, deck + up], [-8.9, 0, deck + up + 1.3], [-13.6, 0, deck + up + 1.3]] })),
    { type: 'cylinder', c: [-11.4, 4, deck + 7], axis: [0, 0, 5], r0: 1.9, r1: 1.7, mat: roof, bias: 8 },
    { type: 'cylinder', c: [-11.4, 4, deck + 10.4], axis: [0, 0, 1.6], r: 1.85, mat: dark, sleeve: true, bias: 9 },
    // The crane, with a piece of the side on its rope.
    { ...block([mast[0] - 2.6, mast[1] - 2.6, 0], [mast[0] + 2.6, mast[1] + 2.6, 2.4], concrete), bias: 4 },
    { ...bar(add(mast, [0, 0, 2.4]), add(mast, [0, 0, top]), 1, hall), bias: 6 },
    { ...bar(add(mast, [0, 0, top - 4]), tip, .75, hall), bias: 14 },
    { type: 'line', colour: dark.base, width: .45, bias: 15, points: [add(mast, [0, 0, top]), tip] },
    { type: 'line', colour: dark.base, width: .45, bias: 15, points: [tip, [tip[0], tip[1], 16.4]] },
    { ...block([tip[0] - 2.4, tip[1] - .4, 12], [tip[0] + 2.4, tip[1] + .4, 16.4], rust), bias: 16 },
    // What it was made of, sorted: plates of steel, and broken concrete.
    ...[0, 1, 2, 3].map(i => /** @type {Solid} */ ({ ...block([-13 + i * .5, -13.4 + i * .3, i * 1.3], [-3.4 - i * .4, -8 - i * .2, i * 1.3 + 1.1], plate), bias: 18 + i })),
    { type: 'cylinder', c: [7.4, -9, 0], axis: [0, 0, 5], r0: 6.6, r1: 1.4, mat: concrete, bias: 18 },
    ...[lump([7.4, -9, 5], 1.7, 20, concrete), lump([4.4, -11.8, 2.6], 1.7, 65, concrete), lump([10.2, -11.6, 2.4], 1.8, 40, concrete), lump([2.4, -13.6, 1], 1.4, 10, concrete), lump([7.6, -14.4, 1.2], 1.8, 75, concrete), lump([13, -12.4, 1], 1.4, 50, concrete)]
      .map(solid => ({ ...solid, bias: 24 })),
  ];
}

/** The factory: a long hall under a roof of saw teeth, a chimney at its side, and the duck's yellow over the gate. @param {Paints} paints @returns {Solid[]} */
function factory(paints) {
  const { hall, wall, concrete, roof, steel, window, dark } = paints;
  const [west, east, south, north, tall] = [-17, 17, -8, 7, 10], teeth = 4, wide = (east - west) / teeth;
  return [
    ...[0, 1, 2, 3, 4].map(i => /** @type {Solid} */ ({ type: 'cylinder', c: [-12, 11, .8 + i * 5.4], axis: [0, 0, 5.4], r0: 2.3 - i * .13, r1: 2.17 - i * .13, mat: i % 2 ? roof : concrete, bias: i * .01 })),
    block([west, south, 0], [east, north, tall], wall),
    ...Array.from({ length: teeth }, (_, i) => {
      const x = west + i * wide;
      return /** @type {Solid[]} */ ([
        { type: 'panel', normal: [0, -1, 0], mat: wall, bias: 5 + i * .1, points: [[x, south, tall], [x + wide, south, tall], [x, south, tall + 5]] },
        { type: 'panel', normal: [5, 0, wide], mat: steel, bias: 5 + i * .1, points: [[x, south, tall + 5], [x, north, tall + 5], [x + wide, north, tall], [x + wide, south, tall]] },
      ]);
    }).flat(),
    { type: 'panel', normal: [0, -1, 0], colour: hall.base, bias: 9, points: [[west, south, 6.8], [east, south, 6.8], [east, south, 9], [west, south, 9]] },
    { type: 'panel', normal: [0, -1, 0], colour: dark.base, bias: 9, points: [[-3.4, south, 0], [3.4, south, 0], [3.4, south, 5.6], [-3.4, south, 5.6]] },
    ...[-14.4, -9.4, 6.6, 11.6].map(x => /** @type {Solid} */ ({ type: 'panel', normal: [0, -1, 0], colour: window, bias: 9, points: [[x, south, 2.4], [x + 2.8, south, 2.4], [x + 2.8, south, 5.2], [x, south, 5.2]] })),
  ];
}

/** The generator: a box on skids with slats to let the air in, an exhaust, and the sign of power. @param {Paints} paints @returns {Solid[]} */
function generator({ mat, steel, dark, sign }) {
  const [west, east, south, north, foot, top] = [-8, 8, -4, 4, 1.4, 9.5], housing = mat('#7FA383');
  /** @param {number[][]} points  on its front, east and up @param {string} colour @returns {Solid} */
  const onFront = (points, colour) => ({ type: 'panel', normal: [0, -1, 0], colour, bias: 9, points: points.map(([x, z]) => [x, south, z]) });
  return [
    ...[south + 1, north - 1].map(y => block([west - 1, y - .7, 0], [east + 1, y + .7, foot], dark)),
    block([west, south, foot], [east, north, top], housing),
    bar([-5, 1.5, top], [-5, 1.5, top + 5], 1.1, steel),
    ...[0, 1, 2].map(i => onFront([[-6.6, 3.2 + i * 1.9], [-1, 3.2 + i * 1.9], [-1, 4.2 + i * 1.9], [-6.6, 4.2 + i * 1.9]], dark.base)),
    onFront([[5, 9], [1.6, 5.4], [3.8, 5.4], [2.8, 2.2], [6.6, 6.2], [4.4, 6.2]], sign),
  ];
}

/** What sends the power of a sector off to the factory: a hall it is converted in, and the first mast of the line that leads away from there. @param {Paints} paints @returns {Solid[]} */
function sender(paints) {
  const { wall, steel, hall, dark, concrete, sign, mat } = paints, cladding = mat('#A9BBD0');
  const [west, east, south, north, tall] = [-15, 3, -5, 8, 9], [x, y] = [10.5, 1], top = 25;
  /** The arms of the mast: how high, and how far they reach to either side. @type {[number, number][]} */
  const arms = [[16.5, 5.6], [21, 4.4]];
  /** @param {Vec3} from @param {Vec3} to @returns {Solid} */
  const wire = (from, to) => ({ type: 'line', colour: dark.base, width: .35, points: [from, to] });
  return [
    block([west, south, 0], [east, north, tall], cladding),
    { ...block([west - .7, south - .7, tall], [east + .7, north + .7, tall + 1.1], wall), bias: 3 },
    { type: 'panel', normal: [0, -1, 0], colour: hall.base, bias: 9, points: [[west, south, 6.4], [east, south, 6.4], [east, south, 7.8], [west, south, 7.8]] },
    { type: 'panel', normal: [0, -1, 0], colour: dark.base, bias: 9, points: [[-13, south, 0], [-8.4, south, 0], [-8.4, south, 4.8], [-13, south, 4.8]] },
    { ...bolt([-2.4, south, 3.2], .72, sign), bias: 20 },
    // What the wires go in through, on the roof.
    ...[-11, -6, -1].map(at => /** @type {Solid} */ ({ type: 'cylinder', c: [at, 2, tall + 1.1], axis: [0, 0, 3.4], r0: 1, r1: .6, mat: concrete, bias: 6 })),
    // The mast: four legs that lean together, held by braces, and the arms.
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => bar([x + 3 * i, y + 3 * j, 0], [x + .5 * i, y + .5 * j, top], .42, steel)),
    ...[5, 10].map(up => { const wide = 3 - 2.5 * up / top; return block([x - wide, y - wide, up - .25], [x + wide, y - wide + .4, up + .25], steel); }),
    ...arms.flatMap(([up, reach]) => [
      { ...block([x - reach, y - .4, up], [x + reach, y + .4, up + .8], steel), bias: 4 },
      ...[-1, 1].map(side => /** @type {Solid} */ ({ type: 'cylinder', c: [x + side * reach * .92, y, up - 2.2], axis: [0, 0, 2.2], r0: .7, r1: .5, mat: concrete, bias: 5 })),
    ]),
    ...arms.map(([up, reach], i) => wire([-1 - 5 * i, 2, tall + 4.5], [x - reach * .92, y, up - 2.2])),
  ];
}

// ---------- Drawing ----------

const SHADOW = '#131A2C';

/** The shadow a solid throws on the ground, in the light of the land; of the panels only those with holes throw one. @param {Solid} solid @returns {Solid[]} */
function shadowOf(solid) {
  const pierced = solid.type === 'panel' && solid.holes;
  if (solid.type !== 'box' && solid.type !== 'cylinder' && !pierced) return [];
  const south = /** @type {Vec3} */ ([VIEW.toward[0], VIEW.toward[1], 0]);
  // On the page it falls as far as that of a house, so what the slant takes off its way south is made up for.
  const slant = -(south[0] * VIEW.up[0] + south[1] * VIEW.up[1]);
  const cast = add(scale(VIEW.right, -LIGHT[0] / LIGHT[2]), scale(south, -LIGHT[1] / LIGHT[2] / slant));
  /** @param {Vec3} p @returns {Vec3} */
  const fallen = p => add([p[0], p[1], 0], scale(cast, p[2]));
  // With an edge, so that the slices of a wheel lit from its side run together.
  if (pierced) return [{ type: 'panel', colour: SHADOW, edge: SHADOW, width: .5, points: solid.points.map(fallen), holes: pierced.map(hole => hole.map(fallen)) }];
  /** @type {Vec3[]} */
  let points;
  if (solid.type === 'box') {
    points = [-1, 1].flatMap(i => [-1, 1].flatMap(j => [-1, 1].map(k => add(solid.c, add(scale(solid.e[0], i), add(scale(solid.e[1], j), scale(solid.e[2], k)))))));
  } else {
    const ring = (/** @type {Vec3} */ c, /** @type {number} */ r) => Array.from({ length: 16 }, (_, i) => add(c, [r * Math.cos(i * Math.PI / 8), r * Math.sin(i * Math.PI / 8), 0]));
    points = [...ring(solid.c, solid.r0 ?? solid.r ?? 0), ...ring(add(solid.c, solid.axis), solid.r1 ?? solid.r ?? 0)];
  }
  return [{ type: 'panel', hull: true, colour: SHADOW, points: points.map(fallen) }];
}

/** @param {string} id @param {Solid[]} solids @returns {string} */
function symbol(id, solids) {
  const { defs, body } = render(solids, VIEW);
  return `${defs}<g id="${id}" transform="scale(${SIZE})"><g opacity=".34">${render(solids.flatMap(shadowOf), VIEW).body}</g>${body}</g>`;
}
/** The levelled ground works stand on, where the cables end. @param {Paints} paints */
function site({ ground }) {
  const { defs, body } = render([{ type: 'cylinder', c: [0, 0, -.8], axis: [0, 0, .8], r: SITE, mat: ground }], VIEW);
  return `${defs}<g id="model-site" transform="scale(${SIZE})">${body}</g>`;
}
/** The same one storey up: a floor of titanium, on posts beside what stands below. @param {Paints} paints */
function storey({ mat }) {
  const titanium = mat('#AEB9D6'), post = SITE - 1;
  const { defs, body } = render([
    ...[-1, 1].map(side => bar(add(scale(VIEW.right, side * post), [0, 0, -STOREY]), add(scale(VIEW.right, side * post), [0, 0, -1.4]), 1.1, titanium)),
    { type: 'cylinder', c: [0, 0, -1.8], axis: [0, 0, 1.8], r: SITE, mat: titanium, bias: 40 },
  ], VIEW);
  return `${defs}<g id="model-storey" transform="scale(${SIZE})">${body}</g>`;
}

const diggers = { pit, pump };

/**
 * How each of the works that digs nothing looks, by its id, and for one that burns something, what rises from it at work.
 * @type {Record<string, { model: (paints: Paints) => Solid[], smoke?: (paints: Paints) => Solid[] }>}
 */
const others = {
  'coal-plant': { model: combustionPlant, smoke: ({ steam }) => puffs([[5, 6, 24, 4.6], [8.5, 7, 28.5, 4], [6.4, 8, 32, 3], [10.5, 9, 34.5, 2.2]], steam) },
  'oil-plant': { model: oilPlant, smoke: ({ soot }) => puffs([[9.5, 7, 32, 2.6], [12, 7.6, 35, 3.2], [15, 8.4, 38, 2.6]], soot) },
  'solar-park': { model: solarPark },
  'ice-centre': { model: iceCentre },
  'breaking-yard': { model: breakingYard },
  'wind-park': { model: windPark },
  'hydro-plant': { model: hydroPlant },
  'nuclear-plant': {
    model: nuclearPlant,
    smoke: ({ steam }) => puffs([[8.6, 6.4, 27.5, 3.8], [11.2, 7, 31, 3.4], [9.4, 8, 34, 2.5], [-6.6, 8, 27.5, 3.8], [-4, 8.6, 31.4, 3.4], [-5.8, 9.4, 34.6, 2.5]], steam),
  },
  'fusion-plant': { model: fusionPlant, smoke: ({ steam }) => puffs([[10.4, 9.4, 17, 3.1], [12.6, 10, 20, 2.7], [11, 11, 22.6, 2]], steam) },
};

/**
 * The models to be put on the map by the names they have here, once on the page: `model-` with the id of
 * each of the works, the same with `-smoke` over one that burns something, `model-site` under any of
 * them on the ground and `model-storey` under those above others, `model-factory`, `model-generator` and `model-sender`.
 * @param {Look} look
 */
export function models(look) {
  const paints = paintsOf(look);
  const drawn = works.map(({ id }) => {
    const { digs, burns } = workById(id);
    if (!digs) {
      const { model, smoke } = others[id] ?? {};
      if (!model || !smoke !== !burns) throw new Error(`Nothing says how "${id}" looks, or what rises from it.`);
      return symbol(`model-${id}`, model(paints)) + (smoke ? symbol(`model-${id}-smoke`, smoke(paints)) : '');
    }
    const { digging } = yieldById(digs);
    if (!digging) throw new Error(`"${digs}" is mined, but nothing says how it is got out of the ground.`);
    return symbol(`model-${id}`, diggers[digging.by](paints, digging.colour));
  });
  return `<defs>${site(paints)}${storey(paints)}${symbol('model-factory', factory(paints))}${symbol('model-generator', generator(paints))}${symbol('model-sender', sender(paints))}${drawn.join('')}</defs>`;
}
