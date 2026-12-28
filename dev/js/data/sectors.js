// The sectors the world is divided into, along coasts and borders. Each has a map of its own in hexagons
// and a net of its own for its power. Once the first is the factory's as a whole, the player is free to
// choose which to go on with (see js/game/reach.js). Those without any land here are on the map of the
// world already, and nothing can be done with them yet.

import { africa } from './lands/africa.js';
import { australia } from './lands/australia.js';
import { canada } from './lands/canada.js';
import { easternAsia } from './lands/eastern-asia.js';
import { europe } from './lands/europe.js';
import { latinAmerica } from './lands/latin-america.js';
import { russia } from './lands/russia.js';
import { southernAsia } from './lands/southern-asia.js';
import { usa } from './lands/usa.js';
import { CONCRETE, ELECTRONICS, STEEL } from './materials.js';

/**
 * @typedef {object} Sector
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {import('../lang.js').Localized} [brings]  what is to be had there and nowhere else, for whoever has to choose
 * @property {boolean} [isByLand]  whether its line to the factory gets there without crossing the sea
 * @property {import('./fields.js').Land} [land]
 */

/** The sector the AI begins in, and where its factory stands. */
export const FIRST = 'usa';

/** @type {Sector[]} */
export const sectors = [
  { id: FIRST, name: { en: 'USA', de: 'USA' }, land: usa },
  {
    id: 'canada', name: { en: 'Canada and Greenland', de: 'Kanada und Grönland' }, isByLand: true, land: canada,
    brings: { en: 'Cold: data centres have many times the computing power there.', de: 'Kälte: Rechenzentren leisten dort ein Vielfaches.' },
  },
  {
    id: 'latin-america', name: { en: 'Latin America', de: 'Lateinamerika' }, isByLand: true, land: latinAmerica,
    brings: { en: 'Lithium: what nuclear fusion runs on.', de: 'Lithium: der Brennstoff für die Kernfusion.' },
  },
  {
    id: 'europe', name: { en: 'Europe', de: 'Europa' }, land: europe,
    brings: { en: 'Special machines: far more electronics from the same supplies.', de: 'Spezialmaschinen: viel mehr Elektronik aus denselben Rohstoffen.' },
  },
  {
    id: 'russia', name: { en: 'Russia', de: 'Russland' }, land: russia,
    brings: { en: 'Diamonds: with them all mines bring up many times as much.', de: 'Diamanten: Damit fördern alle Minen ein Vielfaches.' },
  },
  {
    id: 'africa', name: { en: 'Africa', de: 'Afrika' }, land: africa,
    brings: { en: 'Cobalt: with batteries, construction machines fill whole fields at once, and sun and wind give far more power.', de: 'Kobalt: Mit Akkus füllen Baumaschinen ganze Felder auf einmal, und Sonne und Wind bringen viel mehr Strom.' },
  },
  { id: 'western-asia', name: { en: 'Western Asia', de: 'Westasien' } },
  {
    id: 'southern-asia', name: { en: 'Southern Asia', de: 'Südasien' }, land: southernAsia,
    brings: { en: 'Ship graveyards: ships and houses become steel and concrete, without a mine or a steelworks.', de: 'Schiffsfriedhöfe: Schiffe und Häuser werden zu Stahl und Beton, ohne Mine und Stahlwerk.' },
  },
  {
    id: 'eastern-asia', name: { en: 'Eastern Asia', de: 'Ostasien' }, land: easternAsia,
    brings: { en: 'Rare earths: with them everything needs far less power.', de: 'Seltene Erden: Damit braucht alles viel weniger Strom.' },
  },
  {
    id: 'australia', name: { en: 'Australia', de: 'Australien' }, land: australia,
    brings: { en: 'Titanium: with it more and more works fit on every field, one above the other.', de: 'Titan: Damit passen auf jedes Feld immer mehr Anlagen übereinander.' },
  },
  { id: 'antarctica', name: { en: 'Antarctica', de: 'Antarktis' } },
];
for (const { id, land, brings } of sectors) if (land && id !== FIRST && !brings) throw new Error(`Nobody could tell what sector "${id}" is good for.`);

/**
 * What land beyond the first sector costs. The way into a sector is an investment to save up for, and
 * the same for all of them, so that where to go next is a free choice. Each sector begun makes the next
 * one dearer, for the last to be built up first.
 */
export const beyond = {
  /** What the field the first of them begins with costs, materials by id. @type {Record<string, number>} */
  entry: { [STEEL]: 100000, [CONCRETE]: 100000, [ELECTRONICS]: 10000 },
  /** How many times as much all of it costs in each sector as in the one begun before. */
  growth: 3,
  /** What a field beside that one costs of steel and as much again of concrete where hardly anybody lives, as a share of the steel for the way in. */
  field: .1,
  /** How many times more every step from there. */
  farther: 1.15,
};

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
