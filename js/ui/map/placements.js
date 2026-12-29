// How the map of every sector lies on that of the world. Made by tools/placements.mjs; not to be changed by hand.

/**
 * @typedef {object} Placement  how a map is taken onto that of the world
 * @property {number[]} bent  as that has the land there, as an SVG matrix takes it
 * @property {number[]} even  as near to that as it comes without changing its shape: how large one unit of it is there, and how far east and south its middle
 */

/** @type {Record<string, Placement>} */
export const placements = {
  'usa': { bent: [0.30515, 0.00663, -0.11582, 0.26726, -535.16, -296.09], even: [0.28876, -554.94, -299.88] },
  'canada': { bent: [1.03001, -0.02417, -0.50737, 0.47129, -361.15, -474.39], even: [0.82233, -444.97, -534.83] },
  'latin-america': { bent: [0.66113, -0.00596, 0.09016, 0.82205, -451.39, -182.24], even: [0.77707, -424.52, -169.19] },
  'europe': { bent: [0.49754, -0.01669, 0.00509, 0.41934, 39.99, -424.67], even: [0.45848, 39.04, -433.9] },
  'russia': { bent: [1.18824, -0.01702, 0.08195, 0.46256, 359.66, -454.34], even: [1.04813, 376.15, -540.9] },
  'africa': { bent: [0.78622, -0.01055, 0.00825, 0.86648, 34.88, -189.92], even: [0.82717, 36.07, -183.01] },
  'southern-asia': { bent: [0.50629, -0.00689, 0.04782, 0.5403, 488.49, -227.98], even: [0.53172, 502.03, -225.46] },
  'eastern-asia': { bent: [0.60737, -0.00454, 0.19255, 0.55226, 485.44, -296.72], even: [0.58949, 506.05, -300.7] },
  'australia': { bent: [0.54665, 0.02444, -0.14969, 0.54596, 758.44, 33.15], even: [0.52643, 722, 36.39] },
};
