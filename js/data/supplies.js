// Raw supplies: vinyl for the ducks themselves, and what paint is mixed from (see styles.js) and
// materials are made from (see materials.js). Each is listed once something takes it (see
// suppliesInUse). A new test starts with `start` of each; one press of its buy button adds
// `batchSize` for the price its `priceStat` holds. Some nobody sells: they are mined (see fields.js).
// Once nobody sells anything any more, the AI makes its vinyl itself, and it is listed with the
// materials (see materialsListed).

import { duckColour } from './icon-parts.js';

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
 * @property {string} icon       its picture beside its name (see js/ui/icon.js)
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
    icon: `<path d="M9 7.5 Q4.5 11 5 17.5 Q5.5 21 9 21 H15 Q18.5 21 19 17.5 Q19.5 11 15 7.5 Z" fill="#E9DFC7"/>
      <path d="M9 7.5 L7.5 4 H16.5 L15 7.5" fill="#E9DFC7"/><path d="M8.8 7.5 H15.2"/>
      <circle cx="10" cy="16.6" r="1.7" fill="${duckColour('yellow')}"/><circle cx="14" cy="16.6" r="1.7" fill="${duckColour('yellow')}"/>
      <circle cx="12" cy="13.4" r="1.7" fill="${duckColour('yellow')}"/>`,
  },
  {
    id: OIL, name: { en: 'Oil', de: 'Öl' }, start: 0,
    icon: `<path d="M12 3 Q18.5 11 18.5 15 A6.5 6.5 0 0 1 5.5 15 Q5.5 11 12 3 Z" fill="#2B2B33"/><path d="M8.5 15.2 Q8.7 18 11 18.8" stroke="#A9A9BD"/>`,
  },
  {
    id: 'raw-wool', name: { en: 'Raw wool', de: 'Rohwolle' }, start: 0, batchSize: 50, priceStat: 'rawWoolBatchPrice', orderFlag: 'autoSupplies', fuel: true,
    icon: `<path d="M6.5 18 Q3 18 3.3 14.5 Q3.7 11.2 7 11.8 Q7.5 7.5 11.5 7.5 Q15.2 7.5 16.2 10.8 Q20.7 10.5 20.7 14.4 Q20.7 18 17 18 Z" fill="#F6F1E4"/>
      <path d="M8.5 14.5 Q10 13 11.5 14.5 Q13 16 14.5 14.5" stroke="#B8AE96"/>`,
  },
  {
    id: 'paper', name: { en: 'Waste paper', de: 'Altpapier' }, start: 0, batchSize: 50, priceStat: 'paperBatchPrice', orderFlag: 'autoSupplies', fuel: true,
    icon: `<path d="M6 4.5 L17.5 3 L19.5 17.5 L8 19 Z" fill="#E4DFD3"/><path d="M4 6.5 H13.5 L17 10 V21 H4 Z" fill="#F7F5F0"/>
      <path d="M13.5 6.5 V10 H17 Z" fill="#E4DFD3"/><path d="M6.5 11 H11 M6.5 14 H14.5 M6.5 17 H13" stroke="#B9B4A8" stroke-width="1"/>`,
  },
  {
    id: 'sand', name: { en: 'Sand', de: 'Sand' }, start: 0, batchSize: 50, priceStat: 'sandBatchPrice', orderFlag: 'autoSupplies',
    icon: `<path d="M3 19.5 Q7 9 12 9 Q17 9 21 19.5 Z" fill="#E8C987"/>
      ${[[9, 15.5], [12, 12.5], [14.5, 16.2], [16.6, 14], [11.2, 17.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".7" fill="#B8924A" stroke="none"/>`).join('')}`,
  },
  {
    id: 'limestone', name: { en: 'Limestone', de: 'Kalk' }, start: 0, batchSize: 50, priceStat: 'limestoneBatchPrice', orderFlag: 'autoSupplies',
    icon: `<path d="M4 16.5 Q3.4 11.5 7.4 9.4 Q9 5.6 13.2 6.2 Q17.6 6 19.2 10.2 Q21.6 13.4 19.8 17 Q18 20 12 19.8 Q5.2 20 4 16.5 Z" fill="#E4E1D8"/>
      <path d="M9 10.5 L11 12.5 M15 9 L14 11.5 L16 13" stroke="#ABA699" stroke-width="1"/>
      ${[[8, 15], [13, 16.5], [16.5, 15.5], [11.2, 8.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".6" fill="#BDB8AC" stroke="none"/>`).join('')}`,
  },
  {
    id: 'copper', name: { en: 'Copper', de: 'Kupfer' }, start: 0, batchSize: 50, priceStat: 'copperBatchPrice', orderFlag: 'autoSupplies',
    icon: `<path d="M3 18.5 L5.5 12.5 H18.5 L21 18.5 Z" fill="#C8733F"/><path d="M5.5 12.5 L7.5 8 H16.5 L18.5 12.5 Z" fill="#E8955E"/>
      <path d="M9.5 10.2 H13.5" stroke="#F7C9A6"/>`,
  },
  {
    id: SCRAP, name: { en: 'Scrap metal', de: 'Altmetall' }, start: 0, batchSize: 50, priceStat: 'metalBatchPrice', orderFlag: 'autoSupplies',
    icon: `<path d="M3.5 9.5 L10.5 5 L13 8 L6 12.5 Z" fill="#9AA1AB"/>
      <path d="M19.5 15 L16.75 19.76 H11.25 L8.5 15 L11.25 10.24 H16.75 Z" fill="#C3C8CF"/><circle cx="14" cy="15" r="2.1" fill="#6B717B"/>`,
  },
  {
    id: 'iron-ore', name: { en: 'Iron ore', de: 'Eisenerz' }, start: 0,
    icon: `<path d="M3.5 17 L6 9.5 L12 6 L18.5 8.5 L21 15.5 L16 19.5 H7 Z" fill="#A4553A"/><path d="M6 9.5 L11.5 12.5 L18.5 8.5 M11.5 12.5 L11 19.5" stroke-width="1"/>
      <circle cx="15.5" cy="14.5" r="1.3" fill="#E3A184" stroke="none"/><circle cx="8" cy="14.5" r="1" fill="#E3A184" stroke="none"/>`,
  },
  {
    id: COAL, name: { en: 'Coal', de: 'Kohle' }, start: 0,
    icon: `<path d="M3.5 16.5 L5.5 10 L11 6.5 L17.5 7.5 L20.5 13 L18 18.5 L9 19.5 Z" fill="#3A3D46"/>
      <path d="M8 11.5 L11.5 9 L15 10.5 M13 15.5 L16.5 14" stroke="#9CA2B0" stroke-width="1.2"/>`,
  },
  {
    id: 'uranium', name: { en: 'Uranium', de: 'Uran' }, start: 0,
    icon: `<path d="M3.5 16 L6 8.5 L12.5 5 L19 9 L20.5 16 L14 20 L7 19.5 Z" fill="#8FC93A"/>
      <path d="M6 8.5 L12 12 L19 9 M12 12 L12.5 19.8" stroke-width="1"/><circle cx="8.6" cy="14.3" r="1.4" fill="#E3F7A8" stroke="none"/>`,
  },
  {
    id: 'lithium', name: { en: 'Lithium', de: 'Lithium' }, start: 0,
    icon: `<path d="M8 20 L5.5 13 L8.5 5.5 L11.5 12 L11 20 Z" fill="#C9B6F2"/><path d="M11 20 L11.5 12 L15 3.5 L18.5 11.5 L16 20 Z" fill="#E4D9FB"/><path d="M15 3.5 L14.5 20" stroke-width="1"/>`,
  },
  {
    // Cubes grown into one another, as its ore is found, in the blue that paint was made of from it.
    id: 'cobalt', name: { en: 'Cobalt', de: 'Kobalt' }, start: 0,
    icon: `<path d="M10 6.5 L15.5 3.5 L21 6.5 V13 L15.5 16 L10 13 Z" fill="#2A4FB8"/><path d="M10 6.5 L15.5 3.5 L21 6.5 L15.5 9.5 Z" fill="#6E95F2"/><path d="M15.5 9.5 V16" stroke-width="1.1"/>
      <path d="M3 13 L8.2 10.2 L13.4 13 V18.6 L8.2 21.4 L3 18.6 Z" fill="#3A66DB"/><path d="M3 13 L8.2 10.2 L13.4 13 L8.2 15.8 Z" fill="#9DB9FA"/><path d="M8.2 15.8 V21.4" stroke-width="1.1"/>`,
  },
  {
    id: 'diamonds', name: { en: 'Diamonds', de: 'Diamanten' }, start: 0,
    icon: `<path d="M7 4.5 H17 L21.5 10 L12 21 L2.5 10 Z" fill="#BFE9F7"/><path d="M8.6 10 L12 4.5 L15.4 10 L12 21 Z" fill="#EAF9FE" stroke="none"/>
      <path d="M2.5 10 H21.5 M8.6 10 L12 4.5 L15.4 10 M8.6 10 L12 21 L15.4 10" stroke-width="1"/><path d="M7 4.5 H17 L21.5 10 L12 21 L2.5 10 Z"/>`,
  },
  {
    // A round bar, blue and violet where it was cut, as only this metal is from the heat.
    id: 'titanium', name: { en: 'Titanium', de: 'Titan' }, start: 0,
    icon: `<path d="M7.5 7.5 L18 3.5 A5.2 5.2 0 0 1 21 13 L10.5 19.5 Z" fill="#B9C1CE"/><path d="M12 7.4 L18.6 5" stroke="#EEF2F7" stroke-width="1.6"/>
      <circle cx="8.6" cy="14" r="6.3" fill="#8C7BE0"/><circle cx="8.6" cy="14" r="3.8" fill="#6FB7E8" stroke="none"/><circle cx="8.6" cy="14" r="1.7" fill="#F2D9A0" stroke="none"/>`,
  },
  {
    id: 'rare-earths', name: { en: 'Rare earths', de: 'Seltene Erden' }, start: 0,
    icon: `<path d="M6.5 13 Q12 -1.5 17.5 13 Z" fill="#A9DDF8"/><path d="M1.5 20 Q7 4.5 12.5 20 Z" fill="#B79BE8"/><path d="M11.5 20 Q17 4.5 22.5 20 Z" fill="#F2A6C2"/>
      ${[[12, 9], [6.4, 15.6], [8.2, 17.8], [16, 16], [18.4, 17.8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".8" fill="#FFFFFF" stroke="none"/>`).join('')}`,
  },
];
