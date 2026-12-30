// The game's own duck, to stand in an icon.

import { distance, PARTS } from '../../js/ui/duck-shape.js';
import { ball, egg, moved, sized, turned, union, UP } from './shapes.js';
import { plastic } from './stuffs.js';

/** @typedef {import('../../js/vec3.js').Vec3} Vec3 */

/** Where one of its eyes is, and how large; the other is across from it. */
const EYE = /** @type {const} */ ({ at: [41, 14.5, 77], r: 6.3 });

/**
 * The parts of a duck that looks to the right.
 * @param {number} size @param {Vec3} at  the middle of its foot @param {number} [way]  how far it turns to the back, in degrees @returns {import('./draw.js').Part[]}
 */
export function duck(size, at, way = 0) {
  const placed = (/** @type {import('./shapes.js').Shape} */ shape) => moved(turned(sized(shape, size), UP, way), at);
  const [x, y, z] = EYE.at, beak = union(...PARTS.beak.map((/** @type {{ c: Vec3, r: Vec3 }} */ part) => egg(part.c, part.r)));
  return [
    { shape: placed(distance), stuff: plastic('#FFC93C', '#FFF1A6', '#CE7A17') },
    { shape: placed((a, b, c) => beak(a, b, c) - .7), stuff: plastic('#F28C28', '#FFC27A', '#A84A10'), joint: .3 },
    { shape: placed(union(ball([x, -y, z], EYE.r), ball([x, y, z], EYE.r))), stuff: plastic('#23232E', '#6A6F8A', '#0B0B12'), joint: .3 },
  ];
}
