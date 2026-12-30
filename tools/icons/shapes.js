// Shapes for the icons, each a function that says how far a point is from its surface, negative inside, which
// is what ui/raymarch.js draws. An icon is modelled standing on the ground: +x is its right, -y its front
// and +z up, about eighty units a side.

import { add, cross, dot, length, scale, sub, unit } from '../../js/vec3.js';
import { hash, smooth } from '../landscape/noise.js';

export { smooth };

/** @typedef {import('../../js/vec3.js').Vec3} Vec3 */
/** @typedef {(x: number, y: number, z: number) => number} Shape */
/** @typedef {[number, number]} Vec2 */

const { abs, atan2, cos, hypot, max, min, PI, sin, sqrt } = Math;

// ---------- Joining ----------

/** Joins two distances with a rounded fillet `k` wide. @param {number} a @param {number} b @param {number} k */
export function blend(a, b, k) {
  if (k <= 0) return min(a, b);
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * .25;
}

/** All of them as one. @param {...Shape} shapes @returns {Shape} */
export const union = (...shapes) => (x, y, z) => {
  let d = Infinity;
  for (const shape of shapes) d = min(d, shape(x, y, z));
  return d;
};

/** All of them as one, melted into each other over `k`. @param {number} k @param {...Shape} shapes @returns {Shape} */
export const melted = (k, ...shapes) => (x, y, z) => {
  let d = Infinity;
  for (const shape of shapes) d = blend(d, shape(x, y, z), k);
  return d;
};

/** What the first has that the others have not. @param {Shape} shape @param {...Shape} away @returns {Shape} */
export const without = (shape, ...away) => (x, y, z) => {
  let d = shape(x, y, z);
  for (const gone of away) d = -blend(-d, gone(x, y, z), .8);
  return d;
};

/** Only what is in all of them, its new edges rounded over `k`. @param {number} k @param {...Shape} shapes @returns {Shape} */
export const within = (k, ...shapes) => (x, y, z) => {
  let d = -Infinity;
  for (const shape of shapes) d = d === -Infinity ? shape(x, y, z) : -blend(-d, -shape(x, y, z), k);
  return d;
};

/** All that lies above a height. @param {number} height @returns {Shape} */
export const above = height => (x, y, z) => height - z;
/** All that lies below a height. @param {number} height @returns {Shape} */
export const below = height => (x, y, z) => z - height;

// ---------- Placing ----------

/** @param {Shape} shape @param {Vec3} by @returns {Shape} */
export const moved = (shape, [a, b, c]) => (x, y, z) => shape(x - a, y - b, z - c);

/** Made larger or smaller, and then moved. @param {Shape} shape @param {number} size @param {Vec3} [to] @returns {Shape} */
export const sized = (shape, size, [a, b, c] = [0, 0, 0]) => (x, y, z) => shape((x - a) / size, (y - b) / size, (z - c) / size) * size;

/** A vector turned round an axis. @param {Vec3} v @param {Vec3} axis @param {number} deg @returns {Vec3} */
export function rounded(v, axis, deg) {
  const c = cos(deg * PI / 180), s = sin(deg * PI / 180);
  return add(add(scale(v, c), scale(cross(axis, v), s)), scale(axis, dot(axis, v) * (1 - c)));
}

/** Turned round an axis through a point. @param {Shape} shape @param {Vec3} axis @param {number} deg @param {Vec3} [about] @returns {Shape} */
export function turned(shape, axis, deg, about = [0, 0, 0]) {
  const n = unit(axis), [ex, ey, ez] = /** @type {Vec3[]} */ ([[1, 0, 0], [0, 1, 0], [0, 0, 1]]).map(e => rounded(e, n, deg));
  return (x, y, z) => {
    const p = /** @type {Vec3} */ ([x - about[0], y - about[1], z - about[2]]);
    return shape(dot(p, ex) + about[0], dot(p, ey) + about[1], dot(p, ez) + about[2]);
  };
}

/** @type {Vec3} */
export const RIGHT = [1, 0, 0];
/** @type {Vec3} */
export const BACK = [0, 1, 0];
/** @type {Vec3} */
export const UP = [0, 0, 1];

/** The same on the other side as well, mirrored where x is zero. @param {Shape} shape @returns {Shape} */
export const mirrored = shape => (x, y, z) => shape(abs(x), y, z);

/** Copies of a shape round the upright axis. @param {Shape} shape @param {number} count @returns {Shape} */
export const around = (shape, count) => (x, y, z) => {
  const step = 2 * PI / count, r = hypot(x, y), t = atan2(y, x), at = t - Math.round(t / step) * step;
  return shape(r * cos(at), r * sin(at), z);
};

// ---------- Bodies ----------

/** Rounds off how far a point is outside in two directions at once. @param {number} a @param {number} b @param {number} r */
const edge = (a, b, r) => hypot(max(a + r, 0), max(b + r, 0)) + min(max(a, b) + r, 0) - r;

/** @param {Vec3} c @param {number} r @returns {Shape} */
export const ball = ([a, b, c], r) => (x, y, z) => hypot(x - a, y - b, z - c) - r;

/** @param {Vec3} c @param {Vec3} r @returns {Shape} */
export const egg = ([a, b, c], [p, q, r]) => (x, y, z) => {
  const u = x - a, v = y - b, w = z - c, k0 = hypot(u / p, v / q, w / r), k1 = hypot(u / (p * p), v / (q * q), w / (r * r));
  return k1 < 1e-9 ? -min(p, q, r) : k0 * (k0 - 1) / k1;
};

/** @param {Vec3} c @param {Vec3} half  its half sides @param {number} [r]  how round its edges are @returns {Shape} */
export const box = ([a, b, c], [p, q, s], r = 1) => (x, y, z) => {
  const u = abs(x - a) - p + r, v = abs(y - b) - q + r, w = abs(z - c) - s + r;
  return hypot(max(u, 0), max(v, 0), max(w, 0)) + min(max(u, v, w), 0) - r;
};

/** An upright round block from the middle of its foot. @param {Vec3} foot @param {number} R @param {number} high @param {number} [r]  how round its edges are @returns {Shape} */
export const drum = ([a, b, c], R, high, r = 1) => (x, y, z) => edge(hypot(x - a, y - b) - R, abs(z - c - high / 2) - high / 2, r);

/** A bar with round ends, as thick at `p` as `r` and at `q` as `s`. @param {Vec3} p @param {Vec3} q @param {number} r @param {number} [s] @returns {Shape} */
export function limb(p, q, r, s = r) {
  const d = sub(q, p), long = dot(d, d);
  return (x, y, z) => {
    const a = x - p[0], b = y - p[1], c = z - p[2], t = max(0, min(1, (a * d[0] + b * d[1] + c * d[2]) / long));
    return hypot(a - d[0] * t, b - d[1] * t, c - d[2] * t) - r - (s - r) * t;
  };
}

/** A round bar with flat ends, that may grow thinner. @param {Vec3} p @param {Vec3} q @param {number} r @param {number} [s]  how thick it is at `q` @param {number} [round] @returns {Shape} */
export function rod(p, q, r, s = r, round = .6) {
  const d = sub(q, p), long = length(d), n = scale(d, 1 / long), slope = long / hypot(long, r - s);
  return (x, y, z) => {
    const v = /** @type {Vec3} */ ([x - p[0], y - p[1], z - p[2]]), t = dot(v, n), out = sqrt(max(0, dot(v, v) - t * t));
    return edge((out - r - (s - r) * max(0, min(1, t / long))) * slope, abs(t - long / 2) - long / 2, round);
  };
}

/** Bars from one point to the next. @param {Vec3[]} points @param {number} r @returns {Shape} */
export const line = (points, r) => union(...points.slice(1).map((q, i) => limb(points[i], q, r)));

/** Points along something, `count` steps from its start to its end. @template T @param {number} count @param {(t: number) => T} at @returns {T[]} */
export const along = (count, at) => Array.from({ length: count + 1 }, (_, i) => at(i / count));

/** A round ring. @param {Vec3} c @param {Vec3} axis @param {number} R @param {number} r @returns {Shape} */
export function ring(c, axis, R, r) {
  const n = unit(axis);
  return (x, y, z) => {
    const v = /** @type {Vec3} */ ([x - c[0], y - c[1], z - c[2]]), t = dot(v, n);
    return hypot(sqrt(max(0, dot(v, v) - t * t)) - R, t) - r;
  };
}

/** A ring with flat sides. @param {Vec3} c @param {Vec3} axis @param {number} R  of its middle @param {number} thick  half, outwards @param {number} wide  half, along the axis @param {number} [round] @returns {Shape} */
export function hoop(c, axis, R, thick, wide, round = .8) {
  const n = unit(axis);
  return (x, y, z) => {
    const v = /** @type {Vec3} */ ([x - c[0], y - c[1], z - c[2]]), t = dot(v, n);
    return edge(abs(sqrt(max(0, dot(v, v) - t * t)) - R) - thick, abs(t) - wide, round);
  };
}

/** How far a point of a plane is from an outline, negative inside. @param {Vec2[]} points @param {number} x @param {number} y */
export function outline(points, x, y) {
  let d = Infinity, side = 1;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i], ex = points[j][0] - ax, ey = points[j][1] - ay, wx = x - ax, wy = y - ay;
    const t = max(0, min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey))), qx = wx - ex * t, qy = wy - ey * t;
    d = min(d, qx * qx + qy * qy);
    const over = y >= ay, under = y < points[j][1], left = ex * wy > ey * wx;
    if (over === under && over === left) side = -side;
  }
  return side * sqrt(d);
}

/** An outline seen from the front, right and up, made `thick` (half) from front to back. @param {Vec2[]} points @param {number} thick @param {number} [round] @param {number} [y]  where its middle is @returns {Shape} */
export const plate = (points, thick, round = .8, y = 0) => (x, back, z) => edge(outline(points, x, z), abs(back - y) - thick, round);

/** An outline seen from above, right and back, from one height up to another. @param {Vec2[]} points @param {number} foot @param {number} top @param {number} [round] @returns {Shape} */
export const slab = (points, foot, top, round = .8) => (x, y, z) => edge(outline(points, x, y), abs(z - (foot + top) / 2) - (top - foot) / 2, round);

/** What an outline makes when it is turned round the upright axis: how far out it is and how high. @param {Vec2[]} points  from the foot up @param {Vec3} [foot] @param {number} [round] @returns {Shape} */
export function lathed(points, [a, b, c] = [0, 0, 0], round = .6) {
  /** @type {Vec2[]} */
  const whole = [[-20, points[0][1]], ...points, [-20, points[points.length - 1][1]]];
  return (x, y, z) => outline(whole, hypot(x - a, y - b), z - c) - round;
}

/** The points of a round outline with corners. @param {number} count @param {number} r @param {number} [from]  degrees @param {Vec2} [c] @returns {Vec2[]} */
export const corners = (count, r, from = 0, [a, b] = [0, 0]) => Array.from({ length: count }, (_, i) => {
  const t = (from + i * 360 / count) * PI / 180;
  return [a + r * cos(t), b + r * sin(t)];
});

/**
 * A stone: what is left of a ball when flat pieces are cut off all round.
 * @param {Vec3} c @param {number} r @param {number} seed @param {{ round?: number, squash?: number, cuts?: number }} [look] @returns {Shape}
 */
export function stone([a, b, c], r, seed, { round = .8, squash = 1, cuts = 16 } = {}) {
  const faces = Array.from({ length: cuts }, (_, i) => {
    const up = 1 - (2 * i + 1) / cuts, t = i * 2.39996 + hash(i, seed) * .7, out = sqrt(1 - up * up);
    return [out * cos(t), out * sin(t), up, r * (.8 + hash(i, seed, 1) * .2)];
  });
  return (x, y, z) => {
    const u = x - a, v = y - b, w = (z - c) / squash;
    let d = -Infinity;
    for (const [p, q, s, far] of faces) {
      const e = p * u + q * v + s * w - far;
      d = d === -Infinity ? e : -blend(-d, -e, round);
    }
    return d * .9;
  };
}

// ---------- Chance ----------

/** Smooth chance in space, from zero to one, about one hill to a unit. @param {number} x @param {number} y @param {number} z */
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = smooth(x - i, 0, 1), v = smooth(y - j, 0, 1), w = smooth(z - k, 0, 1);
  const mix = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t;
  const layer = (/** @type {number} */ at) => mix(mix(hash(i, j, at), hash(i + 1, j, at), u), mix(hash(i, j + 1, at), hash(i + 1, j + 1, at), u), v);
  return mix(layer(k), layer(k + 1), w);
}

/** The same with finer hills on it. @param {number} x @param {number} y @param {number} z @param {number} [layers] */
export function layered(x, y, z, layers = 3) {
  let sum = 0, strength = 1, all = 0;
  for (let i = 0; i < layers; i++) {
    sum += noise(x, y, z) * strength;
    all += strength;
    strength *= .5;
    x = x * 2.03 + 7.1;
    y = y * 2.03 + 3.7;
    z = z * 2.03 + 1.3;
  }
  return sum / all;
}

/** Uneven all over, as if broken. @param {Shape} shape @param {number} size  of the bumps @param {number} much @returns {Shape} */
export const broken = (shape, size, much) => (x, y, z) => shape(x, y, z) + (layered(x / size, y / size, z / size) - .5) * much;
