// The plants and works that stand on the fields, what the fields have besides raw supplies, and the towns.

import { mix } from '../../js/ui/solid.js';
import { ramp } from './draw.js';
import {
  above, along, around, BACK, ball, blend, box, broken, corners, drum, egg, hoop, layered, limb, line, melted, moved, noise, outline, plate, RIGHT, ring,
  rod, sized, slab, smooth, turned, union, UP, within, without,
} from './shapes.js';
import {
  between, BLUE, BOLT, CONCRETE, covers, DARK, glowing, GREEN, IRON, matte, metal, painted, plastic, radiation, RED, SMOKE, STEAM, STEEL, stripe, WHITE,
  WOOD, YELLOW,
} from './stuffs.js';

/** @typedef {import('../../js/vec3.js').Vec3} Vec3 */
/** @typedef {import('./draw.js').Icon} Icon */
/** @typedef {import('./draw.js').Part} Part */
/** @typedef {import('./draw.js').Stuff} Stuff */
/** @typedef {import('./draw.js').Tints} Tints */
/** @typedef {import('./shapes.js').Shape} Shape */
/** @typedef {import('./shapes.js').Vec2} Vec2 */

const { abs, atan2, cos, floor, hypot, max, min, PI, sin, sqrt } = Math;

/** The sign of power on what faces the front, about a place. @param {number} x @param {number} z @param {number} size @returns {(p: Vec3, n: Vec3) => Tints} */
const powered = (x, z, size) => ([a, , c], n) => [['#FFC93C', n[1] < -.6 ? covers(BOLT, a - x, c - z, size) : 0]];

/** A cooling tower: narrow above its middle, wide at the foot, open above. @param {number} x @param {number} y @param {number} high @param {number} foot @param {number} waist @returns {Part} */
function tower(x, y, high, foot, waist) {
  const at = high * .72, k = (foot * foot - waist * waist) / (at * at);
  return {
    shape: (a, b, c) => {
      const out = (hypot(a - x, b - y) - sqrt(waist * waist + k * (c - at) ** 2)) * .93;
      const shell = -blend(-out, min(c, high - c), 1.6), hollow = max(out + 3.4, high - 26 - c);
      return -blend(-shell, hollow, 1);
    },
    stuff: {
      ramp: ramp('#D3CCC2', '#FBF7EF', '#75697F'), rough: [7, .06],
      tint: ([a, b, c], n) => {
        const inwards = -(n[0] * (a - x) + n[1] * (b - y)) / hypot(a - x, b - y);
        return [['#4A4058', .8 * smooth(inwards, .1, .5) * smooth(-c, .5 - high, 7 - high)], ['#B1A8A6', .3 * smooth(layered(atan2(b - y, a - x) * 5, c / 60, 2), .5, .75)]];
      },
    },
  };
}

/** What rises from a place and is carried off to the right, a puff after another. @param {Vec3} from @param {number} size @param {Stuff} stuff @param {number} [puffs] @returns {Part} */
function plume([x, y, z], size, stuff, puffs = 7) {
  const all = [[0, 0, 11.5], [-4, 12, 10], [9, 9, 12.5], [6, 20, 9], [22, 15, 13], [36, 13, 9.5], [30, 23, 7.5]].slice(0, puffs);
  return { shape: melted(2.4, ...all.map(([a, c, r]) => ball([x + a * size, y, z + c * size], r * size))), stuff, joint: .5 };
}

/** A hall with a flat roof, and windows along its front if it is given their height. @param {Vec3} middle  of its foot @param {Vec3} half  its half sides, and its whole height @param {Stuff} stuff @returns {Part} */
const hall = ([x, y, z], [a, b, high], stuff) => ({ shape: union(box([x, y, z + high / 2], [a, b, high / 2], 1), box([x, y, z + high], [a + 1, b + 1, 1.8], .8)), stuff });

/** A chimney in bands of red and white. @param {number} x @param {number} y @param {number} r @param {number} high @returns {Part} */
const chimney = (x, y, r, high) => ({
  shape: without(rod([x, y, 0], [x, y, high], r, r * .72, .8), drum([x, y, high - 9], r * .5, 20, .3)),
  stuff: { ...WHITE, tint: ([, , z]) => [['#D2402F', smooth(stripe(((high - z) % 24) - 6, 6), .2, .8)]] },
});

/** The ground a plant stands on. @param {Vec2} half @param {Stuff} [stuff] @returns {Part} */
const pad = ([a, b], stuff = CONCRETE) => ({ shape: box([0, 0, -1.2], [a, b, 2.4], 1.4), stuff });

const FLAKE = /** @type {Stuff} */ ({ ...plastic('#8CD0F5', '#F2FCFF', '#3A79C0'), soft: .35, gloss: .7 });
/** A flake of snow standing upright. @param {Vec3} c @param {number} r @param {number} thick @returns {Shape} */
const flake = (c, r, thick) => moved(turned(around(union(
  limb([0, 0, 0], [r, 0, 0], thick),
  ...[.45, .74].flatMap((at, i) => [1, -1].map(side => limb([r * at, 0, 0], [r * at + r * (.27 - i * .07) * .7, side * r * (.27 - i * .07), 0], thick * .82))),
), 6), RIGHT, 90), c);

/** The sun, upright and looking to the front. @param {Vec3} middle @param {number} [size] @returns {Part[]} */
function sun(middle, size = 1) {
  const fire = (/** @type {number} */ r) => (r < .5 ? mix('#FFFBD6', '#FFE56E', r / .5) : mix('#FFE56E', '#FB930F', (r - .5) / .5));
  // Eight flames, thickest in the middle, that end in a point; brightest along their ridge and near the ball.
  /** @type {Shape} */
  const flames = (x, y, z) => {
    const step = PI / 4, t = atan2(z, x), at = t - Math.round(t / step) * step, r = hypot(x, z), out = r * cos(at), wide = 8.8 * max(0, 1 - (out - 27) / 17.5) ** .85;
    return max((hypot(r * sin(at), y * 1.1) - wide) * .8 - .3, 27.5 - out, out - 43.5);
  };
  return [
    { shape: sized((x, y, z) => hypot(x, y * 1.15, z) - 23.5, size, middle), stuff: { ramp: ramp('#FFC42E'), glow: facing => fire(sqrt(max(0, 1 - facing * facing)) ** 1.5) } },
    {
      shape: sized(flames, size, middle), joint: 0,
      stuff: {
        ramp: ramp('#FFAE1F'),
        glow: (facing, [x, , z]) => { const far = max(0, min(1, (hypot(x - middle[0], z - middle[2]) / size - 27) / 16)); return mix(mix('#FFD24A', '#FF9C1C', far), mix('#F88C14', '#E25A0C', far), 1 - smooth(facing, .35, 1)); },
      },
    },
  ];
}

/**
 * A breath of wind that comes from the left and ends in a curl.
 * @param {Vec3} from @param {number} to  how far to the right it goes @param {number} R  how wide the curl is @param {number} way  upwards or downwards @param {number} r  how thick it is
 * @param {string} colour @param {number} long  how far on it can be seen clearly @returns {Part}
 */
function breath([from, y, z], to, R, way, r, colour, long) {
  const mid = z + way * R, straight = limb([from, y, z], [to, y, z], r * .3, r), last = PI * 1.42;
  return {
    shape: (a, b, c) => {
      let t = atan2(a - to, -(c - mid) * way);
      if (t < -.5) t += 2 * PI;
      const s = max(0, min(last, t)), thin = r * (1 - .55 * s / last);
      return min(straight(a, b, c), (hypot(a - to - R * sin(s), b - y, c - mid + way * R * cos(s)) - thin) * .9);
    },
    stuff: { ramp: ramp(colour, '#FFFFFF', mix(colour, '#3A5FAE', .6)), soft: .35, clear: ([a], facing) => (.35 + .65 * smooth(a, from, from + long)) * (.7 + .3 * smooth(facing, 0, .5)) },
  };
}

/** @type {Record<string, () => Icon>} */
export const works = {
  /** It burns whatever is solid. */
  'coal-plant': () => ({
    parts: [
      tower(-17, 8, 54, 25, 15), plume([-17, 8, 58], .95, STEAM, 6),
      { ...hall([20, -4, 0], [22, 19, 33], { ...BLUE, ramp: ramp('#5F7299', '#C9D8F5', '#2B3354') }) },
      { shape: box([20, -23, 17], [11, 1.4, 14], 1), stuff: { ...DARK, tint: powered(20, 17, 1.15) } },
      chimney(35, 12, 5, 66),
      { shape: union(box([-22, -27, 5], [13, 7, 5], 1.4), box([-7, -27, 2], [10, 5, 1.6], .6)), stuff: IRON },
      { shape: broken(union(ball([-27, -27, 9], 6.4), ball([-17, -28, 9], 6), ball([-22, -24, 11], 6)), 5, 3), stuff: matte('#2B2D39', '#8086A2', '#0B0B12') },
    ],
  }),

  'oil-plant': () => {
    const tank = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {number} */ high) => melted(1, drum([x, y, 0], r, high, 1), egg([x, y, high], [r, r, r * .32]));
    return {
      parts: [
        chimney(30, 16, 7, 84), plume([31, 16, 90], .8, SMOKE, 5),
        hall([16, 0, 0], [22, 14, 38], { ...BLUE, ramp: ramp('#5F7299', '#C9D8F5', '#2B3354') }),
        { shape: tank(-20, -4, 23, 30), stuff: { ...DARK, tint: ([x, y, z], n) => [['#F2B62C', covers(BOLT, (x + 20) * .93 + (y + 4) * .3 - 3, z - 16, 1.05) * (n[1] < 0 ? 1 : 0)], ['#E8E4DE', .9 * stripe(z - 30, 1)]] } },
        { shape: line([[-20, -10, 6], [20, -22, 6], [20, -12, 6], [20, -12, 20]], 3), stuff: STEEL },
      ],
    };
  },

  /** With the sun it lives on, as its sign on the map says where there is some. */
  'solar-park': () => {
    const lean = 52, slope = lean * PI / 180, [wide, deep] = [45, 28], high = 24;
    return {
      turn: 0, rise: 18, step: .8,
      parts: [...sun([18, 30, 66], 1.05), {
        shape: turned(box([0, 0, high], [wide, deep, 2.2], .8), RIGHT, lean, [0, 0, high]), joint: 0,
        stuff: {
          ramp: ramp('#1B459F', '#2F68CF', '#0E1B4C'), gloss: .5,
          tint: ([x, y, z], n) => {
            if (n[2] < .4) return [['#B9C2D6', 1]];
            const v = y * cos(slope) + (z - high) * sin(slope);
            return [
              ['#8DB8F8', .5 * stripe((x * .8 + v) / 6, 1.3)],
              ['#D5E1F8', max(stripe(between(x + wide / 3, wide * 2 / 3), 1.3), stripe(between(v, deep), 1.3))], ['#E4EAF6', smooth(max(abs(x) - wide, abs(v) - deep), -3.6, -2.9)],
            ];
          },
        },
      }],
    };
  },

  /** With the wind it lives on, for the same reason. */
  'wind-park': () => {
    const hub = /** @type {Vec3} */ ([16, -9, 58]), long = 42, paint = painted('#AEB9D2', '#F4F7FF', '#47547E');
    /** A blade, broad near the hub. @type {Shape} */
    const blade = plate([[1, -4.8], [1, 4.8], [long * .22, 15.2], [long * .5, 12.2], [long, 3.8], [long, -2.2], [long * .2, -5.8]], 2.2, 1.2);
    return {
      turn: 12, rise: 6,
      parts: [
        { shape: union(rod([hub[0], 0, 0], [hub[0], 0, hub[2]], 7, 4.6), box([hub[0], -1, hub[2]], [5.4, 8, 5.4], 2.4)), stuff: paint },
        {
          shape: moved(union(...[70, 190, 310].map(deg => turned(blade, BACK, -deg))), hub), joint: .3,
          stuff: { ...paint, tint: ([x, , z]) => [['#D2402F', smooth(hypot(x - hub[0], z - hub[2]), long * .76, long * .76 + .6)]] },
        },
        { shape: egg([hub[0], -11, hub[2]], [7, 7, 7]), stuff: BLUE },
        ...[breath([-46, 14, 64], -16, 12, 1, 7.5, '#4F9DE8', 22), breath([-50, -18, 10], -12, 12, 1, 7.5, '#4F9DE8', 22)].map(part => ({ ...part, joint: 0 })),
      ],
    };
  },

  'hydro-plant': () => {
    /** The wall curves out down the valley. @param {number} x */
    const bulge = x => 13 * (1 - (x / 44) ** 2);
    const spill = (/** @type {number} */ x) => 1.2 * sin(x * 1.6) * .3;
    return {
      turn: 30, rise: 32,
      parts: [
        { shape: (x, y, z) => max((-(y + bulge(x)) + 1 - (46 - z) * .2) * .86, (y + bulge(x) - 8) * .9, abs(x) - 41, abs(z - 23) - 23, -max(abs(x) - 15, 39 - z)) - .5, stuff: CONCRETE },
        { shape: (x, y, z) => max(y - 34, -(y + bulge(x)) + 6, abs(x) - 41, abs(z - 19) - 19) - .5, stuff: { ...plastic('#2F8FDB', '#A9DDFA', '#1B4C93'), gloss: .5, tint: ([x, y], n) => [['#8FD0F5', n[2] > .8 ? .6 * stripe(sin(x / 5 + sin(y / 6)) * 4 + between(y, 9), .8) : 0]] } },
        { shape: (x, y, z) => { const out = y + bulge(x) + (40 - z) * .2; return max(abs(out + 2.4) - 2.2 - spill(x), abs(x) - 13.6, abs(z - 20) - 20.5) * .8 - .5; }, stuff: { ...matte('#9FD8F7', '#FFFFFF', '#3E7FC4'), soft: .3, tint: ([x, , z]) => [['#FFFFFF', .85 * smooth(noise(x / 1.9, z / 22, 3), .5, .75)]] } },
        { shape: broken(melted(3, ...[-11, -4, 4, 11].map((x, i) => ball([x, -25 - i % 2 * 3, 2], 5.6))), 4, 2), stuff: { ...STEAM, soft: .35 } },
        hall([31, -26, 0], [13, 10, 19], { ...BLUE, ramp: ramp('#5F7299', '#C9D8F5', '#2B3354'), tint: powered(31, 9.6, .82) }),
        { shape: (x, y, z) => box([0, -14, -2], [44, 26, 2], 1)(x, y, z), stuff: { ...GREEN, gloss: 0 } },
      ],
    };
  },

  'nuclear-plant': () => {
    const [x, y] = [24, -13], high = 22, r = 23, turn = 32 * PI / 180;
    return {
      parts: [
        tower(-15, 2, 60, 28, 16.5), plume([-15, 2, 66], 1.12, STEAM),
        {
          shape: (a, b, c) => max(hypot(a - x, b - y, max(0, c - high)) - r, -c),
          stuff: {
            ...painted('#EDEAE6', '#FFFFFF', '#837A93'), gloss: .12,
            // The sign faces the viewer, not the front.
            tint: ([a, b, c]) => { const across = (a - x) * cos(turn) + (b - y) * sin(turn), near = (a - x) * sin(turn) - (b - y) * cos(turn); return near > 0 ? radiation(across, (c - high * .86) * .95, r * .58) : []; },
          },
        },
      ],
    };
  },

  /** The glowing ring held by its coils. */
  'fusion-plant': () => {
    const R = 27, r = 12.4, high = 22;
    return {
      turn: 20, rise: 36,
      parts: [
        { shape: ring([0, 0, high], UP, R, r - 2.6), stuff: { ramp: ramp('#C86BFF'), glow: facing => mix('#8A35F0', '#FFD9FF', smooth(facing, .15, .95)) } },
        { shape: around((x, y, z) => max(abs(hypot(x - R, (z - high)) - r) - 2.3, abs(y) - 3.4) - .5, 10), stuff: STEEL, joint: 0 },
        { shape: union(drum([0, 0, 2], 12, 38, 2), drum([0, 0, 38], 8, 7, 2)), stuff: { ...DARK, tint: (/** @type {Vec3} */ [x, y, z], n) => [['#5BD6FF', n[2] < .5 ? stripe(z - 32, 1.4) : 0], ['#FFC93C', n[2] > .8 ? covers(BOLT, x * cos(.35) + y * sin(.35), (y * cos(.35) - x * sin(.35)), .62) : 0]] } },
        { shape: within(1, drum([0, 0, 0], R + r + 3, 8, 2), above(0)), stuff: { ...WHITE, metal: .25 } },
      ],
    };
  },

  'ice-centre': () => {
    const units = [0, 1, 2, 3];
    return {
      turn: 28, rise: 24,
      parts: [
        { shape: box([4, 8, 36], [27, 18, 36], 2), stuff: { ...painted('#4B5E86', '#BFD2F5', '#1E2745'), metal: .2 } },
        { shape: union(...units.map(i => box([4, -10, 13 + i * 15.4], [23, 1.8, 5.8], 1))), stuff: { ...painted('#93A8CF', '#F2F8FF', '#3A4A70'), tint: ([x], n) => [['#262F4C', n[1] < -.7 && x < 6 && x > -14 ? .8 * stripe(between(x, 4), .9) : 0]] } },
        { shape: union(...units.map(i => box([20, -12, 13 + i * 15.4], [2.2, .8, 2.2], .4))), stuff: glowing('#5BF0E0'), joint: 0 },
        { shape: broken(melted(5, box([4, 8, 73], [29, 20, 3], 3), ...[-20, -8, 6, 18, 29].map((x, i) => limb([x, -11, 72], [x, -12, 62 - (i * 7) % 5 * 2], 4, 1.4)), ...[-2, 10, 22].map((y, i) => limb([32, y, 72], [33, y, 60 + i * 3], 4, 1.4))), 5, 1.6), stuff: { ...matte('#EAF4FF', '#FFFFFF', '#7FA3D6'), soft: .3 } },
        { shape: broken(within(1, egg([2, 2, 0], [46, 34, 9]), above(0)), 7, 3), stuff: { ...matte('#EAF4FF', '#FFFFFF', '#7FA3D6'), soft: .3 } },
        { shape: flake([-20, -26, 26], 25, 3), stuff: FLAKE, joint: 0 },
      ],
    };
  },

  /** Half a ship under a crane. */
  'breaking-yard': () => {
    /** Its hull narrows to the bow. @type {Shape} */
    const hull = (x, y, z) => {
      const t = max(0, min(1, (12 - x) / 52)), wide = 17 * sqrt(max(0, 1 - t ** 2.4)) * (.72 + .28 * smooth(z, 0, 26));
      return max((abs(y) - wide) * .8, x - 14 - 2.4 * abs(between(z, 9)), -z, z - 28 - 8 * t * t, -42 - x - (z - 28) * .25) * .8;
    };
    return {
      turn: 26, rise: 26,
      parts: [
        { shape: without(hull, moved(sized(hull, .84), [4, 0, 9])), stuff: { ...RED, ramp: ramp('#A8482F', '#E79A78', '#4E1A24'), gloss: .1, rough: [4, .15], tint: ([x, y, z]) => [['#3A4159', smooth(z, 17, 17.6)], ['#C9733F', .7 * smooth(layered(x / 9, y / 9, z / 6), .52, .66)]] } },
        { shape: union(box([-14, 0, 33], [8, 9, 9], 1), box([-14, 0, 44], [6, 7, 3], 1)), stuff: { ...WHITE, tint: ([x, , z], n) => [['#3E5C8F', n[1] < -.7 && z > 34 && z < 39 ? stripe(between(x + 14, 5), 1.5) : 0]] } },
        { shape: rod([-15, 0, 46], [-17, 0, 58], 4, 3.6), stuff: YELLOW },
        { shape: union(line([[34, 6, 0], [34, 6, 80]], 3.4), limb([34, 6, 76], [-2, 0, 84], 2.8), limb([34, 6, 58], [14, 3, 80], 1.8), box([37, 6, 72], [7, 6, 6], 1.4), box([34, 6, 2], [13, 13, 2.6], 1)), stuff: YELLOW },
        { shape: union(limb([1, 0, 82], [1, 0, 56], .9), plate([[-6, 48], [8, 48], [10, 58], [-8, 57]], 6, .6)), stuff: { ...RED, ramp: ramp('#A8482F', '#E79A78', '#4E1A24'), gloss: .1 } },
        { shape: box([0, 0, -1.8], [46, 27, 2], 1), stuff: { ...matte('#CDB382', '#F6E6BE', '#7A5C4A'), rough: [3, .2] } },
      ],
    };
  },

  /** The emergency generator. */
  generator: () => ({
    turn: 30, rise: 26,
    parts: [
      { shape: box([0, 0, 28], [40, 19, 20], 3), stuff: { ...GREEN, tint: ([x, y, z], n) => [['#234B36', n[1] < -.7 && x < -6 && x > -34 && z > 16 && z < 40 ? stripe(between(z, 5), 1.2) : 0], ['#234B36', n[0] > .7 && abs(y) < 12 && z > 16 && z < 40 ? stripe(between(z, 5), 1.2) : 0]] } },
      { shape: box([15, -19, 28], [15, 1.8, 14], 1), stuff: { ...DARK, tint: powered(15, 28, 1.15) } },
      { shape: union(rod([-24, 5, 46], [-24, 5, 60], 4.4), limb([-24, 5, 60], [-14, 5, 66], 4.4)), stuff: STEEL },
      { shape: union(box([18, 5, 49], [9, 7, 2.4], 1), box([0, 0, 5], [42, 21, 3.4], 1.4)), stuff: IRON },
      { shape: union(...[-26, 26].flatMap(x => [-12, 12].map(y => drum([x, y, -3], 5, 6, 1)))), stuff: DARK },
      plume([-9, 5, 72], .5, SMOKE, 5),
    ],
  }),
};

/** @type {Record<string, () => Icon>} */
export const yields = {
  sun: () => ({ turn: 0, rise: 0, step: .8, parts: sun([0, 0, 40]) }),

  wind: () => ({
    turn: 12, rise: 0,
    parts: [breath([-42, 0, 49], 4, 12.5, 1, 6.2, '#7FBAF2', 30), breath([-32, 0, 32], 20, 12, -1, 6.2, '#4F9DE8', 30), breath([-40, 0, 17], -9, 7.5, -1, 5.2, '#7FBAF2', 22)],
  }),

  /** A river that winds along, by itself and without its banks. */
  water: () => {
    const bends = along(40, t => /** @type {[number, number]} */ ([21 * sin(t * 2.3 * PI + .1), 88 * (.5 - t)])), last = bends.length - 2;
    /** Half as wide as it is there, broader towards the front. @param {number} t */
    const half = t => 9 + 6 * t;
    /** How far a place seen from above is from its middle, how far along it, and on which side. @param {number} x @param {number} y */
    const near = (x, y) => {
      let [d, t, side] = [Infinity, 0, 0];
      for (let i = 0; i <= last; i++) {
        const [[a, b], [p, q]] = [bends[i], bends[i + 1]], [ex, ey] = [p - a, q - b];
        // Its ends are cut off straight, so that the first and the last piece go on beyond them.
        const k = max(i > 0 ? 0 : -9, min(i < last ? 1 : 9, ((x - a) * ex + (y - b) * ey) / (ex * ex + ey * ey))), off = hypot(x - a - ex * k, y - b - ey * k);
        if (off < d) [d, t, side] = [off, (i + k) / (last + 1), Math.sign((x - a) * ey - (y - b) * ex)];
      }
      return { d, t, side };
    };
    return {
      turn: 10, rise: 50, step: .8,
      parts: [{
        shape: (x, y, z) => { const { d, t } = near(x, y); return max(d - half(t), -t * 80, (t - 1) * 80, z - 7 - .6 * sin(y / 3 + sin(x / 4)), -z) * .72 - .8; },
        stuff: {
          ...plastic('#2E9BE6', '#C4EEFF', '#173F8C'), soft: .15,
          tint: ([x, y], n) => {
            if (n[2] < .5) return [];
            const { d, t, side } = near(x, y), off = d * side;
            return [
              ['#BDEBFF', .85 * stripe(between(off + 2 * sin(t * 9), 9.5), .95) * smooth(sin(t * 36.4 + off * .9), -.1, .4)],
              ['#F2FBFF', smooth(d - half(t) + 2.6 + 1.1 * sin(t * 55 + side), -.4, .5)],
            ];
          },
        },
      }],
    };
  },

  /** Two cogs. */
  'special-machines': () => {
    /** @param {Vec3} at @param {number} r @param {number} teeth @param {number} from @returns {Shape} */
    const cog = (at, r, teeth, from) => {
      const outline = /** @type {Vec2[]} */ (Array.from({ length: teeth }, (_, i) => [[-.3, .82], [-.17, 1], [.17, 1], [.3, .82]].map(([t, far]) => { const a = (i + t) * 2 * PI / teeth + from; return [r * far * cos(a), r * far * sin(a)]; })).flat());
      return moved(without(plate(outline, 7, 1.2), rod([0, -20, 0], [0, 20, 0], r * .24), ...[-1, 1].map(side => hoop([0, side * 8, 0], BACK, r * .53, r * .13, 2.4))), at);
    };
    return {
      turn: 26, rise: 18,
      parts: [
        { shape: cog([-11, 0, 48], 33, 9, 0), stuff: { ...STEEL, rough: [3, .04] } }, { shape: cog([29, -3, 17], 19, 7, .3), stuff: { ...metal('#D9973A', '#FFEDBE', '#6E3B10'), rough: [3, .04] } },
        { shape: union(rod([-11, -9, 48], [-11, 9, 48], 8.4), rod([29, -12, 17], [29, 6, 17], 5)), stuff: DARK },
      ],
    };
  },

  /** A wreck, listing in the shallows. */
  'ship-graveyard': () => {
    /** @type {Shape} */
    const hull = (x, y, z) => {
      const t = max(0, abs(x + 2) - 14) / 34, wide = 14 * sqrt(max(0, 1 - min(1, t) ** 2.2)) * (.7 + .3 * smooth(z, 0, 22));
      return max((abs(y) - wide) * .8, -z - 4, z - 21 - 9 * min(1, t) ** 2, abs(x + 2) - 40 - (z - 20) * .3) * .8;
    };
    const listing = (/** @type {Shape} */ shape) => moved(turned(turned(shape, RIGHT, -13), BACK, 11), [0, 0, 3]);
    return {
      turn: 24, rise: 24,
      parts: [
        { shape: listing(without(hull, moved(hull, [0, 0, 18]))), stuff: { ...RED, ramp: ramp('#9C4530', '#E2957A', '#481823'), gloss: .1, rough: [4, .2], tint: ([x, y, z]) => [['#46506B', smooth(z, 17, 18) * .9], ['#C9733F', .8 * smooth(layered(x / 9, y / 9, z / 6), .5, .64)]] } },
        { shape: listing(union(box([10, 0, 24], [13, 9, 8], 1), box([12, 0, 35], [9, 7.6, 4.6], 1))), stuff: { ...WHITE, rough: [3, .1], tint: ([x, y, z], n) => [['#33405F', n[1] < -.6 && z > 22 && z < 31 ? stripe(between(x, 6), 1.7) : 0], ['#B9713F', .5 * smooth(layered(x / 6, y / 6, z / 8), .54, .66)]] } },
        { shape: listing(rod([11, 0, 38], [11, 0, 54], 4.8, 4.4)), stuff: YELLOW },
        { shape: listing(union(limb([-20, 0, 16], [-20, 0, 50], 1.7, 1), limb([-20, 0, 42], [-9, 0, 30], 1))), stuff: IRON },
        { shape: (x, y, z) => within(1, egg([0, 0, -3], [47, 31, 8]), above(-3))(x, y, z) - .5 * sin(x / 4 + sin(y / 5)), stuff: { ...plastic('#3E9FE0', '#C8EEFF', '#1D4F96'), gloss: .5 } },
      ],
    };
  },

  cold: () => ({
    turn: 18, rise: 10,
    parts: [
      { shape: flake([0, 0, 42], 41, 4.4), stuff: FLAKE },
      { shape: moved(turned(slab(corners(6, 11), -5.4, 5.4, 1.6), RIGHT, 90), [0, 0, 42]), stuff: FLAKE },
    ],
  }),
};

/** @type {Record<string, () => Icon>} */
export const towns = {
  town: () => {
    /** Windows on both sides that are seen, some of them lit. @param {string} glass @param {number} wide @param {number} high @returns {(p: Vec3, n: Vec3) => Tints} */
    const windows = (glass, wide, high) => ([x, y, z], n) => {
      if (abs(n[2]) > .5 || z < 4) return [];
      const u = abs(n[1]) > abs(n[0]) ? x : y, lit = noise(floor(u / wide + .5) * 3.7, floor(z / high + .5) * 5.3, 2) > .62;
      return [[lit ? '#FFD97A' : glass, stripe(between(u, wide), wide * .27) * stripe(between(z, high), high * .27)]];
    };
    const house = (/** @type {Vec3} */ [x, y, high], /** @type {number} */ a, /** @type {number} */ b, /** @type {Stuff} */ stuff) => ({ shape: union(box([x, y, high / 2], [a, b, high / 2], .8), box([x, y, high], [a * .55, b * .55, 3], .6)), stuff });
    return {
      parts: [
        house([-2, 14, 84], 13, 12, { ...painted('#7FA3D9', '#E3F0FF', '#33466F'), tint: windows('#2E4676', 6.4, 8) }),
        house([-25, -1, 50], 12.4, 12, { ...painted('#E6DCCB', '#FFFDF2', '#80727F'), tint: windows('#5C6E96', 7, 8.4) }),
        house([24, 2, 60], 12, 13, { ...painted('#D98A6C', '#FFD6BE', '#74333B'), tint: windows('#5B2E3E', 7, 8.4) }),
        house([3, -20, 28], 13, 10, { ...painted('#F0C35A', '#FFEFB9', '#96592A'), tint: windows('#7A4A34', 7, 8.4) }),
        { shape: box([0, 0, -1.4], [41, 33, 2], 1.2), stuff: { ...matte('#8F96A8', '#D5DAE6', '#3F4358') } },
      ],
    };
  },
};

/** @type {Record<string, () => Icon>} */
export const signs = {
  /** A flag held up against the AI. */
  resistance: () => {
    const wave = (/** @type {number} */ x) => 5 * sin((x + 20) / 9) * smooth(x, -22, -4);
    return {
      turn: 20, rise: 14, step: .75,
      parts: [
        { shape: union(rod([-25, 0, 12], [-25, 0, 88], 2.8), ball([-25, 0, 90], 4.4)), stuff: WOOD },
        { shape: (x, y, z) => max(abs(y - wave(x)) - 1.6, abs(z - 60 - 2.5 * sin(x / 10)) - 21, abs(x - 8) - 31) * .72 - .7, stuff: { ...plastic('#8E63DB', '#DCC6FF', '#42247F'), gloss: .15 } },
      ],
    };
  },

  /** A stopwatch, with some of its time gone. */
  'computing-time': () => {
    const at = 41, gone = (/** @type {number} */ x, /** @type {number} */ z) => smooth(2 * PI * .34 - ((atan2(x, z - at) + 2 * PI) % (2 * PI)), -.02, .02);
    return {
      turn: 22, rise: 14,
      parts: [
        { shape: rod([0, -9, at], [0, 9, at], 36, 36, 4), stuff: { ...STEEL, metal: .55 } },
        {
          shape: rod([0, -10.4, at], [0, -8, at], 29, 29, .5), joint: 0,
          stuff: { ...WHITE, tint: ([x, , z]) => [['#2F7DE0', smooth(26 - hypot(x, z - at), -.4, .4) * gone(x, z)], ['#4A5068', smooth(abs(hypot(x, z - at) - 25) - 3, .4, -.4) * smooth(abs(between(atan2(x, z - at), PI / 2)) * 25 - 1.7, .4, -.4)]] },
        },
        { shape: union(limb([0, -12, at], [23 * sin(2 * PI * .34), -12, at + 23 * cos(2 * PI * .34)], 2.4), limb([0, -12, at], [0, -12, at + 23], 2.4), ball([0, -12, at], 4.6)), stuff: DARK, joint: 0 },
        { shape: union(rod([0, 0, at + 34], [0, 0, at + 44], 5, 5, 1), rod([0, 0, at + 43], [0, 0, at + 52], 10, 10, 2)), stuff: STEEL },
        { shape: rod([26, 0, at + 26], [32, 0, at + 32], 5, 5, 1.4), stuff: RED },
      ],
    };
  },

  power: () => ({ turn: 20, rise: 12, parts: [{ shape: plate(BOLT.map(([x, y]) => [x * 4, y * 4 + 42]), 6.4, 2.6), stuff: { ...plastic('#FFB31A', '#FFDC6B', '#C25E08'), gloss: .5 } }] }),
};
