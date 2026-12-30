// What the AI builds on the fields of its land: mines, pumps, power plants and data centres out in the
// cold. What stands in its factory is among the machines (see machines.js). All of it is built from
// materials, and gives every one of them back when it is torn down.

import { CONCRETE, ELECTRONICS, STEEL } from './materials.js';
import { COAL, OIL } from './supplies.js';
import { mineable } from './yields.js';

/** The picture of a site there is to build on: marked out, with nothing there yet. */
export const siteIcon = '<rect x="4" y="4" width="16" height="16" rx="2.5" stroke-dasharray="4.4 3.4" stroke-width="2.4"/>';

/** The picture of power. */
export const powerIcon = '<path d="M13.6 1.8 L5 13.6 H11 L9.4 22.2 L19 9.4 H12.6 Z" fill="#FFC93C"/>';

/**
 * Works on a field: one that digs brings up a raw supply, one that breaks up what humans built brings the
 * materials that is made of, one that gives power uses up a fuel for it (see
 * `heat`), or lives on nothing but what the field yields, and one that computes adds to the computing
 * power there is against resistance.
 * @typedef {object} Work
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {string} icon  drawn on the game's grid (see js/ui/icon.js)
 * @property {Record<string, number>} cost  the materials the first one takes, amounts by id (see building.js for the next)
 * @property {string} [digs]  the raw supply it brings up, by id
 * @property {string[]} [breaksInto]  the materials it gets out of what it breaks up, by id
 * @property {number} [rate]  how much of it per second, and of each of them
 * @property {number} [computes]  the computing power it has
 * @property {number} [takes]  the power it needs for any of these
 * @property {number} [gives]  the most power it makes
 * @property {string} [burns]  the raw supply it uses up for that, by id
 * @property {boolean} [isFitful]  it makes more of that than is needed at some hours and none at others, so that storing it gets more out of it
 * @property {string} [standsBy]  what a field has to yield for it to stand there, by id (see yields.js)
 * @property {string} [research]  the improvement that has to be found out before it can be built, by id
 * @property {number} stirs  how much resistance it wakes for each time the people on its field count (see
 *   resistance.js); below none for one that people are glad of
 */

/**
 * What gets a raw supply out of the ground, by how that is done: what its id begins with, and its name.
 * @type {Record<import('./yields.js').Digging['by'], { id: string, name: (raw: import('../lang.js').Localized) => import('../lang.js').Localized }>}
 */
const diggers = {
  pit: { id: 'mine', name: raw => ({ en: `Mine: ${raw.en}`, de: `Mine: ${raw.de}` }) },
  pump: { id: 'pump', name: raw => ({ en: `${raw.en} pump`, de: `${raw.de}pumpe` }) },
};

/** @type {Work[]} */
export const works = [
  ...mineable.map(({ id, name, icon, digging }) => ({
    id: `${diggers[digging.by].id}-${id}`,
    name: diggers[digging.by].name(name),
    icon,
    cost: { [STEEL]: 20, [CONCRETE]: 20 }, digs: id, rate: 1, takes: 2, stirs: 1, research: digging.research,
  })),
  {
    id: 'coal-plant', // saves know it by this
    name: { en: 'Combustion plant', de: 'Heizkraftwerk' },
    icon: `<path d="M3 21 L5 8 H10 L12 21 Z" fill="#EDE8DE"/><path d="M12 21 V13 H21.5 V21 Z" fill="#8FA6BC"/><path d="M4.6 5.5 Q6 3 8.5 4 Q10.5 2 12.5 4"/>
      <path d="M17.6 6.5 L14.6 11.2 H17 L16 15.5 L19.6 10 H17.2 Z" fill="#FFC93C" stroke-width="1.1"/>`,
    cost: { wire: 50, [STEEL]: 40, [CONCRETE]: 60 }, gives: 8, burns: COAL, stirs: 1,
  },
  {
    id: 'oil-plant',
    name: { en: 'Oil plant', de: 'Ölkraftwerk' },
    icon: `<path d="M16.5 21 V7 H20.5 V21 Z" fill="#D9583F"/><path d="M16.5 11 H20.5 M16.5 15.5 H20.5" stroke-width="1.2"/><path d="M15.4 4 Q17 1.8 19 3 Q20.6 1.6 22 3.2"/>
      <path d="M2.5 11 Q8.5 7.6 14.5 11 V21 H2.5 Z" fill="#5A5F6B"/><path d="M9.7 11.4 L6 15.9 H8.6 L7.4 19.9 L11.4 14.9 H8.8 Z" fill="#FFC93C" stroke-width="1.1"/>`,
    cost: { wire: 100, [STEEL]: 80, [CONCRETE]: 40 }, gives: 12, burns: OIL, stirs: 1, research: 'oil-power',
  },
  {
    id: 'solar-park',
    name: { en: 'Solar park', de: 'Solarpark' },
    icon: `<path d="M8 16.5 V21 M16 16.5 V21 M5.5 21 H18.5"/><path d="M5.5 5 H18.5 L22 17 H2 Z" fill="#4F7FD9"/>
      <path d="M12 5 V17 M8.6 5 L6.8 17 M15.4 5 L17.2 17 M4.4 8.8 H19.6 M3.2 12.8 H20.8" stroke="#D6E4FF" stroke-width="1.1"/><path d="M5.5 5 H18.5 L22 17 H2 Z"/>`,
    cost: { wire: 50, [STEEL]: 20, silicon: 60 }, gives: 5, isFitful: true, standsBy: 'sun', stirs: 0, research: 'renewables',
  },
  {
    id: 'wind-park',
    name: { en: 'Wind park', de: 'Windpark' },
    icon: `<path d="M11.2 10 H12.8 L13.8 21.5 H10.2 Z" fill="#EDE8DE"/><path d="M12 9 L10.6 1.8 Q13.6 2.6 12.9 8 Z M12 9 L19 11.2 Q17 13.8 12.6 10.6 Z M12 9 L6.4 13.8 Q4.8 10.8 10.4 8.6 Z" fill="#FFFFFF"/>
      <circle cx="12" cy="9.2" r="1.7" fill="#FFC93C"/>`,
    cost: { wire: 50, [STEEL]: 80, [CONCRETE]: 20 }, gives: 5, isFitful: true, standsBy: 'wind', stirs: 0, research: 'renewables',
  },
  {
    id: 'hydro-plant',
    name: { en: 'Hydroelectric plant', de: 'Wasserkraftwerk' },
    icon: `<path d="M2 6.5 H9 V21 H2 Z" fill="#5DB4EE"/><path d="M8 4 H12.5 L17 21 H8 Z" fill="#C3C8CF"/><path d="M14.5 21 Q16 17.6 18.2 19.2 Q20 17.2 22 19.4 V21 Z" fill="#5DB4EE"/>
      <path d="M19 5 L15.4 9.4 H18 L16.8 13.4 L20.8 8.4 H18.2 Z" fill="#FFC93C" stroke-width="1.1"/>`,
    cost: { wire: 50, [STEEL]: 20, [CONCRETE]: 150 }, gives: 5, standsBy: 'water', stirs: 0, research: 'renewables',
  },
  {
    // It stands by water to be cooled, as the one after it does.
    id: 'nuclear-plant',
    name: { en: 'Nuclear plant', de: 'Kernkraftwerk' },
    icon: `<path d="M2.5 21 Q6.8 14 5.2 7 H12.8 Q11.2 14 15.5 21 Z" fill="#EDE8DE"/><path d="M5 4 Q6.6 1.8 8.8 3 Q10.8 1.4 13 3.2"/>
      <path d="M12.8 21 V16 Q17.2 10 21.6 16 V21 Z" fill="#8FC93A"/><path d="M12.8 16.6 H21.6" stroke-width="1.2"/>`,
    cost: { wire: 200, [STEEL]: 200, [CONCRETE]: 400, [ELECTRONICS]: 50 }, gives: 24, burns: 'uranium', standsBy: 'water', stirs: 5, research: 'fission',
  },
  {
    id: 'fusion-plant',
    name: { en: 'Fusion plant', de: 'Fusionskraftwerk' },
    icon: `<path d="M4 15 V19 Q12 23.5 20 19 V15 Z" fill="#8FA6BC"/><ellipse cx="12" cy="13" rx="10" ry="6.2" fill="#C3C8CF"/><ellipse cx="12" cy="12.6" rx="5" ry="2.7" fill="#C9B6F2"/>
      <path d="M12 2 L13.4 7 L17.5 8.4 L13.4 9.8 L12 14 L10.6 9.8 L6.5 8.4 L10.6 7 Z" fill="#FFC93C" stroke-width="1.2"/>`,
    cost: { wire: 500, [STEEL]: 400, [CONCRETE]: 400, [ELECTRONICS]: 500 }, gives: 80, burns: 'lithium', standsBy: 'water', stirs: -5, research: 'fusion',
  },
  {
    id: 'ice-centre',
    name: { en: 'Data centre on the ice', de: 'Rechenzentrum im Eis' },
    icon: `<path d="M2.5 3 H17 V20 H2.5 Z" fill="#5A5F6B"/><path d="M4.8 5.4 H14.7 V8.6 H4.8 Z M4.8 10 H14.7 V13.2 H4.8 Z M4.8 14.6 H14.7 V17.8 H4.8 Z" fill="#D6ECF8" stroke-width="1.2"/>
      <path d="M6.6 7 H9.6 M6.6 11.6 H9.6 M6.6 16.2 H9.6" stroke-width="1.1"/><path d="M17 11.4 V22 M12.4 14 L21.6 19.4 M21.6 14 L12.4 19.4" stroke-width="4.2"/><path d="M17 11.4 V22 M12.4 14 L21.6 19.4 M21.6 14 L12.4 19.4" stroke="#A9DDF8" stroke-width="1.9"/>`,
    cost: { [STEEL]: 20, [CONCRETE]: 20, [ELECTRONICS]: 20 }, computes: 30, takes: 1, standsBy: 'cold', stirs: 0,
  },
  {
    // In place of two mines, and of the machines in the factory that what they dig would go through.
    id: 'breaking-yard',
    name: { en: 'Breaking yard', de: 'Abwrackwerft' },
    icon: `<path d="M3.6 10.5 V5.5 H8.4 V10.5 Z" fill="#EDE8DE"/><path d="M1.8 10.5 H13.5 L11.6 13.2 L13.8 15.4 L11.8 19.5 H4.4 Z" fill="#A8553C"/>
      <path d="M3.4 15 H13.4" stroke-width="1.2"/><path d="M19.5 21 V3 H10.5 M19.5 7 L15.5 3 M14.2 3 V7.6" /><path d="M12.6 7.6 H15.8 V10.6 H12.6 Z" fill="#8FA6BC"/>
      <path d="M15 21 L16.4 17.4 H22 L22.8 21 Z" fill="#B3B1AA"/><path d="M1.5 21.5 H22.8"/>`,
    cost: { [STEEL]: 40, [CONCRETE]: 40 }, breaksInto: [STEEL, CONCRETE], rate: 1, takes: 4, standsBy: 'ship-graveyard', stirs: 2,
  },
];

/** @param {string} id */
export function workById(id) {
  const work = works.find(w => w.id === id);
  if (!work) throw new Error(`Unknown work "${id}".`);
  return work;
}

/**
 * What carries works above others, on every storey but the ground: each of them stands on a frame of its own, and it takes raw
 * supplies besides what the works themselves are built from. How many storeys there can be is a stat, `storeys` in tuning.js.
 */
export const storeyFrame = { cost: { titanium: 20 } };

/**
 * For how many seconds a piece of a fuel keeps up one power. Whatever burns coal takes what there is no
 * other use for any more (every supply and material marked `fuel`) before it takes any of that, so more
 * heat in `leftover` puts off the day the plants need coal. Where there is more than enough power, the
 * fuel with more heat goes first.
 *
 * Whoever lives on fire alone is to run short of what it burns, and whoever lives on sun, wind and water alone is to
 * run short of power, so that it takes both. Less heat makes the first so, as more mines dig for the fires alone, and
 * less in `gives` of what burns nothing the second. With too little heat in coal the first small factory goes dark
 * as soon as the leftovers are burnt.
 * @type {Record<string, number>}
 */
export const heat = { leftover: 0.4, [COAL]: 10, [OIL]: 5, uranium: 24, lithium: 80 };

/**
 * The emergency generator, which stands beside the factory from the start. The power it makes at most is small, so that the AI soon needs plants of its own.
 */
export const generator = {
  /** @type {import('../lang.js').Localized} */
  name: { en: 'Emergency generator', de: 'Notstromgenerator' },
  icon: `<path d="M3 8.5 H21 V18.5 H3 Z" fill="#8FB08A"/><path d="M5.5 11 H11 M5.5 13.5 H11 M5.5 16 H11" stroke-width="1.2"/>
    <path d="M6 18.5 V21 M18 18.5 V21"/><path d="M7 8.5 V5 H10.5" />
    <path d="M17.2 9.8 L14.2 14 H16.4 L15.6 17.4 L19 12.8 H16.8 Z" fill="#FFC93C" stroke-width="1.1"/>`,
  gives: 4, burns: COAL,
};

/** How much more a field costs for each step up in how many people live there, as a share of what it does where hardly anybody does (see `landPrice` in sectors.js). */
export const crowdCosts = 0.5;

/**
 * How much more mines and pumps bring up for each step up in how many people live on their field, as a
 * share of what they do where hardly anybody does. It is what makes up for the resistance there.
 */
export const crowdDigs = 0.25;
