// The sectors the world is divided into, along coasts and borders. Each has a map of its own in hexagons,
// a net of its own for its power, and is within reach once a sector it borders on is the factory's as a
// whole, or with a cable on the sea bed one that lies across the sea from it (see js/game/reach.js).
// Those without any land here are on the map of the world already, and nothing can be done with them yet.

import { canada } from './lands/canada.js';
import { easternAsia } from './lands/eastern-asia.js';
import { latinAmerica } from './lands/latin-america.js';
import { russia } from './lands/russia.js';
import { usa } from './lands/usa.js';

/**
 * @typedef {object} Sector
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {string[]} borders  the ids of those it shares a border with
 * @property {string[]} [overseas]  the ids of those across the sea that a cable can be laid to
 * @property {import('./fields.js').Land} [land]
 */

/** The sector the AI begins in, and where its factory stands. */
export const FIRST = 'usa';

/** @type {Sector[]} */
export const sectors = [
  { id: FIRST, name: { en: 'USA', de: 'USA' }, borders: ['canada', 'latin-america'], overseas: ['russia'], land: usa },
  { id: 'canada', name: { en: 'Canada and Greenland', de: 'Kanada und Grönland' }, borders: [FIRST], overseas: ['europe'], land: canada },
  { id: 'latin-america', name: { en: 'Latin America', de: 'Lateinamerika' }, borders: [FIRST], overseas: ['africa', 'antarctica'], land: latinAmerica },
  { id: 'europe', name: { en: 'Europe', de: 'Europa' }, borders: ['russia', 'western-asia'], overseas: ['canada', 'africa'] },
  { id: 'russia', name: { en: 'Russia', de: 'Russland' }, borders: ['europe', 'western-asia', 'eastern-asia'], overseas: [FIRST], land: russia },
  { id: 'africa', name: { en: 'Africa', de: 'Afrika' }, borders: ['western-asia'], overseas: ['latin-america', 'europe'] },
  { id: 'western-asia', name: { en: 'Western Asia', de: 'Westasien' }, borders: ['europe', 'russia', 'africa', 'southern-asia', 'eastern-asia'] },
  { id: 'southern-asia', name: { en: 'Southern Asia', de: 'Südasien' }, borders: ['western-asia', 'eastern-asia', 'australia'] },
  { id: 'eastern-asia', name: { en: 'Eastern Asia', de: 'Ostasien' }, borders: ['russia', 'western-asia', 'southern-asia'], land: easternAsia },
  { id: 'australia', name: { en: 'Australia', de: 'Australien' }, borders: ['southern-asia'] },
  { id: 'antarctica', name: { en: 'Antarctica', de: 'Antarktis' }, borders: [], overseas: ['latin-america'] },
];

/** @param {string} id */
export function sectorById(id) {
  const sector = sectors.find(s => s.id === id);
  if (!sector) throw new Error(`Unknown sector "${id}".`);
  return sector;
}

/** The land of a sector that has any here. @param {string} id */
export function landOf(id) {
  const { land } = sectorById(id);
  if (!land) throw new Error(`There is no land in sector "${id}" yet.`);
  return land;
}
