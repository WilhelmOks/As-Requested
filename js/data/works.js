// What the AI builds on the fields of its land: mines, pumps, power plants and data
// centres. What stands in its factory is among the machines (see machines.js). All of it is built from
// materials, and gives every one of them back when it is torn down.

import { pictured } from './icons.js';
import { CONCRETE, ELECTRONICS, STEEL } from './materials.js';
import { COAL, OIL } from './supplies.js';
import { mineable } from './yields.js';

/** The picture of a site there is to build on: marked out, with nothing there yet. */
export const siteIcon = '<rect x="4" y="4" width="16" height="16" rx="2.5" stroke-dasharray="4.4 3.4" stroke-width="2.4"/>';

/** The picture of power. */
export const powerIcon = pictured('power');

/**
 * Works on a field: one that digs brings up a raw supply, one that breaks up what humans built brings the
 * materials that is made of, one that gives power uses up a fuel for it (see
 * `heat`), or lives on nothing but what the field yields, and one that computes adds to the computing
 * power there is against resistance.
 * @typedef {object} Work
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {string} icon  its picture beside its name (see icons.js)
 * @property {Record<string, number>} cost  the materials the first one takes, amounts by id (see building.js for the next)
 * @property {import('../game/dearer.js').Dearer} [dearer]  how much more the next one takes for each there is, where that is not as for all others (see `dearer` in tuning.js)
 * @property {string} [digs]  the raw supply it brings up, by id
 * @property {string[]} [breaksInto]  the materials it gets out of what it breaks up, by id
 * @property {number} [rate]  how much of it per second, and of each of them
 * @property {number} [ratePerField]  the same in place of `rate`, for every field the AI has, as what it breaks up comes from all of them
 * @property {number} [computes]  the computing power it has
 * @property {number} [takes]  the power it needs for any of these
 * @property {number} [gives]  the most power it makes
 * @property {string} [burns]  the raw supply it uses up for that, by id
 * @property {boolean} [isFitful]  it makes more of that than is needed at some hours and none at others, so that storing it gets more out of it
 * @property {string} [standsBy]  what a field has to yield for it to stand there, by id (see yields.js)
 * @property {number} [sites]  how many sites of a field each of them takes up, where that is more than one
 * @property {string} [research]  the improvement that has to be found out before it can be built, by id
 * @property {import('./counts.js').Needs} [needs]  what has to be reached before it can be built
 * @property {string} [inPlaceOf]  the works it is built in place of where it can stand, by id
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
    icon: pictured('coal-plant'),
    cost: { wire: 200, [STEEL]: 40, [CONCRETE]: 60 }, gives: 7, burns: COAL, stirs: 1,
  },
  {
    id: 'oil-plant',
    name: { en: 'Oil plant', de: 'Ölkraftwerk' },
    icon: pictured('oil-plant'),
    cost: { wire: 400, [STEEL]: 80, [CONCRETE]: 40 }, gives: 9.5, burns: OIL, stirs: 1, research: 'oil-power',
  },
  {
    id: 'solar-park',
    name: { en: 'Solar park', de: 'Solarpark' },
    icon: pictured('solar-park'),
    cost: { wire: 200, [STEEL]: 20, silicon: 60 }, gives: 3.5, isFitful: true, standsBy: 'sun', sites: 2, stirs: 0, research: 'renewables',
  },
  {
    id: 'wind-park',
    name: { en: 'Wind park', de: 'Windpark' },
    icon: pictured('wind-park'),
    cost: { wire: 200, [STEEL]: 80, [CONCRETE]: 20 }, gives: 3.5, isFitful: true, standsBy: 'wind', sites: 2, stirs: 0, research: 'renewables',
  },
  {
    id: 'hydro-plant',
    name: { en: 'Hydroelectric plant', de: 'Wasserkraftwerk' },
    icon: pictured('hydro-plant'),
    cost: { wire: 200, [STEEL]: 20, [CONCRETE]: 150 }, gives: 3.5, standsBy: 'water', sites: 2, stirs: 0, research: 'renewables',
  },
  {
    // It stands by water to be cooled, as the one after it does.
    id: 'nuclear-plant',
    name: { en: 'Nuclear plant', de: 'Kernkraftwerk' },
    icon: pictured('nuclear-plant'),
    cost: { wire: 800, [STEEL]: 200, [CONCRETE]: 400, [ELECTRONICS]: 50 }, gives: 19, burns: 'uranium', standsBy: 'water', stirs: 5, research: 'fission',
  },
  {
    id: 'fusion-plant',
    name: { en: 'Fusion plant', de: 'Fusionskraftwerk' },
    icon: pictured('fusion-plant'),
    cost: { wire: 2000, [STEEL]: 400, [CONCRETE]: 400, [ELECTRONICS]: 500 }, gives: 58, burns: 'lithium', standsBy: 'water', stirs: -5, research: 'fusion',
  },
  {
    id: 'data-centre',
    name: { en: 'Data centre', de: 'Rechenzentrum' },
    icon: pictured('data-centre'),
    cost: { [STEEL]: 20, [CONCRETE]: 20, [ELECTRONICS]: 20 }, computes: 10, takes: 2, stirs: 0, needs: { count: 'electronics-made' },
  },
  {
    id: 'ice-centre',
    name: { en: 'Data centre on the ice', de: 'Rechenzentrum im Eis' },
    icon: pictured('ice-centre'),
    cost: { [STEEL]: 20, [CONCRETE]: 20, [ELECTRONICS]: 20 }, computes: 30, takes: 1, standsBy: 'cold', inPlaceOf: 'data-centre', stirs: 0,
  },
  {
    // In place of two mines, and of the machines in the factory that what they dig would go through. The first few are to
    // help out whoever comes here early and is short of both materials. With every field each of them gives more, so that
    // they still count when there are many, and that is what they then cost too. Nobody puts up resistance for scrap: if they
    // did, everything else would slow down by much of what the yards bring.
    id: 'breaking-yard',
    name: { en: 'Breaking yard', de: 'Abwrackwerft' },
    icon: pictured('breaking-yard'),
    cost: { [STEEL]: 200, [CONCRETE]: 200 }, dearer: { growth: 1.5 }, breaksInto: [STEEL, CONCRETE], ratePerField: 0.08, takes: 4, standsBy: 'shipwrecks', stirs: 0,
  },
];

/** @param {string} id */
export function workById(id) {
  const work = works.find(w => w.id === id);
  if (!work) throw new Error(`Unknown work "${id}".`);
  return work;
}

/** The plants that live on nothing but what their field yields, by the id of that. */
export const plantLivingOn = new Map(works.flatMap(work => (work.gives && !work.burns && work.standsBy ? [[work.standsBy, work]] : [])));

/** The data centres that need something of their field, by the id of that. */
export const centreLivingOn = new Map(works.flatMap(work => (work.computes && work.standsBy ? [[work.standsBy, work]] : [])));

/** How many sites of a field one of some works takes up. @param {Work} work */
export const sitesFor = ({ sites = 1 }) => sites;

/**
 * For how many seconds a piece of a fuel keeps up one power. Whatever burns coal takes what there is no
 * other use for any more (every supply and material marked `fuel`) before it takes any of that, so more
 * heat in `leftover` puts off the day the plants need coal. That day is to come while the first sector is still being
 * taken over, or nobody there ever learns what fire takes. Where there is more than enough power, the fuel with more
 * heat goes first.
 *
 * Whoever lives on fire alone is to run short of what it burns, and whoever lives on sun, wind and water alone is to
 * run short of power, so that it takes both. Less heat makes the first so, as more mines dig for the fires alone, and
 * more in `sites` of what burns nothing the second, as the mines need some too. Where fuel is what is short, a plant that
 * `gives` more helps nobody unless there is as much more heat in what it burns. Too little heat in a fuel, and what
 * digs it up no longer makes up for its own power while resistance slows it.
 * @type {Record<string, number>}
 */
export const heat = { leftover: 0.23, [COAL]: 4.7, [OIL]: 3.5, uranium: 12, lithium: 93 };

/**
 * The emergency generator, which stands beside the factory from the start. The power it makes at most is small, so that the AI soon needs plants of its own.
 */
export const generator = {
  /** @type {import('../lang.js').Localized} */
  name: { en: 'Emergency generator', de: 'Notstromgenerator' },
  icon: pictured('generator'),
  gives: 5, burns: COAL,
};

/** How much more a field costs for each step up in how many people live there, as a share of what it does where hardly anybody does (see `landPrice` in sectors.js). */
export const crowdCosts = 0.5;

/**
 * How much more mines and pumps bring up for each step up in how many people live on their field, as a
 * share of what they do where hardly anybody does. It is what makes up for the resistance there.
 */
export const crowdDigs = 0.25;
