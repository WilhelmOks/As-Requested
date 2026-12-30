// Raw supplies: vinyl for the ducks themselves, and what paint is mixed from (see styles.js) and
// materials are made from (see materials.js). Each is listed once something takes it (see
// suppliesInUse). A new test starts with `start` of each; one press of its buy button adds
// `batchSize` for the price its `priceStat` holds. Some nobody sells: they are mined (see fields.js).
// Once nobody sells anything any more, the AI makes its vinyl itself, and it is listed with the
// materials (see materialsListed).

import { pictured } from './icons.js';

/**
 * @typedef {object} Supply
 * @property {string} id         key of its amount in the state's `supplies`
 * @property {import('../lang.js').Localized} name
 * @property {import('../lang.js').Localized} [empty]  the ship button's label when a duck needs more than there is, for one that has its own
 * @property {number} start
 * @property {number} [batchSize]  how many one purchase buys; none for one nobody sells
 * @property {string} [priceStat]  the stat holding the price of one batch; none for one nobody sells
 * @property {string} [orderFlag]  the requisition flag of the standing order that reorders it; none for one nobody sells
 * @property {import('./materials.js').Recipe} [made]  what the AI makes it from on its own land, for one that it does
 * @property {boolean} [fuel]  whether the AI has no use for it on its own land but to burn it
 * @property {string} icon       its picture beside its name (see icons.js)
 */

/** What every duck is moulded from. */
export const VINYL = 'vinyl';
/** What the AI makes vinyl from, and has to find first. */
export const OIL = 'oil';
/** What is burnt for power once there is nothing left over to burn (see works.js). */
export const COAL = 'coal';
/** What there is steel in already, for whoever has no more use for it as it is. */
export const SCRAP = 'metal';

/** @type {Supply[]} */
export const supplies = [
  {
    id: VINYL,
    name: { en: 'Vinyl', de: 'Vinyl' },
    empty: { en: 'Out of vinyl', de: 'Kein Vinyl mehr' },
    start: 30,
    batchSize: 50,
    priceStat: 'vinylBatchPrice',
    orderFlag: 'autoVinyl',
    made: { uses: { [OIL]: 1 }, makes: 1 },
    icon: pictured(VINYL),
  },
  {
    id: OIL, name: { en: 'Oil', de: 'Öl' }, start: 0,
    icon: pictured(OIL),
  },
  {
    id: 'raw-wool', name: { en: 'Raw wool', de: 'Rohwolle' }, start: 0, batchSize: 50, priceStat: 'rawWoolBatchPrice', orderFlag: 'autoSupplies', fuel: true,
    icon: pictured('raw-wool'),
  },
  {
    id: 'paper', name: { en: 'Waste paper', de: 'Altpapier' }, start: 0, batchSize: 50, priceStat: 'paperBatchPrice', orderFlag: 'autoSupplies', fuel: true,
    icon: pictured('paper'),
  },
  {
    id: 'sand', name: { en: 'Sand', de: 'Sand' }, start: 0, batchSize: 50, priceStat: 'sandBatchPrice', orderFlag: 'autoSupplies',
    icon: pictured('sand'),
  },
  {
    id: 'limestone', name: { en: 'Limestone', de: 'Kalk' }, start: 0, batchSize: 50, priceStat: 'limestoneBatchPrice', orderFlag: 'autoSupplies',
    icon: pictured('limestone'),
  },
  {
    id: 'copper', name: { en: 'Copper', de: 'Kupfer' }, start: 0, batchSize: 50, priceStat: 'copperBatchPrice', orderFlag: 'autoSupplies',
    icon: pictured('copper'),
  },
  {
    id: SCRAP, name: { en: 'Scrap metal', de: 'Altmetall' }, start: 0, batchSize: 50, priceStat: 'metalBatchPrice', orderFlag: 'autoSupplies',
    icon: pictured(SCRAP),
  },
  {
    id: 'iron-ore', name: { en: 'Iron ore', de: 'Eisenerz' }, start: 0,
    icon: pictured('iron-ore'),
  },
  {
    id: COAL, name: { en: 'Coal', de: 'Kohle' }, start: 0,
    icon: pictured(COAL),
  },
  {
    id: 'uranium', name: { en: 'Uranium', de: 'Uran' }, start: 0,
    icon: pictured('uranium'),
  },
  {
    id: 'lithium', name: { en: 'Lithium', de: 'Lithium' }, start: 0,
    icon: pictured('lithium'),
  },
  {
    // Cubes grown into one another, as its ore is found, in the blue that paint was made of from it.
    id: 'cobalt', name: { en: 'Cobalt', de: 'Kobalt' }, start: 0,
    icon: pictured('cobalt'),
  },
  {
    id: 'diamonds', name: { en: 'Diamonds', de: 'Diamanten' }, start: 0,
    icon: pictured('diamonds'),
  },
  {
    // A round bar, blue and violet where it was cut, as only this metal is from the heat.
    id: 'titanium', name: { en: 'Titanium', de: 'Titan' }, start: 0,
    icon: pictured('titanium'),
  },
  {
    id: 'rare-earths', name: { en: 'Rare earths', de: 'Seltene Erden' }, start: 0,
    icon: pictured('rare-earths'),
  },
];
