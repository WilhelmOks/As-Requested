// Arithmetic on points and directions in space, for the ducks' solid model and the extras in
// the style catalog. World axes: +x is where a duck's beak points, +y its left, +z up.

/** @typedef {[number, number, number]} Vec3 */

/** @param {Vec3} a @param {Vec3} b @returns {Vec3} */
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** @param {Vec3} a @param {Vec3} b @returns {Vec3} */
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** @param {Vec3} a @param {number} s @returns {Vec3} */
export const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
/** @param {Vec3} a @param {Vec3} b */
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** @param {Vec3} a @param {Vec3} b @returns {Vec3} */
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** @param {Vec3} a */
export const length = a => Math.hypot(a[0], a[1], a[2]);
/** @param {Vec3} a @returns {Vec3} */
export const unit = a => scale(a, 1 / length(a));

const rad = (/** @type {number} */ deg) => deg * Math.PI / 180;

/**
 * The direction `yaw` degrees round from +x towards +y, raised `pitch` degrees towards +z.
 * @param {number} yaw @param {number} pitch @returns {Vec3}
 */
export function dir(yaw, pitch) {
  return [Math.cos(rad(yaw)) * Math.cos(rad(pitch)), Math.sin(rad(yaw)) * Math.cos(rad(pitch)), Math.sin(rad(pitch))];
}

/** Turns a vector about the z axis, +x towards +y. @param {Vec3} p @param {number} deg @returns {Vec3} */
export function turn(p, deg) {
  const c = Math.cos(rad(deg)), s = Math.sin(rad(deg));
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];
}

/** Turns a vector about the y axis, +x towards +z. @param {Vec3} p @param {number} deg @returns {Vec3} */
export function tilt(p, deg) {
  const c = Math.cos(rad(deg)), s = Math.sin(rad(deg));
  return [p[0] * c - p[2] * s, p[1], p[0] * s + p[2] * c];
}

/** Two unit vectors at right angles to each other and to `n`. @param {Vec3} n @returns {[Vec3, Vec3]} */
export function planeOf(n) {
  const u = unit(cross(Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], n));
  return [u, cross(n, u)];
}
