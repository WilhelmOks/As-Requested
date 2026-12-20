// Pieces more than one package is drawn with (see card-packages.js and cloth-packages.js). A package
// is built from solids (see ui/solid.js) standing on the ground a duck would stand on, in the duck's
// own directions: +x where its beak would point, +y its left, +z up.

import { add, cross, scale, unit } from '../vec3.js';

/** @typedef {import('../vec3.js').Vec3} Vec3 */
/** @typedef {import('../ui/solid.js').Solid} Solid */
/** @typedef {import('../ui/solid.js').Material} Material */

/**
 * Sorts what belongs to the side of a package away from the viewer before everything inside it, and
 * what belongs to the near side after it, whatever their depths.
 */
export const FAR = -300, NEAR = 300;
/** Sorts a package's shadow under the package. */
export const UNDER = -1e6;

/** @type {Material} */
export const GOLD = { base: '#F0B92D', light: '#FFE9A3', dark: '#A06A00' };
/** The gold of lines and edges drawn flat. */
export const GOLD_EDGE = '#E0A800';

/**
 * A box from one corner to the one across from it.
 * @param {Vec3} a @param {Vec3} b @param {Material} mat @param {number} [bias]
 * @returns {Solid}
 */
export function block(a, b, mat, bias = 0) {
  return {
    type: 'box', c: scale(add(a, b), 0.5), bias, mat,
    e: [[(b[0] - a[0]) / 2, 0, 0], [0, (b[1] - a[1]) / 2, 0], [0, 0, (b[2] - a[2]) / 2]],
  };
}

/**
 * The corners of a patch from `at` along `u` and `v`.
 * @param {Vec3} at @param {Vec3} u @param {Vec3} v
 * @returns {Vec3[]}
 */
export const corners = (at, u, v) => [at, add(at, u), add(add(at, u), v), add(at, v)];

/**
 * A round shadow on the ground.
 * @param {number} x  its middle @param {number} r @param {number} [z]  how high the ground is
 * @returns {Solid}
 */
export function roundShadow(x, r, z = 0.2) {
  return { type: 'decal', c: [x, 0, z], normal: [0, 0, 1], r, colour: '#000000', opacity: 0.1, bias: UNDER };
}

/**
 * A ribbon tied in a bow at `at`, facing along `out`.
 * @param {Vec3} at @param {Vec3} out @param {string} colour
 * @param {number} [size]  how much bigger than a plain one @param {number} [bias]
 * @returns {Solid[]}
 */
export function bow(at, out, colour, size = 1, bias = NEAR + 60) {
  const across = unit([-out[1], out[0], 0]), mat = { base: colour };
  /** @type {Solid[]} */
  const solids = [];
  for (const side of [1, -1]) {
    const wing = unit(add(scale(across, side), [0, 0, 0.22]));
    solids.push({
      type: 'ellipsoid', c: add(at, scale(wing, 6 * size)), axes: [out, wing, unit(cross(out, wing))],
      r: [1.8 * size, 6 * size, 3.5 * size], mat, bias,
    });
    const tail = unit(add(scale(across, side * 0.45), [0, 0, -1]));
    solids.push({
      type: 'line', colour, width: 2.7 * size, bias: bias - 2,
      points: [at, add(add(at, scale(tail, 7 * size)), scale(out, 2 * size)), add(add(at, scale(tail, 13 * size)), scale(out, 2.4 * size))],
    });
  }
  solids.push({
    type: 'ellipsoid', c: add(at, scale(out, 0.8 * size)), axes: [out, across, [0, 0, 1]],
    r: [2.4 * size, 2.6 * size, 2.6 * size], mat, bias: bias + 2,
  });
  return solids;
}
