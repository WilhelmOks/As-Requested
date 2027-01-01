// Progress in the browser's storage. The storage is passed in, so tests can hand over a stand-in.

import { createState } from './state.js';
import { isPlain, plainStyle } from './style.js';
import { messages } from '../data/messages.js';
import { styleKinds } from '../data/styles.js';
import { materials } from '../data/materials.js';
import { fields, HOME } from '../data/fields.js';
import { improvements } from '../data/improvements.js';
import { LAND } from '../data/requisitions.js';
import { workById } from '../data/works.js';
import { razeWork } from './actions.js';
import { packages } from './packages.js';
import { putOnShelf } from './shelf.js';
import { addLog } from './log.js';
import { hasBegun, machineById, shopOpen } from './derived.js';

export const SAVE_KEY = 'as-requested/save';
/** Where the game is kept as it stood before the land was bought, for developer mode to go back to. */
export const BEFORE_LAND_KEY = `${SAVE_KEY}/before-land`;
/** Where a save that could not be read is kept, so a bug never costs anyone their progress. */
export const UNREADABLE_KEY = `${SAVE_KEY}/unreadable`;
/** Raised when the saved shape changes in a way old saves cannot simply be read as; each older format gets an upgrade below. */
export const SAVE_FORMAT = 17;

/** How many coats one paint tin of format 1 put on ducks. */
const COATS_PER_TIN = 5;

/**
 * The paints of format 4 and before: the colour each was for, the id it was kept under, and the raw
 * supplies a coat of it becomes, which are what painting one duck took instead.
 */
const PAINTS = [
  { colour: 'red', id: 'red-paint', uses: { metal: 1 } },
  { colour: 'blue', id: 'blue-paint', uses: { copper: 1, sand: 1, limestone: 1 } },
  { colour: 'mint', id: 'mint-paint', uses: { copper: 1, limestone: 3 } },
  { colour: 'lavender', id: 'lavender-paint', uses: { metal: 1, copper: 1, limestone: 3 } },
  { colour: 'midnight', id: 'midnight-paint', uses: { metal: 3, copper: 2 } },
  { colour: 'gold', id: 'gold-paint', uses: { copper: 6, metal: 2 } },
];

/**
 * A machine the game no longer has: its id, and what it cost, each one `growth` times the one before.
 * @typedef {{ id: string, money: number, growth: number }} RetiredMachine
 */

/** The crafting robot of format 3. @type {RetiredMachine} */
const CRAFTER = { id: 'crafter', money: 50, growth: 1.2 };
/** The paint mixer of format 4. @type {RetiredMachine} */
const MIXER = { id: 'mixer', money: 40, growth: 1.2 };

/** What a moulding press cost up to format 10. @type {import('../data/machines.js').MachineCost} */
const OLD_PRESS_COST = { money: 20, growth: 1.15 };

/** What one cable was made of up to format 12, in the first sector. */
const CABLE_COST = { steel: 10, wire: 50 };
/** How many times as large as in the first sector everything was in the others up to format 13. */
const ONCE_LARGER = 10;

/** The fields of format 15 there are no more since Asia is one sector and has larger ones, by the field each of them lies in now. @type {Record<string, string>} */
const ASIA_JOINED = {
  'northern-pakistan': 'northern-india', karachi: 'northern-india', mumbai: 'northern-india', nepal: 'bengal', assam: 'bengal', 'central-india': 'southern-india', thailand: 'myanmar', laos: 'vietnam',
  malaysia: 'sumatra', 'northern-borneo': 'borneo', sulawesi: 'borneo',
  'western-mongolia': 'mongolia', 'inner-mongolia': 'mongolia', kashgar: 'tarim', tibet: 'tarim', 'eastern-tibet': 'sichuan', yunnan: 'sichuan', shanghai: 'north-china',
};

/** All fields of the USA, the first sector up to format 16, by the field each lies in now that they are larger and that sector is all of North America. @type {Record<string, string>} */
const USA_JOINED = {
  washington: 'british-columbia', idaho: 'british-columbia', 'eastern-oregon': 'british-columbia', 'north-dakota': 'saskatchewan', maine: 'quebec',
  oregon: 'california', nevada: 'california', california: 'california', montana: 'utah', yellowstone: 'utah', wyoming: 'utah', colorado: 'utah', utah: 'utah',
  minnesota: 'illinois', wisconsin: 'illinois', nebraska: 'illinois', iowa: 'illinois', kansas: 'illinois', missouri: 'illinois', illinois: 'illinois',
  michigan: 'new-york', pennsylvania: 'new-york', ohio: 'new-york', virginia: 'new-york', carolina: 'new-york', 'new-york': 'new-york',
  'mojave-desert': 'arizona', arizona: 'arizona', 'sonoran-desert': 'arizona', 'new-mexico': 'texas', oklahoma: 'texas', 'el-paso': 'texas', texas: 'texas', 'east-texas': 'texas', 'south-texas': 'texas',
  arkansas: 'louisiana', tennessee: 'louisiana', louisiana: 'louisiana', georgia: 'louisiana', florida: 'louisiana',
};
/** The same for the fields there are no more of what was the sector of Canada and Greenland. @type {Record<string, string>} */
const CANADA_JOINED = { alberta: 'british-columbia', 'hudson-bay': 'ontario', labrador: 'nunavik', 'west-greenland': 'south-greenland' };

/** The packages of format 6 that were bought one by one, in order, under the id of their set. */
const BOUGHT_PACKAGES = {
  'card-packages': ['window-box', 'display-case', 'glass-dome', 'vitrine'],
  'cloth-packages': ['pouch', 'felt-bag', 'travel-bag', 'canopy-bed'],
};

/**
 * What brings a save of each older format to the next one, applied to its saved state before it
 * is read.
 * @type {Record<number, (saved: Record<string, any>) => void>}
 */
const upgrades = {
  // Format 1 counted paint in tins, crafted into coats in the storeroom; paint is now counted in
  // coats and goes onto a duck straight from the paint on hand.
  1: saved => {
    const paints = saved.materials ?? {};
    const coats = saved.storeroom ?? {};
    for (const { colour, id } of PAINTS) {
      paints[id] = (paints[id] ?? 0) * COATS_PER_TIN + (coats[colour] ?? 0);
      delete coats[colour];
      delete saved.craftedAt?.[colour];
    }
    saved.materials = paints;
  },
  // Format 2 had every card there was then in sight from the start, so a game saved then has seen
  // them all. A card that came later waits for its time there as in any other game.
  2: saved => {
    saved.cardsShown = ['shop', 'till', 'supplies', 'research', 'requisitions'];
  },
  // Format 3 had crafting robots fill a storeroom with the hats and accessories the dressing robots
  // put on; these now craft them onto the duck. What was stored becomes the materials it takes, and
  // the crafting robots are paid back.
  3: saved => {
    const materialsOnHand = (saved.materials ??= {});
    for (const option of styleKinds.flatMap(kind => kind.options)) {
      const stored = saved.storeroom?.[option.id] ?? 0;
      for (const [id, n] of Object.entries(option.uses ?? {})) {
        if (stored > 0) materialsOnHand[id] = (materialsOnHand[id] ?? 0) + stored * n;
      }
    }
    delete saved.storeroom;
    delete saved.craftedAt;

    const { n, refund } = giveBack(saved, CRAFTER);
    // Without a storeroom to count, the dressing robots' way to vary is to take turns.
    if (saved.machineModes?.stylist === 'scarcest') saved.machineModes.stylist = 'turns';
    if (n > 0) addLog(/** @type {import('./state.js').GameState} */ (saved), 'crafters-returned', { n, refund });
  },
  // Format 4 kept paint, bought or made by paint mixers; the dressing robots now mix it for the duck
  // it goes on. What was kept becomes the raw supplies for as many ducks, and the paint mixers are
  // paid back.
  4: saved => {
    const raw = (saved.supplies ??= {});
    let kept = false;
    for (const { id, uses } of PAINTS) {
      const coats = saved.materials?.[id] ?? 0;
      delete saved.materials?.[id];
      if (coats === 0) continue;
      kept = true;
      for (const [supply, each] of Object.entries(uses)) raw[supply] = (raw[supply] ?? 0) + coats * each;
    }
    const { n, refund } = giveBack(saved, MIXER);
    if (kept || n > 0) addLog(/** @type {import('./state.js').GameState} */ (saved), 'mixers-returned', { n, refund });
  },
  // Format 5 had a price in dollars that left out what a duck's extras add, so that with a few of
  // them it hardly mattered where it stood. Taken over as it was, it could cut the price of them all
  // to next to nothing, so the new one starts out fair.
  5: saved => {
    delete saved.price;
    const state = /** @type {import('./state.js').GameState} */ (saved);
    state.pricePercent = createState().pricePercent;
    if (shopOpen(state)) addLog(state, 'price-in-percent');
  },
  // Format 6 listed a set of packages among the purchases once for each one bought from it; research
  // now finds them, and each is kept by its own id.
  6: saved => {
    const bought = /** @type {string[]} */ (saved.requisitions ?? []);
    saved.packagesFound = Object.entries(BOUGHT_PACKAGES).flatMap(([set, ids]) => ids.slice(0, bought.filter(id => id === set).length));
    saved.requisitions = bought.filter(id => !Object.hasOwn(BOUGHT_PACKAGES, id));
  },
  // Format 7 had a package chosen from each set, for the crafting robots alone, in a card of its own.
  // One is now chosen at the workbench, so the first of them is.
  7: saved => {
    saved.benchPackage = Object.values(saved.packaging ?? {})[0] ?? null;
    delete saved.packaging;
    if (saved.cardsShown) saved.cardsShown = saved.cardsShown.filter((/** @type {string} */ card) => card !== 'packaging');
  },
  // Format 8 kept every styled or packed duck in the shop on its own. They are now counted by kind,
  // and reading the save puts those of one kind together (see forgetRemoved).
  8: saved => {
    saved.stockStyled = (saved.stockStyled ?? []).map((/** @type {object} */ duck) => ({ ...duck, n: 1 }));
  },
  // Format 9 had a scarf where there is now a cape: whoever had found the one has the other, and the
  // ducks that wore it wear the cape.
  9: saved => {
    const now = (/** @type {string} */ id) => (id === 'scarf' ? 'cape' : id);
    const worn = (/** @type {object} */ style) => Object.fromEntries(Object.entries(style).map(([kind, id]) => [kind, now(id)]));
    if (saved.bench) saved.bench = worn(saved.bench);
    saved.stockStyled = (saved.stockStyled ?? []).map((/** @type {{ style: object }} */ ducks) => ({ ...ducks, style: worn(ducks.style) }));
    for (const field of ['patterns', 'lastWorn']) if (saved[field]) saved[field] = saved[field].map(now);
    for (const { params } of saved.log ?? []) if (params?.option) params.option = now(params.option);
  },
  // Format 10 had presses whose price climbed slowly. Whoever has some keeps as many as the money
  // they paid buys now: all of them could be sold for many times that at what they cost since.
  10: saved => {
    const press = machineById('press');
    const n = saved.owned?.[press.id] ?? 0;
    const paid = paidFor(OLD_PRESS_COST, n);
    let left = 0;
    while (left < n && paidFor(press.cost, left) < paid) left++;
    if (left === n) return;
    saved.owned[press.id] = left;
    addLog(/** @type {import('./state.js').GameState} */ (saved), 'presses-exchanged', { n, left });
  },
  // Format 11 listed the works on a field one by one, by their ids; now each kind is there once, with
  // how many of it there are.
  11: saved => {
    for (const [field, listed] of Object.entries(/** @type {Record<string, string[]>} */ (saved.works ?? {}))) {
      /** @type {Record<string, number>} */
      const there = {};
      for (const id of listed) there[id] = (there[id] ?? 0) + 1;
      saved.works[field] = there;
    }
  },
  // Format 12 had cables lie between the fields for the power to get anywhere. It now does so by
  // itself, and all they were made of is given back.
  12: saved => {
    const back = (saved.materials ??= {});
    for (const [line, n] of Object.entries(/** @type {Record<string, number>} */ (saved.cables ?? {}))) {
      const times = n * (isAbroad(line.split('|')[0]) ? ONCE_LARGER : 1);
      for (const [id, each] of Object.entries(CABLE_COST)) back[id] = (back[id] ?? 0) + each * times;
    }
    delete saved.cables;
  },
  // Format 13 had everything larger beyond the first sector. What works there took more than they do now is given back.
  13: saved => {
    if (!saved.requisitions?.includes(LAND)) return;
    const back = (saved.materials ??= {});
    for (const [field, there] of Object.entries(/** @type {Record<string, Record<string, number>>} */ (saved.works ?? {}))) {
      if (!isAbroad(field)) continue;
      for (const [id, n] of Object.entries(there)) {
        for (const [material, each] of Object.entries(workById(id).cost)) back[material] = (back[material] ?? 0) + each * n * (ONCE_LARGER - 1);
      }
    }
  },
  // Format 14 also kept how much of what there is had been paid for otherwise, which nothing asks any more.
  14: () => {},
  // Format 15 had Asia in two sectors with smaller fields.
  15: saved => joinFields(saved, ASIA_JOINED),
  // Format 16 had the USA and Canada as two sectors with smaller fields, and Mexico in a third.
  16: saved => joinFields(saved, { ...USA_JOINED, ...CANADA_JOINED }),
};

/** Whether a field lay beyond what was the first sector up to format 16. @param {string} id */
const isAbroad = id => !Object.hasOwn(USA_JOINED, id);

/**
 * Has the land of a save stay the AI's as the fields it lies in now. What was built where there is no such field any
 * more, or no longer what it needs, is torn down and gives back what it took.
 * @param {Record<string, any>} saved @param {Record<string, string>} joined  fields by the one each of them lies in now
 */
function joinFields(saved, joined) {
  const now = (/** @type {string} */ field) => joined[field] ?? field;
  for (const [field, there] of Object.entries(/** @type {Record<string, Record<string, number>>} */ (saved.works ?? {}))) {
    for (const [id, n] of Object.entries(there)) {
      // One the catalog does not know either has been joined to another only later, which is seen to when it comes to that.
      const { digs, standsBy } = workById(id), needs = digs ?? standsBy, yields = fields.get(field)?.yields;
      if (now(field) === field && (needs === undefined || !yields || yields.includes(needs))) continue;
      for (let i = 0; i < n; i++) razeWork(/** @type {import('./state.js').GameState} */ (saved), field, id);
    }
  }
  // The first field was bought, and never one of those taken over.
  for (const list of ['fieldsTaken', 'townsOnNet']) if (saved[list]) saved[list] = [...new Set(saved[list].map(now))].filter(field => field !== HOME);
  for (const { params } of saved.log ?? []) if (params?.field) params.field = now(params.field);
}

/**
 * What a number of one machine cost, bought one after another.
 * @param {import('../data/machines.js').MachineCost} cost @param {number} n
 */
function paidFor({ money, growth }, n) {
  let paid = 0;
  for (let i = 0; i < n; i++) paid += Math.round(money * growth ** i);
  return paid;
}

/**
 * Takes a machine the game no longer has out of a save and pays back what its levels cost.
 * @param {Record<string, any>} saved @param {RetiredMachine} machine
 * @returns {{ n: number, refund: number }}  how many there were, and what was paid back for them
 */
function giveBack(saved, { id, money, growth }) {
  const n = saved.owned?.[id] ?? 0;
  const refund = paidFor({ money, growth }, n);
  saved.funds += refund;
  delete saved.owned?.[id];
  delete saved.progress?.[id];
  delete saved.machineModes?.[id];
  if (saved.switchedOff) saved.switchedOff = saved.switchedOff.filter((/** @type {string} */ other) => other !== id);
  return { n, refund };
}

/**
 * @typedef {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>} SaveStorage
 */

/**
 * @param {import('./state.js').GameState} state
 * @param {SaveStorage} storage
 * @param {number} asOf  the moment the game has been run up to, in milliseconds since 1970 as
 *   Date.now() counts them: what time spent away is measured from when it is loaded again
 */
export function saveGame(state, storage, asOf) {
  storage.setItem(SAVE_KEY, saveText(state, asOf));
}

/**
 * The game as a save holds it, as text: what is kept, and what goes with a report.
 * @param {import('./state.js').GameState} state @param {number} asOf  as saveGame takes it
 */
export function saveText(state, asOf) {
  return JSON.stringify({ format: SAVE_FORMAT, asOf, state });
}

/**
 * Reads the save. Fields added to the game since the save was written start at their defaults,
 * and so do entries added to a field that is a record, such as a new supply; fields the game
 * no longer has, and log lines whose message no longer exists, are dropped, and so is whatever
 * names a style option, material, package or improvement taken out of the catalogs (see forgetRemoved). Log
 * lines added since whose moment is long past are not written any more (see passOverMissed).
 * @param {SaveStorage} storage
 * @returns {{ state: import('./state.js').GameState | null, asOf: number | null, problem: string | null }}
 *   `state` is null when there is no save or it could not be read; `problem` is then why it
 *   could not be read, or null when there simply was none. The unreadable save is kept under
 *   UNREADABLE_KEY. `asOf` is the moment the saved game had been run up to (see saveGame), or
 *   null where a save written before saves said so has none.
 */
export function loadGame(storage) {
  const raw = storage.getItem(SAVE_KEY);
  if (raw === null) return { state: null, asOf: null, problem: null };
  try {
    return { ...readSave(raw), problem: null };
  } catch (error) {
    storage.setItem(UNREADABLE_KEY, raw);
    return { state: null, asOf: null, problem: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * The game in the text it was saved as, by this version or an earlier one (see saveText). Throws
 * where there is none in it that this version can read.
 * @param {string} raw
 * @returns {{ state: import('./state.js').GameState, asOf: number | null }}  as `loadGame` gives them
 */
export function readSave(raw) {
  const data = JSON.parse(raw);
  if (!Number.isInteger(data?.format) || data.format < 1 || data.format > SAVE_FORMAT) {
    throw new Error(`unknown save format ${JSON.stringify(data?.format)}`);
  }
  if (!isRecord(data.state)) throw new Error('no game in the save');
  for (let format = data.format; format < SAVE_FORMAT; format++) upgrades[format](data.state);
  const state = createState();
  for (const [key, fresh] of Object.entries(state)) {
    if (!Object.hasOwn(data.state, key)) continue;
    const saved = data.state[key];
    /** @type {Record<string, unknown>} */ (state)[key] = isRecord(fresh) && isRecord(saved) ? { ...fresh, ...saved } : saved;
  }
  state.log = state.log.filter(entry => messages.some(message => message.id === entry.id));
  forgetRemoved(state);
  passOverMissed(state);
  return { state, asOf: Number.isFinite(data.asOf) ? data.asOf : null };
}

/**
 * Counts every line whose condition already holds in the saved game as written. The game writes
 * such a line the moment it holds, so one that is missing was added since the save, and a player
 * far along would get all of those at once. Those that are never missed are still to come.
 * @param {import('./state.js').GameState} state
 */
function passOverMissed(state) {
  if (!hasBegun(state)) return; // the first lines of all are still to come
  for (const { id, when, neverMissed } of messages) {
    if (!neverMissed && when?.(state) && !state.firedMessages.includes(id)) state.firedMessages.push(id);
  }
}

/**
 * Forgets what the catalogs no longer have: style options taken out, materials, packages and improvements. A duck
 * on the shelf or the bench wearing such an option goes without it, and one in such a package goes
 * unpacked; one left wearing nothing and unpacked goes back among the plain ducks, and kinds that
 * have come to be the same are one; found patterns,
 * choices, stocks and log lines that name one are dropped.
 * @param {import('./state.js').GameState} state
 */
function forgetRemoved(state) {
  const options = new Set(styleKinds.flatMap(kind => kind.options.map(option => option.id)));
  const made = new Set(materials.map(material => material.id));
  const packed = new Set(packages.map(pack => pack.id)), improved = new Set(improvements.map(({ id }) => id));
  /** @param {Record<string, number>} record @param {Set<string>} known */
  const keep = (record, known) => Object.fromEntries(Object.entries(record).filter(([id]) => known.has(id)));
  state.patterns = state.patterns.filter(id => options.has(id));
  state.packagesFound = state.packagesFound.filter(id => packed.has(id));
  state.lastWorn = state.lastWorn.filter(id => options.has(id) || packed.has(id));
  state.materials = keep(state.materials, made);
  state.madeAt = keep(state.madeAt, made);
  state.improved = keep(state.improved, improved);
  state.bench = withoutRemoved(state.bench);
  if (state.benchPackage !== null && !packed.has(state.benchPackage)) state.benchPackage = null;
  /** @type {import('./state.js').ShelvedKind[]} */
  const shelf = [];
  for (const { style: worn, packedIn, n } of state.stockStyled) {
    const style = withoutRemoved(worn);
    const kept = packedIn !== undefined && packed.has(packedIn);
    if (isPlain(style) && !kept) state.stockPlain += n;
    else putOnShelf(shelf, { style, ...(kept && { packedIn }) }, n);
  }
  state.stockStyled = shelf;
  // A log line names a style option by its `option`, a package by its `pack`, and an improvement by its `improvement`.
  state.log = state.log.filter(entry => {
    const { option, pack, improvement } = /** @type {{ option?: string, pack?: string, improvement?: string }} */ (entry.params ?? {});
    return (option === undefined || options.has(option)) && (pack === undefined || packed.has(pack)) && (improvement === undefined || improved.has(improvement));
  });
}

/**
 * A style with each option the catalog no longer has swapped for its kind's plain choice.
 * @param {import('./style.js').DuckStyle} style @returns {import('./style.js').DuckStyle}
 */
function withoutRemoved(style) {
  const plain = plainStyle();
  return Object.fromEntries(styleKinds.map(kind => {
    const id = style[kind.id];
    return [kind.id, id && kind.options.some(option => option.id === id) ? id : plain[kind.id]];
  }));
}

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** @param {SaveStorage} storage */
export function clearSave(storage) {
  storage.removeItem(SAVE_KEY);
  storage.removeItem(BEFORE_LAND_KEY);
}

/** Keeps the game as it stands before the land is bought. @param {import('./state.js').GameState} state @param {SaveStorage} storage */
export function keepBeforeLand(state, storage) {
  storage.setItem(BEFORE_LAND_KEY, saveText(state, Date.now()));
}

/** Whether there is a game from before the land was bought to go back to. @param {SaveStorage} storage */
export function hasBeforeLand(storage) {
  return storage.getItem(BEFORE_LAND_KEY) !== null;
}

/**
 * Makes the game from before the land was bought the saved one again, as of now, so that the time since
 * is not taken for time spent away. It stays kept, to go back to again.
 * @param {SaveStorage} storage
 */
export function bringBackBeforeLand(storage) {
  const kept = storage.getItem(BEFORE_LAND_KEY);
  if (kept === null) throw new Error('There is no game from before the land was bought to go back to.');
  storage.setItem(SAVE_KEY, JSON.stringify({ ...JSON.parse(kept), asOf: Date.now() }));
}
