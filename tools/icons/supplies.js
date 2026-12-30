// The raw supplies, as they come out of the ground or from their suppliers.

import { dot, scale, sub, unit } from '../../js/vec3.js';
import { mix } from '../../js/ui/solid.js';
import { ramp } from './draw.js';
import {
  above, along, BACK, ball, box, broken, corners, drum, egg, hoop, layered, limb, melted, moved, noise, outline, RIGHT, ring, rod, slab, smooth, stone,
  turned, union, UP, within, without,
} from './shapes.js';
import { between, matte, metal, plastic, rock, STEEL, stripe } from './stuffs.js';

/** @typedef {import('../../js/vec3.js').Vec3} Vec3 */
/** @typedef {import('./draw.js').Icon} Icon */
/** @typedef {import('./draw.js').Stuff} Stuff */
/** @typedef {import('./shapes.js').Shape} Shape */
/** @typedef {import('./shapes.js').Vec2} Vec2 */

const { abs, cos, hypot, max, min, PI, sin, sqrt } = Math;

/** Something broken out of the ground, lying flat on it. @param {Shape} shape @param {number} size @param {number} much */
const lying = (shape, size, much) => within(1, broken(shape, size, much), above(0));

/** @type {Record<string, () => Icon>} */
export const supplies = {
  /** A sack of the grains the ducks are pressed from. */
  vinyl: () => {
    const cloth = /** @type {Stuff} */ ({ ...matte('#D9C49C', '#FBF0D2', '#7C5E50'), rough: [2, .12], tint: ([x, y, z]) => [['#B79A6C', .45 * smooth(noise(x * .9, y * .9, z * .9), .5, .85)]] });
    const grain = plastic('#FFC93C', '#FFF1A6', '#CE7A17'), spots = /** @type {Vec3[]} */ ([[-15, -8, 59], [-3, -15, 60], [10, -12, 60], [17, -1, 59], [-17, 5, 59], [-7, -3, 66], [6, 0, 67], [-4, 11, 64], [10, 12, 62]]);
    return {
      step: .9,
      parts: [
        { shape: without(melted(9, egg([0, 0, 27], [34, 29, 28]), drum([0, 0, 40], 23, 16, 6), limb([-24, -16, 5], [24, -16, 5], 7)), drum([0, 0, 50], 20, 20, 2)), stuff: cloth },
        { shape: moved(ring([0, 0, 0], UP, 23, 4), [0, 0, 57]), stuff: cloth },
        { shape: union(...spots.map(at => ball(at, 7.4)), drum([0, 0, 40], 20, 18), ball([38, -20, 7.2], 7.2), ball([29, -34, 7.2], 7.2)), stuff: grain, joint: .3 },
      ],
    };
  },

  oil: () => {
    // The outline of a drop, one curve from its point down to its foot, turned round its upright.
    const curve = along(150, t => /** @type {Vec2} */ ([38 * sin(t * PI) * sin(t * PI / 2) ** 1.7, 43 + 43 * cos(t * PI)]));
    /** @type {Shape} */
    const drop = (x, y, z) => outline(curve, hypot(x, y), z) - .5;
    return {
      turn: 0, rise: 0,
      parts: [{
        // Farther off, a ball round it says well enough how far there is to go.
        shape: (x, y, z) => { const far = hypot(x, y, z - 43) - 45; return far > 6 ? far : drop(x, y, z); },
        stuff: { ramp: ramp('#1D1F2E', '#7E8ABF', '#05050B'), metal: .16, gloss: 1.15, tint: (_, n) => [['#5B6CB8', .3 * smooth(n[0], .4, 1) * smooth(n[2], -.7, .2)], ['#8A5BB0', .3 * smooth(-n[2], .35, .9)]] },
      }],
    };
  },

  /** The sheep it comes from, as wool by itself looks like anything that is white and round. */
  'raw-wool': () => {
    const curls = along(46, t => {
      const up = 1 - 2 * t, a = t * 46 * 2.39996, out = sqrt(max(0, 1 - up * up));
      return /** @type {Vec3} */ ([out * cos(a) * 25 - 5, out * sin(a) * 18, 41 + up * 18]);
    });
    const skin = matte('#4A4250', '#9C90A6', '#1E1826'), eyes = (/** @type {Vec3} */ [x, y, z], /** @type {number} */ r) => union(ball([x, -y, z], r), ball([x, y, z], r));
    return {
      turn: 30, rise: 22, step: .8,
      parts: [
        {
          shape: melted(2.4, egg([-5, 0, 41], [25, 18, 18]), ...curls.map(at => ball(at, 6.2)), ball([24, 0, 63], 7), ball([20, -5, 60], 6), ball([20, 6, 60], 6)),
          stuff: { ...matte('#EADFCB', '#FFFDF6', '#93808C'), soft: .16, rough: [2, .18] },
        },
        { shape: melted(3, egg([31, 0, 52], [9.5, 8, 12]), egg([35, 0, 44], [7, 6.2, 7]), ...[-1, 1].map(side => limb([26, side * 7, 56], [23, side * 15, 53], 3, 2.6))), stuff: skin, joint: .4 },
        { shape: union(...[-1, 1].flatMap(side => [rod([10, side * 9, 6], [9, side * 8, 30], 3.8), rod([-20, side * 9, 6], [-19, side * 8, 30], 3.8)])), stuff: skin, joint: .4 },
        { shape: eyes([36.4, 5.6, 54], 3.1), stuff: matte('#FFFFFF', '#FFFFFF', '#C8C4DC'), joint: .2 },
        { shape: eyes([38.4, 6.9, 54.3], 1.7), stuff: matte('#1B1622'), joint: .1 },
      ],
    };
  },

  /** A bundle of old newspapers. */
  paper: () => {
    const sheets = Array.from({ length: 7 }, (_, i) => turned(box([noise(i, 3, 1) * 5 - 2.5, noise(i, 8, 2) * 5 - 2.5, 4 + i * 7], [36, 26, 3.3], 1.6), UP, noise(i, 1, 5) * 9 - 4.5));
    const print = ['#6E6A72', '#9A948F'];
    // It lies on whatever sheet stands out farthest, so that none can come through it.
    const pile = melted(16, ...sheets);
    /** @type {Shape} */
    const string = (x, y, z) => max(pile(x, y, z) - 1.4, min(abs(x), abs(y)) - 3) - .3;
    return {
      parts: [
        {
          shape: union(...sheets),
          stuff: {
            ...matte('#E4DCCB', '#FFFDF4', '#84788A'),
            tint: ([x, y, z], n) => {
              if (n[2] < .8) return [['#B9AE9E', .6 * smooth(abs(between(z, 1.7)), .4, .8)]];
              const inside = abs(x) < 31 && abs(y) < 21 && z > 40, head = stripe(y - 15, 3.4) * (abs(x) < 26 ? 1 : 0), photo = x > 4 && x < 29 && y > -14 && y < 8;
              const lines = y < 9 && !photo && abs(x + 12) < 15 + 14 * (y < -15 ? 1 : 0) ? smooth(abs(between(y, 4.4)), 1.2, 1.7) : 0;
              return inside ? [[print[0], head], [print[1], lines * .85], ['#A9B3BF', photo ? .9 : 0], ['#7C8696', photo && y < -14 + (x - 4) * .6 + noise(x / 4, 1, 1) * 6 ? .8 : 0]] : [];
            },
          },
        },
        { shape: string, stuff: matte('#B4783F', '#E5BC87', '#5E3328'), joint: .2 },
        { shape: melted(1, ...[1, -1].flatMap(side => [ring([side * 6, 0, 56], [.3 * side, 1, .2], 5, 1.6), limb([0, 0, 53], [side * 9, -9, 52.5], 1.6)])), stuff: matte('#B4783F', '#E5BC87', '#5E3328') },
      ],
    };
  },

  sand: () => {
    const heap = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ high, /** @type {number} */ steep) => /** @type {Shape} */ ((x, y, z) => (
      max((z - high + (sqrt((x - a) ** 2 + (y - b) ** 2 + 90) - 9.5) * steep - (layered(x / 13, y / 13, 4) - .5) * 5 * smooth(z, 1, 14)) * .68, -z)));
    return {
      step: .9,
      parts: [{
        shape: melted(7, heap(-3, 3, 58, 1.24), heap(25, -13, 23, 1)),
        stuff: {
          ...matte('#E3B768', '#FFF0C0', '#94633A'), rough: [1.5, .4], soft: .1,
          tint: ([x, y, z]) => [['#FFE3A0', .7 * smooth(noise(x * .9, y * .9, z * .9), .62, .8)], ['#A8733C', .6 * smooth(noise(x * .8 + 40, y * .8, z * .8), .66, .8)]],
        },
      }],
    };
  },

  limestone: () => {
    const stuff = rock('#C2B49A', '#FBF3DD', '#6A5C70', '#998871');
    return { step: .8, parts: [lying(stone([-7, 4, 19], 42, 5, { round: 2, cuts: 17 }), 8, 4), lying(stone([28, -14, 9], 20, 51, { round: 2, cuts: 15 }), 8, 3)].map(shape => ({ shape, stuff })) };
  },

  /** A lump with bare copper all over it, green where the air got at it. */
  copper: () => {
    const stuff = /** @type {Stuff} */ ({
      ...metal('#CF7238', '#F9C79B', '#62250F'), metal: .3, gloss: .25, rough: [5, .4],
      tint: ([x, y, z]) => [['#35A893', .95 * smooth(layered(x / 15 + 2, y / 15, z / 13), .55, .62)], ['#7A3A22', .6 * smooth(-layered(x / 8, y / 8, z / 8 + 4), -.4, -.32)]],
    });
    return { step: .85, parts: [{ shape: lying(melted(1.5, stone([-4, 0, 26], 34, 11, { squash: .85 }), stone([22, -14, 13], 17, 5)), 9, 3), stuff }] };
  },

  /** What is left of machines: a nut, a bolt and a piece of pipe. */
  metal: () => {
    const rusty = /** @type {Stuff} */ ({ ...metal('#7C8496', '#DDE3F0', '#262838'), metal: .6, rough: [3, .12], tint: ([x, y, z]) => [['#A5592F', .85 * smooth(layered(x / 11, y / 11, z / 11), .53, .66)]] });
    const nut = without(slab(corners(6, 25), 0, 17, 2), drum([0, 0, -2], 12.5, 30, .5), hoop([0, 0, 17.5], UP, 14, 2, 1.4));
    const bolt = union(turned(slab(corners(6, 17), 0, 13, 2), UP, 12), rod([0, 0, 12], [0, 0, 58], 9, 9, 1.5), ...along(9, t => ring([0, 0, 22 + t * 33], [.08, 0, 1], 9, 1.2)));
    const pipe = without(rod([0, -34, 0], [0, 34, 0], 13, 13, 1), rod([0, -40, 0], [0, 40, 0], 9.4));
    return {
      parts: [
        { shape: turned(moved(pipe, [-14, 20, 13]), UP, 58, [-14, 20, 13]), stuff: rusty },
        { shape: moved(turned(turned(nut, RIGHT, 34), UP, 14), [-20, -16, 13]), stuff: STEEL },
        { shape: moved(turned(turned(bolt, BACK, 68), UP, 30), [-3, -12, 17]), stuff: { ...rusty, tint: ([x, y, z]) => [['#A5592F', .6 * smooth(layered(x / 9 + 4, y / 9, z / 9), .56, .7)]] } },
      ],
    };
  },

  iron: () => {
    const stuff = /** @type {Stuff} */ ({
      ramp: ramp('#A9523A', '#E39A78', '#3F1A26'), rough: [6, .55],
      tint: ([x, y, z]) => {
        const v = layered(x / 26 + 3, y / 26, z / 9 + x / 40);
        return [['#D98A4E', .75 * smooth(v, .55, .66)], ['#6A3230', .6 * smooth(v, .44, .34)]];
      },
    });
    return { step: .8, parts: [lying(stone([-5, 5, 19], 45, 12, { squash: .98, cuts: 20 }), 7, 3.4), lying(stone([30, -18, 10], 22, 33, { squash: .95 }), 7, 3.4)].map(shape => ({ shape, stuff })) };
  },

  coal: () => {
    const stuff = /** @type {Stuff} */ ({
      ramp: ramp('#2F313D', '#9298B4', '#0B0B12'), rough: [7, .28], gloss: .5, metal: .22,
      tint: ([x, y, z]) => [['#4A4C5E', .5 * smooth(layered(x / 20, y / 20, z / 6), .55, .68)]],
    });
    const lumps = [stone([-6, 8, 18], 40, 71, { round: .5, cuts: 15 }), stone([27, -9, 13], 24, 9, { round: .5, cuts: 14 }), stone([-10, -34, 7], 16, 14, { round: .5, cuts: 13 })];
    return { step: .85, parts: lumps.map(shape => ({ shape: lying(shape, 9, 2.2), stuff })) };
  },

  /** Its colour comes from within, strongest in its cracks. */
  uranium: () => {
    const crack = (/** @type {Vec3} */ [x, y, z]) => abs(layered(x / 17 + 2, y / 17, z / 17) - .5);
    const stuff = /** @type {Stuff} */ ({
      ramp: ramp('#5F9B2E', '#C9EE84', '#1E4A33'), rough: [6, .4],
      tint: p => [['#3C6A35', .6 * smooth(layered(p[0] / 12, p[1] / 12 + 9, p[2] / 12), .5, .66)], ['#C8FF4D', .95 * smooth(.05 - crack(p), 0, .03)]],
    });
    return { step: .8, parts: [lying(stone([-3, 6, 20], 43, 23, { cuts: 17 }), 8, 3), lying(stone([27, -20, 10], 19, 8), 8, 2.4), lying(stone([-31, -22, 6], 13, 40), 8, 2)].map(shape => ({ shape, stuff })) };
  },

  lithium: () => {
    /** A six-sided crystal that ends in a point. @param {number} r @param {number} long @param {Vec3} foot @param {number} lean @param {number} way @returns {Shape} */
    const crystal = (r, long, foot, lean, way) => {
      const sides = corners(6, 1, 30);
      const body = /** @type {Shape} */ ((x, y, z) => {
        let out = -Infinity;
        for (const [a, b] of sides) out = max(out, a * x + b * y);
        return max(out - r, (out * .86 + (z - long) * .5) - r * .3, -z);
      });
      return moved(turned(turned(body, BACK, lean), UP, way), foot);
    };
    const stuff = /** @type {Stuff} */ ({
      ramp: ramp('#B7A0F0', '#F4EEFF', '#5B3F9C'), gloss: .8, metal: .15, soft: .2,
      tint: ([x, y, z], n) => [['#8D70DB', .55 * smooth(30 - z, 0, 30)], ['#EFE6FF', .6 * stripe((x * .6 + z * .5 + n[0] * 20 - 22) / 3, 1)]],
    });
    return {
      parts: [
        ...[crystal(13, 82, [0, 4, 0], 3, 0), crystal(10, 60, [13, 0, 0], 24, -14), crystal(9.4, 58, [-13, 2, 0], 24, 172), crystal(7.6, 40, [8, -13, 0], 33, -58), crystal(7, 34, [-10, -13, 0], 35, -128)].map(shape => ({ shape, stuff, joint: 0 })),
        { shape: lying(stone([0, 0, 0], 32, 4, { squash: .4, round: 1.5 }), 7, 3), stuff: rock('#8B86A0', '#D3CFE2', '#3B3550', '#6D6784') },
      ],
      step: .9,
    };
  },

  cobalt: () => {
    const stuff = /** @type {Stuff} */ ({
      ...metal('#2F5FD8', '#BFD4FF', '#101F60'), metal: .55, gloss: .5, rough: [5, .1],
      tint: ([x, y, z]) => [['#6E95F2', .55 * smooth(noise((x + z) / 7, y / 7, z / 30), .55, .75)]],
    });
    const cube = (/** @type {Vec3} */ c, /** @type {number} */ r, /** @type {number} */ way, /** @type {number} */ lean = 0) => turned(turned(box(c, [r, r, r], 1.4), UP, way, c), RIGHT, lean, c);
    return { parts: [cube([-9, 9, 25], 25, 6), cube([24, -14, 15], 15, -20), cube([-15, -26, 10], 10, 34), cube([0, 7, 61], 12, 28, 4)].map(shape => ({ shape, stuff })) };
  },

  diamonds: () => {
    /** Its faces, each by the way it looks and how far out it is. @type {[Vec3, number][]} */
    const faces = [[[0, 0, 1], 15]];
    for (let i = 0; i < 8; i++) {
      const face = (/** @type {number} */ up, /** @type {number} */ way, /** @type {number} */ far) => faces.push([[cos(up * PI / 180) * cos(way), cos(up * PI / 180) * sin(way), sin(up * PI / 180)], far]);
      const half = (i + .5) * PI / 4, whole = i * PI / 4;
      face(52, half, 28.6);
      face(38, whole, 32.6);
      face(-47, half, 29.2);
      face(-3, whole, 40.5);
    }
    /** @type {Shape} */
    const body = (x, y, z) => {
      let d = -Infinity;
      for (const [[a, b, c], far] of faces) d = max(d, a * x + b * y + c * z - far);
      return d;
    };
    /** How bright it is that way, out of the stone. @param {Vec3} v */
    const sky = v => min(1, .12 + .95 * smooth(.5 + .5 * sin(v[0] * 5 + 1) * cos(v[2] * 4.2 - .4) * cos(v[1] * 4.6 + .7), .25, .85) + .25 * max(0, v[2]));
    /** Where light goes on from a face; nothing if it is thrown back. @param {Vec3} v @param {Vec3} n @param {number} k */
    const bent = (v, n, k) => {
      const c = -dot(v, n), s = 1 - k * k * (1 - c * c);
      return s < 0 ? null : unit(sub(scale(v, k), scale(n, sqrt(s) - k * c)));
    };
    const thrown = (/** @type {Vec3} */ v, /** @type {Vec3} */ n) => sub(v, scale(n, 2 * dot(v, n)));
    /** Light that goes in is thrown about by the faces on the far side until it comes out again. @param {Vec3} p @param {Vec3} n @param {Vec3} toward */
    const shine = (p, n, toward) => {
      const into = scale(toward, -1), rim = (1 + dot(into, n)) ** 3;
      let at = p, way = bent(into, n, 1 / 1.9), lit = 0, left = 1;
      for (let i = 0; way && i < 5; i++) {
        let far = Infinity, hit = faces[0][0];
        for (const [face, out] of faces) {
          const s = dot(face, way), t = (out - dot(face, at)) / s;
          if (s > 1e-6 && t > 1e-4 && t < far) { far = t; hit = face; }
        }
        if (far === Infinity) break;
        at = sub(at, scale(way, -far));
        const free = bent(way, scale(hit, -1), 1.9);
        if (free) { lit += left * .7 * sky(free); left *= .3; }
        way = thrown(way, hit);
      }
      return smooth(min(1, (lit + left * .45) * .8 + (.08 + .5 * rim) * sky(thrown(into, n))), .12, .92);
    };
    return {
      turn: 9, rise: 16,
      parts: [{
        shape: body, joint: 0,
        stuff: { ramp: ramp('#BFE9F7'), glow: (_, p, n, toward) => { const b = shine(p, n, toward); return b < .5 ? mix('#1F6EA8', '#83D0F0', b * 2) : mix('#83D0F0', '#FFFFFF', b * 2 - 1); } },
      }],
    };
  },

  /** A bar whose cut end has the colours titanium takes on in the heat. */
  titanium: () => {
    const heat = ['#F2D67A', '#E9A25C', '#D977A8', '#8E6BE0', '#4C8FF0', '#6FD3E8', '#BFE8E4'];
    /** @param {number} y @param {number} z @param {number} r */
    const colours = (y, z, r) => { const t = min(.999, hypot(y, z) / r) * (heat.length - 1), i = Math.floor(t); return mix(heat[i], heat[i + 1], t - i); };
    const billet = (/** @type {number} */ y, /** @type {number} */ z, /** @type {number} */ x) => ({
      shape: rod([x - 36, y, z], [x + 36, y, z], 19, 19, 1.4),
      stuff: /** @type {Stuff} */ ({ ...metal('#8A95AF', '#FBFCFF', '#2C3248'), rough: [1.4, .03], tint: ([, b, c], n) => (n[0] > .7 ? [[colours(b - y, c - z, 19), .92]] : [['#B9C6E6', .4 * stripe(between(b * .3 + c, 9), 1.2)]]) }),
    });
    return { turn: 52, rise: 26, parts: [billet(20, 19, -4), billet(-20, 19, 2), billet(0, 53, 0)] };
  },

  /** Three powders. */
  'rare-earths': () => {
    const heap = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ high, /** @type {string} */ colour, /** @type {string} */ light, /** @type {string} */ dark) => ({
      shape: /** @type {Shape} */ ((x, y, z) => max((z - high + (sqrt((x - a) ** 2 + (y - b) ** 2 + 40) - 6.3) * 1.3 - (layered(x / 9, y / 9, a) - .5) * 4 * smooth(z, 1, 9)) * .62, -z)),
      stuff: /** @type {Stuff} */ ({ ...matte(colour, light, dark), rough: [1.5, .35], tint: ([x, y, z]) => [[light, .55 * smooth(noise(x * .9, y * .9, z * .9), .62, .8)], [dark, .35 * smooth(noise(x * .8 + 9, y * .8, z * .8), .68, .8)]] }),
    });
    return { step: .9, parts: [heap(0, 20, 48, '#4FB7D6', '#D2F5FF', '#1D5A86'), heap(-24, -14, 40, '#9A74E0', '#E6D6FF', '#472A8E'), heap(24, -16, 40, '#E77FA9', '#FFDCE9', '#8A2C63')] };
  },
};
