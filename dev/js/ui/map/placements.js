// How the map of every sector lies on that of the world. Made by tools/placements.mjs; not to be changed by hand.

/**
 * @typedef {object} Placement  how a map is taken onto that of the world
 * @property {number[]} bent  as that has the land there, as an SVG matrix takes it
 * @property {number[]} even  as near to that as it comes without changing its shape: how large one unit of it is there, and how far east and south its middle
 */

/** @type {Record<string, Placement>} */
export const placements = {
  'north-america': { bent: [1.09868, -0.00226, -0.44935, 0.65707, -368.72, -482.11], even: [0.80713, -489.91, -519.93] },
  'south-america': { bent: [0.69699, -0.03445, 0.10932, 0.81043, -441.35, -36.24], even: [0.77321, -426.38, -31.49] },
  'europe': { bent: [0.49754, -0.01669, 0.00509, 0.41934, 39.99, -424.67], even: [0.45848, 39.04, -433.9] },
  'russia': { bent: [1.18824, -0.01702, 0.08195, 0.46256, 359.66, -454.34], even: [1.04813, 376.15, -540.9] },
  'africa': { bent: [0.78622, -0.01055, 0.00825, 0.86648, 34.88, -189.92], even: [0.82717, 36.07, -183.01] },
  'asia': { bent: [0.8759, -0.00851, 0.09007, 0.81467, 393.23, -296.25], even: [0.86723, 406.73, -304.2] },
  'australia': { bent: [0.54665, 0.02444, -0.14969, 0.54596, 758.44, 33.15], even: [0.52643, 722, 36.39] },
  'antarctica': { bent: [1.08412, 0, 0, 1.08412, 17.68, 279.81], even: [1.08412, 17.68, 279.81] },
};
