// How the packages made of yarn, cloth and felt look (see packages.js), each drawn empty.

import { add, cross, scale, sub, unit } from '../vec3.js';
import { block, bow, corners, FAR, GOLD, NEAR, roundShadow, UNDER } from './package-parts.js';

/** @typedef {import('../vec3.js').Vec3} Vec3 */
/** @typedef {import('../ui/solid.js').Solid} Solid */
/** @typedef {import('../ui/solid.js').Material} Material */

/**
 * A surface going round: the point at a bearing, in degrees, and a height from nought at its foot to
 * one at its rim.
 * @typedef {(deg: number, h: number) => Vec3} Round
 */

const rad = (/** @type {number} */ deg) => deg * Math.PI / 180;

/**
 * The bearing a bag's bow is tied at, towards the viewer. Within a quarter turn of it lies the near
 * half of what goes round the bag, beyond that the far half.
 */
const FRONT = -62;

/** Which way a bag's bow faces. @type {Vec3} */
const ahead = [Math.cos(rad(FRONT)), Math.sin(rad(FRONT)), 0];

/** Whether a bearing is on the near half. @param {number} deg */
const isNear = deg => Math.cos(rad(deg - FRONT)) > 0;

/** The rings a shell is made of. @param {Round} at @param {number} levels @param {number} count  points to a ring */
const ringsOf = (at, levels, count) => Array.from({ length: levels + 1 }, (_, i) => ringAt(at, i / levels, count));

/** One ring of a surface. @param {Round} at @param {number} h @param {number} count */
const ringAt = (at, h, count) => Array.from({ length: count }, (_, i) => at(360 * i / count, h));

/** Which way a surface faces at a point. @param {Round} at @param {number} deg @param {number} h */
function facing(at, deg, h) {
  return unit(cross(sub(at(deg + 1, h), at(deg - 1, h)), sub(at(deg, Math.min(1, h + 0.01)), at(deg, Math.max(0, h - 0.01)))));
}

/** The same surface, standing `by` off itself. @param {Round} at @param {number} by @returns {Round} */
const off = (at, by) => (deg, h) => add(at(deg, h), scale(facing(at, deg, h), by));

/** How far a rounded oblong reaches at a bearing; the higher its `power`, the squarer. @param {number} deg @param {number} ax @param {number} ay @param {number} power */
function oblong(deg, ax, ay, power) {
  const c = Math.cos(rad(deg)), s = Math.sin(rad(deg));
  const r = (Math.abs(c / ax) ** power + Math.abs(s / ay) ** power) ** (-1 / power);
  return [r * c, r * s];
}

/**
 * Stitches running round a surface, seen on its near side only.
 * @param {Vec3[]} points @param {string} colour @param {number} width @param {string} dash @param {number} bias
 * @returns {Solid}
 */
const seam = (points, colour, width, dash, bias) => ({ type: 'loop', points, colour, width, dash, flat: true, nearOnly: true, bias });

/** An oval, as points on a plane; turned by `deg`. @param {number} x @param {number} y @param {number} rx @param {number} ry @param {number} [deg] @param {number} [count] */
function oval(x, y, rx, ry, deg = 0, count = 28) {
  const a = rad(deg);
  return Array.from({ length: count }, (_, i) => {
    const t = i / count * 2 * Math.PI, u = rx * Math.cos(t), v = ry * Math.sin(t);
    return [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)];
  });
}

/** A net drawn shut with a ribbon. @returns {Solid[]} */
export function netBag() {
  const cord = '#F26B1D', edge = '#9C3A08', shaded = '#C65413', ribbon = '#2E86DE';
  const x = -3.5, foot = 1.4, rim = 43, belly = 0.42, strands = 17;
  // Narrower at the foot, drawn in at the ribbon, and flaring again above it.
  const pinch = (/** @type {number} */ h, /** @type {number} */ neck) => (h < belly
    ? 1 - 0.26 * ((belly - h) / belly) ** 2
    : 1 - (1 - neck) * (Math.min(1, h) - belly) ** 2 / (1 - belly) ** 2 + Math.max(0, h - 1) * 1.1);
  /** @type {Round} */
  const at = (deg, h) => [x + 48 * pinch(h, 0.93) * Math.cos(rad(deg)), 40 * pinch(h, 0.77) * Math.sin(rad(deg)), foot + (rim - foot) * h];
  // Each strand winds up round the net, half of them one way and half the other, by `sweep` degrees
  // from the foot to the ribbon and a little beyond it.
  const sweep = 54.4, top = 1.13, steps = 26;
  // From the back to the front: the floor, the ribbon round the far side, which is seen from inside
  // the net, the far strands with their knots, then the near ones, and the ribbon round those.
  const floorAt = 2 * FAR, farAt = FAR, nearAt = NEAR - 200, knotsOver = 100;
  const solids = [roundShadow(-3, 41)];
  /** A stretch of a strand: a darker edge, and the cord over it. @param {Vec3[]} rim @param {Vec3[]} lit @param {string} colour @param {number} bias */
  const strand = (rim, lit, colour, bias) => solids.push(
    { type: 'line', points: rim, colour: edge, width: 1.8, bias: bias - 0.5 }, { type: 'line', points: lit, colour, width: 1.05, bias });
  for (let k = 0; k < strands; k++) {
    for (const way of [1, -1]) {
      const from = 360 * k / strands;
      // Across the floor from near the middle, then up the side, parted where it passes from the far
      // half to the near one.
      const floor = [0.2, 0.45, 0.72, 1].map(s => {
        const p = at(from - way * (1 - s) * 52, 0);
        return /** @type {Vec3} */ ([x + (p[0] - x) * s, p[1] * s, 0.8 + (foot - 0.8) * Math.max(0, s - 0.72) / 0.28]);
      });
      strand(floor, floor, shaded, floorAt);
      const bearing = (/** @type {number} */ i) => from + way * sweep * top * i / steps;
      const point = (/** @type {number} */ i) => at(bearing(i), top * i / steps);
      const turns = Array.from({ length: steps }, (_, i) => i).filter(i => i > 0 && isNear(bearing(i - 0.5)) !== isNear(bearing(i + 0.5)));
      for (const [n, end] of [...turns, steps].entries()) {
        const start = n ? turns[n - 1] : 0;
        const points = Array.from({ length: end - start + 1 }, (_, i) => point(start + i));
        // The cord runs on a little where the strand is parted, over the round end of the edge.
        const lit = [point(Math.max(0, start - 0.5)), ...points, point(Math.min(steps, end + 0.5))];
        strand(points, lit, cord, isNear(bearing(start + 0.5)) ? nearAt : farAt);
      }
    }
  }
  // Knots where the strands cross.
  for (let k = 0; k < strands; k++) {
    for (let m = 0; m * 180 / strands <= sweep; m++) {
      const deg = (360 * k + 180 * m) / strands;
      solids.push({
        type: 'ellipsoid', c: at(deg, m * 180 / strands / sweep), r: [1.15, 1.15, 1.15],
        mat: { base: cord, light: '#FFB27A', dark: edge }, shine: 0, bias: (isNear(deg) ? nearAt : farAt) + knotsOver,
      });
    }
  }
  solids.push({ type: 'loop', points: ringAt(at, 1, 180), colour: ribbon, width: 3.2, bias: NEAR - 50, behind: 400 });
  return [...solids, ...bow(add(at(FRONT, 1), [0.8, -1.6, 0]), ahead, ribbon)];
}

/** A dotted cloth bag tied shut at its neck. @returns {Solid[]} */
export function pouch() {
  const cloth = { base: '#35A56F', light: '#9BE0BC', dark: '#1B6B46' };
  const lining = { base: '#23784F', light: '#4FA97D', dark: '#12482F' };
  const tie = { base: '#FFC93C', light: '#FFE6A3', dark: '#C79C3A' }, folds = 15, x = -2, high = 60;
  // The neck falls on a ring of the cloth, so that the ribbon covers where it bends.
  const levels = 20, neck = 16 / levels;
  // Gathered at the neck, so the folds deepen towards it.
  const fold = (/** @type {number} */ deg, /** @type {number} */ h) => 1 + 0.055 * Math.max(0, 1 - Math.abs(h - neck) / 0.34) * Math.cos(rad(deg * folds));
  const swell = (/** @type {number} */ h) => (h < neck
    ? 0.72 + 0.28 * Math.sin(Math.PI * Math.min(1, h / neck * 0.86 + 0.14) ** 0.8) ** 0.7 - 0.12 * Math.max(0, h / neck - 0.55) / 0.45
    : 0.6 + (h - neck) / (1 - neck) * 0.15);
  /** @param {number} deg @param {number} h @param {number} r @returns {Vec3} */
  const reach = (deg, h, r) => [x + 46 * r * Math.cos(rad(deg)), 39 * r * Math.sin(rad(deg)), 0.6 + high * h];
  /** @type {Round} */
  const at = (deg, h) => reach(deg, h, swell(h) * fold(deg, h));
  // Above the neck the cloth flares out, so it hides the ribbon where that goes round the sides. It
  // is parted a ring above the neck, which leaves the ribbon whole at the front.
  const rings = ringsOf(at, levels, 90), parting = neck * levels + 1;
  const ribbonAt = 200, flareAt = 250;
  /** @type {Solid[]} */
  const solids = [
    roundShadow(x, 40),
    { type: 'shell', rings: rings.slice(0, parting + 1), mat: cloth, inside: lining, behind: 100 },
    { type: 'shell', rings: rings.slice(parting), mat: cloth, inside: lining, behind: 10, bias: flareAt },
  ];
  // White dots, in staggered rows.
  for (let row = 0; row < 5; row++) {
    for (let k = 0; k < 14; k++) {
      const deg = (k + (row % 2) / 2) * 360 / 14, h = 0.1 + row * 0.125;
      solids.push({ type: 'decal', c: off(at, 0.4)(deg, h), normal: facing(at, deg, h), r: 2.5, colour: '#F3FFF7', opacity: 0.95, bias: 150 });
    }
  }
  // The ribbon, as far round as it shows: a dark edge, its colour and a light crest, each a little
  // higher than the one before.
  const around = 88;
  for (const [n, { colour, width, lift }] of [
    { colour: tie.dark, width: 3.6, lift: 0 }, { colour: tie.base, width: 2.45, lift: 0.42 }, { colour: tie.light, width: 0.94, lift: 1.02 },
  ].entries()) {
    const points = Array.from({ length: 61 }, (_, i) => {
      const deg = FRONT + around * (i / 30 - 1);
      // Over the folds rather than in them.
      return add(reach(deg, neck, swell(neck)), [1.9 * Math.cos(rad(deg)), 1.9 * Math.sin(rad(deg)), lift]);
    });
    solids.push({ type: 'line', points, colour, width, bias: ribbonAt + 3 * n });
  }
  return [...solids, ...bow(add(at(FRONT, neck), scale(ahead, 2.4)), ahead, tie.base, 1.1)];
}

/**
 * A handle to carry a bag by, from one point to another, arching up by `rise` and out along `out`;
 * it hangs down where `rise` is below nought.
 * @param {Vec3} a @param {Vec3} b @param {number} rise @param {Vec3} out
 * @param {Required<Material>} mat @param {number} width @param {number} bias
 * @returns {Solid[]}
 */
function handle(a, b, rise, out, mat, width, bias) {
  const points = Array.from({ length: 25 }, (_, i) => {
    const s = i / 24, arch = Math.sin(Math.PI * s) ** 0.62;
    return add(add(a, scale(sub(b, a), s)), add([0, 0, rise * arch], scale(out, arch)));
  });
  return [
    { type: 'line', points, colour: mat.dark, width: width + 1, bias },
    { type: 'line', points, colour: mat.base, width: width * 0.86, bias: bias + 0.5 },
    { type: 'line', points: points.map(p => add(p, [0, 0, 0.5])), colour: mat.light, width: width * 0.22, bias: bias + 1 },
  ];
}

/** A felt bag with a duck sewn onto it. @returns {Solid[]} */
export function feltBag() {
  const felt = { base: '#CF4C86', light: '#EE9ABF', dark: '#8C2755' };
  const lining = { base: '#A93568', light: '#CB6793', dark: '#6E1C41' };
  const strap = { base: '#E2689B', light: '#F9BFD7', dark: '#8C2755' };
  const thread = '#FFE3EF', high = 50;
  /** @type {Round} */
  const at = (deg, h) => {
    const s = 0.93 + 0.07 * h + 0.03 * Math.sin(Math.PI * h);
    const [x, y] = oblong(deg, 43 * s, 34 * s, 5);
    return [x - 2, y, 0.6 + high * h];
  };
  // The duck lies flat on the near side.
  const face = at(-90, 0.5)[1] - 0.9, size = 0.76;
  const onFace = (/** @type {number[][]} */ points) => points.map(([u, v]) => /** @type {Vec3} */ ([size * u - 4, face, size * v + 16]));
  /** @param {number[][]} points @param {string} colour @param {number} over @returns {Solid} */
  const patch = (points, colour, over) => ({ type: 'panel', points: onFace(points), colour, bias: NEAR + over });
  const yellow = '#FFD23F';
  const near = at(-90, 0.8)[1] - 0.8, far = at(90, 0.9)[1];
  return [
    roundShadow(-2, 42),
    { type: 'shell', rings: ringsOf(at, 8, 100), mat: felt, inside: lining, behind: 100 },
    // The thick cut edge, and the stitches that run round under it and along the foot.
    { type: 'loop', points: ringAt(at, 1, 100), colour: '#E67FAC', width: 2.4, bias: 60 },
    seam(ringAt(off(at, 0.5), 0.9, 100), thread, 1, '3 2.2', 70), seam(ringAt(off(at, 0.5), 0.07, 100), thread, 1, '3 2.2', 70),
    patch(oval(15.6, 8.4, 5.4, 2.5), '#FF9416', 0),
    patch(oval(-12.4, 3.2, 6.5, 3.3, 140), yellow, 1), patch(oval(0, -2.2, 14.5, 9.4), yellow, 2), patch(oval(7.2, 9, 7.8, 7.8), yellow, 3),
    patch(oval(9.6, 11, 1.4, 1.7), '#1D1D21', 5),
    { type: 'line', points: onFace(oval(-3, -1.6, 6.6, 4.2)).slice(14), colour: '#B97F00', width: 1, dash: '2.2 1.4', bias: NEAR + 6 },
    ...handle([-19, far, high - 3], [15, far, high - 3], 30, [0, 2, 0], strap, 4.6, FAR),
    ...handle([-23, near, high - 5], [19, near, high - 5], -9, [0, -3, 0], strap, 4.6, NEAR + 20),
    ...[-23, 19].map(x => /** @type {Solid} */ ({ type: 'decal', c: [x, near - 2.6, high - 5.4], normal: [0, -1, 0], r: 2.7, colour: thread, bias: NEAR + 30 })),
  ];
}

/** A travel bag with straps, patches and a label. @returns {Solid[]} */
export function travelBag() {
  const navy = { base: '#34568F', light: '#8FAEDD', dark: '#1A2E54' };
  const lining = { base: '#E9D9BD', light: '#FFF7E6', dark: '#A48F6B' };
  const tan = { base: '#C98645', light: '#F2C592', dark: '#7F4C1E' };
  const thread = '#FBE3C2', high = 48;
  /** @type {Round} */
  const at = (deg, h) => {
    const s = 0.9 + 0.1 * Math.sin(Math.PI * (0.12 + 0.76 * h)) - 0.06 * h * h;
    const [x, y] = oblong(deg, 50 * s, 37 * s, 3.4);
    return [x - 1, y, 0.6 + high * h];
  };
  /** A strap up the near side, stitched along both edges. @param {number} deg  where it runs @returns {Solid[]} */
  const strap = deg => {
    const wide = 4.2, hs = Array.from({ length: 12 }, (_, i) => 0.02 + i / 11 * 0.95);
    const edge = (/** @type {number} */ d, by = 1.5) => hs.map(h => off(at, by)(d, h));
    return [
      { type: 'panel', points: [...edge(deg - wide), ...edge(deg + wide).reverse()], normal: facing(at, deg, 0.5), mat: tan, edge: tan.dark, width: 0.5, bias: NEAR + 10 },
      ...[-0.66, 0.66].map(s => /** @type {Solid} */ ({ type: 'line', points: edge(deg + wide * s, 1.8), colour: thread, width: 0.8, dash: '2.4 1.8', bias: NEAR + 12 })),
    ];
  };
  const left = -124, right = -62;
  const [a, b] = [left, right].map(deg => off(at, 2.4)(deg, 0.74));
  /** A patch sewn onto the bag. @param {number} deg @param {number} h @param {number[][]} points @param {string} colour @param {string} edge @param {number} [over] @returns {Solid} */
  const patch = (deg, h, points, colour, edge, over = 0) => {
    const normal = facing(at, deg, h), side = unit(cross([0, 0, 1], normal)), up = cross(normal, side), middle = off(at, 1)(deg, h);
    return {
      type: 'panel', points: points.map(([u, v]) => add(middle, add(scale(side, u), scale(up, v)))),
      normal, colour, edge, width: 0.6, bias: NEAR + 14 + over,
    };
  };
  const turns = (/** @type {number} */ count) => Array.from({ length: count }, (_, i) => i / count * 2 * Math.PI);
  const heart = turns(30).map(t => [6.72 * Math.sin(t) ** 3, 0.42 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]);
  const flower = turns(48).map(t => [t, 5.2 * (0.78 + 0.22 * Math.cos(6 * t))]).map(([t, r]) => [r * Math.cos(t), r * Math.sin(t)]);
  const eye = oval(0, 0, 1.9, 1.9, 0, 20);
  const string = off(at, 4)(right, 0.6);
  /** A point of the label, which hangs at a slant. @param {number[]} p @returns {Vec3} */
  const onLabel = ([u, v]) => add(string, [3.5 + u * 0.85, -2 + u * 0.5, v]);
  return [
    roundShadow(-1, 47),
    { type: 'shell', rings: ringsOf(at, 12, 100), mat: navy, inside: lining, behind: 110 },
    // Felt round the foot and the rim, stitched on.
    { type: 'shell', rings: ringsOf((deg, h) => off(at, 0.9)(deg, h * 0.22), 4, 100), mat: tan, behind: 200, bias: 40 },
    { type: 'loop', points: ringAt(off(at, 0.4), 1, 100), colour: tan.base, width: 4.2, bias: 70 },
    seam(ringAt(off(at, 1.3), 0.19, 100), thread, 0.9, '2.6 2', 80), seam(ringAt(off(at, 1.8), 0.985, 100), thread, 0.8, '2.6 2', 76),
    ...strap(left), ...strap(right),
    patch(-96, 0.36, heart, '#E5484D', '#A3262B'),
    patch(-24, 0.62, flower, '#FFD23F', '#C99400'), patch(-24, 0.62, eye, '#C2410C', '#8E2A0C', 1),
    patch(10, 0.46, flower, '#8FD6C2', '#3F8E79'), patch(10, 0.46, eye, '#FFFFFF', '#3F8E79', 1),
    ...handle(at(118, 1), at(62, 1), 26, [0, 2, 0], tan, 5, FAR + 20),
    ...handle(a, b, -7, [0, -4, 0], tan, 5, NEAR + 24),
    ...[a, b].map(p => /** @type {Solid} */ ({ type: 'ellipsoid', c: add(p, [0, -0.8, 0]), r: [3.2, 1.6, 3.2], mat: tan, shine: 0.1, bias: NEAR + 34 })),
    { type: 'line', points: [string, onLabel([0, -7])], colour: '#E5484D', width: 1.2, bias: NEAR + 40 },
    { type: 'panel', points: [[-3.4, -7], [0, -5], [3.4, -7], [3.4, -18], [-3.4, -18]].map(onLabel), colour: '#FFF7E6', edge: lining.dark, width: 0.7, bias: NEAR + 41 },
    ...[-11, -13.4].map(v => /** @type {Solid} */ ({ type: 'line', points: [onLabel([-2.2, v]), onLabel([2, v])], colour: navy.base, width: 0.7, bias: NEAR + 42 })),
  ];
}

/** A bed under a canopy, its curtains tied back. @returns {Solid[]} */
export function canopyBed() {
  const purple = { base: '#7B51CC', light: '#C3A8F5', dark: '#46298A' };
  const shaded = { ...purple, dark: '#5A37A6' };
  const deep = { base: '#5B389F', light: '#8C69CF', dark: '#331C68' };
  const white = { base: '#FFF6EC', light: '#FFFFFF', dark: '#C9B4CF' };
  const gold = GOLD.base;
  const x0 = -48, x1 = 48, y0 = -37, y1 = 37, roof = 104, mattress = 14, fold = 6, turned = 14;
  const quilt = mattress + 1.4;
  /** @param {Vec3} at @param {Vec3} u @param {Vec3} v @param {Vec3} normal @param {Material} mat @param {number} bias @returns {Solid} */
  const cloth = (at, u, v, normal, mat, bias) => ({ type: 'panel', points: corners(at, u, v), normal, mat, bias });
  const wide = y1 - y0 - 2.8;
  /** @type {Solid[]} */
  const solids = [
    { type: 'panel', points: corners([x0 - 3, y0 - 3, 0], [x1 - x0 + 6, 0, 0], [0, y1 - y0 + 6, 0]), colour: '#000000', opacity: 0.1, bias: UNDER },
    block([x0, y0, 0], [x1, y1, 8], purple, FAR - 60),
    block([x0 + 2, y0 + 2, 8], [x1 - 2, y1 - 2, mattress], { base: '#FFE2EC', light: '#FFFFFF', dark: '#D79FB8' }, FAR - 50),
    { type: 'loop', points: roundedOblong(x0 + 2, x1 - 2, y0 + 2, y1 - 2, 7, mattress - 0.5), colour: '#FFC9DC', width: 4.6, bias: -150 },
    // The headboard at the far end, studded, and pillows before it.
    { type: 'panel', points: headboard(x0 + 0.5, y0 + 3, y1 - 3, mattress - 4, 46), normal: [1, 0, 0], colour: '#8F66DD', edge: gold, width: 1.6, bias: FAR - 10 },
    ...[[-15, 30], [0, 33], [15, 30], [-15, 20], [0, 21], [15, 20]].map(([y, z]) => /** @type {Solid} */ (
      { type: 'decal', c: [x0 + 1, y, z], normal: [1, 0, 0], r: 1.5, colour: gold, bias: FAR - 5 })),
    ...[-15, 15].map(y => /** @type {Solid} */ ({
      type: 'ellipsoid', c: [x0 + 15, y, mattress + 6], axes: [unit([0.8, 0, 0.6]), [0, 1, 0], unit([-0.6, 0, 0.8])], r: [9, 14, 5.4],
      mat: { base: '#CDB6FA', light: '#F2EAFF', dark: '#8E6FCB' }, shine: 0.15, bias: FAR + 60,
    })),
    // The quilt, its end turned back, hanging over the near sides of the bed.
    cloth([fold, y0 + 1.4, quilt], [x1 - fold - 1.4, 0, 0], [0, wide, 0], [0, 0, 1], purple, FAR + 20),
    cloth([fold, y0 + 1.4, quilt + 0.2], [turned - fold, 0, 0], [0, wide, 0], [0, 0, 1], white, FAR + 21),
    cloth([fold, y0 - 0.4, quilt], [x1 - fold + 0.4, 0, 0], [0, 0, 5 - quilt], [0, -1, 0], purple, NEAR - 80),
    cloth([fold, y0 - 0.5, quilt], [turned - fold, 0, 0], [0, 0, 5 - quilt], [0, -1, 0], white, NEAR - 79),
    cloth([x1 + 0.4, y0 - 0.4, quilt], [0, y1 - y0 + 0.8, 0], [0, 0, 5 - quilt], [1, 0, 0], shaded, NEAR - 80),
    { type: 'line', points: [[turned, y0 - 0.6, 5.6], [x1 + 0.5, y0 - 0.6, 5.6], [x1 + 0.6, y1, 5.6]], colour: gold, width: 1.3, bias: NEAR - 70 },
    ...[[24, -24], [24, 0], [24, 24], [38, -12], [38, 12]].map(([x, y]) => /** @type {Solid} */ ({
      type: 'panel', colour: gold, bias: FAR + 30,
      points: Array.from({ length: 10 }, (_, i) => {
        const r = i % 2 ? 1.7 : 4, t = i * Math.PI / 5;
        return /** @type {Vec3} */ ([x + r * Math.cos(t), y + r * Math.sin(t), quilt + 0.3]);
      }),
    })),
  ];
  // A post at each corner, hidden by a curtain tied back to it.
  for (const [x, y, bias] of [[x0, y1, FAR + 60], [x0, y0, NEAR - 60], [x1, y1, NEAR - 60], [x1, y0, NEAR]]) {
    const tie = 0.5, low = 9, cx = x - Math.sign(x) * 1.5, cy = y - Math.sign(y) * 1.5;
    /** @type {Round} */
    const drape = (deg, h) => {
      const swell = h < tie ? 3 + 4.2 * (1 - h / tie) ** 1.2 : 3 + 6 * ((h - tie) / (1 - tie)) ** 1.3;
      const r = swell * (1 + 0.16 * Math.cos(rad(deg * 7)));
      return [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg)), low + (roof - low) * h];
    };
    solids.push(
      { type: 'shell', rings: ringsOf(drape, 10, 42), mat: white, behind: 0, bias },
      { type: 'cylinder', c: [cx, cy, drape(0, tie)[2] - 1.6], axis: [0, 0, 3.2], r: 4, mat: GOLD, bias: bias + 4 },
      { type: 'ellipsoid', c: [x, y, roof + 14], r: [3, 3, 3.6], mat: GOLD, shine: 0.3, bias: bias + 320 },
      { type: 'cylinder', c: [x, y, 0], axis: [0, 0, 10], r: 3, mat: GOLD, bias: bias + 1 },
    );
  }
  // The canopy: a roof of cloth, its scalloped edge hanging down all round.
  const brim = 3, rise = /** @type {Vec3} */ ([0, 0, 10]), scallops = 6;
  /** @type {Vec3[]} */
  const [A, B, C, D] = [[x0 - brim, y0 - brim, roof], [x1 + brim, y0 - brim, roof], [x1 + brim, y1 + brim, roof], [x0 - brim, y1 + brim, roof]];
  /** @param {Vec3} from @param {Vec3} to @param {Vec3} normal @param {Material} mat @param {number} bias @returns {Solid[]} */
  const valance = (from, to, normal, mat, bias) => {
    const hem = Array.from({ length: scallops * 10 + 1 }, (_, i) => {
      const s = 1 - i / (scallops * 10);
      return add(add(from, scale(sub(to, from), s)), [0, 0, 1 - 6.5 * Math.abs(Math.sin(Math.PI * s * scallops)) ** 0.7]);
    });
    return [
      { type: 'panel', points: [add(from, rise), add(to, rise), ...hem], normal, mat, bias },
      { type: 'line', points: hem, colour: gold, width: 1.5, bias: bias + 1 },
    ];
  };
  return [
    ...solids,
    ...valance(D, C, [0, -1, 0], deep, FAR + 50), ...valance(A, D, [1, 0, 0], deep, FAR + 50),
    ...valance(A, B, [0, -1, 0], purple, NEAR + 200), ...valance(B, C, [1, 0, 0], shaded, NEAR + 200),
    { type: 'panel', points: [A, B, C, D].map(p => add(p, rise)), normal: [0, 0, 1], mat: purple, bias: NEAR + 190 },
    ...[[A, B, C], [A, D, C]].map(edge => /** @type {Solid} */ ({ type: 'line', points: edge.map(p => add(p, rise)), colour: gold, width: 1.4, bias: NEAR + 210 })),
    ...bow([0, y0 - brim - 1.4, roof + 5], [0, -1, 0], '#FF8FB1', 1.05, NEAR + 240),
  ];
}

/** A rounded oblong lying flat, its points close enough together for its near and far halves to part evenly. @param {number} x0 @param {number} x1 @param {number} y0 @param {number} y1 @param {number} r @param {number} z */
function roundedOblong(x0, x1, y0, y1, r, z) {
  /** @type {Vec3[]} */
  const points = [];
  for (const [cx, cy, from] of [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180], [x1 - r, y0 + r, 270]]) {
    for (let d = 0; d <= 90; d += 15) points.push([cx + r * Math.cos(rad(from + d)), cy + r * Math.sin(rad(from + d)), z]);
  }
  return points.flatMap((p, i) => {
    const step = sub(points[(i + 1) % points.length], p);
    const n = Math.max(1, Math.round(Math.hypot(...step) / 5));
    return Array.from({ length: n }, (_, k) => add(p, scale(step, k / n)));
  });
}

/** A board standing across the bed at `x`, its top curved. @param {number} x @param {number} y0 @param {number} y1 @param {number} z0 @param {number} z1 @returns {Vec3[]} */
function headboard(x, y0, y1, z0, z1) {
  const top = Array.from({ length: 25 }, (_, i) => {
    const s = i / 24;
    return /** @type {Vec3} */ ([x, y1 + (y0 - y1) * s, z1 - 12 + 12 * Math.sin(Math.PI * s) ** 0.8]);
  });
  return [[x, y0, z0], [x, y1, z0], ...top];
}
