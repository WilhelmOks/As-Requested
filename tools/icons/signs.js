// Small things that stand by others in an icon.

import { ramp } from './draw.js';
import { limb, moved, plate, sized, smooth, union } from './shapes.js';
import { BOLT, matte, plastic } from './stuffs.js';

/** @typedef {import('../../js/vec3.js').Vec3} Vec3 */
/** @typedef {import('./draw.js').Part} Part */

const { abs, cos, hypot, PI, sin } = Math;

/** The outline of a star with four points, hollow between them. @param {number} r @returns {import('./shapes.js').Vec2[]} */
export const star = r => Array.from({ length: 40 }, (_, i) => {
  const [x, z] = [cos(i * PI / 20), sin(i * PI / 20)].map(v => Math.sign(v) * abs(v) ** 3.2 * r);
  return [x, z];
});

/** A star standing upright. @param {Vec3} at @param {number} r @returns {Part} */
export const sparkle = ([a, b, c], r) => ({
  shape: moved(plate(star(r), 1.8, .5), [a, b, c]), joint: 0, stuff: { ramp: ramp('#FFC42E'), glow: (_, [x, , z]) => (hypot(x - a, z - c) < r * .2 ? '#FFF1A8' : '#FFB81F') },
});

/** The sign of power, standing upright. @param {Vec3} at @param {number} size  to a unit of its outline @returns {Part} */
export const bolt = (at, size) => ({
  shape: moved(sized(plate(BOLT, 1.7, .6), size), at), joint: 0, stuff: { ...plastic('#FFC42E', '#FFF3A8', '#D9780F'), gloss: .5, soft: .2 },
});

/** The string of a tag, from its hole. @param {Vec3} hole @returns {Part} */
export const string = ([x, y, z]) => ({
  shape: union(limb([x, y - 4, z], [x - 9, y - 1, z + 13], 1.5), limb([x, y + 4, z], [x - 9, y - 1, z + 13], 1.5), limb([x - 9, y - 1, z + 13], [x - 11, y - 1, z + 20], 1.5)), stuff: matte('#B4783F', '#E5BC87', '#5E3328'),
});

/** How much of a digit nine covers a place about its middle. @param {number} x @param {number} z @param {number} high */
export const nine = (x, z, high) => {
  const r = high * .26, ringed = abs(hypot(x, z - r * .92) - r) - high * .085, tail = limb([r, 0, r * .8], [r * .1, 0, -high * .47], high * .085)(x, 0, z);
  return smooth(-Math.min(ringed, tail), -.4, .4);
};

/** How much of a sign of hundredths covers a place about its middle. @param {number} x @param {number} z @param {number} high */
export const percent = (x, z, high) => {
  const rings = Math.min(...[-1, 1].map(side => abs(hypot(x - side * high * .3, z + side * high * .27) - high * .15) - high * .07));
  return smooth(-Math.min(rings, limb([-high * .28, 0, -high * .44], [high * .28, 0, high * .44], high * .07)(x, 0, z)), -.4, .4);
};
