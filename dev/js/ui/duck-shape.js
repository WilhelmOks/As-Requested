// The bare duck's form as one smooth surface: `distance` says how far a point is from it,
// negative inside. Its parts are blended into each other rather than stuck together, the way a
// moulded toy flows from head to neck to body. Also what is painted on it, and the questions
// the extras ask to sit on it: where its surface is, and the loop it makes round the neck.
//
// The duck stands on the ground facing +x (see vec3.js). Each part is an ellipsoid; the blend
// between two parts widens as its radius (the last argument of `blend`) grows.

import { add, cross, dir, dot, planeOf, scale, sub, unit } from '../vec3.js';

/** @typedef {import('../vec3.js').Vec3} Vec3 */

/** @typedef {{ c: Vec3, r: Vec3, axes: [Vec3, Vec3, Vec3] }} Part  an ellipsoid: centre, radii along its own axes, and those axes */

/** The head, a sphere: what hats and glasses are placed against. */
export const HEAD = { centre: /** @type {Vec3} */ ([24, 0, 70]), radius: 25 };

/** A plane across the neck, where a collar sits: a point on it inside the duck, and the way it faces. */
export const NECK = { at: /** @type {Vec3} */ ([20, 0, 50]), normal: unit([0.25, 0, 1]) };

/**
 * An ellipsoid whose own x axis points `yaw` degrees round from +x towards +y and `pitch` up.
 * @param {Vec3} c @param {Vec3} r @param {number} [yaw] @param {number} [pitch] @returns {Part}
 */
function part(c, r, yaw = 0, pitch = 0) {
  const x = dir(yaw, pitch);
  const y = dir(yaw + 90, 0);
  return { c, r, axes: [x, y, cross(x, y)] };
}

const skinParts = {
  body: part([-3, 0, 24], [38, 31, 23]),
  chest: part([13, 0, 30], [26, 27, 25]),
  tail: part([-33, 0, 40], [16, 10, 7.5], 180, 42),
  wings: [1, -1].map(side => part([-8, side * 28.6, 27], [19, 5.5, 10], side * 8, -14)),
  head: part(HEAD.centre, [HEAD.radius, HEAD.radius, HEAD.radius]),
  cheeks: [1, -1].map(side => part([30, side * 9, 62], [16, 14, 14])),
};
const beakParts = [part([46, 0, 64.5], [17.5, 14, 5.2], 0, 7), part([43, 0, 58.8], [13, 10.5, 3.8], 0, -3)];

/** Every part, in the groups the drawing asks after: the body, the head, the beak. */
export const PARTS = {
  body: [skinParts.body, skinParts.chest, skinParts.tail, ...skinParts.wings],
  head: [skinParts.head, ...skinParts.cheeks],
  beak: beakParts,
};

/** How high the flat underside is cut, so the duck sits on the ground. */
const FLOOR = 2.5;

// ---------- distance ----------

/**
 * A part packed for speed: centre, then its axes divided by the radii, then by the radii
 * squared, then its smallest radius.
 * @param {Part} p
 */
function packed(p) {
  const out = new Float64Array(22);
  out[21] = Math.min(...p.r);
  out.set(p.c, 0);
  for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 3; k++) {
      out[3 + i * 3 + k] = p.axes[i][k] / p.r[i];
      out[12 + i * 3 + k] = p.axes[i][k] / (p.r[i] * p.r[i]);
    }
  }
  return out;
}

/** Approximate distance to a packed ellipsoid (exact for a sphere). @param {Float64Array} e */
function ellipsoid(e, x, y, z) {
  const px = x - e[0], py = y - e[1], pz = z - e[2];
  const a = px * e[3] + py * e[4] + pz * e[5], b = px * e[6] + py * e[7] + pz * e[8], c = px * e[9] + py * e[10] + pz * e[11];
  const a2 = px * e[12] + py * e[13] + pz * e[14], b2 = px * e[15] + py * e[16] + pz * e[17], c2 = px * e[18] + py * e[19] + pz * e[20];
  const k0 = Math.sqrt(a * a + b * b + c * c), k1 = Math.sqrt(a2 * a2 + b2 * b2 + c2 * c2);
  return k1 < 1e-9 ? -e[21] : k0 * (k0 - 1) / k1;
}

/** Joins two distances with a rounded fillet `k` wide. @param {number} a @param {number} b @param {number} k */
function blend(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** A sphere holding a group of parts. @param {Part[]} parts */
function reachOf(parts) {
  const centre = scale(parts.reduce((sum, p) => add(sum, p.c), /** @type {Vec3} */ ([0, 0, 0])), 1 / parts.length);
  const radius = Math.max(...parts.map(p => Math.hypot(...sub(p.c, centre)) + Math.max(...p.r)));
  return { centre, radius };
}

const BODY = packed(skinParts.body), CHEST = packed(skinParts.chest), TAIL = packed(skinParts.tail);
const [WING_L, WING_R] = skinParts.wings.map(packed);
const HEAD_PART = packed(skinParts.head);
const [CHEEK_L, CHEEK_R] = skinParts.cheeks.map(packed);
const [BEAK_TOP, BEAK_LOW] = beakParts.map(packed);

/** Spheres that together hold the whole duck: one round each group of parts. */
export const REACH = [PARTS.body, PARTS.head, PARTS.beak].map(reachOf);
const [, HEAD_REACH, BEAK_REACH] = REACH;

/** The widest blend between groups: a group further than this beyond the nearest surface leaves it unchanged. */
const WIDEST = 15;

/** Distances to the skin and to the beak, kept from the last `measure`. */
const last = { skin: 0, beak: 0 };

/** @param {number} x @param {number} y @param {number} z */
function measure(x, y, z) {
  let skin = blend(ellipsoid(BODY, x, y, z), ellipsoid(CHEST, x, y, z), 14);
  skin = blend(skin, ellipsoid(TAIL, x, y, z), 13);
  skin = blend(skin, ellipsoid(WING_L, x, y, z), 2.4);
  skin = blend(skin, ellipsoid(WING_R, x, y, z), 2.4);
  // The head and the beak are measured only where they can change the surface found so far.
  if (beyond(HEAD_REACH, x, y, z) < skin + WIDEST) {
    let head = ellipsoid(HEAD_PART, x, y, z);
    head = blend(head, ellipsoid(CHEEK_L, x, y, z), 8);
    head = blend(head, ellipsoid(CHEEK_R, x, y, z), 8);
    skin = blend(skin, head, WIDEST);
  }
  skin = -blend(-skin, z - FLOOR, 4);
  last.skin = skin;
  last.beak = beyond(BEAK_REACH, x, y, z) < skin + WIDEST
    ? blend(ellipsoid(BEAK_TOP, x, y, z), ellipsoid(BEAK_LOW, x, y, z), 1.6)
    : Infinity;
  return last.beak === Infinity ? skin : blend(skin, last.beak, 2.2);
}

/** How far a point is outside a reach sphere. @param {{ centre: Vec3, radius: number }} reach */
function beyond(reach, x, y, z) {
  const dx = x - reach.centre[0], dy = y - reach.centre[1], dz = z - reach.centre[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - reach.radius;
}

/** How far a point is from the duck's surface; negative inside. @param {number} x @param {number} y @param {number} z */
export const distance = measure;

// ---------- paint ----------

/** The paints, in the order `paint` reports them: each lies over the ones before. */
export const PAINTS = ['beak', 'eyeWhite', 'pupil', 'glint'];

/**
 * The painted eyes, as ovals on the head: where they sit (yaw round from the beak, pitch up)
 * and their half-width and half-height, in degrees. Mirrored for the other eye.
 */
const EYE = { white: [33, 15, 13, 17], pupil: [29, 13, 8.5, 9.5], glint: [25, 18, 3, 3] };
const SIDES = [1, -1];
/** How far the surface may stand off the head's sphere, where the cheeks swell it, and still carry the eyes. */
const PAINT_REACH = 3;

/**
 * How much of each paint covers a point on the surface, its edges softened over `soft` units.
 * @param {number} x @param {number} y @param {number} z @param {number} soft @param {Float32Array} out
 */
export function paint(x, y, z, soft, out) {
  out.fill(0);
  measure(x, y, z);
  const beak = Math.max(0, Math.min(1, 0.5 + (last.skin - last.beak) / (2 * soft)));
  out[0] = beak;
  if (beak >= 1) return;
  const hx = x - HEAD.centre[0], hy = y - HEAD.centre[1], hz = z - HEAD.centre[2];
  const r = Math.sqrt(hx * hx + hy * hy + hz * hz);
  if (Math.abs(r - HEAD.radius) > PAINT_REACH) return;
  const yaw = Math.atan2(hy, hx) * 180 / Math.PI;
  const pitch = Math.asin(Math.max(-1, Math.min(1, hz / r))) * 180 / Math.PI;
  const softDeg = soft / HEAD.radius * 180 / Math.PI;
  const across = Math.cos(pitch * Math.PI / 180);
  for (const side of SIDES) {
    const white = oval(EYE.white, side, yaw, pitch, across, softDeg);
    if (white > 0) {
      out[1] = white;
      out[2] = oval(EYE.pupil, side, yaw, pitch, across, softDeg);
      out[3] = oval(EYE.glint, side, yaw, pitch, across, softDeg);
      return;
    }
  }
}

/**
 * How much of a painted oval covers the head at `yaw`, `pitch`, its edge softened over
 * `softDeg`. `across` shrinks degrees of yaw to their width at this pitch.
 * @param {number[]} oval @param {number} side @param {number} yaw @param {number} pitch @param {number} across @param {number} softDeg
 */
function oval([y0, p0, hw, hh], side, yaw, pitch, across, softDeg) {
  const dy = (yaw - side * y0) * across / hw, dp = (pitch - p0) / hh;
  const edge = (Math.sqrt(dy * dy + dp * dp) - 1) * Math.min(hw, hh);
  return Math.max(0, Math.min(1, 0.5 - edge / softDeg));
}

// ---------- resting on it ----------

/** The surface's outward direction at a point near it. @param {Vec3} p @returns {Vec3} */
export function normalAt(p) {
  const e = 0.05;
  const [x, y, z] = p;
  const n0 = measure(x + e, y - e, z - e), n1 = measure(x - e, y - e, z + e);
  const n2 = measure(x - e, y + e, z - e), n3 = measure(x + e, y + e, z + e);
  return unit([n0 - n1 - n2 + n3, -n0 - n1 + n2 + n3, -n0 + n1 - n2 + n3]);
}

/**
 * The point of the surface nearest `p`, `out` units outside it, and the surface's normal there.
 * @param {Vec3} p @param {number} [out] @returns {{ at: Vec3, normal: Vec3 }}
 */
export function restOn(p, out = 0) {
  let q = p;
  for (let i = 0; i < 12; i++) {
    const d = measure(q[0], q[1], q[2]);
    if (Math.abs(d) < 1e-3) break;
    q = sub(q, scale(normalAt(q), d));
  }
  const normal = normalAt(q);
  return { at: add(q, scale(normal, out)), normal };
}

/**
 * Where the plane through `at`, facing `normal`, cuts the surface: a closed loop of points
 * `out` units outside it, going round `normal` anticlockwise.
 * @param {Vec3} at  inside the duck
 * @param {Vec3} normal @param {number} [out] @param {number} [count]
 * @returns {Vec3[]}
 */
export function loopAround(at, normal, out = 0, count = 72) {
  if (measure(at[0], at[1], at[2]) >= 0) throw new Error('A loop round the duck must start from a point inside it.');
  const [u, w] = planeOf(unit(normal));
  return Array.from({ length: count }, (_, i) => {
    const t = i / count * 2 * Math.PI;
    const way = add(scale(u, Math.cos(t)), scale(w, Math.sin(t)));
    // Walk out until outside, then halve the step back and forth onto the surface.
    let inside = 0, step = 1;
    while (measure(...add(at, scale(way, inside + step))) < 0) inside += step;
    let outside = inside + step;
    for (let k = 0; k < 16; k++) {
      const mid = (inside + outside) / 2;
      if (measure(...add(at, scale(way, mid))) < 0) inside = mid; else outside = mid;
    }
    const surface = add(at, scale(way, inside));
    const n = normalAt(surface);
    // Pushed out along the surface but kept in the plane, so the loop stays flat.
    const flat = unit(sub(n, scale(unit(normal), dot(n, unit(normal)))));
    return add(surface, scale(flat, out));
  });
}
