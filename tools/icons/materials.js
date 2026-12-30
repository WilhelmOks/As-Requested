// The materials, as they come out of the machines.

import { add, dot, length, scale, unit } from '../../js/vec3.js';
import { ramp } from './draw.js';
import { along, box, broken, drum, layered, line, melted, mirrored, noise, plate, RIGHT, ring, rod, smooth, turned, union, UP, without } from './shapes.js';
import { between, CARD, DARK, GOLD, matte, metal, painted, STEEL, stripe } from './stuffs.js';

/** @typedef {import('../../js/vec3.js').Vec3} Vec3 */
/** @typedef {import('./draw.js').Icon} Icon */
/** @typedef {import('./draw.js').Stuff} Stuff */
/** @typedef {import('./shapes.js').Shape} Shape */
/** @typedef {import('./shapes.js').Vec2} Vec2 */

const { abs, asin, atan2, floor, hypot, max, min, PI, sin } = Math;

/** Something woven or felted, its threads standing off a little. @param {string} base @param {string} light @param {string} dark @returns {Stuff} */
const woolly = (base, light, dark) => ({
  ...matte(base, light, dark), rough: [1.1, .22], soft: .1, tint: ([x, y, z]) => [[light, .3 * smooth(noise(x * 1.9, y * 1.9, z * 1.9), .5, .85)]],
});
const RED_WOOL = woolly('#DB5B6C', '#F7B0B4', '#7E1F45');

/** A ball wound round three ways, one over another. @param {Vec3} c @param {number} r @returns {Shape} */
function wound(c, r) {
  const ways = /** @type {Vec3[]} */ ([[.2, -.35, .92], [.9, -.35, -.35], [-.55, -.8, .1]]).map(unit), at = .4067;
  const strands = (/** @type {number} */ t) => abs(sin(asin(max(-1, min(1, t))) * 7.5));
  /** One winding, which hides those below it. @param {number} t @param {number} own @param {number} below */
  const over = (t, own, below) => (abs(t) < at ? strands(t) + own : own + (below - own) * smooth(abs(t), at, .5));
  return (x, y, z) => {
    const p = /** @type {Vec3} */ ([x - c[0], y - c[1], z - c[2]]), far = length(p);
    if (far < 1) return -r;
    const [u, v, w] = ways.map(way => dot(p, way) / far);
    return far - r - r * .1 * over(w, .45, over(v, .15, strands(u) - .15)) - (noise(x * 1.7, y * 1.7, z * 1.7) - .5) * .5;
  };
}

/** Points on a smooth way from the second of some points to the last but one. @param {Vec3[]} by */
const curved = by => by.slice(1, -2).flatMap((p, i) => along(9, t => /** @type {Vec3} */ (p.map((at, k) => {
  const a = by[i][k], b = by[i + 2][k], c = by[i + 3][k];
  return .5 * (2 * at + (b - a) * t + (2 * a - 5 * at + 4 * b - c) * t * t + (3 * at - a - 3 * b + c) * t ** 3);
}))));

/** @type {Record<string, () => Icon>} */
export const materials = {
  yarn: () => {
    const c = /** @type {Vec3} */ ([-3, 4, 37]), r = 33;
    // Its loose end comes over the ball from behind, runs down its front and off along the ground.
    const over = /** @type {Vec3[]} */ ([[-.98, -.29, .1], [-.53, -.52, .69], [.17, -.65, .74], [.7, -.6, .36], [.88, -.44, -.21]]).map(way => add(c, scale(unit(way), r + 3.6)));
    const end = curved([...over, [27, -26, 6.4], [41, -20, 5.2], [50, -3, 5.2], [57, 6, 5.2]]);
    return { step: .5, parts: [{ shape: wound(c, r), stuff: RED_WOOL }, { shape: line(end, 5.2), stuff: RED_WOOL, joint: .5 }] };
  },

  /** A bolt of cloth, its end lying unrolled. */
  fabric: () => {
    const r = 21;
    /** @type {Shape} */
    const roll = (x, y, z) => { const q = hypot(y - 8, z - r - 1) - r + 1.5, end = abs(x) - 30.5; return hypot(max(q, 0), max(end, 0)) + min(max(q, end), 0) - 1.5; };
    /** @type {Shape} */
    const flap = (x, y, z) => {
      const out = 8 - y, top = 2.4 + 1.6 * sin(x / 6.5) * smooth(out, 6, 32) + 1.5 * smooth(out, 16, 36) * (1 + sin(out / 5)) * .5;
      return max(abs(z - top) - 1.8, abs(x) - 32, -out, out - 42 - 1.6 * abs(((x + 100) / 6.4) % 1 - .5) * 4) * .7;
    };
    return {
      turn: 40, step: .85,
      parts: [{
        shape: melted(3, roll, flap),
        stuff: {
          ...matte('#4F86D9', '#C3DBFF', '#233A78'), rough: [2, .1], soft: .08,
          tint: ([x, y, z]) => {
            const q = hypot(y - 8, z - r - 1), t = atan2(z - r - 1, 8 - y), layer = (((q / 4.4 - t / (2 * PI)) % 1) + 1) % 1;
            return abs(x) > 30.4 && z > 4 ? [['#22397A', .85 * smooth(-abs(layer - .5), -.32, -.12)]] : [['#8DB6F2', .5 * smooth(.5 + .5 * sin(x * 2.4) * sin((y + z) * 2.4), .6, .9)]];
          },
        },
      }],
    };
  },

  /** Three thick sheets in three colours. */
  felt: () => {
    const colours = [['#3F9C62', '#B4E8B9', '#1C4B47'], ['#EC8A3C', '#FFD3A0', '#8E3A20'], ['#E3608F', '#FFC0D3', '#7C2355']];
    const sheet = (/** @type {number} */ i, /** @type {number} */ way) => /** @type {Shape} */ (turned((x, y, z) => {
      const bend = 5 * smooth(-y - x * .5, 14, 44) * (i === 2 ? 1 : 0) + 1.1 * sin(x / 9 + i * 2) * sin(y / 8 + i);
      return box([0, 0, 8.5 + i * 15], [36 - i * 1.5, 28 - i, 7], 4)(x, y, z - bend);
    }, UP, way));
    return { step: .85, parts: [0, -9, 6].map((way, i) => ({ shape: broken(sheet(i, way), 3, 1.1), stuff: { ...woolly(...(/** @type {[string, string, string]} */ (colours[i]))), rough: [1.6, .3] } })) };
  },

  /** A bow of satin. */
  ribbon: () => {
    /** A strip along a way through the upright plane, as wide from front to back all over. @param {(t: number) => Vec2} at @param {number} wide @param {(t: number) => number} [back] @returns {Shape} */
    const strip = (at, wide, back = () => 0) => {
      const points = along(40, t => /** @type {const} */ ([...at(t), back(t)]));
      return (x, y, z) => {
        let d = Infinity, mid = 0;
        for (let i = 1; i < points.length; i++) {
          const [a, b, m] = points[i - 1], [c, e, n] = points[i], u = c - a, v = e - b, t = max(0, min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v)));
          const far = hypot(x - a - u * t, z - b - v * t);
          if (far < d) { d = far; mid = m + (n - m) * t; }
        }
        return max(d - 1.6, abs(y - mid) - wide) - .5;
      };
    };
    const loop = strip(t => { const a = t * 2 * PI; return [4 + 19 * (1 - Math.cos(a)) * (1 + .06 * sin(a)), 48 + 17 * sin(a) * (1 - .35 * Math.cos(a)) + 10 * (1 - Math.cos(a)) / 2]; }, 9.5);
    const tail = strip(t => [3 + 27 * t + 4 * sin(t * PI), 46 - 45 * t], 9, t => -5 * sin(t * PI * 1.5));
    const satin = /** @type {Stuff} */ ({ ...painted('#D32F4C', '#FF9DA8', '#6B0F3A'), gloss: .55, metal: .15, tint: ([x, y, z]) => [['#F2657B', .5 * smooth(sin((x * .4 + z) / 6 + y / 14), .2, .9)]] });
    return { turn: 24, rise: 22, step: .8, parts: [{ shape: mirrored(loop), stuff: satin }, { shape: mirrored(tail), stuff: satin }, { shape: box([0, -1, 48], [7.5, 11, 8.5], 4.5), stuff: satin }] };
  },

  /** Sheets of corrugated card. */
  /** Corrugated, its ribs bare, and one end rolled up. */
  card: () => {
    const ribs = (/** @type {number} */ v) => abs(sin(v));
    /** @type {Shape} */
    const sheet = (x, y, z) => max(abs(x - 6) - 32, abs(y) - 34, max(z - 2.6 - 2.6 * ribs(x * .38), -z) * .7) - .4;
    /** @type {Shape} */
    const roll = (x, y, z) => {
      const u = x + 26, v = z - 18, bump = 2 * ribs(atan2(v, u) * 9);
      return max(abs(y) - 34, abs(hypot(u, v) - 15.6 + bump * .5) - 2.4 - bump * .5) * .7 - .3;
    };
    const stuff = /** @type {Stuff} */ ({ ...CARD, tint: (p, n) => [...(CARD.tint?.(p, n) ?? []), ['#85552E', p[2] < 6 && p[0] > -14 && abs(n[1]) < .7 ? .75 * smooth(-ribs(p[0] * .38), -.6, -.05) : 0]] });
    return { turn: 38, rise: 40, step: .8, parts: [{ shape: union(sheet, roll), stuff }] };
  },

  glass: () => {
    const pane = (/** @type {Vec3} */ [a, b, c]) => {
      const streak = (/** @type {Vec3} */ [x, , z]) => { const t = x - a + (z - c) * .75; return smooth(t, -6, -5) * smooth(-t, -4, -3) + smooth(t, 8, 9) * smooth(-t, -12, -11); };
      return {
        shape: box([a, b, c], [25, 1.9, 34], 1), joint: 0,
        stuff: /** @type {Stuff} */ ({
          ramp: ramp('#6FC3D6', '#D9F7FC', '#2F7F97'), gloss: .8, soft: .55,
          tint: (p, n) => (abs(n[1]) > .8 ? [['#FFFFFF', .85 * streak(p)]] : [['#2F8C93', .8]]),
          clear: (p, _, n) => (abs(n[1]) > .8 ? .66 + .3 * streak(p) : 1),
        }),
      };
    };
    return { turn: 34, rise: 10, parts: [pane([8, 10, 45]), pane([-8, -10, 35])] };
  },

  /** A drum with copper wound on it. */
  wire: () => {
    const flange = (/** @type {number} */ x) => without(rod([x - 3.2, 0, 34], [x + 3.2, 0, 34], 34, 34, 1.6), rod([x - 9, 0, 34], [x + 9, 0, 34], 8));
    const wood = /** @type {Stuff} */ ({ ramp: ramp('#B9793F', '#EFC58E', '#5A2C22'), rough: [3, .1], tint: ([x, y, z]) => [['#8E5429', .5 * smooth(noise(x / 2.6, y / 26, z / 2.6), .55, .8)], ['#6A3A22', .7 * stripe(between(z - 34, 15.5), .55)]] });
    /** @type {Shape} */
    const winding = (x, y, z) => max((hypot(y, z - 34) - 25.5 - 1.5 * abs(sin(x * PI / 4.6))) * .8, abs(x) - 20);
    return {
      turn: 46,
      parts: [
        { shape: flange(-23), stuff: wood }, { shape: flange(23), stuff: wood },
        { shape: winding, stuff: { ...metal('#CF6F3B', '#FFE0C4', '#5A200E'), tint: ([x]) => [['#7A2F14', .55 * smooth(-abs(sin(x * PI / 4.6)), -.35, -.05)]] } },
        { shape: union(rod([-30, 0, 34], [30, 0, 34], 7.4), ring([22, 0, 34], RIGHT, 27, 1.6)), stuff: STEEL },
      ],
    };
  },

  /** Leaves so thin that they lie in creases, the uppermost with its corner turned over. */
  'gold-leaf': () => {
    const creases = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ at) => (layered(x / 13, y / 13, at, 2) - .5) * 9;
    /** @param {number} foot @param {number} way @param {number} lift @returns {Shape} */
    const leaf = (foot, way, lift) => turned((x, y, z) => {
      const over = max(0, (x - y) * .7 - 24), top = foot + creases(x, y, foot) + lift * over * over * .045;
      return max((abs(z - top) - .9) * .45, abs(x) - 35 - 1.4 * sin(y / 3 + foot), abs(y) - 35 - 1.4 * sin(x / 3.4 + foot)) - .3;
    }, UP, way);
    const gold = /** @type {Stuff} */ ({ ...GOLD, metal: .7, rough: [4, .25] });
    return { turn: 38, rise: 42, step: .8, parts: [{ shape: leaf(5, 14, 0), stuff: gold }, { shape: leaf(13, -6, 0), stuff: gold }, { shape: leaf(21, 5, 1), stuff: gold }] };
  },

  steel: () => {
    const half = /** @type {Vec2[]} */ ([[22, 1], [22, 9], [5, 12.5], [5, 43.5], [22, 47], [22, 55]]);
    return { turn: 64, parts: [{ shape: turned(plate([...half, .../** @type {Vec2[]} */ (half.map(([x, z]) => [-x, z])).reverse()], 40, 1.1), UP, 90), stuff: { ...STEEL, rough: [2.4, .04] } }] };
  },

  /** A block for walls. */
  concrete: () => ({
    parts: [{
      shape: without(box([0, 0, 24], [40, 22, 24], 1.6), ...[-19, 19].map(x => box([x, 0, 24], [13.5, 13.5, 40], 3)), ...[-40, 40].map(x => box([x, 0, 24], [2.5, 9, 40], 1))),
      stuff: {
        ramp: ramp('#ABA8A6', '#E4E1DC', '#4F4A5C'), rough: [2.6, .3],
        tint: ([x, y, z]) => [['#85828A', .7 * smooth(noise(x / 1.8, y / 1.8, z / 1.8), .66, .8)], ['#C9C5BE', .5 * smooth(layered(x / 12, y / 12, z / 12), .5, .7)]],
      },
    }],
  }),

  /** A round slice, printed all over, that shimmers. */
  silicon: () => {
    const r = 38, sheen = ['#5C6FD6', '#8A63D8', '#D36FC0', '#F0A777', '#7FD6B8', '#58B4EC'];
    /** @type {Shape} */
    const disc = (x, y, z) => max(rod([0, -1.6, 40], [0, 1.6, 40], r, r, .8)(x, y, z), 6 - z);
    return {
      turn: 26, rise: 12,
      parts: [{
        shape: disc,
        stuff: {
          ...metal('#7E8CC4', '#F3F5FF', '#2B2F5C'), metal: .45, gloss: .5,
          tint: ([x, , z], n) => {
            if (abs(n[1]) < .8) return [['#C9D2EA', .8]];
            const t = ((x * .8 + (z - 40)) / 58 + .5) * (sheen.length - 1), i = max(0, min(sheen.length - 2, floor(t))), inside = hypot(x, z - 40) < r - 3 && z > 9;
            const line = max(stripe(between(x, 9.5), .55), stripe(between(z - 40, 9.5), .55));
            return [[sheen[i], .75], [sheen[i + 1], .75 * smooth(t, i, i + 1)], ['#FFFFFF', .5 * stripe((x * .8 + z - 46) / 5, 1)], ['#2E2F63', inside ? .85 * line : 0]];
          },
        },
      }],
    };
  },

  /** A board with its chip. */
  electronics: () => {
    const pins = [-3, -2, -1, 0, 1, 2, 3].flatMap(i => [1, -1].flatMap(side => [box([i * 4.2, side * 17.5, 5], [1.3, 4.5, 1.2], .5), box([side * 17.5, i * 4.2, 5], [4.5, 1.3, 1.2], .5)]));
    const lane = (/** @type {number} */ v) => smooth(-abs(v), -1, -.5);
    return {
      turn: 26, rise: 52,
      parts: [
        {
          shape: box([0, 0, 0], [37, 33, 2.6], 1.6),
          stuff: {
            ramp: ramp('#168050', '#62CB92', '#0B352E'), gloss: .3,
            tint: ([x, y], n) => {
              if (n[2] < .8) return [];
              const lanes = [8.4, 0, -8.4].map(k => max(lane(y - k * 1.5) * (abs(x) > 18 && abs(x) < 32 ? 1 : 0), lane(x - k * 1.5) * (abs(y) > 18 && abs(y) < 29 ? 1 : 0)));
              const hole = hypot(abs(x) - 33, abs(y) - 29);
              return [['#E8C15A', .9 * max(...lanes, smooth(-hole, -3, -2.4))], ['#0D2B28', smooth(-hole, -1.6, -1.1)]];
            },
          },
        },
        { shape: union(...pins), stuff: GOLD, joint: .2 },
        { shape: box([0, 0, 7], [15.5, 15.5, 4], 1.2), stuff: { ...DARK, tint: ([x, y]) => [['#7E8499', smooth(-hypot(x + 10.5, y - 10.5), -2.4, -1.8)]] } },
        { shape: drum([27, 22, 2], 4.6, 9), stuff: STEEL },
        { shape: box([-28, 17, 5], [3, 5, 3], .8), stuff: painted('#C98A4A', '#F6D0A0', '#6A3A20') },
      ],
    };
  },
};
