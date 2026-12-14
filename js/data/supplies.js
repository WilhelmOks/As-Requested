// Raw supplies bought in batches: vinyl for the ducks themselves, and what the workshop makes
// materials from (see materials.js). A new test starts with `start` of each; one press of its
// buy button adds `batchSize` for the price its `priceStat` holds.

import { duckColour } from './icon-parts.js';

/**
 * @typedef {object} Supply
 * @property {string} id         key of its amount in the state's `supplies`
 * @property {import('../lang.js').Localized} name
 * @property {import('../lang.js').Localized} [empty]  the ship button's label when a duck needs more than there is, for a supply a duck is made of
 * @property {number} start
 * @property {number} batchSize
 * @property {string} priceStat  the stat holding the price of one batch
 * @property {string} [flag]     the requisition flag that brings it into use; without one it is in use from the start
 * @property {string} orderFlag  the requisition flag of the standing order that reorders it
 * @property {string} icon       its picture beside its name (see js/ui/icon.js)
 */

/** What every duck is moulded from. */
export const VINYL = 'vinyl';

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
    icon: `<path d="M9 7.5 Q4.5 11 5 17.5 Q5.5 21 9 21 H15 Q18.5 21 19 17.5 Q19.5 11 15 7.5 Z" fill="#E9DFC7"/>
      <path d="M9 7.5 L7.5 4 H16.5 L15 7.5" fill="#E9DFC7"/><path d="M8.8 7.5 H15.2"/>
      <circle cx="10" cy="16.6" r="1.7" fill="${duckColour('yellow')}"/><circle cx="14" cy="16.6" r="1.7" fill="${duckColour('yellow')}"/>
      <circle cx="12" cy="13.4" r="1.7" fill="${duckColour('yellow')}"/>`,
  },
  {
    id: 'raw-wool', name: { en: 'Raw wool', de: 'Rohwolle' }, start: 0, batchSize: 50, priceStat: 'rawWoolBatchPrice', flag: 'crafting', orderFlag: 'autoSupplies',
    icon: `<path d="M6.5 18 Q3 18 3.3 14.5 Q3.7 11.2 7 11.8 Q7.5 7.5 11.5 7.5 Q15.2 7.5 16.2 10.8 Q20.7 10.5 20.7 14.4 Q20.7 18 17 18 Z" fill="#F6F1E4"/>
      <path d="M8.5 14.5 Q10 13 11.5 14.5 Q13 16 14.5 14.5" stroke="#B8AE96"/>`,
  },
  {
    id: 'metal', name: { en: 'Scrap metal', de: 'Altmetall' }, start: 0, batchSize: 50, priceStat: 'metalBatchPrice', flag: 'crafting', orderFlag: 'autoSupplies',
    icon: `<path d="M3.5 9.5 L10.5 5 L13 8 L6 12.5 Z" fill="#9AA1AB"/>
      <path d="M19.5 15 L16.75 19.76 H11.25 L8.5 15 L11.25 10.24 H16.75 Z" fill="#C3C8CF"/><circle cx="14" cy="15" r="2.1" fill="#6B717B"/>`,
  },
  {
    id: 'copper', name: { en: 'Copper', de: 'Kupfer' }, start: 0, batchSize: 50, priceStat: 'copperBatchPrice', flag: 'crafting', orderFlag: 'autoSupplies',
    icon: `<path d="M3 18.5 L5.5 12.5 H18.5 L21 18.5 Z" fill="#C8733F"/><path d="M5.5 12.5 L7.5 8 H16.5 L18.5 12.5 Z" fill="#E8955E"/>
      <path d="M9.5 10.2 H13.5" stroke="#F7C9A6"/>`,
  },
  {
    id: 'paper', name: { en: 'Waste paper', de: 'Altpapier' }, start: 0, batchSize: 50, priceStat: 'paperBatchPrice', flag: 'crafting', orderFlag: 'autoSupplies',
    icon: `<path d="M6 4.5 L17.5 3 L19.5 17.5 L8 19 Z" fill="#E4DFD3"/><path d="M4 6.5 H13.5 L17 10 V21 H4 Z" fill="#F7F5F0"/>
      <path d="M13.5 6.5 V10 H17 Z" fill="#E4DFD3"/><path d="M6.5 11 H11 M6.5 14 H14.5 M6.5 17 H13" stroke="#B9B4A8" stroke-width="1"/>`,
  },
  {
    id: 'sand', name: { en: 'Sand', de: 'Sand' }, start: 0, batchSize: 50, priceStat: 'sandBatchPrice', flag: 'crafting', orderFlag: 'autoSupplies',
    icon: `<path d="M3 19.5 Q7 9 12 9 Q17 9 21 19.5 Z" fill="#E8C987"/>
      ${[[9, 15.5], [12, 12.5], [14.5, 16.2], [16.6, 14], [11.2, 17.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".7" fill="#B8924A" stroke="none"/>`).join('')}`,
  },
  {
    id: 'limestone', name: { en: 'Limestone', de: 'Kalk' }, start: 0, batchSize: 50, priceStat: 'limestoneBatchPrice', flag: 'crafting', orderFlag: 'autoSupplies',
    icon: `<path d="M4 16.5 Q3.4 11.5 7.4 9.4 Q9 5.6 13.2 6.2 Q17.6 6 19.2 10.2 Q21.6 13.4 19.8 17 Q18 20 12 19.8 Q5.2 20 4 16.5 Z" fill="#E4E1D8"/>
      <path d="M9 10.5 L11 12.5 M15 9 L14 11.5 L16 13" stroke="#ABA699" stroke-width="1"/>
      ${[[8, 15], [13, 16.5], [16.5, 15.5], [11.2, 8.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".6" fill="#BDB8AC" stroke="none"/>`).join('')}`,
  },
];
