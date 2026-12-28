// Keeps tests/saved-ids.json: every name a save made so far can hold — the state's fields and the
// ids of supplies, machines, styles and the rest it files progress under. tests/saved-ids.test.js
// fails when one of them is gone from the game, because a save loads without complaint when a name
// it holds has been renamed or removed, and quietly loses what it held under it.
//
//   node tools/saved-ids.mjs            adds the names the game has gained; run by the commit hook
//   node tools/saved-ids.mjs --forget   also drops the names the game no longer has: run it once
//                                       saves are looked after for them (js/game/save.js)

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { createState } from '../js/game/state.js';
import { supplies } from '../js/data/supplies.js';
import { machines, RUNNING } from '../js/data/machines.js';
import { materials } from '../js/data/materials.js';
import { styleKinds } from '../js/data/styles.js';
import { fields as land, lineIds } from '../js/data/fields.js';
import { works } from '../js/data/works.js';
import { packages } from '../js/game/packages.js';
import { requisitions } from '../js/data/requisitions.js';
import { improvements } from '../js/data/improvements.js';
import { messages } from '../js/data/messages.js';
import { waitingCards } from '../js/game/cards.js';

export const RECORD = fileURLToPath(new URL('../tests/saved-ids.json', import.meta.url));

/** The names of each kind the game has now, as a save files progress under them. */
const groups = {
  supplies: () => supplies.map(supply => supply.id),
  machines: () => machines.map(machine => machine.id),
  // A machine's chosen mode is kept under the machine, so a mode is named by both.
  modes: () => machines.filter(machine => machine.output).flatMap(machine => (machine.modes ?? [RUNNING]).map(mode => `${machine.id}/${mode.id}`)),
  materials: () => materials.map(material => material.id),
  // A style is kept as each kind's chosen option, so an option is named by both.
  styles: () => styleKinds.flatMap(kind => [kind.id, ...kind.options.map(option => `${kind.id}/${option.id}`)]),
  packages: () => packages.map(p => p.id),
  // A requisition with stages is kept once for each stage bought, so each stage is a name too.
  requisitions: () => requisitions.flatMap(req => Array.from({ length: req.stages?.length ?? 1 }, (_, i) => `${req.id}/${i + 1}`)),
  messages: () => messages.map(message => message.id),
  cards: () => [...waitingCards],
  land: () => [...land.keys()],
  lines: () => [...lineIds],
  works: () => works.map(work => work.id),
  // An improvement is kept as how often it was bought, so each stage is a name too.
  improvements: () => improvements.flatMap(({ id, stages }) => (stages ? stages.map((_, i) => `${id}/${i + 1}`) : [id])),
};

/**
 * Which kinds of name each field of the state holds; empty for one that holds none. A field the
 * state gains has to be added here, or the test fails, so that nothing a save holds goes unwatched.
 * @type {Record<string, (keyof typeof groups)[]>}
 */
export const fields = {
  funds: [],
  supplies: ['supplies'],
  batchesBought: ['supplies'],
  pricePercent: [],
  ducksMade: [],
  styledMade: [],
  ducksSold: [],
  totalEarned: [],
  stockPlain: [],
  stockStyled: ['styles', 'packages'],
  bench: ['styles'],
  benchPackage: ['packages'],
  buyerProgress: [],
  waveSurcharge: [],
  progress: ['machines'],
  switchedOff: ['machines'],
  machineModes: ['machines', 'modes'],
  reorderOff: ['supplies'],
  owned: ['machines'],
  requisitions: ['requisitions'],
  patterns: ['styles'],
  packagesFound: ['packages'],
  materials: ['materials'],
  madeAt: ['materials'],
  lastWorn: ['styles', 'packages'],
  fieldsTaken: ['land'],
  townsOnNet: ['land'],
  townsRelying: ['land'],
  works: ['land', 'works'],
  cables: ['lines'],
  improved: ['improvements'],
  firedMessages: ['messages'],
  cardsShown: ['cards'],
  explainedAt: [],
  log: ['messages', 'machines', 'styles', 'packages', 'land', 'improvements'],
  time: [],
};

/** Every name a save of the game as it is now can hold, by kind. @returns {Record<string, string[]>} */
export function savedIds() {
  const kinds = new Set(Object.values(fields).flat());
  return {
    fields: Object.keys(createState()),
    ...Object.fromEntries(Object.keys(groups).filter(kind => kinds.has(kind)).map(kind => [kind, groups[kind]()])),
  };
}

/** @returns {Record<string, string[]>} */
export function readRecord() {
  return existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, 'utf8')) : {};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const forget = process.argv.includes('--forget');
  const now = savedIds();
  const record = forget ? {} : readRecord();
  const kinds = [...new Set([...Object.keys(record), ...Object.keys(now)])].sort();
  const next = Object.fromEntries(kinds.map(kind => [kind, [...new Set([...(record[kind] ?? []), ...(now[kind] ?? [])])].sort()]));
  writeFileSync(RECORD, `${JSON.stringify(next, null, 2)}\n`);
}
