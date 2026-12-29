// What the land of the USA is drawn from. What each field is like is what the game says it is; what runs
// across the fields is placed by hand, so that it lies roughly where it does in the world, in the measure
// of the map, in which a field is FIELD wide (see js/ui/map/measure.js) and the first field of the first row
// stands at its row's beginning (see js/data/fields.js).

import { FIRST } from '../../js/data/sectors.js';
import { fieldById, fieldsOf, placeOf } from '../../js/data/fields.js';
import { extents, FIELD } from '../../js/ui/map/measure.js';
import { townsOn } from '../../js/ui/map/towns.js';
import { smooth } from './noise.js';

/** @typedef {import('./relief.js').Place} Place */
/** @typedef {import('./relief.js').Kind} Kind */

/**
 * Mountain ranges besides the fields that are mountains all over.
 * @type {{ name: string, height: number, wide: number, along: Place[] }[]}  height: next to the highest, which is one; wide: from the crest to the foot
 */
const ranges = [
  { name: 'Kaskaden', height: .8, wide: 26, along: [[-405, -130], [-418, -60], [-425, 0], [-432, 60], [-425, 120]] },
  { name: 'Sierra Nevada', height: .85, wide: 24, along: [[-425, 120], [-432, 170], [-415, 222], [-392, 262]] },
  { name: 'Rocky Mountains', height: 1, wide: 40, along: [[-330, -190], [-300, -90], [-275, -10], [-250, 70], [-215, 130], [-195, 190], [-178, 250]] },
  { name: 'Wasatch', height: .6, wide: 18, along: [[-272, 70], [-280, 130], [-272, 185]] },
  { name: 'Mogollon', height: .5, wide: 18, along: [[-270, 270], [-232, 292], [-190, 290]] },
  { name: 'Big Bend', height: .5, wide: 18, along: [[-205, 330], [-178, 375], [-165, 420]] },
  { name: 'Sierra Madre', height: .75, wide: 32, along: [[-255, 395], [-225, 470], [-195, 560], [-170, 660]] },
  { name: 'Appalachen', height: .72, wide: 30, along: [[330, 40], [285, 95], [250, 150], [212, 215], [180, 268], [165, 305]] },
  { name: 'Weiße Berge', height: .5, wide: 20, along: [[372, 30], [405, -20], [432, -70]] },
  { name: 'Ozarks', height: .28, wide: 24, along: [[-5, 240], [35, 232], [60, 215]] },
  { name: 'Black Hills', height: .5, wide: 13, along: [[-128, 42], [-118, 55]] },
];

/**
 * Rivers from the source to the mouth.
 * @type {{ name: string, from: number, to: number, along: Place[] }[]}  from, to: how wide at the source and at the mouth
 */
const rivers = [
  { name: 'Mississippi', from: 2, to: 7.5, along: [[-18, -28], [12, 8], [48, 40], [72, 92], [52, 140], [58, 176], [78, 226], [84, 280], [108, 330], [112, 372], [138, 410]] },
  { name: 'Missouri', from: 2, to: 5, along: [[-238, 22], [-205, -22], [-140, -20], [-92, 18], [-70, 66], [-22, 100], [2, 150], [56, 166]] },
  { name: 'Ohio', from: 2.4, to: 5, along: [[262, 66], [236, 112], [192, 142], [150, 186], [112, 200], [78, 226]] },
  { name: 'Tennessee', from: 2, to: 4.5, along: [[205, 236], [180, 274], [140, 284], [122, 246], [112, 200]] },
  { name: 'Arkansas', from: 1.6, to: 4, along: [[-198, 172], [-150, 188], [-100, 204], [-52, 238], [8, 262], [50, 282], [88, 300]] },
  { name: 'Red River', from: 1.6, to: 3.6, along: [[-108, 292], [-48, 302], [10, 312], [62, 330], [108, 338]] },
  { name: 'Brazos', from: 1.6, to: 3.4, along: [[-118, 326], [-76, 352], [-40, 392], [6, 408], [30, 424]] },
  { name: 'Rio Grande', from: 1.6, to: 4, along: [[-186, 206], [-160, 250], [-166, 300], [-190, 340], [-160, 392], [-112, 422], [-78, 472], [-30, 492]] },
  { name: 'Colorado', from: 1.8, to: 4.4, along: [[-212, 146], [-246, 172], [-262, 214], [-300, 236], [-338, 252], [-342, 300], [-338, 352]] },
  { name: 'Columbia', from: 2.6, to: 6.5, along: [[-318, -110], [-350, -58], [-372, -18], [-350, 22], [-388, 44], [-440, 44], [-480, 30]] },
  { name: 'Snake', from: 1.8, to: 3.8, along: [[-246, 66], [-292, 78], [-330, 62], [-318, 24], [-350, 22]] },
  { name: 'Willamette', from: 1.4, to: 2.8, along: [[-462, 122], [-452, 86], [-440, 44]] },
  { name: 'Sacramento', from: 1.6, to: 3.6, along: [[-462, 178], [-452, 216], [-464, 246], [-496, 252]] },
  { name: 'Hudson', from: 1.8, to: 5, along: [[352, -8], [342, 36], [356, 76], [372, 122], [392, 146]] },
  { name: 'Potomac', from: 1.6, to: 4.4, along: [[262, 128], [292, 152], [318, 166], [352, 182]] },
  { name: 'Savannah', from: 1.4, to: 3.4, along: [[196, 268], [222, 302], [246, 330], [272, 352]] },
  { name: 'Sankt-Lorenz-Strom', from: 4, to: 14, along: [[326, 18], [352, -36], [392, -82], [432, -122], [480, -150]] },
  { name: 'Saskatchewan', from: 1.6, to: 3.6, along: [[-280, -120], [-200, -130], [-120, -112], [-58, -122]] },
  { name: 'Red River des Nordens', from: 1.4, to: 2.8, along: [[-52, 26], [-46, -28], [-54, -92]] },
];

/** Lakes, each from rounds that flow together. @type {{ name: string, rounds: [number, number, number, number][] }[]}  east, south, half the width, half the height */
const lakes = [
  { name: 'Oberer See', rounds: [[160, -36, 38, 15], [196, -28, 26, 15], [128, -26, 20, 10]] },
  { name: 'Michigansee', rounds: [[146, 22, 14, 24], [138, 48, 13, 20], [160, 6, 16, 9]] },
  { name: 'Huronsee', rounds: [[216, 8, 24, 24], [246, -10, 26, 15], [208, 32, 13, 16]] },
  { name: 'Eriesee', rounds: [[248, 58, 23, 9], [278, 46, 21, 9]] },
  { name: 'Ontariosee', rounds: [[312, 20, 25, 10], [334, 16, 17, 9]] },
  { name: 'Großer Salzsee', rounds: [[-316, 128, 9, 12], [-309, 138, 8, 8]] },
  { name: 'Yellowstonesee', rounds: [[-262, 92, 6, 7]] },
  { name: 'Fort Peck', rounds: [[-172, -20, 10, 3.6]] },
  { name: 'Oahe', rounds: [[-86, 30, 4.6, 12]] },
  { name: 'Lake Mead', rounds: [[-322, 246, 8, 4.4]] },
  { name: 'Kentucky Lake', rounds: [[124, 240, 4.4, 11]] },
  { name: 'Leech', rounds: [[-28, -36, 7, 5], [-6, -30, 5, 4], [22, -18, 5, 3.4], [-22, 14, 4.4, 3.4]] },
  { name: 'Moosehead', rounds: [[402, 14, 4, 7], [418, -4, 3.6, 5]] },
  { name: 'Okeechobee', rounds: [[252, 452, 8, 7]] },
  { name: 'Champlain', rounds: [[362, 22, 3.6, 11]] },
  { name: 'Winnipegsee', rounds: [[-52, -128, 11, 24], [-36, -108, 8, 12]] },
  { name: 'Nipigon', rounds: [[96, -92, 11, 12]] },
  { name: 'Nipissing', rounds: [[262, -66, 14, 7], [300, -104, 9, 12]] },
  { name: 'Athabasca', rounds: [[-190, -226, 26, 9]] },
];

/** Where the sea reaches into the land. @type {{ name: string, wide: number, along: Place[] }[]} */
const bays = [
  { name: 'Golf von Kalifornien', wide: 15, along: [[-338, 356], [-322, 402], [-300, 452], [-280, 510], [-262, 580], [-250, 700]] },
  { name: 'Puget-Sund', wide: 7, along: [[-452, -62], [-438, -28], [-440, -6]] },
  { name: 'Bucht von San Francisco', wide: 6, along: [[-510, 256], [-486, 254], [-478, 266]] },
  { name: 'Chesapeake', wide: 7, along: [[348, 200], [336, 176], [334, 150]] },
  { name: 'Hudson Bay', wide: 70, along: [[110, -330], [150, -260], [170, -210]] },
];

/** The places round it that are land of other countries, as row and place in it. @type {[number, number][]} */
const others = [
  ...[-1, -2, -3, -4].flatMap(row => Array.from({ length: 10 }, (_, i) => /** @type {[number, number]} */ ([row, i - 5]))),
  [0, 5], [4, -4], [5, -4], [5, -3], [5, -2], [6, -3], [6, -2], [6, -1], [7, -3], [7, -2],
];

/** The Great Lakes, likewise. @type {[number, number][]} */
const waters = [[0, 2], [0, 3]];

/** What the land of others is like. @param {{ x: number, y: number }} at  in fields @returns {Kind} */
function kindAbroad({ x, y }) {
  if (y > 0) return y > 5 && x > -2.6 ? 'forest' : 'desert';
  if (x < -4.6) return 'forest';
  if (x < -2.2) return 'mountains';
  return y > -1.5 && x < 0 ? 'plains' : 'forest';
}

/**
 * Where some of its fields really are, in degrees: its map is not drawn after real coasts, so that nothing else
 * says how it lies on that of the world.
 * @type {Record<string, import('./earth.js').Spot>}
 */
export const really = {
  washington: [-120.5, 47.4], idaho: [-114.5, 45.5], montana: [-109.5, 47], 'north-dakota': [-100.5, 47.5], minnesota: [-94.5, 46.3], wisconsin: [-89.8, 44.6], maine: [-69.2, 45.3],
  oregon: [-122.5, 44], 'new-york': [-75.5, 42.9], utah: [-111.7, 39.3], colorado: [-105.5, 39], kansas: [-98.3, 38.5], missouri: [-92.5, 38.4], illinois: [-89.2, 40], ohio: [-82.8, 40.3], virginia: [-78.5, 37.5],
  california: [-119.5, 36.5], arizona: [-111.7, 34.3], 'new-mexico': [-106, 34.4], tennessee: [-86.4, 35.8], louisiana: [-92, 31], georgia: [-83.4, 32.7], 'south-texas': [-98.3, 27.8], florida: [-81.5, 28.2],
};

/** How far a field reaches into its neighbours. */
const BLEND = 52;

/** @type {import('./relief.js').Ground} */
export const ground = {
  extent: extents[FIRST],
  places: [
    ...(fieldsOf.get(FIRST) ?? []).map(fieldById).map(({ x, y, terrain }) => ({ x, y, kind: terrain, isAbroad: false })),
    ...waters.map(([row, place]) => ({ ...placeOf(row, place), kind: /** @type {Kind} */ ('forest'), isAbroad: false })),
    ...others.map(([row, place]) => placeOf(row, place)).map(at => ({ ...at, kind: kindAbroad(at), isAbroad: true })),
  ].map(place => ({ ...place, x: place.x * FIELD, y: place.y * FIELD })),
  weigh: off => Math.exp(-off / BLEND ** 2),
  shore: null, abroad: null,
  bays, ranges, rivers, lakes, towns: townsOn(FIRST),
  grain: { sway: [[17, 7], [7, 2.4]], pond: [13, 6], aside: [62, 42], inland: 14, crest: [52, 60], height: [5, 37], snowFrom: 21, beach: [2, 1.6, 3.4] },
  warmth: (x, y) => smooth(y, 60, 300) * 5,
  dryness: x => smooth(-x, -40, 160),
  needles: (x, y) => smooth(-x, -60, 330) * .75 + smooth(-y, -90, 60) * .5,
  frost: () => 0,
};
