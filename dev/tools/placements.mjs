// Works out anew how the map of every sector lies on that of the world (see landscape/placements.js), and
// writes it for the game. Run it again whenever a sector gets a map, or the fields of one change:
//
//   node tools/placements.mjs

import { writeFileSync } from 'node:fs';
import { placements } from './landscape/placements.js';

const lines = Object.entries(placements()).map(([id, { bent, even }]) => `  '${id}': { bent: [${bent.join(', ')}], even: [${even.join(', ')}] },`);
writeFileSync(new URL('../js/ui/map/placements.js', import.meta.url), `// How the map of every sector lies on that of the world. Made by tools/placements.mjs; not to be changed by hand.

/**
 * @typedef {object} Placement  how a map is taken onto that of the world
 * @property {number[]} bent  as that has the land there, as an SVG matrix takes it
 * @property {number[]} even  as near to that as it comes without changing its shape: how large one unit of it is there, and how far east and south its middle
 */

/** @type {Record<string, Placement>} */
export const placements = {
${lines.join('\n')}
};
`);
