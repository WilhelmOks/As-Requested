// How the packages made of card and glass look (see packages.js), each drawn empty.

import { add, cross, scale, sub, unit } from '../vec3.js';
import { block, corners, FAR, GOLD, GOLD_EDGE, NEAR, roundShadow, UNDER } from './package-parts.js';

/** @typedef {import('../vec3.js').Vec3} Vec3 */
/** @typedef {import('../ui/solid.js').Solid} Solid */
/** @typedef {import('../ui/solid.js').Material} Material */

/** What a box covers of the ground. @typedef {{ x0: number, x1: number, y0: number, y1: number }} Ground */

/** Room for a duck, a little to spare all round. @type {Ground} */
const BOX = { x0: -43.5, x1: 41, y0: -36.5, y1: 36.5 };
/** How thick card is. */
const CARD = 1.6;

const GLASS = '#A9DCEF';
const GLASS_EDGE = '#6FA6BC';

/** The shadow under a box's foot. @param {Ground} ground @param {number} [z] @returns {Solid} */
function footShadow({ x0, x1, y0, y1 }, z = 0) {
  return {
    type: 'panel', points: corners([x0 - 2, y0 - 2, z], [x1 - x0 + 4, 0, 0], [0, y1 - y0 + 4, 0]),
    colour: '#000000', opacity: 0.1, edge: '#000000', edgeOpacity: 0.1, width: 5, bias: UNDER,
  };
}

/**
 * The two far walls of a box as seen from inside it, and the floor between.
 * @param {Ground} ground @param {number} high @param {Material} mat @param {Material} floor
 * @returns {Solid[]}
 */
function inside({ x0, x1, y0, y1 }, high, mat, floor) {
  return [
    { type: 'panel', points: corners([x0, y0, 0.4], [x1 - x0, 0, 0], [0, y1 - y0, 0]), normal: [0, 0, 1], mat: floor, bias: FAR - 20 },
    block([x0, y1, 0], [x1, y1 + CARD, high], mat, FAR),
    block([x0 - CARD, y0, 0], [x0, y1 + CARD, high], mat, FAR + 1),
  ];
}

/**
 * A pane of glass from corner `at` along `u` and up `v`, light falling across it.
 * @param {Vec3} at @param {Vec3} u @param {Vec3} v @param {number} bias
 * @param {number} [strength]  how much of it shows; less for one behind others
 * @returns {Solid[]}
 */
function pane(at, u, v, bias, strength = 1) {
  const on = (/** @type {number} */ a, /** @type {number} */ b) => add(add(at, scale(u, a)), scale(v, b));
  const streak = (/** @type {number} */ from, /** @type {number} */ wide) => /** @type {Solid} */ ({
    type: 'panel', points: [on(from, 0.04), on(from + wide, 0.04), on(from + wide + 0.2, 0.96), on(from + 0.2, 0.96)],
    colour: '#FFFFFF', opacity: 0.42 * strength, bias: bias + 1,
  });
  return [
    { type: 'panel', points: corners(at, u, v), colour: GLASS, opacity: 0.26 * strength, edge: GLASS_EDGE, edgeOpacity: 0.7, width: 0.7, bias },
    streak(0.16, 0.13), streak(0.36, 0.045),
  ];
}

/**
 * A flap of card hinged at `at`, half as long as it is wide along `along`, folded out along `out`
 * and hanging down by `drop` degrees.
 * @param {Vec3} at @param {Vec3} along @param {[number, number]} out @param {number} drop
 * @param {Material} mat @param {number} bias
 * @returns {Solid}
 */
function flap(at, along, out, drop, mat, bias) {
  const way = unit([out[0], out[1], -Math.tan(drop * Math.PI / 180)]);
  const half = scale(way, 7);
  return { type: 'box', c: add(at, half), e: [along, half, scale(unit(cross(along, way)), 0.7)], mat, bias };
}

/**
 * A little duck printed flat on a wall facing the viewer's left.
 * @param {Vec3} at  its middle @param {number} size
 * @param {string} colour @param {string} [beak] @param {number} [bias]
 * @returns {Solid[]}
 */
function printedDuck([x, y, z], size, colour, beak = colour, bias = NEAR + 60) {
  /** @param {number} dx @param {number} dz @param {number} r @param {string} [c] @param {number} [over] @returns {Solid} */
  const spot = (dx, dz, r, c = colour, over = 0) => (
    { type: 'decal', c: [x + dx * size, y, z + dz * size], normal: [0, -1, 0], r: r * size, colour: c, bias: bias + over });
  return [spot(1.4, 0.48, 0.28, beak), spot(0, -0.3, 1), spot(-0.95, 0.05, 0.45), spot(0.66, 0.66, 0.66), spot(0.86, 0.82, 0.12, '#FFFFFF', 1)];
}

/** Plain brown card with its flaps open, a duck and arrows printed on it. @returns {Solid[]} */
export function foldingCarton() {
  const kraft = { base: '#D8A469', light: '#F3D3A4', dark: '#A8753F' };
  const lining = { base: '#C08D55', light: '#DDB382', dark: '#8E6134' };
  const print = '#7A4A20';
  const high = 50, { x0, x1, y0, y1 } = BOX, cx = (x0 + x1) / 2, hx = (x1 - x0) / 2;
  const side = x1 + CARD + 0.1;
  /** This way up. @param {number} y @returns {Solid} */
  const arrow = y => ({
    type: 'panel', normal: [1, 0, 0], colour: print, bias: NEAR + 20,
    points: [[-1.3, 9], [1.3, 9], [1.3, 18], [4, 18], [0, 25], [-4, 18], [-1.3, 18]].map(([dy, z]) => /** @type {Vec3} */ ([side, y + dy, z])),
  });
  return [
    footShadow(BOX), ...inside(BOX, high, lining, lining),
    { type: 'line', points: [[x0 + 1, 0, 0.6], [x1, 0, 0.6]], colour: '#7F5429', width: 0.7, bias: FAR - 10 },
    block([x0 - CARD, y0 - CARD, 0], [x1 + CARD, y0, high], kraft, NEAR),
    block([x1, y0, 0], [x1 + CARD, y1 + CARD, high], { ...kraft, dark: '#B57F48' }, NEAR),
    flap([cx, y1, high], [hx - 1, 0, 0], [0, 1], 16, kraft, FAR - 5),
    flap([x0, 0, high], [0, y1 - 1, 0], [-1, 0], 16, kraft, FAR - 5),
    flap([cx, y0, high], [hx - 1, 0, 0], [0, -1], 24, kraft, NEAR + 30),
    flap([x1, 0, high], [0, y1 - 1, 0], [1, 0], 24, kraft, NEAR + 30),
    ...printedDuck([cx - 1, y0 - CARD - 0.1, 20], 9, print),
    arrow(-19), arrow(-8),
    { type: 'line', points: [[side, -24, 6.4], [side, -3, 6.4]], colour: print, width: 1.2, bias: NEAR + 20 },
  ];
}

/** Printed card with windows in it, and a back to hang it by. @returns {Solid[]} */
export function windowBox() {
  const teal = { base: '#1FB3BF', light: '#8FE6EA', dark: '#0F7F8C' };
  const lining = { base: '#D9F4F6', light: '#FFFFFF', dark: '#A3D5DA' };
  const high = 46, { x0, x1, y0, y1 } = BOX, sill = 13, rail = 6, post = 8;
  const back = 84, cx = (x0 + x1) / 2;
  /** Part of a circle on the back wall. @param {number} x @param {number} z @param {number} r @param {number} from @param {number} to @param {number} count */
  const arc = (x, z, r, from, to, count) => Array.from({ length: count + 1 }, (_, i) => {
    const t = (from + (to - from) * i / count) * Math.PI / 180;
    return /** @type {Vec3} */ ([x + r * Math.cos(t), y1 - 0.1, z + r * Math.sin(t)]);
  });
  /** @type {Vec3[]} */
  const backing = [[x0, y1 - 0.1, high - 1], [x1, y1 - 0.1, high - 1], ...arc(x1 - 12, back - 12, 12, 0, 90, 8), ...arc(x0 + 12, back - 12, 12, 90, 180, 8)];
  /** @param {number[]} bubble @returns {Solid[]} */
  const bubble = ([x, z, r]) => [
    { type: 'decal', c: [x, y1 - 0.3, z], normal: [0, -1, 0], r, colour: '#FFFFFF', opacity: 0.75, bias: FAR + 80 },
    { type: 'decal', c: [x + r * 0.3, y1 - 0.4, z - r * 0.2], normal: [0, -1, 0], r: r * 0.66, colour: '#A9E6EC', opacity: 0.7, bias: FAR + 81 },
  ];
  // Round each window: a sill, a rail, and a post at either end.
  const frames = [
    block([x0 - CARD, y0 - CARD, 0], [x1 + CARD, y0, sill], teal, NEAR),
    block([x0 - CARD, y0 - CARD, high - rail], [x1 + CARD, y0, high], teal, NEAR),
    block([x0 - CARD, y0 - CARD, sill], [x0 + post, y0, high - rail], teal, NEAR),
    block([x1 - post, y0 - CARD, sill], [x1 + CARD, y0, high - rail], teal, NEAR),
    block([x1, y0, 0], [x1 + CARD, y1 + CARD, sill], teal, NEAR + 1),
    block([x1, y0, high - rail], [x1 + CARD, y1 + CARD, high], teal, NEAR + 1),
    block([x1, y0, sill], [x1 + CARD, y0 + post, high - rail], teal, NEAR + 1),
    block([x1, y1 - post, sill], [x1 + CARD, y1 + CARD, high - rail], teal, NEAR + 1),
  ];
  // Waves printed along the sills.
  const swell = (/** @type {number} */ i) => 5.2 + 1.5 * Math.sin(i * Math.PI / 4);
  const nearWave = Array.from({ length: 41 }, (_, i) => /** @type {Vec3} */ ([x0 - CARD + (x1 - x0 + 2 * CARD) * i / 40, y0 - CARD - 0.1, swell(i)]));
  const sideWave = Array.from({ length: 35 }, (_, i) => /** @type {Vec3} */ ([x1 + CARD + 0.1, y0 - CARD + (y1 - y0 + 2 * CARD) * i / 34, swell(i)]));
  // A star stuck on the corner post.
  const star = Array.from({ length: 24 }, (_, i) => {
    const r = i % 2 ? 5.6 : 7.4, t = i * Math.PI / 12;
    return /** @type {Vec3} */ ([x0 + 8 + r * Math.cos(t), y0 - 1.9, high - 5 + r * Math.sin(t)]);
  });
  const glassHigh = high - rail - sill;
  return [
    footShadow(BOX), ...inside(BOX, high, lining, { base: '#BFEAEE', light: '#E6FAFB', dark: '#8CCBD2' }),
    { type: 'panel', points: backing, holes: [arc(cx, back - 9, 3.4, 0, 360, 24)], normal: [0, -1, 0], mat: teal, edge: teal.dark, width: 0.8, bias: FAR + 10 },
    ...[[-31, 57, 4.6], [-22, 69, 3], [-35, 71, 2.2], [27, 58, 5.2], [33, 71, 2.8], [15, 66, 2.6], [-9, 56, 3.4], [10, 53, 2]].flatMap(bubble),
    ...frames,
    ...pane([x0 + post, y0 - 0.6, sill], [x1 - x0 - 2 * post, 0, 0], [0, 0, glassHigh], NEAR - 5),
    ...pane([x1 + 0.6, y0 + post, sill], [0, y1 - y0 - 2 * post, 0], [0, 0, glassHigh], NEAR - 5),
    { type: 'line', points: nearWave, colour: '#FFFFFF', width: 1.7, bias: NEAR + 20 },
    { type: 'line', points: sideWave, colour: '#C9F0F2', width: 1.7, bias: NEAR + 20 },
    { type: 'panel', points: star, colour: '#FFC93C', edge: '#E3A600', width: 0.6, bias: NEAR + 40 },
    ...printedDuck([x0 + 7.4, y0 - 2, high - 5.2], 2.5, '#C2410C', '#C2410C', NEAR + 120),
  ];
}

/** Glass walls in a card frame, the glass lid standing open. @returns {Solid[]} */
export function displayCase() {
  const red = { base: '#D8433F', light: '#FF9C8C', dark: '#97211F' };
  const lining = { base: '#FBEDE6', light: '#FFFFFF', dark: '#DDBFB3' };
  const { x0, x1, y0, y1 } = BOX, tray = 11, high = 54, t = 2.2;
  const post = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ bias) => block([x - t, y - t, tray], [x + t, y + t, high], red, bias);
  const wall = /** @type {Vec3} */ ([0, 0, high - tray]);
  // The lid is a pane in a card frame, leaning back on its hinge.
  const lean = /** @type {Vec3} */ ([0, Math.sin(0.2), Math.cos(0.2)]), long = 46, rim = 5;
  const onLid = (/** @type {number} */ x, /** @type {number} */ l) => add([x, y1 + 1, high + 2], scale(lean, l));
  const lidFace = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ low, /** @type {number} */ top) => [onLid(a, low), onLid(b, low), onLid(b, top), onLid(a, top)];
  // Lines of print on the label: how high each is, and how far it runs.
  const print = [[3.9, 4], [5.9, 8], [7.6, 9.5]];
  return [
    footShadow(BOX), ...inside(BOX, tray, red, lining),
    // A low stand in the middle, waiting for what is to be shown.
    { type: 'cylinder', c: [-1, 0, 0.5], axis: [0, 0, 3.5], r: 25, mat: { base: '#FFFFFF', light: '#FFFFFF', dark: '#D9B9AC' }, bias: FAR + 20 },
    { type: 'ring', c: [-1, 0, 4.1], normal: [0, 0, 1], r: 22, colour: '#E9B7A6', width: 0.9, flat: true, bias: FAR + 10 },
    {
      type: 'panel', points: lidFace(x0 - t, x1 + t, 0, long), holes: [lidFace(x0 + rim, x1 - rim, rim, long - rim)],
      normal: [0, -1, 0.1], mat: red, edge: red.dark, width: 0.5, bias: FAR - 40,
    },
    ...pane(onLid(x0 + rim, rim), [x1 - x0 - 2 * rim, 0, 0], scale(lean, long - 2 * rim), FAR - 38),
    ...pane([x0, y1, tray], [x1 - x0, 0, 0], wall, FAR + 5, 0.7), ...pane([x0, y0, tray], [0, y1 - y0, 0], wall, FAR + 4, 0.7),
    post(x0, y1, FAR + 8), block([x0 - t, y1 - t, high], [x1 + t, y1 + t, high + 3], red, FAR + 9), block([x0 - t, y0 - t, high], [x0 + t, y1 + t, high + 3], red, FAR + 10),
    block([x0 - t, y0 - t, 0], [x1 + t, y0, tray], red, NEAR), block([x1, y0 - t, 0], [x1 + t, y1 + t, tray], red, NEAR),
    ...pane([x0, y0, tray], [x1 - x0, 0, 0], wall, NEAR + 2), ...pane([x1, y0, tray], [0, y1 - y0, 0], wall, NEAR + 2),
    post(x0, y0, NEAR + 8), post(x1, y1, NEAR + 8), post(x1, y0, NEAR + 12),
    block([x0 - t, y0 - t, high], [x1 + t, y0 + t, high + 3], red, NEAR + 14), block([x1 - t, y0 - t, high], [x1 + t, y1 + t, high + 3], red, NEAR + 15),
    { type: 'panel', points: corners([-15, y0 - t - 0.2, 1.8], [28, 0, 0], [0, 0, 7.6]), colour: '#FFF7EF', edge: '#E9B92D', width: 0.8, bias: NEAR + 16 },
    ...printedDuck([-8.6, y0 - t - 0.3, 5.3], 2, '#E3A600', '#F26B1D'),
    ...print.map(([z, to]) => /** @type {Solid} */ ({ type: 'line', points: [[-3, y0 - t - 0.3, z], [to, y0 - t - 0.3, z]], colour: '#B88E80', width: 0.7, bias: NEAR + 20 })),
  ];
}

/** A glass dome on a round stand. @returns {Solid[]} */
export function glassDome() {
  const black = { base: '#2E3140', light: '#757A92', dark: '#14151D' };
  const x = 4, r = 47, wall = 66, crest = 47, ground = -14;
  /** A point of the glass: straight up the wall, then over in half an oval. @param {number} deg @param {number} z @returns {Vec3} */
  const at = (deg, z) => {
    const in_ = z <= wall ? 1 : Math.sqrt(Math.max(0, 1 - ((z - wall) / crest) ** 2));
    return [x + r * in_ * Math.cos(deg * Math.PI / 180), r * in_ * Math.sin(deg * Math.PI / 180), z];
  };
  const heights = [1, wall, ...Array.from({ length: 14 }, (_, i) => wall + crest * Math.sin((i + 1) / 14 * Math.PI / 2))];
  const glass = Array.from({ length: 60 }, (_, i) => heights.map(z => at(i * 6, z))).flat();
  /** A streak of light down the glass, between two bearings, from one height to another. @param {number} d0 @param {number} d1 @param {number} z0 @param {number} z1 @param {number} opacity @returns {Solid} */
  const gleam = (d0, d1, z0, z1, opacity) => {
    const zs = Array.from({ length: 22 }, (_, i) => z0 + (z1 - z0) * i / 21);
    const mid = (d0 + d1) / 2, half = (d1 - d0) / 2;
    const swell = (/** @type {number} */ z) => half * Math.sin(Math.PI * (z - z0) / (z1 - z0)) ** 0.35;
    return {
      type: 'panel', points: [...zs.map(z => at(mid - swell(z), z)), ...[...zs].reverse().map(z => at(mid + swell(z), z))],
      colour: '#FFFFFF', opacity, bias: NEAR + 10,
    };
  };
  return [
    roundShadow(x, 60, ground + 0.2),
    { type: 'cylinder', c: [x, 0, ground], axis: [0, 0, 6], r: 56, mat: black, bias: FAR - 60 },
    { type: 'cylinder', c: [x, 0, ground + 6], axis: [0, 0, -ground - 6], r: 51.5, mat: black, bias: FAR - 50 },
    { type: 'ring', c: [x, 0, ground + 6], normal: [0, 0, 1], r: 56, colour: GOLD_EDGE, width: 1.6, bias: -100 },
    { type: 'ring', c: [x, 0, 0], normal: [0, 0, 1], r: 51.5, colour: GOLD_EDGE, width: 1.3, bias: -100 },
    { type: 'cylinder', c: [x, 0, 0], axis: [0, 0, 1.6], r: 41, mat: { base: '#F3E6C8', light: '#FFF9E8', dark: '#B79C62' }, bias: FAR + 40 },
    { type: 'ring', c: [x, 0, 1.8], normal: [0, 0, 1], r: 36, colour: '#D3B878', width: 0.8, flat: true, bias: FAR + 60 },
    { type: 'ring', c: [x, 0, 1], normal: [0, 0, 1], r, colour: '#8FBFD2', width: 1.2, flat: true, opacity: 0.8, bias: NEAR - 20 },
    {
      type: 'panel', hull: true, points: glass, bias: NEAR, edge: GLASS_EDGE, edgeOpacity: 0.75, width: 0.9,
      across: [[0, '#7FC3DD', 0.5], [0.1, GLASS, 0.24], [0.5, '#D9F2FA', 0.1], [0.9, GLASS, 0.26], [1, '#7FC3DD', 0.55]],
    },
    gleam(-128, -112, 12, 104, 0.62), gleam(-104, -99, 20, 92, 0.42), gleam(-2, 5, 14, 78, 0.34),
    { type: 'ellipsoid', c: [x, 0, wall + crest + 1.6], r: [4.2, 4.2, 1.8], mat: GOLD, bias: NEAR + 20 },
    { type: 'ellipsoid', c: [x, 0, wall + crest + 7.4], r: [5, 5, 5], mat: { base: '#BFE6F4', light: '#FFFFFF', dark: GLASS_EDGE }, shine: 0.45, bias: NEAR + 22 },
  ];
}

/** A glass cabinet with a pointed glass roof, all its edges gold. @returns {Solid[]} */
export function vitrine() {
  const green = { base: '#23705A', light: '#79C3A9', dark: '#0F3F32' };
  const x0 = -47, x1 = 55, y0 = -35, y1 = 35, low = -14, high = 80, ridge = 108, t = 1.7, cx = (x0 + x1) / 2;
  const long = x1 - x0, deep = y1 - y0;
  /** @param {number} x @param {number} y @param {number} bias @returns {Solid[]} */
  const post = (x, y, bias) => [
    block([x - t, y - t, 2], [x + t, y + t, high], GOLD, bias),
    { type: 'ellipsoid', c: [x, y, high + 5], r: [2.9, 2.9, 3.6], mat: GOLD, shine: 0.3, bias: bias + 30 },
  ];
  /** A gold edge with light along its top. @param {Vec3} a @param {Vec3} b @param {number} bias @returns {Solid[]} */
  const rod = (a, b, bias) => [
    { type: 'line', points: [a, b], colour: GOLD_EDGE, width: 2.2, bias },
    { type: 'line', points: [add(a, [0, 0, 0.4]), add(b, [0, 0, 0.4])], colour: GOLD.light, width: 0.7, bias: bias + 0.5 },
  ];
  /** @type {Vec3[]} */
  const [top, A, B, C, D] = [[cx, 0, ridge], [x0, y0, high], [x1, y0, high], [x1, y1, high], [x0, y1, high]];
  /** A pane of the roof, rising to its point. @param {Vec3} a @param {Vec3} b @param {number} bias @param {number} [strength] @returns {Solid} */
  const roof = (a, b, bias, strength = 1) => (
    { type: 'panel', points: [a, b, top], colour: GLASS, opacity: 0.3 * strength, edge: GLASS_EDGE, edgeOpacity: 0.5, width: 0.5, bias });
  const along = (/** @type {number} */ s) => add(A, scale(sub(B, A), s));
  /** @param {number} a @param {number} b @returns {Solid} */
  const roofStreak = (a, b) => ({ type: 'panel', points: [along(a), along(b), top], colour: '#FFFFFF', opacity: 0.42, bias: NEAR + 42 });
  /** A field on the plinth framed in gold. @param {Vec3} at @param {Vec3} u @returns {Solid} */
  const field = (at, u) => ({ type: 'panel', points: corners(at, u, [0, 0, 8]), colour: '#1B5947', edge: GOLD_EDGE, width: 0.9, bias: NEAR + 20 });
  const wall = /** @type {Vec3} */ ([0, 0, high - 2]);
  return [
    footShadow({ x0: x0 - 4, x1: x1 + 4, y0: y0 - 4, y1: y1 + 4 }, low),
    block([x0 - 4, y0 - 4, low], [x1 + 4, y1 + 4, -1], green, FAR - 60),
    block([x0 - 5, y0 - 5, -1], [x1 + 5, y1 + 5, 2], GOLD, FAR - 50),
    {
      type: 'panel', points: corners([x0 + 1, y0 + 1, 2.2], [long - 2, 0, 0], [0, deep - 2, 0]), normal: [0, 0, 1],
      mat: { base: '#2E8A6F', light: '#63B698', dark: green.dark }, bias: FAR - 40,
    },
    { type: 'cylinder', c: [cx, 0, 2], axis: [0, 0, 5], r: 27, mat: { base: '#F7F0DC', light: '#FFFFFF', dark: '#BBAA7E' }, bias: FAR - 20 },
    { type: 'ring', c: [cx, 0, 7], normal: [0, 0, 1], r: 27, colour: GOLD_EDGE, width: 1.1, bias: FAR + 20 },
    ...[0, 1, 2].map(i => field([x0 + 1 + i * (long + 1) / 3, y0 - 4.2, low + 2.6], [long / 3 - 3, 0, 0])),
    ...[0, 1].map(i => field([x1 + 4.2, y0 + 1 + i * (deep + 1) / 2, low + 2.6], [0, deep / 2 - 3, 0])),
    ...printedDuck([cx - 0.8, y0 - 4.4, low + 6.6], 2.6, GOLD.base),
    ...pane([x0, y1, 2], [long, 0, 0], wall, FAR + 60, 0.65), ...pane([x0, y0, 2], [0, deep, 0], wall, FAR + 58, 0.65),
    roof(D, C, FAR + 62, 0.6), roof(A, D, FAR + 61, 0.6),
    ...post(x0, y1, FAR + 70), ...rod(D, C, FAR + 110), ...rod(A, D, FAR + 110), ...rod(D, top, FAR + 112),
    ...pane([x0, y0, 2], [long, 0, 0], wall, NEAR), ...pane([x1, y0, 2], [0, deep, 0], wall, NEAR),
    ...post(x0, y0, NEAR + 10), ...post(x1, y1, NEAR + 10), ...post(x1, y0, NEAR + 14),
    roof(A, B, NEAR + 40), roof(B, C, NEAR + 40), roofStreak(0.3, 0.44), roofStreak(0.5, 0.54),
    ...rod(A, B, NEAR + 20), ...rod(B, C, NEAR + 20), ...[A, B, C].flatMap(corner => rod(corner, top, NEAR + 50)),
    { type: 'ellipsoid', c: add(top, [0, 0, 1]), r: [5, 5, 2], mat: GOLD, bias: NEAR + 60 },
    { type: 'ellipsoid', c: add(top, [0, 0, 6.4]), r: [4, 4, 5], mat: GOLD, shine: 0.3, bias: NEAR + 62 },
  ];
}
