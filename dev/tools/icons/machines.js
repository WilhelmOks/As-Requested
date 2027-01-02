// The machines, and what makes them faster or gets more out of them.

import { mix } from '../../js/ui/solid.js';
import { ramp } from './draw.js';
import { duck } from './duck.js';
import {
  along, around, BACK, ball, below, box, drum, egg, hoop, lathed, limb, line, melted, mirrored, moved, noise, plate, RIGHT, ring, rod, smooth, turned,
  union, UP, within, without,
} from './shapes.js';
import {
  BLUE, BOLT, BRICK, CONCRETE, COPPER, covers, DARK, glowing, GOLD, IRON, matte, MOLTEN, painted, plastic, RED, RUBBER, STEEL, stripe, WHITE, WOOD, YELLOW,
} from './stuffs.js';

/** @typedef {import('../../js/vec3.js').Vec3} Vec3 */
/** @typedef {import('./draw.js').Icon} Icon */
/** @typedef {import('./draw.js').Stuff} Stuff */
/** @typedef {import('./shapes.js').Shape} Shape */
/** @typedef {import('./shapes.js').Vec2} Vec2 */

const { abs, atan2, cos, hypot, max, min, PI, round, sin } = Math;

const EYES = /** @type {Stuff} */ ({ ramp: ramp('#5BD6FF'), glow: facing => mix('#4CCBFA', '#E6FBFF', smooth(facing, .4, .95)) });
const GLASSY = /** @type {Stuff} */ ({ ...plastic('#23273A', '#5F6A92', '#0D0E18') });
/** The face of a clock or a gauge. */
const DIAL = matte('#F4F1EA', '#FFFFFF', '#A59DB2');

/** A flask with something of a colour in it. @param {string} colour @returns {Icon} */
const flask = colour => {
  const level = 25, wide = (/** @type {number} */ z) => (z < 48 ? 30 - max(0, z - 5) * .5 : 8.6), rise = 20 * PI / 180;
  const body = lathed([[25, 0], [29, 2.4], [29.4, 6], [9.5, 45], [8.6, 50], [8.6, 74]], [0, 0, 0], .6);
  /** What is seen at a place of its outside: what is in it, the top of that through the glass, or glass alone. @param {Vec3} p */
  const shows = ([x, y, z]) => {
    if (z < level) return 'side';
    const back = (z - level) / Math.tan(rise), turn = 32 * PI / 180;
    return hypot(x - sin(turn) * back, y + cos(turn) * back) < wide(level) - 1.5 ? 'top' : 'glass';
  };
  return {
    rise: 20,
    parts: [
      {
        shape: body, joint: 0,
        stuff: {
          ...plastic('#C6E0EE', '#FFFFFF', '#6F93B4'), soft: .25,
          tint: p => {
            const seen = shows(p);
            return seen === 'side' ? [[colour, 1], [mix(colour, '#FFFFFF', .6), smooth(noise(p[0] / 4 + 9, p[1] / 4, p[2] / 4), .72, .78)]] : seen === 'top' ? [[mix(colour, '#FFFFFF', .4), .95]] : [];
          },
          clear: (p, facing) => (shows(p) === 'glass' ? .5 + .45 * smooth(-facing, -.55, -.1) : 1),
        },
      },
      { shape: ring([0, 0, 75], UP, 9.6, 2.8), stuff: plastic('#B4D3E6', '#FFFFFF', '#5F84A8'), joint: 0 },
    ],
  };
};

/** A gauge whose hand stands far round, in a colour. @param {string} colour @returns {Icon} */
const gauge = colour => ({
  turn: 18, rise: 12,
  parts: [
    { shape: rod([0, -5, 46], [0, 8, 46], 34, 34, 2), stuff: STEEL },
    {
      shape: rod([0, -6, 46], [0, 0, 46], 28.5, 28.5, .5), joint: .2,
      stuff: {
        ...DIAL,
        tint: ([x, , z]) => {
          const r = hypot(x, z - 46), t = atan2(x, z - 46) * 180 / PI, tick = Math.round(t / 33.75) * 33.75;
          const mark = smooth(r, 20, 21) * smooth(-r, -26, -25) * stripe(r * sin((t - tick) * PI / 180), 1.25) * (abs(t) < 137 ? 1 : 0);
          return [[colour, t > -10 && t < 136 ? smooth(r, 9, 9.8) * smooth(-r, -26.4, -25.6) : 0], ['#2E3244', mark]];
        },
      },
    },
    { shape: hoop([0, -6, 46], BACK, 31, 3, 3.4, 1.6), stuff: STEEL },
    { shape: union(limb([-5, -8, 41], [16, -8, 58], 2.6, 1.2), rod([0, -10, 46], [0, -6, 46], 5)), stuff: RED },
    { shape: union(drum([0, 2, 0], 13, 8, 1.4), drum([0, 2, 6], 7.4, 12)), stuff: IRON },
  ],
});

/** @type {Record<string, () => Icon>} */
export const machines = {
  press: () => ({
    parts: [
      { shape: union(box([0, 0, 7], [46, 30, 7], 2.5), box([0, 0, 97], [46, 30, 9], 2.5), ...[[-38, -20], [38, 21]].map(([x, y]) => drum([x, y, 8], 5.6, 84))), stuff: STEEL },
      { shape: box([4, 0, 83], [27, 22, 6.5], 2), stuff: RED },
      ...duck(.7, [-3, 0, 14]),
    ],
  }),

  stylist: () => {
    const shell = /** @type {Stuff} */ ({ ...painted('#9FB2CC', '#F6FAFF', '#4A5476'), metal: .3 });
    return {
      turn: 24, rise: 14,
      parts: [
        { shape: box([0, 0, 46], [26, 17, 20], 8), stuff: shell },
        { shape: box([0, -15, 46], [19, 4, 12.5], 3.2), stuff: GLASSY },
        { shape: mirrored(egg([8, -19, 48], [4.2, 1.4, 5.4])), stuff: EYES, joint: 0 },
        { shape: limb([-5, -19.2, 39.4], [5, -19.2, 39.4], .9), stuff: glowing('#8FE6FF'), joint: 0 },
        { shape: union(limb([0, 0, 64], [0, 0, 72], 1.7), mirrored(limb([26, 0, 46], [31, 0, 46], 5.5))), stuff: DARK },
        { shape: ball([0, 0, 75], 4.6), stuff: plastic('#E4473A', '#FFAA98', '#7A1531') },
        { shape: box([0, 0, 13], [17, 12, 12], 5), stuff: shell },
        { shape: union(mirrored(limb([17, 0, 17], [27, -8, 12], 3.2)), mirrored(ball([28, -11, 10], 5)), limb([0, 0, 22], [0, 0, 28], 6)), stuff: DARK },
      ],
    };
  },

  /** A spinning wheel. */
  mill: () => {
    const hub = /** @type {Vec3} */ ([9, 0, 45]), wheel = moved(turned(around(rod([4, 0, 0], [30, 0, 0], 1.9), 8), RIGHT, 90), hub);
    const cone = lathed([[13, 14], [14.4, 17], [12, 32], [4, 50]], [-38, 0, 0], .5);
    /** Yarn wound on its rod. @type {Shape} */
    const spun = (x, y, z) => cone(x, y, z) - 1.6 * abs(sin((z - 14) * PI / 5));
    return {
      turn: 26, rise: 20,
      parts: [
        { shape: union(hoop(hub, BACK, 31.5, 3.6, 3.2, 1.2), wheel, rod([9, -5, 45], [9, 5, 45], 6.4)), stuff: WOOD },
        { shape: union(...[-9, 9].flatMap(y => [limb([-3, y * 1.3, 4], [9, y, 47], 3), limb([21, y * 1.3, 4], [9, y, 47], 3)]), box([-8, 0, 4], [42, 13, 4], 1.5)), stuff: { ...WOOD, ramp: ramp('#8F5430', '#D9A273', '#42201F') } },
        { shape: union(rod([9, -12, 45], [9, 12, 45], 3), limb([-38, 0, 8], [-38, 0, 58], 2)), stuff: STEEL },
        { shape: spun, stuff: { ...matte('#DB5B6C', '#F7B0B4', '#7E1F45'), soft: .1, rough: [1.1, .2], tint: ([, , z]) => [['#8E2A4A', .5 * smooth(-abs(sin((z - 14) * PI / 5)), -.3, -.02)]] } },
      ],
      step: .8,
    };
  },

  /** A furnace of bricks, with fire in it. */
  glassworks: () => {
    const wide = 34, high = 34, arch = (/** @type {number} */ r, /** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ from) => (z > from ? hypot(x, z - from) : abs(x)) - r;
    /** @type {Shape} */
    const oven = (x, y, z) => max(arch(wide, x, z, high) * .95, abs(y) - 26, -z) - .6;
    /** @type {Shape} */
    const mouth = (x, y, z) => max(arch(17, x, z, 20), y + 8, 5 - z);
    const flame = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {number} */ tall) => /** @type {Shape} */ ((a, b, c) => {
      const t = max(0, min(1, (c - 6) / tall)), out = r * Math.sqrt(max(0, 1 - t)) * (.55 + .9 * t * (1 - t) * 2);
      return max((hypot(a - x - sin(t * 4 + x) * 2, b - y) - out) * .6, c - 6 - tall, 1 - c);
    });
    return {
      turn: 26, rise: 24, step: .85,
      parts: [
        { shape: without(oven, mouth), stuff: BRICK },
        { shape: without(box([20, 9, 72], [9, 9, 19], 1), box([20, 9, 92], [5, 5, 12], .5)), stuff: BRICK },
        { shape: (x, y, z) => max(abs(arch(19.5, x, z, 20)) - 3, abs(y + 26) - 2.4, -z) - .5, stuff: { ...CONCRETE, ramp: ramp('#E0C9A8', '#FFF1D8', '#7E5F5C') } },
        { shape: (x, y, z) => max(arch(17.4, x, z, 20), abs(y + 9) - 2, 1 - z), stuff: glowing('#5A1D14'), joint: 0 },
        { shape: union(flame(-6, -17, 9, 28), flame(6, -19, 9, 21)), stuff: { ramp: ramp('#FF9A1F'), glow: (_, [, , z]) => mix('#FFE98A', '#FF7A18', smooth(z, 8, 30)) }, joint: 0 },
      ],
    };
  },

  /** An anvil on its block, and a hammer over red-hot iron. */
  metalworks: () => {
    const side = /** @type {Vec2[]} */ ([[-22, 26], [22, 26], [22, 30], [12, 34], [11, 41], [20, 46], [28, 47], [28, 59], [-24, 59], [-46, 57], [-40, 52], [-24, 47], [-11, 42], [-12, 34], [-22, 30]]);
    /** Its horn grows round and thin. @type {Shape} */
    const anvil = (x, y, z) => plate(side, 13 - 10 * smooth(-x, 22, 46), 1.4)(x, y, z) * .85;
    return {
      turn: 28, rise: 26,
      parts: [
        { shape: anvil, stuff: { ...IRON, ramp: ramp('#5B6379', '#D5DDF2', '#1E2133') } },
        { shape: drum([0, 0, 0], 27, 26, 2), stuff: { ...WOOD, tint: ([x, y, z], n) => (n[2] > .7 ? [['#7A4526', .7 * stripe(hypot(x, y) % 6 - 3, .7)]] : [['#7A4526', .7 * smooth(noise(atan2(y, x) * 9, z / 30, 1), .5, .75)]]) } },
        { shape: box([8, 0, 62], [15, 4.4, 3.2], 1), stuff: MOLTEN },
        { shape: moved(turned(union(box([0, 0, 0], [15, 7.5, 7.5], 2), box([15, 0, 0], [2, 8.5, 8.5], 1)), BACK, 62), [2, 0, 83]), stuff: STEEL },
        { shape: limb([4, 0, 84], [42, 0, 104], 3.1), stuff: WOOD },
      ],
    };
  },

  /** A drum that pulls a thick rod of copper through a block and winds up the wire that comes out. */
  'wire-works': () => {
    const thick = 5.6, x0 = 16, y0 = 4, wound = 20.4, top = 42, front = y0 - wound;
    /** How many turns above the one being laid a place is, which begins where the wire meets the drum. @type {Shape} */
    const turns = (x, y, z) => (z - top) / thick + ((atan2(y - y0, x - x0) + 2.5 * PI) % (2 * PI)) / (2 * PI);
    /** The layer being laid, one turn on top of the other up to the last. @type {Shape} */
    const laid = (x, y, z) => {
      const turn = turns(x, y, z);
      return max(hypot(hypot(x - x0, y - y0) - wound, (turn - min(0, round(turn))) * thick) - thick / 2, 20 - z) * .8;
    };
    /** The full layer under it. @type {Shape} */
    const under = (x, y, z) => max((hypot(x - x0, y - y0) - wound + 2.4 - 1.2 * abs(cos(turns(x, y, z) * PI))) * .8, abs(z - 39) - 19);
    const wire = limb([-20, front, top], [x0, front, top], thick / 2);
    return {
      turn: 28, rise: 30,
      parts: [
        { shape: box([0, 0, 8], [46, 27, 8], 3), stuff: BLUE },
        { shape: union(laid, under, wire), stuff: { ...COPPER, tint: ([x, y, z]) => (x < x0 && wire(x, y, z) < .2 ? [] : [['#7A2F14', .55 * smooth(-abs(cos(turns(x, y, z) * PI)), -.4, -.05)]]) } },
        { shape: union(drum([x0, y0, 16], 26, 6, 1.5), drum([x0, y0, 56], 25, 5, 1.5)), stuff: STEEL },
        { shape: drum([x0, y0, 61], 8, 5, 1.5), stuff: DARK },
        { shape: box([-28, front, 34], [7, 8, 20], 2), stuff: YELLOW },
        { shape: rod([-37, front, top], [-19.4, front, top], 5.8, 5.8, 1), stuff: STEEL },
        { shape: rod([-58, front, top], [-37, front, top], 5.2, 5.2, 1.2), stuff: COPPER },
      ],
    };
  },

  /** A ladle that pours steel into a mould, through a gap in its rim. */
  steelworks: () => {
    const lean = 38, at = /** @type {Vec3} */ ([-8, 0, 66]);
    const tipped = (/** @type {Shape} */ shape) => moved(turned(shape, BACK, lean), at);
    const pour = along(14, t => /** @type {Vec3} */ ([12 + 23 * t ** .6, 0, 62.4 - 53.4 * t ** 2.2])), thick = (/** @type {number} */ i) => 7.2 - i * .18;
    const gap = box([27, 0, 25], [14, 9.6, 13.6], 6);
    return {
      turn: 22, rise: 24,
      parts: [
        { shape: tipped(without(lathed([[17, -25], [20, -23], [26, 21], [26, 22]], [0, 0, 0], 1.5), lathed([[13, -20], [22.4, 30]], [0, 0, 0], .5), gap)), stuff: { ...IRON, ramp: ramp('#5B6379', '#C9D2EA', '#1E2133') } },
        { shape: tipped(union(without(hoop([0, 0, 18], UP, 27.4, 2, 2.6), gap), hoop([0, 0, -8], UP, 23.6, 2, 2))), stuff: STEEL },
        { shape: melted(3, within(1, tipped(lathed([[13.4, -20], [22.8, 30]], [0, 0, 0], .5)), below(at[2] + 2.6)), union(...pour.slice(1).map((q, i) => limb(pour[i], q, thick(i), thick(i + 1))))), stuff: MOLTEN, joint: 0 },
        { shape: without(box([33, 0, 9], [20, 17, 9], 2), box([33, 0, 16], [15, 12, 6], 1)), stuff: STEEL },
        { shape: box([33, 0, 11], [16, 13, 3], .5), stuff: MOLTEN, joint: 0 },
        { shape: union(limb([-8, -22, 66], [-8, -29, 66], 3), limb([-8, 22, 66], [-8, 29, 66], 3), limb([-8, -29, 66], [-8, -29, 98], 2.4), limb([-8, 29, 66], [-8, 29, 98], 2.4), limb([-8, -29, 98], [-8, 29, 98], 3)), stuff: YELLOW },
      ],
    };
  },

  /** A concrete mixer. */
  'concrete-works': () => {
    const at = /** @type {Vec3} */ ([-2, 0, 50]), tipped = (/** @type {Shape} */ shape) => moved(turned(shape, BACK, 36), at);
    const drumOf = lathed([[13, -27], [17, -26], [30, -5], [30, 6], [18, 30], [18.5, 33]], [0, 0, 0], 1);
    return {
      turn: 22, rise: 22,
      parts: [
        { shape: without(tipped(drumOf), tipped(lathed([[10, -20], [26, -4], [26, 5], [14.5, 30], [15, 40]], [0, 0, 0], .5))), stuff: { ...YELLOW, ramp: ramp('#F08A24', '#FFD09A', '#8E3A14') } },
        { shape: tipped(hoop([0, 0, .5], UP, 31, 1.6, 3)), stuff: DARK },
        { shape: within(1, tipped(drum([0, 0, -20], 17, 48)), below(at[2] + 17)), stuff: CONCRETE, joint: 0 },
        { shape: union(...[-1, 1].flatMap(side => [limb([-24, side * 28, 6], [-4, side * 34, 48], 2.8), limb([22, side * 28, 4], [-4, side * 34, 48], 2.8), limb([-4, side * 34, 48], [-4, side * 29, 50], 4)]), limb([-24, -28, 6], [-24, 28, 6], 2.8), limb([22, -28, 4], [22, 28, 4], 2.8)), stuff: BLUE },
        { shape: union(...[-31, 31].map(y => rod([-24, y - 4, 10], [-24, y + 4, 10], 10.5, 10.5, 2.4))), stuff: RUBBER },
        { shape: union(...[-31, 31].map(y => rod([-24, y - 4.8, 10], [-24, y + 4.8, 10], 4.6))), stuff: STEEL },
      ],
    };
  },

  /** Columns, pipes and a tank under a flame. */
  refinery: () => {
    const column = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {number} */ tall) => melted(1, drum([x, y, 3], r, tall - r * .6, 1), egg([x, y, tall - r * .6 + 3], [r, r, r * .7]));
    return {
      turn: 30, rise: 24,
      parts: [
        { shape: box([0, 0, 1.6], [42, 27, 2.6], 1.2), stuff: CONCRETE },
        { shape: union(column(-28, 4, 9.6, 80), column(-7, 10, 7.6, 60)), stuff: { ...WHITE, metal: .35 } },
        { shape: union(...[22, 40, 58].map(z => hoop([-28, 4, z], UP, 10, 1.2, 1.5)), ...[24, 42].map(z => hoop([-7, 10, z], UP, 8, 1.2, 1.5))), stuff: RED },
        { shape: melted(1, drum([19, -8, 3], 17.5, 20, 1), egg([19, -8, 23], [17.5, 17.5, 6])), stuff: { ...WHITE, tint: ([, , z]) => [['#3D79D8', smooth(z, 9, 10) * smooth(-z, -17, -16)]] } },
        { shape: union(line([[-28, 4, 70], [-28, -10, 70], [-28, -10, 12], [6, -14, 12]], 2.4), line([[-7, 10, 48], [8, 8, 48], [19, 0, 48], [19, -4, 26]], 2.4)), stuff: STEEL },
        { shape: rod([32, 17, 3], [32, 17, 62], 3.6, 2.8), stuff: IRON },
        { shape: lathed([[1, 0], [5, 5], [5.6, 9], [3.4, 16], [.4, 25]], [32, 17, 62], .6), stuff: { ramp: ramp('#FF9A1F'), glow: (facing, [, , z]) => mix(mix('#FFF0A0', '#FFB02E', smooth(-facing, -.9, -.4)), '#FF6A14', smooth(z, 68, 88)) }, joint: 0 },
      ],
    };
  },

  /** An arc furnace: three rods in a glowing melt. */
  'silicon-works': () => ({
    turn: 24, rise: 30,
    parts: [
      { shape: without(lathed([[25, 3], [29, 5], [34, 36], [34, 38]], [0, 0, 0], 1), drum([0, 0, 30], 28, 20, .5)), stuff: { ...BLUE, ramp: ramp('#4E5F9E', '#BFCBF2', '#222750') } },
      { shape: union(hoop([0, 0, 37], UP, 33, 4, 2.6, 1.2), hoop([0, 0, 18], UP, 32, 1.6, 2.4)), stuff: STEEL },
      { shape: drum([0, 0, 24], 29, 9.5, .5), stuff: { ramp: ramp('#FFB02E'), glow: (_, [x, y]) => mix('#FFF3B0', '#FF8A1C', smooth(min(...[90, 210, 330].map(t => hypot(x - 14 * cos(t * PI / 180), y - 14 * sin(t * PI / 180)))), 5, 15)) }, joint: 0 },
      { shape: union(...[90, 210, 330].map(t => rod([14 * cos(t * PI / 180), 14 * sin(t * PI / 180), 32], [14 * cos(t * PI / 180), 14 * sin(t * PI / 180), 84], 6, 6, 1.2))), stuff: { ...DARK, tint: ([, , z]) => [['#FF8A1C', .95 * smooth(-z, -44, -33)]] } },
      { shape: union(...[90, 210, 330].map(t => hoop([14 * cos(t * PI / 180), 14 * sin(t * PI / 180), 68], UP, 7, 1.8, 3))), stuff: COPPER },
      { shape: union(...[45, 135, 225, 315].map(t => limb([24 * cos(t * PI / 180), 24 * sin(t * PI / 180), 8], [29 * cos(t * PI / 180), 29 * sin(t * PI / 180), 2], 4))), stuff: IRON },
    ],
  }),

  'electronics-factory': () => {
    const roof = /** @type {Vec2[]} */ ([[-38, 0], [38, 0], [38, 34], [13, 50], [13, 34], [-12, 50], [-12, 34], [-38, 50]]);
    const chip = /** @type {Vec3} */ ([13, -23, 15]), pins = [-6, -2, 2, 6].flatMap(k => [box([chip[0] + k, -23, chip[2]], [1, 1.6, 13], .3), box([chip[0], -23, chip[2] + k], [13, 1.6, 1], .3)]);
    return {
      turn: 30, rise: 26,
      parts: [
        { shape: plate(roof, 22, .8), stuff: { ...WHITE, tint: ([x, y, z], n) => [['#5E7FBE', n[2] > .5 ? .95 : 0], ['#7CC8F0', n[0] > .7 && z > 35 ? .9 * smooth(19 - abs(y), 0, 1) * smooth(z, 36, 37) : 0], ['#4C5A7C', n[1] < -.7 && x < -5 && x > -33 && z > 8 && z < 24 && abs((x + 100) % 9.4 - 4.7) < 3 ? .9 : 0]] } },
        { shape: without(drum([-25, 12, 0], 6.4, 78), drum([-25, 12, 60], 4, 30)), stuff: { ...WHITE, tint: ([, , z]) => [['#D2402F', smooth(z, 62, 62.6) * smooth(-z, -73, -72.4)]] } },
        { shape: union(...pins), stuff: GOLD, joint: .2 },
        { shape: box(chip, [9.4, 3, 9.4], 1), stuff: { ...DARK, tint: ([x, , z]) => [['#FFC93C', covers(BOLT, x - chip[0], z - chip[2], .68)]] } },
      ],
    };
  },

  'data-centre': () => {
    const rack = (/** @type {number} */ x, /** @type {number} */ y) => box([x, y, 42], [18, 20, 42], 2);
    const unit = (/** @type {number} */ z) => (z - 7) / 14, units = [0, 1, 2, 3, 4];
    /** @type {Stuff} */
    const casing = { ...painted('#3C4358', '#A3AECF', '#171927'), metal: .2 };
    const front = (/** @type {number} */ x, /** @type {number} */ y) => units.map(i => box([x, y - 20, 14 + i * 14], [14.6, 1.8, 5.4], 1));
    const lamps = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ from) => units.filter(i => i % 2 === from).map(i => box([x + 9.6, y - 22, 14 + i * 14], [2, .8, 2], .4));
    return {
      parts: [
        { shape: union(rack(-19, 6), rack(19, 0)), stuff: casing },
        { shape: union(...front(-19, 6), ...front(19, 0)), stuff: { ...painted('#7E8CAE', '#E9EFFF', '#333A55'), tint: ([x, , z], n) => { const u = (x + 100 - (x < 0 ? -19 : 19)) - 100; return [['#262A3C', n[1] < -.7 && u < 5 && u > -12 && abs(unit(z) % 1 - .5) < .28 ? stripe((u + 60) % 3.4 - 1.7, .9) : 0]]; } } },
        { shape: union(...lamps(-19, 6, 0), ...lamps(19, 0, 1)), stuff: glowing('#5BF08A'), joint: 0 },
        { shape: union(...lamps(-19, 6, 1), ...lamps(19, 0, 0)), stuff: glowing('#5BD6FF'), joint: 0 },
      ],
    };
  },

  /** A megaphone. */
  marketing: () => {
    const lean = (/** @type {Shape} */ shape) => moved(turned(shape, BACK, -14), [0, 0, 44]);
    return {
      turn: 38, rise: 16,
      parts: [
        { shape: lean(without(rod([-24, 0, 0], [30, 0, 0], 9.5, 28, 1), rod([-8, 0, 0], [40, 0, 0], 9, 29, .5))), stuff: { ...RED, tint: ([x]) => [['#8C1F2C', x > 60 ? 1 : 0]] } },
        { shape: lean(hoop([30, 0, 0], RIGHT, 28, 2.8, 3, 1.6)), stuff: WHITE },
        { shape: lean(rod([-34, 0, 0], [-20, 0, 0], 11, 11, 2.4)), stuff: WHITE },
        { shape: lean(rod([-40, 0, 0], [-33, 0, 0], 7.4, 7.4, 2)), stuff: DARK },
        { shape: lean(melted(2, limb([-10, 0, -12], [-16, 0, -34], 4.6), limb([-16, 0, -34], [-4, 0, -36], 2.6))), stuff: DARK },
        { shape: lean(melted(1, rod([-6, 0, 0], [22, 0, 0], 3), ball([22, 0, 0], 6))), stuff: YELLOW, joint: .2 },
      ],
    };
  },

  /** A stopwatch. */
  curing: () => ({
    turn: 18, rise: 12,
    parts: [
      { shape: rod([0, -5, 35], [0, 7, 35], 34, 34, 3), stuff: { ...YELLOW, metal: .3 } },
      {
        shape: rod([0, -7, 35], [0, 0, 35], 27.5, 27.5, .5), joint: .2,
        stuff: { ...DIAL, tint: ([x, , z]) => { const r = hypot(x, z - 35), t = atan2(x, z - 35), step = PI / 6; return [['#FFC93C', t > 0 && t < PI * .5 ? smooth(-r, -19, -18) : 0], ['#2E3244', smooth(r, 20, 21) * smooth(-r, -26, -25) * stripe(r * sin(t - Math.round(t / step) * step), 1.1)]]; } },
      },
      { shape: hoop([0, -6.4, 35], BACK, 30.4, 3, 3.2, 1.6), stuff: { ...YELLOW, metal: .3 } },
      { shape: union(limb([0, -9, 35], [0, -9, 54], 2, 1.2), limb([0, -9, 35], [12, -9, 35], 2, 1.2), rod([0, -11, 35], [0, -7, 35], 4.4)), stuff: RED },
      { shape: union(drum([0, 1, 66], 5.4, 9), drum([0, 1, 75], 9.4, 8, 2), turned(union(drum([0, 1, 66], 3.4, 6), drum([0, 1, 71], 5.6, 5, 1.4)), BACK, 38, [0, 1, 35])), stuff: STEEL },
    ],
  }),

  'moulding-methods': () => flask('#FFC21F'),
  'spinning-methods': () => flask('#E4526A'),
  'recycling-methods': () => flask('#35B6E0'),
  metallurgy: () => flask('#EE8230'),
  'faster-spinning': () => gauge('#EE7A86'),
  'hotter-furnaces': () => gauge('#6CCBEE'),
  'heavier-hammers': () => gauge('#F09A4C'),
};
