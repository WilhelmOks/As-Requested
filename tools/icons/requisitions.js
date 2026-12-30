// What is researched and requested in the first phase.

import { ramp } from './draw.js';
import { duck } from './duck.js';
import {
  above, along, BACK, ball, box, broken, hoop, layered, limb, line, melted, noise, outline, plate, RIGHT, rod, smooth, turned, union, UP, within, without,
} from './shapes.js';
import { nine, percent, sparkle, string } from './signs.js';
import { between, BLUE, CARD, covers, DARK, GOLD, GREEN, matte, painted, plastic, RED, RUBBER, STEEL, stripe, WHITE, YELLOW } from './stuffs.js';

/** @typedef {import('../../js/vec3.js').Vec3} Vec3 */
/** @typedef {import('./draw.js').Icon} Icon */
/** @typedef {import('./draw.js').Part} Part */
/** @typedef {import('./draw.js').Stuff} Stuff */
/** @typedef {import('./shapes.js').Shape} Shape */
/** @typedef {import('./shapes.js').Vec2} Vec2 */

const { abs, cos, hypot, max, PI, sign, sin } = Math;

/** A price tag with something on its front. @param {Stuff} stuff @param {(x: number, z: number) => number} sign  how much of it covers a place about the tag's middle @returns {Icon} */
const tag = (stuff, sign) => {
  const lean = -24, middle = /** @type {Vec3} */ ([0, 0, 42]), hole = /** @type {Vec3} */ ([0, 0, 75]), hung = (/** @type {Shape} */ shape) => turned(shape, BACK, lean, middle);
  const t = lean * PI / 180, at = /** @type {Vec3} */ ([(hole[2] - 42) * sin(t), 0, 42 + (hole[2] - 42) * cos(t)]);
  return {
    turn: 20, rise: 12,
    parts: [
      {
        shape: hung(without(plate([[-25, 6], [25, 6], [25, 66], [11, 86], [-11, 86], [-25, 66]], 4.6, 1.8), rod([0, -9, 75], [0, 9, 75], 4.6))),
        stuff: { ...stuff, tint: ([x, , z], n) => { const u = x * cos(t) - (z - 42) * sin(t), v = x * sin(t) + (z - 42) * cos(t); return [['#FFFFFF', n[1] < -.7 ? sign(u, v + 5) : 0]]; } },
      },
      { shape: hung(hoop([0, 0, 75], BACK, 6, 1.7, 5.4)), stuff: GOLD },
      string(at),
    ],
  };
};

/** A lorry that comes from the left, with what it carries. @param {Part[]} load  on its bed, behind the cab @returns {Icon} */
const lorry = load => {
  const wheels = [[-26, -17], [26, -17], [-26, 17], [26, 17]];
  return {
    turn: 34, rise: 24,
    parts: [
      { shape: union(box([-1, 0, 13], [43, 15, 3], 1), box([43, 0, 12], [2.4, 18, 4.4], 1.4)), stuff: DARK },
      {
        shape: union(box([30, 0, 25], [14, 18, 13], 3), within(1.4, box([26, 0, 40], [15, 17, 15], 3), (x, y, z) => (x - 42 + (z - 38) * .45) * .9)),
        stuff: { ...BLUE, tint: ([x, y, z], n) => [['#BFE6FF', z > 38 && z < 51 && ((abs(n[1]) > .8 && x > 17 && x < 34 - (z - 38) * .4) || (n[0] > .6 && abs(y) < 14)) ? .95 : 0], ['#FFF0B0', n[0] > .8 && smooth(-hypot(abs(y) - 12, z - 22), -3.4, -2.6) ? 1 : 0]] },
      },
      { shape: union(...wheels.map(([x, y]) => rod([x, y - 3.6, 10], [x, y + 3.6, 10], 10.4, 10.4, 2.4))), stuff: RUBBER, joint: 0 },
      { shape: union(...wheels.map(([x, y]) => rod([x, y - 4.4, 10], [x, y + 4.4, 10], 5, 5, 1))), stuff: STEEL, joint: 0 },
      ...load,
    ],
  };
};

/** Cardboard with a strip of tape along the middle of its top and down its sides. @param {number} wide @returns {Stuff} */
const taped = wide => ({ ...CARD, tint: (p, n) => [...(CARD.tint?.(p, n) ?? []), ['#F5E3BC', abs(n[1]) < .7 || p[2] > 38 ? .85 * stripe(p[1], wide) : 0]] });

/** @type {Record<string, () => Icon>} */
export const requisitions = {
  /** A drop of varnish. */
  glossy: () => {
    const curve = along(150, t => /** @type {Vec2} */ ([32 * sin(t * PI) * sin(t * PI / 2) ** 1.7, 37 + 37 * cos(t * PI)]));
    return {
      turn: 0, rise: 0,
      parts: [
        { shape: (x, y, z) => { const far = hypot(x, y, z - 37) - 39; return far > 6 ? far : outline(curve, hypot(x, y), z) - .5; }, stuff: { ...plastic('#FFC93C', '#FFF1A6', '#D27C17'), gloss: 1.2 } },
        sparkle([26, -20, 66], 17),
      ],
    };
  },

  'price-psychology': () => tag(painted('#8E68DE', '#E0CFFF', '#432178'), (x, z) => max(nine(x + 10.4, z, 31), nine(x - 9.6, z, 31))),
  supplier: () => tag(painted('#2FB57C', '#C2F5DA', '#125447'), (x, z) => percent(x, z, 38)),

  /** A duck that rides a wave. */
  'wave-test': () => {
    /** @type {Shape} */
    const sea = (x, y, z) => max((z - 24 - 9.5 * cos((x + 6) / 13.5) - 1.2 * sin(y / 6 + x / 9)) * .74, abs(x) - 45, abs(y) - 24, -z) - 1.4;
    return {
      turn: 28, rise: 20,
      parts: [
        { shape: sea, stuff: { ...plastic('#2E93E0', '#BFEBFF', '#173F8C'), gloss: .8, tint: ([x, y, z], n) => [['#E8F8FF', .85 * smooth(z, 32, 35) * smooth(noise(x / 4, y / 4, 1), .42, .6)], ['#8FD3F8', abs(n[1]) > .7 ? .7 * stripe(between(z - 9.5 * cos((x + 6) / 13.5), 9), 1) : 0]] } },
        ...duck(.62, [-8, 0, 28], 0).map(part => ({ ...part, shape: turned(part.shape, BACK, 9, [-8, 0, 28]) })),
      ],
    };
  },

  /** A duck on a pedestal. */
  'collector-value': () => ({
    turn: 30, rise: 20,
    parts: [
      { shape: union(box([0, 0, 3.4], [30, 26, 3.4], 1.4), box([0, 0, 17], [23, 20, 15], 1), box([0, 0, 33], [28, 24.5, 3], 1.4)), stuff: { ...WHITE, ramp: ramp('#D9D3E4', '#FFFFFF', '#6E6488') } },
      { shape: box([0, -20.6, 17], [12, 1.4, 5.4], .8), stuff: GOLD },
      ...duck(.56, [-2, 0, 36]), sparkle([-30, -20, 78], 15),
    ],
  }),

  /** Out of the box comes a film of it. */
  unboxing: () => {
    const flap = (/** @type {Vec3} */ middle, /** @type {Vec3} */ half, /** @type {Vec3} */ axis, /** @type {number} */ deg, /** @type {Vec3} */ about) => turned(box(middle, half, .7), axis, deg, about);
    return {
      parts: [
        { shape: without(box([0, 0, 19], [28, 25, 19], 1), box([0, 0, 24], [26, 23, 20], .5)), stuff: CARD },
        { shape: union(flap([0, -36, 38], [27.6, 11, 1], RIGHT, 28, [0, -25, 38]), flap([39, 0, 38], [11, 24.6, 1], BACK, 26, [28, 0, 38]), flap([0, 36, 38], [27.6, 11, 1], RIGHT, -46, [0, 25, 38]), flap([-39, 0, 38], [11, 24.6, 1], BACK, -46, [-28, 0, 38])), stuff: { ...CARD, ramp: ramp('#DDB27A', '#FBE6C2', '#8A5A3E') } },
        {
          shape: turned(box([2, 0, 64], [29, 4.4, 20.5], 7), UP, 18, [2, 0, 60]), joint: .2,
          stuff: {
            ...plastic('#E23B33', '#FF9C8C', '#7A0F28'), gloss: .5,
            tint: ([x, y, z], n) => { const u = (x - 2) * cos(PI / 10) + y * sin(PI / 10); return [['#FFFFFF', n[1] < -.6 ? covers([[-7, -10], [11, 0], [-7, 10]], u, z - 65) : 0]]; },
          },
        },
      ],
    };
  },

  /** A lorry full of vinyl. */
  'standing-order': () => {
    const grains = along(29, t => { const i = Math.round(t * 29), x = i % 6, y = Math.floor(i / 6); return /** @type {Vec3} */ ([-40 + x * 9.4 + y % 2 * 3, -13 + y * 6.6, 36 + noise(i * 1.7, 3, 1) * 5 + 9 * (1 - ((x - 2.6) / 3.4) ** 2)]); });
    return lorry([
      { shape: without(box([-16, 0, 27], [28, 18, 12], 1.4), box([-16, 0, 34], [25.6, 15.6, 12], 1)), stuff: { ...matte('#E9DFC7', '#FFFBEC', '#83716E'), gloss: .1, tint: ([x, , z], n) => [['#B7A789', abs(n[1]) > .7 ? .8 * stripe(between(x + 16, 11), .9) : 0]] } },
      { shape: union(box([-16, 0, 30], [25, 15, 6], 1), ...grains.map(at => ball(at, 5.8))), stuff: plastic('#FFC93C', '#FFF1A6', '#CE7A17'), joint: .2 },
    ]);
  },

  /** A lorry with a crate. */
  'supply-order': () => lorry([
    { shape: box([-16, 0, 37], [28, 18, 22], 1.4), stuff: { ramp: ramp('#C28A4E', '#F2CC9C', '#61332A'), rough: [3, .1], tint: ([x, y, z], n) => { const u = abs(n[0]) > .7 ? y : x + 16, wide = abs(n[0]) > .7 ? 18 : 28; return [['#6B3E28', .8 * (abs(n[2]) > .7 ? stripe(between(y, 9), .7) : stripe(between(z - 37, 11), .7))], ['#E3B274', abs(n[2]) < .7 ? smooth(max(abs(u) - wide, abs(z - 37) - 22), -4.6, -4) : 0]]; } } },
  ]),

  /** A toolbox. */
  workshop: () => ({
    turn: 30, rise: 26,
    parts: [
      { shape: union(box([0, 0, 18], [41, 21, 18], 3), within(1.6, box([0, 0, 41], [41, 21, 11], 3), (x, y, z) => (abs(y) - 21 + (z - 40) * .7) * .8)), stuff: { ...RED, tint: ([, , z]) => [['#7E1A26', .8 * stripe(z - 34, .7)]] } },
      { shape: union(...[-22, 22].map(x => box([x, -21, 33], [5, 2.4, 7.4], 1.2))), stuff: { ...YELLOW, metal: .3 } },
      { shape: melted(2, limb([-15, 0, 50], [-15, 0, 63], 3), limb([15, 0, 50], [15, 0, 63], 3), limb([-15, 0, 64], [15, 0, 64], 4.4)), stuff: DARK },
    ],
  }),

  /** Figures under a glass. */
  'market-research': () => {
    const at = /** @type {Vec3} */ ([13, -23, 52]), bars = /** @type {[number, number, Stuff][]} */ ([[-32, 26, RED], [-12, 44, GREEN], [8, 62, BLUE], [28, 80, YELLOW]]);
    return {
      turn: 26, rise: 18,
      parts: [
        ...bars.map(([x, high, stuff]) => ({ shape: box([x, 6, high / 2], [8, 8, high / 2], 1.4), stuff: { ...stuff, gloss: .35 } })),
        { shape: box([0, 4, -1.4], [44, 15, 2], 1), stuff: DARK },
        { shape: hoop(at, BACK, 20, 3, 3.4, 1.8), stuff: STEEL, joint: 0 },
        { shape: rod([at[0], at[1] - 1, at[2]], [at[0], at[1] + 1, at[2]], 18, 18, .5), joint: 0, stuff: { ...plastic('#D3F0FC', '#FFFFFF', '#7FB6D6'), soft: .4, clear: ([x, , z]) => .3 + .5 * stripe((x + (z - 52) * .8 - 6) / 3.2, 1) } },
        { shape: rod([at[0] + 15, at[1], at[2] - 15], [at[0] + 34, at[1], at[2] - 34], 4, 5, 2), stuff: DARK, joint: .2 },
      ],
    };
  },

  packaging: () => ({
    parts: [
      { shape: box([0, 0, 27], [36, 30, 27], 1.4), stuff: taped(6.4) },
      { shape: box([-14, -30, 18], [14, 1, 10], .5), stuff: { ...WHITE, tint: ([x, , z], n) => [['#4A4F63', n[1] < -.7 ? (z > 17 ? stripe(between(x, 4), .9) * smooth(-abs(x + 14), -10, -9) * smooth(-z, -25, -24) : stripe(z - 13, 1.2) * smooth(-abs(x + 16), -8, -7)) : 0]] } },
    ],
  }),

  /** A table mountain in the desert. */
  'utah-land': () => {
    /** @type {Shape} */
    const mesa = (x, y, z) => {
      const r = max(abs(x + 6) * .9, abs(y - 5) * 1.1, hypot(x + 6, (y - 5) * 1.2) * .86), ledge = 2.4 * smooth(-z, -45, -44) + 2.4 * smooth(-z, -32, -31);
      return max((r - 23 - ledge - 17 * smooth(-z, -23, -1) ** 1.7 - (layered(x / 7, y / 7, z / 60) - .5) * 9) * .7, z - 58);
    };
    return {
      turn: 26, rise: 22, step: .8,
      parts: [
        { shape: within(2, mesa, above(0)), stuff: { ramp: ramp('#C65F35', '#FFC49A', '#5D2130'), rough: [4, .25], tint: ([x, y, z]) => { const v = z + (layered(x / 14, y / 14, 2) - .5) * 6; return [['#EBA56A', .75 * smooth(sin(v / 3.4), .25, .7)], ['#93392B', .6 * smooth(-sin(v / 3.4 + .6), .5, .9)]]; } } },
        { shape: within(1, broken((x, y, z) => hypot(x / 47, y / 33) * 33 - 33, 9, 5), above(-4), (x, y, z) => (z - 2 - 1.4 * sin(x / 5 + y / 9)) * .8), stuff: { ...matte('#E0AC62', '#FFE9B4', '#8E5A38'), rough: [2, .25] } },
        { shape: melted(1.5, limb([32, -17, 0], [32, -17, 27], 4.4), line([[32, -17, 11], [41, -17, 13], [41, -17, 22]], 3), line([[32, -17, 15], [24, -17, 17], [24, -17, 24]], 3)), stuff: { ...GREEN, tint: ([x]) => [['#2F6B3C', .4 * stripe(between(x, 2.4), .5)]] } },
      ],
    };
  },
};
