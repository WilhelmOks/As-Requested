// What is found out and built better in the second phase.

import { mix } from '../../js/ui/solid.js';
import { ramp } from './draw.js';
import {
  above, along, BACK, ball, box, broken, corners, drum, hoop, lathed, layered, limb, line, melted, moved, noise, plate, rod, slab, smooth, stone, turned, union, UP, within,
  without,
} from './shapes.js';
import { bolt, sparkle, star } from './signs.js';
import {
  between, BLUE, BOLT, COPPER, covers, DARK, glowing, GOLD, GREEN, IRON, matte, metal, painted, plastic, RED, RUBBER, STEEL, stripe, WHITE, YELLOW,
} from './stuffs.js';
import { supplies } from './supplies.js';

/** @typedef {import('../../js/vec3.js').Vec3} Vec3 */
/** @typedef {import('./draw.js').Icon} Icon */
/** @typedef {import('./draw.js').Stuff} Stuff */
/** @typedef {import('./draw.js').Tints} Tints */
/** @typedef {import('./shapes.js').Shape} Shape */

const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;

const TITANIUM = metal('#8E9BBE', '#FBFCFF', '#2E3656');
const EARTH = /** @type {Stuff} */ ({
  ...matte('#A5683F', '#E3B084', '#53291F'), rough: [3.4, .3],
  tint: ([x, y, z]) => [['#7E4A30', .8 * smooth(sin(z / 4.6 + layered(x / 20, y / 20, 3) * 3), .3, .8)], ['#C99A6C', .6 * smooth(noise(x / 3, y / 3, z / 3), .7, .8)]],
});

/** @type {Record<string, () => Icon>} */
export const improvements = {
  'oil-power': () => { const { parts, ...seen } = supplies.oil(); return { ...seen, parts: [...parts, bolt([21, -44, 25], 2.7)] }; },

  /** A seedling. */
  renewables: () => {
    /** A leaf that grows along x, hollow along its middle and bent down to its end. @param {number} long @param {number} wide @returns {Shape} */
    const leaf = (long, wide) => (x, y, z) => {
      const t = max(0, min(1, x / long)), half = wide * sin(PI * t ** .72) ** .8, top = 10 * sin(t * PI * .8) + abs(y) * .34;
      return max((abs(y) - half) * .8, abs(z - top) - 1.5, -x, x - long) * .75 - .7;
    };
    const vein = (/** @type {number} */ way, /** @type {Vec3} */ at) => /** @type {(p: Vec3) => Tints} */ (([x, y]) => {
      const a = (x - at[0]) * cos(way) + (y - at[1]) * sin(way), b = abs(-(x - at[0]) * sin(way) + (y - at[1]) * cos(way));
      return [['#DDF5A6', max(stripe(b, .9), .7 * stripe(between(a - b * .8, 9), .6))]];
    });
    const root = /** @type {Vec3} */ ([0, 0, 38]), green = painted('#5DAE3E', '#C6EE8E', '#22543A');
    return {
      turn: 20, rise: 30, step: .85,
      parts: [
        { shape: moved(turned(turned(leaf(50, 17), BACK, -34), UP, -24), root), stuff: { ...green, tint: vein(-24 * PI / 180, root) } },
        { shape: moved(turned(turned(leaf(43, 15), BACK, -20), UP, 196), root), stuff: { ...green, ramp: ramp('#7CC242', '#DDF7A0', '#2F6338'), tint: vein(196 * PI / 180, root) } },
        { shape: melted(2, limb([0, 0, 6], [2, 0, 24], 3), limb([2, 0, 24], [0, 0, 39], 2.7)), stuff: painted('#6DB33F', '#C6EE8E', '#22543A'), joint: 2 },
        { shape: within(1, broken((x, y, z) => hypot(x / 29, y / 24, (z + 2) / 15) * 15 - 15, 5, 4), above(0)), stuff: { ...matte('#7A4A32', '#BE8A66', '#3A1C1C'), rough: [2.4, .4] } },
      ],
    };
  },

  fission: () => ({
    turn: 18, rise: 12,
    parts: [
      { shape: rod([0, -5, 40], [0, 5, 40], 38, 38, 2.6), stuff: { ...YELLOW, ramp: ramp('#FFC928', '#FFEFA0', '#A85F10') } },
      { shape: union(rod([0, -8, 40], [0, 0, 40], 6.2, 6.2, 1.4), ...[90, 210, 330].map(deg => {
        const t = deg * PI / 180;
        /** @type {Shape} */
        const blade = (x, y, z) => { const r = hypot(x, z - 40), off = abs(((atan2(z - 40, x) - t + 5 * PI) % (2 * PI)) - PI); return max((off - PI / 6) * r, 10.5 - r, r - 26, abs(y + 5) - 3) - .3; };
        return blade;
      })), stuff: DARK },
      { shape: hoop([0, 0, 40], BACK, 38.6, 1.6, 5.4, 1.2), stuff: DARK },
    ],
  }),

  /** Two that become one. */
  fusion: () => {
    /** Brighter the nearer it is to where they meet. @param {string} colour @param {string} pale @returns {Stuff} */
    const hot = (colour, pale) => ({ ramp: ramp(colour), glow: (facing, [x]) => mix(mix(mix(colour, '#2B1B5A', .35), colour, smooth(facing, .05, .5)), pale, max(smooth(-abs(x), -22, -4), .75 * smooth(facing, .6, 1))) });
    return {
      turn: 0, rise: 0,
      parts: [
        { shape: ball([-21, 0, 40], 22), stuff: hot('#F0472E', '#FFD0A0') }, { shape: ball([21, 0, 40], 22), stuff: hot('#2F7FF0', '#BFE6FF') },
        { shape: union(moved(plate(star(38), 2, .6), [0, -26, 40]), moved(turned(plate(star(23), 2, .6), BACK, 45), [0, -26, 40]), ball([0, -26, 40], 7)), joint: 0, stuff: { ramp: ramp('#FFE36B'), glow: (_, [x, , z]) => mix('#FFFFFF', '#FFC22E', smooth(hypot(x, z - 40), 5, 25)) } },
      ],
    };
  },

  /** A field with as many works on it as it can hold. */
  'denser-building': () => {
    const field = corners(6, 44, 30);
    return {
      rise: 34,
      parts: [
        { shape: slab(field, -1, 8, 1.4), stuff: { ...GREEN, gloss: 0, rough: [4, .1], tint: (_, n) => [['#9A6A44', n[2] < .6 ? .95 : 0]] } },
        { shape: union(box([-17, 14, 26], [10, 9, 19], 1), box([-17, 14, 46], [7, 6, 3], .8)), stuff: { ...BLUE, tint: ([x, y, z], n) => [['#1E3568', abs(n[2]) < .5 && z > 12 && z < 42 ? stripe(between(z - 2, 7), 1.3) : 0]] } },
        { shape: union(plate([[-9, 7], [19, 7], [19, 30], [10, 37], [10, 30], [0, 37], [0, 30], [-9, 37]], 9, .8, 20)), stuff: WHITE },
        { shape: union(box([20, -6, 18], [11, 10, 11], 1), rod([24, -2, 20], [24, -2, 52], 4, 3)), stuff: RED },
        { shape: melted(1, drum([-6, -18, 7], 10.4, 15), ball([-6, -18, 18], 10.2)), stuff: { ...YELLOW, metal: .2 } },
        { shape: union(drum([-27, -7, 7], 6.6, 24), drum([12, -26, 7], 6, 13)), stuff: STEEL },
      ],
    };
  },

  /** Ear defenders. */
  'noise-protection': () => {
    /** @type {Shape} */
    const band = (x, y, z) => { const up = z - 44, off = abs((up > 0 ? hypot(x, up) : abs(x)) - 33) - 1.6; return max(hypot(max(off, 0), max(abs(y) - 5, 0)) - 1.4, 26 - z); };
    /** The same on both sides. @param {number} from @param {number} to @param {number} r @param {number} s @param {number} round */
    const both = (from, to, r, s, round) => union(...[-1, 1].map(side => rod([side * from, 0, 26], [side * to, 0, 26], r, s, round)));
    return {
      turn: 28, rise: 14,
      parts: [
        { shape: band, stuff: { ...DARK, ramp: ramp('#3B4157', '#A7B1D2', '#161827') } },
        { shape: both(25, 41, 19, 15.5, 5), stuff: { ...YELLOW, gloss: .5 } },
        { shape: both(17, 26, 17, 17.6, 3.6), stuff: RUBBER }, { shape: both(40, 42.4, 8, 8, 1), stuff: DARK },
      ],
    };
  },

  /** A refrigerator on a wire, with something to compute. */
  'foreign-computers': () => {
    const from = [22, 6, 16], over = [42, 8, 12], under = [46, -34, -4], to = [0, -34, 2.8];
    const wire = along(16, t => /** @type {Vec3} */ (from.map((a, i) => a * (1 - t) ** 3 + 3 * over[i] * t * (1 - t) ** 2 + 3 * under[i] * t * t * (1 - t) + to[i] * t ** 3)));
    return {
      turn: 28, rise: 16,
      parts: [
        { shape: box([0, 0, 47], [22, 19, 43], 5), stuff: { ...painted('#4FB9A8', '#CFF6E6', '#1B4F5E'), gloss: .5, tint: ([, y, z]) => [['#1B4F5E', y < 6 ? .9 * stripe(z - 60, 1.1) : 0]] } },
        { shape: union(...[-14, 14].map(x => box([x, 0, 2], [4, 14, 3], 1)), box([5, -19, 40], [12.5, 1.4, 12], 1)), stuff: DARK },
        { shape: union(limb([-15, -21.5, 66], [-15, -21.5, 79], 2), limb([-15, -21.5, 36], [-15, -21.5, 54], 2)), stuff: STEEL },
        { shape: box([5, -20.6, 40], [10, .6, 9.4], .4), joint: 0, stuff: { ramp: ramp('#2F9BFF'), glow: (_, [x, , z]) => mix('#2F9BFF', '#FFFFFF', stripe(z - 40 - 4.4 * sin((x - 5) * .62), 1.5)) } },
        { shape: line(wire, 2.6), stuff: COPPER },
      ],
    };
  },

  /** The cut end of a thick cable. */
  'stronger-cables': () => {
    const wires = [90, 210, 330].map(deg => [9.2 * cos(deg * PI / 180), 9.2 * sin(deg * PI / 180)]), coats = [RED, BLUE, YELLOW];
    // It lies along y, and its end looks at the viewer.
    const strands = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [3.7 * cos(i * PI / 3), 3.7 * sin(i * PI / 3)])];
    return {
      turn: 38, rise: 24,
      parts: [
        { shape: union(rod([0, -12, 24], [0, 34, 24], 22.6, 22.6, 2.4)), stuff: { ...DARK, ramp: ramp('#3B4157', '#A7B1D2', '#161827') } },
        { shape: rod([0, -14.5, 24], [0, 0, 24], 19, 19, .8), stuff: matte('#D9D4CC', '#FFFFFF', '#7B7386'), joint: .2 },
        ...wires.map(([x, z], i) => ({ shape: rod([x, -30, z + 24], [x, 0, z + 24], 8, 8, .8), stuff: coats[i], joint: .2 })),
        { shape: union(...wires.flatMap(([x, z]) => strands.map(([a, b]) => rod([x + a, -46, z + b + 24], [x + a, -20, z + b + 24], 2, 2, .6)))), stuff: COPPER, joint: .2 },
      ],
    };
  },

  /** Light that draws on silicon. */
  'finer-circuits': () => {
    const pins = [-3, -2, -1, 0, 1, 2, 3].flatMap(i => [1, -1].flatMap(side => [box([i * 7.4, side * 31, 3], [2, 6, 1.6], .5), box([side * 31, i * 7.4, 3], [6, 2, 1.6], .5)]));
    /** @type {Stuff} */
    const light = { ramp: ramp('#B98CFF'), glow: (_, [, , z]) => mix('#F3E6FF', '#A873FF', smooth(z, 10, 56)), clear: (_, facing) => .35 + .4 * facing };
    return {
      rise: 28,
      parts: [
        { shape: box([0, 0, 5], [29, 29, 5], 1.6), stuff: { ...DARK, tint: ([x, y], n) => (n[2] > .8 && max(abs(x), abs(y)) < 22 ? [['#8D7BE8', 1], ['#2C2A5A', .9 * max(stripe(between(x, 5.5), .7), stripe(between(y, 5.5), .7))], ['#FFFFFF', smooth(-hypot(x, y), -9, -3)]] : []) } },
        { shape: union(...pins), stuff: GOLD, joint: .2 },
        { shape: rod([0, 0, 10], [0, 0, 56], 1.2, 19, .2), stuff: light, joint: 0 },
        { shape: without(lathed([[23, 56], [23, 68], [15, 72], [15, 88]], [0, 0, 0], 1.4), drum([0, 0, 50], 19.4, 8, .4)), stuff: STEEL },
        { shape: union(hoop([0, 0, 61], UP, 23.6, 1.4, 2.4), hoop([0, 0, 82], UP, 15.6, 1.4, 2.4)), stuff: { ...BLUE, ramp: ramp('#7B57E0', '#D9C8FF', '#33207A') } },
      ],
    };
  },

  /** A digger. */
  'construction-machines': () => {
    /** @type {Shape} */
    const track = (x, y, z) => { const across = abs(abs(y) - 15) - 6, d = hypot(max(abs(x + 8) - 20, 0), z - 9) - 9 - .7 * smooth(abs(between(x + z, 6)), .6, 1.6); return hypot(max(d + 1, 0), max(across + 1, 0)) + min(max(d, across) + 1, 0) - 1; };
    /** @type {Shape} */
    const bucket = plate([[36, 28], [50, 30], [55, 18], [46, 7], [34, 9], [38, 14], [44, 18], [43, 24]], 10, 1);
    return {
      turn: 26, rise: 22,
      parts: [
        { shape: track, stuff: RUBBER },
        { shape: union(...[-28, -15, -1, 12].map(x => rod([x, -22.4, 9], [x, 22.4, 9], 4.6))), stuff: STEEL, joint: 0 },
        { shape: union(box([-14, 0, 29], [24, 18, 8], 3), box([-29, 0, 36], [9, 17, 8], 3)), stuff: YELLOW },
        { shape: box([-6, -7, 47], [12, 10.4, 13], 2.4), stuff: { ...YELLOW, tint: ([x, y, z], n) => [['#2D3F63', abs(n[2]) < .5 && z > 42 && z < 56 && (abs(n[1]) > .7 ? abs(x + 6) < 8.6 : abs(y + 7) < 7) ? .95 : 0]] } },
        { shape: union(plate([[2, 34], [10, 32], [31, 71], [28, 79], [21, 77]], 4.4, 1, 6), plate([[23, 77], [30, 80], [47, 33], [41, 29]], 3.6, 1, 6)), stuff: YELLOW },
        { shape: union(limb([13, 0, 34], [24, 0, 57], 2.2), limb([19, 6, 81], [34, 6, 72], 2)), stuff: STEEL },
        { shape: moved(bucket, [0, 6, 0]), stuff: IRON },
      ],
    };
  },

  /** A shaft through the ground, with the lift on its way down. */
  'deeper-mines': () => ({
    turn: 28, rise: 24,
    parts: [
      { shape: without(box([0, 0, 24], [34, 24, 24], 1.4), box([0, -16, 22], [10, 16, 40], .6)), stuff: { ...EARTH, tint: (p, n) => [...(EARTH.tint?.(p, n) ?? []), ['#6DB84C', smooth(p[2] + sin(p[0] * .9) * 1.2 + sin(p[1] * .8), 41.6, 42.6)], ['#3A1D1E', abs(p[0]) < 10.6 && p[1] > -23 && p[2] < 47 ? .75 : 0]] } },
      { shape: union(...[-1, 1].flatMap(side => [limb([side * 15, -20, 47], [side * 4, -10, 82], 2.4), limb([side * 15, 4, 47], [side * 4, -10, 82], 2.4)]), box([0, -10, 82], [8, 4, 2.4], 1)), stuff: { ...BLUE, ramp: ramp('#5F7299', '#C9D8F5', '#2B3354') } },
      { shape: union(hoop([0, -10, 86], BACK, 8.4, 1.8, 2), rod([0, -13, 86], [0, -7, 86], 2.6)), stuff: YELLOW },
      { shape: limb([0, -13, 20], [0, -13, 80], 1), stuff: DARK, joint: 0 },
      { shape: without(box([0, -14, 14], [8, 8, 9], 1), box([0, -20, 14], [5.6, 10, 6.4], .5)), stuff: YELLOW, joint: 0 },
      { shape: ball([0, -14, 12], 4), stuff: glowing('#FFE9A0'), joint: 0 },
    ],
  }),

  /** A drill set with diamonds. */
  'drill-heads': () => {
    /** @type {Shape} */
    const spiral = (x, y, z) => {
      const wide = 1 + 25 * smooth(z, -12, 52), turn = atan2(y, x) / (2 * PI), at = between(z / 15 - turn, 1) * 15;
      return max((hypot(x, y) - wide - 4.4 * smooth(-abs(at), -4.2, -1.6)) * .62, z - 54, -8 - z);
    };
    const gems = along(5, t => { const z = 11 + t * 38, a = (z / 15) * 2 * PI - .9, r = 27 * smooth(z, -12, 52) + 4; return /** @type {Vec3} */ ([r * cos(a), r * sin(a), z]); });
    return {
      turn: 20, rise: 14, step: .85,
      parts: [
        { shape: spiral, stuff: STEEL },
        { shape: union(...[...gems, ...[-60, -96, -20].map((deg, i) => /** @type {Vec3} */ ([[25, 19, 24][i] * cos(deg * PI / 180), [25, 19, 24][i] * sin(deg * PI / 180), [44, 28, 48][i]]))].map((at, i) => stone(at, 5.2, i, { round: .2, cuts: 12 }))), stuff: { ...plastic('#6FD0F2', '#F2FDFF', '#2A79B0'), soft: .3 }, joint: .2 },
        { shape: union(drum([0, 0, 53], 31, 10, 2), slab(corners(6, 15, 20), 62, 84, 1.6)), stuff: { ...YELLOW, metal: .2 } },
      ],
    };
  },

  /** Storeys one above another, and a crate on each. */
  'titanium-frames': () => {
    const posts = [[-32, -20], [32, -20], [-32, 20], [32, 20]];
    return {
      turn: 30, rise: 22,
      parts: [
        { shape: union(...posts.map(([x, y]) => box([x, y, 42], [3.6, 3.6, 43], .8)), ...[0, 40, 80].flatMap(z => [-20, 20].map(y => box([0, y, z + 2], [32, 3, 3], .8)).concat([-32, 32].map(x => box([x, 0, z + 2], [3, 20, 3], .8)))), limb([-32, 20, 4], [32, 20, 40], 1.6), limb([-32, 20, 44], [32, 20, 80], 1.6)), stuff: TITANIUM },
        { shape: union(box([0, 0, 1.5], [31, 19, 1.4], .4), box([0, 0, 41.5], [31, 19, 1.4], .4)), stuff: { ...IRON, metal: .4 } },
        { shape: box([-9, -1, 16], [16, 13, 13], 1.4), stuff: RED }, { shape: box([18, 2, 12], [8, 10, 9], 1.4), stuff: BLUE },
        { shape: box([8, -1, 57], [18, 13, 14], 1.4), stuff: YELLOW }, { shape: box([-20, 1, 52], [7, 10, 9], 1.4), stuff: GREEN },
      ],
    };
  },

  'battery-storage': () => {
    const turn = 32 * PI / 180;
    return {
      parts: [
        { shape: drum([0, 0, 0], 26, 66, 3), stuff: { ...BLUE, ramp: ramp('#2F6FE0', '#BBD6FF', '#152B72'), gloss: .55, tint: ([x, y, z]) => { const across = x * cos(turn) + y * sin(turn), near = x * sin(turn) - y * cos(turn) > 0; return [['#22283C', smooth(-z, -12, -11) + smooth(z, 54, 55)], ['#FFE14A', near ? covers(BOLT, across, (z - 33) * .95, 1.7) : 0]]; } } },
        { shape: union(drum([0, 0, 65], 23.4, 6, 1.5), drum([0, 0, 69], 10, 11, 2)), stuff: STEEL },
      ],
    };
  },

  'better-motors': () => {
    /** @type {Shape} */
    const body = (x, y, z) => { const t = atan2(z - 34, y), r = hypot(y, z - 34); return max((r - 24.6 - 3.2 * smooth(cos(t * 26), -.1, .5)) * .7, abs(x + 2) - 22) - .8; };
    return {
      turn: 40, rise: 22,
      parts: [
        { shape: body, stuff: BLUE },
        { shape: union(rod([19, 0, 34], [28, 0, 34], 29, 27, 2.4), rod([-34, 0, 34], [-22, 0, 34], 24, 29, 2.4)), stuff: { ...BLUE, ramp: ramp('#2C57A8', '#A5C6FA', '#142453') } },
        { shape: union(rod([28, 0, 34], [32, 0, 34], 11, 10, 1), box([-2, 0, 2.6], [25, 25, 2.6], 1)), stuff: DARK },
        { shape: union(rod([30, 0, 34], [48, 0, 34], 5.6), ...[0, 1, 2, 3].map(i => rod([26, 20 * cos(i * PI / 2 + .8), 34 + 20 * sin(i * PI / 2 + .8)], [30, 20 * cos(i * PI / 2 + .8), 34 + 20 * sin(i * PI / 2 + .8)], 2.6))), stuff: STEEL },
        { shape: box([-2, -4, 66], [13, 11, 6], 1.6), stuff: { ...YELLOW, gloss: .4 } },
        { shape: plate([[-17, 22], [13, 22], [13, 46], [-17, 46]], 1.6, 1, -28.6), stuff: { ...DARK, tint: ([x, , z]) => [['#FFC93C', covers(BOLT, x + 2, z - 34, .98)]] } },
      ],
    };
  },

  magnets: () => {
    /** A horseshoe with square sides, from one height to another. @param {number} from @param {number} to @param {number} round @returns {Shape} */
    const arc = (from, to, round) => (x, y, z) => {
      const up = z - 48, thick = (up > 0 ? abs(hypot(x, up) - 22) : abs(abs(x) - 22)) - 10.5 + round, wide = abs(y) - 10.5 + round;
      return max(hypot(max(thick, 0), max(wide, 0)) + min(max(thick, wide), 0) - round, z - to, from - z);
    };
    const leaning = (/** @type {Shape} */ shape) => turned(shape, BACK, 16, [0, 0, 42]);
    return { turn: 26, rise: 18, parts: [{ shape: leaning(arc(22, 100, 2)), stuff: { ...RED, rough: [2.2, .07] } }, { shape: leaning(arc(2, 22, 1.4)), stuff: STEEL, joint: 0 }] };
  },

  /** A bin with nothing in it. */
  'less-waste': () => ({
    turn: 26, rise: 22,
    parts: [
      { shape: (x, y, z) => { const t = atan2(y, x), r = hypot(x, y); return max((r - 20 - z * .13 - .9 * smooth(cos(t * 18), -.2, .6)) * .8, -z, z - 58) - .8; }, stuff: { ...STEEL, metal: .6, ramp: ramp('#7D93B8', '#EFF5FF', '#2B3657') } },
      { shape: union(hoop([0, 0, 57], UP, 28, 2, 2.2, 1.4), hoop([0, 0, 3], UP, 21.6, 1.8, 2.4)), stuff: STEEL },
      { shape: turned(union(lathed([[30, 62], [30, 65], [22, 70], [2, 72.6]], [0, 0, 0], 1), melted(1, limb([-7, 0, 72], [-6, 0, 78], 2), limb([7, 0, 72], [6, 0, 78], 2), limb([-6, 0, 78], [6, 0, 78], 2.2))), BACK, 9, [0, 0, 62]), stuff: { ...STEEL, metal: .6, ramp: ramp('#7D93B8', '#EFF5FF', '#2B3657') } },
      sparkle([34, -22, 72], 17),
    ],
  }),
};
