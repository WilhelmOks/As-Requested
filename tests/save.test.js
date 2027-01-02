import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { buildWork, buyRequisition, sellMachine, shipDuck } from '../js/game/actions.js';
import { loadGame, readSave, saveGame, saveText, SAVE_FORMAT, SAVE_KEY, UNREADABLE_KEY } from '../js/game/save.js';
import { hasBegun, level, machineById, machineMode, nextPackages, packageCost, packagesHad, shopStock } from '../js/game/derived.js';
import { packageResearch } from '../js/data/research.js';
import { plainStyle } from '../js/game/style.js';
import { styleKinds } from '../js/data/styles.js';
import { packageSets } from '../js/data/packages.js';
import { fieldById, HOME } from '../js/data/fields.js';
import { improvementById, improvements } from '../js/data/improvements.js';
import { LAND } from '../js/data/requisitions.js';
import { landOf } from '../js/data/sectors.js';
import { workById } from '../js/data/works.js';
import { waitingCards } from '../js/game/cards.js';
import { tuning } from '../js/data/tuning.js';

function memoryStorage() {
  const items = new Map();
  return {
    getItem: key => (items.has(key) ? items.get(key) : null),
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: key => items.delete(key),
  };
}

test('progress survives a save and a reload', () => {
  const storage = memoryStorage();
  const state = createState();
  for (let i = 0; i < 5; i++) shipDuck(state);
  advance(state, 30);
  saveGame(state, storage, 0);

  const { state: loaded, problem } = loadGame(storage);
  assert.equal(problem, null);
  assert.deepEqual(loaded, state);
});

test('a save says what moment its game was run up to, and one written before saves said so says none', () => {
  const storage = memoryStorage();
  const asOf = Date.UTC(2026, 0, 1);
  saveGame(createState(), storage, asOf);
  assert.equal(loadGame(storage).asOf, asOf);

  storage.setItem(SAVE_KEY, JSON.stringify({ format: SAVE_FORMAT, state: createState() }));
  const older = loadGame(storage);
  assert.equal(older.problem, null);
  assert.equal(older.asOf, null);
});

test('a new test has not begun, and once time has run it has, through a save and a reload', () => {
  const storage = memoryStorage();
  const state = createState();
  saveGame(state, storage, 0);
  assert.equal(hasBegun(/** @type {any} */ (loadGame(storage).state)), false);

  advance(state, 0.1);
  saveGame(state, storage, 0);
  assert.equal(hasBegun(/** @type {any} */ (loadGame(storage).state)), true);
});

test('a line added since the save whose moment is past is not written any more, one still to come is', () => {
  const storage = memoryStorage();
  const state = createState();
  state.ducksMade = 70000;
  advance(state, 0.1);
  // As the game saved it before it had these lines.
  const added = ['ducks-28800', 'ducks-65536'];
  for (const id of added) assert.ok(state.firedMessages.includes(id), `the fixture never came to ${id}`);
  state.firedMessages = state.firedMessages.filter(id => !added.includes(id));
  state.log = [];
  saveGame(state, storage, 0);

  const loaded = /** @type {any} */ (loadGame(storage).state);
  advance(loaded, 0.1);
  assert.deepEqual(loaded.log, []);
  loaded.ducksMade = 100000;
  advance(loaded, 0.1);
  assert.deepEqual(loaded.log.map(line => line.id), ['ducks-100000']);
});

test('no save means a new game without complaint', () => {
  assert.deepEqual(loadGame(memoryStorage()), { state: null, asOf: null, problem: null });
});

test('an unreadable save is reported and kept, not silently replaced', () => {
  const storage = memoryStorage();
  storage.setItem(SAVE_KEY, '{ not json');
  const { state, problem } = loadGame(storage);
  assert.equal(state, null);
  assert.ok(problem, 'the reason should be reported');
  assert.equal(storage.getItem(UNREADABLE_KEY), '{ not json');
});

test('a save from before a supply existed loads with that supply at its starting amount', () => {
  const storage = memoryStorage();
  const old = createState();
  old.supplies = { vinyl: 7 };
  storage.setItem(SAVE_KEY, JSON.stringify({ format: SAVE_FORMAT, state: old }));
  const loaded = loadGame(storage).state;
  assert.equal(loaded.supplies.vinyl, 7);
  for (const id of Object.keys(createState().supplies).filter(id => id !== 'vinyl')) {
    assert.equal(loaded.supplies[id], createState().supplies[id], id);
  }
});

test('a save naming a pattern, material or package taken out of the game loads without it, and a duck wearing it or packed in it goes without', () => {
  const storage = memoryStorage();
  const plain = plainStyle();
  const hat = styleKinds.find(kind => kind.id === 'hat').options[0].id;
  const [, other] = packageSets;
  const found = other.packages[1].id;
  const old = {
    ...createState(),
    patterns: ['retired', hat],
    lastWorn: ['retired', hat, 'retired-box', found],
    materials: { 'retired-paint': 4 },
    bench: { ...plain, colour: 'retired' },
    stockPlain: 1,
    benchPackage: 'retired-box',
    stockStyled: [
      { style: { ...plain, colour: 'retired' }, n: 2 }, { style: { ...plain, colour: 'retired', hat }, packedIn: 'retired-box', n: 3 },
      { style: { ...plain, colour: 'retired' }, packedIn: found, n: 1 }, { style: { ...plain, hat }, n: 4 },
    ],
    packagesFound: ['retired-box', found],
    log: [
      { time: 0, id: 'pattern-found', params: { option: 'retired' } }, { time: 0, id: 'pattern-found', params: { option: hat } },
      { time: 0, id: 'package-found', params: { pack: 'retired-box' } }, { time: 0, id: 'package-found', params: { pack: found } },
    ],
  };
  storage.setItem(SAVE_KEY, JSON.stringify({ format: SAVE_FORMAT, state: old }));
  const loaded = loadGame(storage).state;
  assert.deepEqual(loaded.patterns, [hat]);
  assert.deepEqual(loaded.lastWorn, [hat, found]);
  assert.deepEqual(loaded.materials, {});
  assert.deepEqual(loaded.bench, plain);
  assert.equal(loaded.stockPlain, 3, 'the ducks that wore only what is gone are not back among the plain ones');
  assert.deepEqual(loaded.stockStyled, [{ style: { ...plain, hat }, n: 7 }, { style: plain, packedIn: found, n: 1 }]);
  assert.equal(loaded.benchPackage, null);
  assert.deepEqual(loaded.packagesFound, [found]);
  assert.deepEqual(loaded.log.map(entry => entry.params), [{ option: hat }, { pack: found }]);
  assert.equal(shopStock(loaded).reduce((sum, look) => sum + look.n, 0), 11, 'the shop lost a duck');
});

test('a save from when packages were bought has the same ones to choose from, and the next one to find', () => {
  const storage = memoryStorage();
  const old = {
    ...createState(),
    requisitions: ['packaging', 'card-packages', 'workshop', 'cloth-packages', 'card-packages'],
    packaging: { 'card-packages': 'display-case' },
  };
  delete old.packagesFound;
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 6, state: old }));
  const loaded = loadGame(storage).state;
  assert.deepEqual(loaded.requisitions, ['packaging', 'workshop']);
  const had = Object.fromEntries(packageSets.map(set => [set.id, packagesHad(loaded, set).map(pack => pack.id)]));
  assert.deepEqual(had, { 'card-packages': ['carton', 'window-box', 'display-case'], 'cloth-packages': ['net-bag', 'pouch'] });
  assert.equal(loaded.benchPackage, 'display-case');
  assert.deepEqual(nextPackages(loaded).map(pack => pack.id), ['felt-bag']);
  assert.equal(packageCost(loaded), packageResearch.costs[3]);
});

test('a save from when packages were chosen in a card of their own has the chosen one at the workbench, and waits for no such card', () => {
  for (const [packaging, chosen] of [[{ 'cloth-packages': 'pouch' }, 'pouch'], [{}, null]]) {
    const storage = memoryStorage();
    const { benchPackage, ...before } = createState();
    const old = { ...before, requisitions: ['packaging'], packagesFound: ['pouch'], packaging, cardsShown: ['shop', 'packaging'] };
    storage.setItem(SAVE_KEY, JSON.stringify({ format: 7, state: old }));
    const { state: loaded, problem } = loadGame(storage);
    assert.equal(problem, null);
    assert.equal(loaded.benchPackage, chosen);
    assert.deepEqual(loaded.cardsShown, ['shop']);
  }
});

test('a save from when every styled duck was kept on its own has them all in the shop, counted by kind', () => {
  const storage = memoryStorage();
  const hatted = { ...plainStyle(), hat: styleKinds.find(kind => kind.id === 'hat').options[0].id };
  const packedIn = packageSets[0].packages[0].id;
  const old = { ...createState(), stockPlain: 2, stockStyled: [{ style: hatted }, { style: hatted, packedIn }, { style: hatted }] };
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 8, state: old }));
  const loaded = loadGame(storage).state;
  assert.equal(loaded.stockPlain, 2);
  assert.deepEqual(loaded.stockStyled, [{ style: hatted, n: 2 }, { style: hatted, packedIn, n: 1 }]);
});

test('whoever had the scarf has the cape that came in its place, and so do the ducks that wore it', () => {
  const storage = memoryStorage();
  const wearing = accessory => ({ ...plainStyle(), accessory });
  const packedIn = packageSets[0].packages[0].id;
  const old = {
    ...createState(), patterns: ['bowtie', 'scarf'], lastWorn: ['scarf', 'bowtie'], bench: wearing('scarf'),
    stockStyled: [{ style: wearing('scarf'), n: 3 }, { style: wearing('scarf'), packedIn, n: 2 }, { style: wearing('bowtie'), n: 1 }],
    log: [{ id: 'pattern-found', at: 5, params: { option: 'scarf' } }],
  };
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 9, state: old }));
  const loaded = loadGame(storage).state;
  assert.deepEqual(loaded.patterns, ['bowtie', 'cape']);
  assert.deepEqual(loaded.lastWorn, ['cape', 'bowtie']);
  assert.deepEqual(loaded.bench, wearing('cape'));
  assert.deepEqual(loaded.stockStyled, [{ style: wearing('cape'), n: 3 }, { style: wearing('cape'), packedIn, n: 2 }, { style: wearing('bowtie'), n: 1 }]);
  assert.deepEqual(loaded.log.map(entry => entry.params), [{ option: 'cape' }], 'the log lost the find');
});

test('presses bought while they were cheap become as many as that money buys now, so that none can be sold for a fortune', () => {
  const storage = memoryStorage();
  const press = machineById('press');
  const paid = n => Array.from({ length: n }, (_, i) => Math.round(20 * 1.15 ** i)).reduce((sum, cost) => sum + cost, 0);
  const presses = 60;
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 10, state: { ...createState(), owned: { press: presses, stylist: 3 }, funds: 0 } }));
  const loaded = loadGame(storage).state;
  const left = level(loaded, press.id);
  assert.ok(left > 0 && left < presses, `${left} presses left`);
  assert.equal(level(loaded, 'stylist'), 3);
  assert.deepEqual(loaded.log.map(line => [line.id, line.params]), [['presses-exchanged', { n: presses, left }]]);
  sellMachine(loaded, press.id);
  const dearest = loaded.funds;
  while (sellMachine(loaded, press.id)) { /* down to the last */ }
  assert.ok(loaded.funds >= paid(presses) && loaded.funds - dearest < paid(presses), `sold for ${loaded.funds}, bought for ${paid(presses)}`);
});

test('works listed one by one are all still there once they are counted by kind', () => {
  const storage = memoryStorage();
  const works = { utah: ['mine-coal', 'coal-plant', 'mine-coal', 'mine-sand', 'mine-coal'], california: ['solar-park'] };
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 11, state: { ...createState(), works } }));
  const loaded = loadGame(storage).state;
  assert.deepEqual(loaded.works, { utah: { 'mine-coal': 3, 'coal-plant': 1, 'mine-sand': 1 }, california: { 'solar-park': 1 } });
  assert.deepEqual(Object.keys(loaded.works.utah), ['mine-coal', 'coal-plant', 'mine-sand'], 'they changed places');
});

test('a save from when power needed cables loads with all they were made of given back, and nothing else changed', () => {
  const { home } = landOf('europe'), [near] = fieldById(home).neighbours, other = 'nevada';
  const old = { ...createState(), materials: { ...createState().materials, steel: 5, wire: 7 }, works: { [home]: { 'coal-plant': 2 } }, cables: { [`${HOME}|${other}`]: 3, [[home, near].sort().join('|')]: 2 } };
  const storage = memoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 12, state: old }));
  const { state, problem } = loadGame(storage);
  assert.equal(problem, null);
  assert.deepEqual([state.materials.steel, state.materials.wire], [5 + 10 * (3 + 2 * 10), 7 + 50 * (3 + 2 * 10)]);
  assert.deepEqual([state.works, 'cables' in state], [old.works, false]);
});

test('a save from when all was larger beyond the first sector gets back what works there took more than now', () => {
  const { home } = landOf('europe'), { steel } = workById('coal-plant').cost;
  const old = { ...createState(), requisitions: [LAND], materials: { ...createState().materials, steel: 5 }, works: { [HOME]: { 'coal-plant': 3 }, [home]: { 'coal-plant': 2 } } };
  const storage = memoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 13, state: old }));
  const { state, problem } = loadGame(storage);
  assert.equal(problem, null);
  assert.equal(state.materials.steel, 5 + 2 * 9 * steel);
  assert.deepEqual(state.works, old.works);
});

test('land in what were two sectors of Asia is still the AI’s once they are one, and what can no longer stand there gives back what it took', () => {
  const works = { karachi: { 'breaking-yard': 1, 'coal-plant': 2 }, bengal: { 'breaking-yard': 1 }, vietnam: { 'mine-copper': 1, 'mine-coal': 1 }, [HOME]: { 'mine-coal': 2 } };
  const old = {
    ...createState(), requisitions: [LAND], works, fieldsTaken: ['new-zealand', 'vietnam', 'karachi', 'mumbai', 'bengal', 'nepal'], townsOnNet: ['karachi', 'mumbai'],
    log: [{ id: 'city-mine', at: 0, params: { field: 'karachi' } }],
  };
  const storage = memoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 15, state: old }));
  const { state, problem } = loadGame(storage);
  assert.equal(problem, null);
  assert.deepEqual([state.fieldsTaken, state.townsOnNet, state.log[0].params.field], [['new-zealand', 'vietnam', 'northern-india', 'bengal'], ['northern-india'], 'northern-india']);
  assert.deepEqual(state.works, { bengal: { 'breaking-yard': 1 }, vietnam: { 'mine-coal': 1 }, [HOME]: { 'mine-coal': 2 } });
  // The AI had no materials before, and building all of it again takes exactly what it has now.
  for (const [field, id] of [['bengal', 'breaking-yard'], ['northern-india', 'coal-plant'], ['northern-india', 'coal-plant'], ['northern-india', 'mine-copper']]) assert.ok(buildWork(state, field, id), id);
  assert.ok(['steel', 'concrete', 'wire'].every(id => state.materials[id] === 0));
});

test('land in what were the USA, Canada and Mexico is still the AI’s once they are one sector, and what can no longer stand there gives back what it took', () => {
  const works = { nevada: { 'solar-park': 2, 'coal-plant': 1 }, california: { 'solar-park': 1 }, colorado: { 'mine-uranium': 1 }, 'west-greenland': { 'ice-centre': 1 }, 'baffin-island': { 'mine-iron': 1, 'ice-centre': 1 }, colombia: { 'mine-coal': 1 }, [HOME]: { 'mine-coal': 2 } };
  const old = {
    ...createState(), requisitions: [LAND], works, fieldsTaken: ['colorado', 'nevada', 'california', 'idaho', 'washington', 'alberta', 'west-greenland', 'baffin-island', 'northern-mexico', 'colombia'],
    townsOnNet: ['colorado', 'nevada', 'california', 'northern-mexico'], log: [{ id: 'city-mine', at: 0, params: { field: 'pennsylvania' } }],
  };
  const storage = memoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 16, state: old }));
  const { state, problem } = loadGame(storage);
  assert.equal(problem, null);
  assert.deepEqual([state.fieldsTaken, state.townsOnNet], [['california', 'british-columbia', 'south-greenland', 'baffin-island', 'northern-mexico', 'colombia'], ['california', 'northern-mexico']]);
  assert.equal(state.log[0].params.field, 'new-york');
  assert.deepEqual(state.works, { california: { 'solar-park': 1 }, 'baffin-island': { 'mine-iron': 1 }, colombia: { 'mine-coal': 1 }, [HOME]: { 'mine-coal': 2 } });
  // The AI had no materials before, and building all of it again, wherever that can be now, takes exactly what it has.
  state.improved = { renewables: 1, fission: 1, 'denser-building': improvementById('denser-building').stages.length };
  state.fieldsTaken.push('palmer-land');
  const again = [['california', 'solar-park'], ['northern-mexico', 'solar-park'], ['british-columbia', 'coal-plant'], ['south-greenland', 'mine-uranium'], ['palmer-land', 'ice-centre'], ['palmer-land', 'ice-centre']];
  for (const [field, id] of again) assert.ok(buildWork(state, field, id), id);
  assert.ok(Object.values(state.materials).every(n => n === 0), JSON.stringify(state.materials));
});

test('whoever has only the first few presses keeps them all, and is told nothing', () => {
  const storage = memoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 10, state: { ...createState(), owned: { press: 2 } } }));
  const loaded = loadGame(storage).state;
  assert.equal(level(loaded, 'press'), 2);
  assert.deepEqual(loaded.log, []);
});

test('a save with a supply, an improvement, stages and works taken out of the game loads without them, and keeps all else', () => {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  const [near, far] = fieldById(HOME).neighbours;
  state.fieldsTaken = [near, far];
  state.supplies.coal = 12;
  state.works = { [near]: { 'mine-coal': 2 } };
  const old = structuredClone(state);
  Object.assign(old.supplies, { moondust: 5 });
  // More stages than there are, of one that comes to an end and of one that does not.
  const [ends, goesOn] = [true, false].map(isEnding => improvements.find(({ stages, endless }) => stages && !endless === isEnding));
  Object.assign(old.improved, { 'moon-motors': 2, [ends.id]: ends.stages.length + 5, [goesOn.id]: goesOn.stages.length + 5 });
  state.improved = { [ends.id]: ends.stages.length, [goesOn.id]: goesOn.stages.length + 5 };
  const bought = times => ({ id: 'improved', at: 0, params: { improvement: ends.id, times } });
  old.log = [bought(1), bought(ends.stages.length + 1)];
  old.works[near]['mine-moondust'] = 3;
  old.works[far] = { 'mine-moondust': 1 };
  const { state: loaded } = readSave(JSON.stringify({ format: SAVE_FORMAT, state: old }));
  assert.deepEqual([loaded.supplies, loaded.improved, loaded.works, loaded.fieldsTaken], [state.supplies, state.improved, state.works, state.fieldsTaken]);
  assert.deepEqual(loaded.log, [bought(1)]);
  advance(loaded, 1);
});

test('a field the game no longer has is dropped on load', () => {
  const storage = memoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify({ format: SAVE_FORMAT, state: { ...createState(), retired: 3 } }));
  assert.equal(Object.hasOwn(loadGame(storage).state, 'retired'), false);
});

test('a save from before a field existed loads with that field at its default', () => {
  const storage = memoryStorage();
  const old = createState();
  delete old.styledMade;
  storage.setItem(SAVE_KEY, JSON.stringify({ format: SAVE_FORMAT, state: old }));
  assert.equal(loadGame(storage).state.styledMade, 0);
});

test('a save from when paint was crafted into coats can still paint a duck with every one, its tins and the coats in the storeroom alike', () => {
  const storage = memoryStorage();
  const hat = styleKinds.find(kind => kind.id === 'hat').options.find(option => option.uses);
  const old = {
    ...createState(),
    patterns: ['red', 'blue', hat.id],
    materials: { 'red-paint': 2 },
    storeroom: { red: 3, blue: 4, [hat.id]: 1 },
    craftedAt: { red: 5, [hat.id]: 6 },
  };
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 1, state: old }));
  const loaded = loadGame(storage).state;
  const red = 2 * 5 + 3; // a tin made five coats
  assert.equal(loaded.supplies.metal, red);
  for (const id of ['copper', 'sand', 'limestone']) assert.equal(loaded.supplies[id], 4, `${id} for the coats of blue`);
  assert.deepEqual(loaded.materials, hat.uses, 'the materials for the hat in the storeroom, and no paint');
});

test('a save from when paint was kept gets raw supplies to paint as many ducks with, and its paint mixers are paid back', () => {
  const storage = memoryStorage();
  const old = {
    ...createState(),
    funds: 10,
    supplies: { ...createState().supplies, metal: 7 },
    materials: { 'red-paint': 10, 'gold-paint': 5, card: 2 },
    madeAt: { 'red-paint': 4, card: 3 },
    makeOff: ['gold-paint'],
    owned: { stylist: 2, mixer: 3 },
    progress: { mixer: 0.5, stylist: 0.25 },
    switchedOff: ['mixer'],
    machineModes: { mixer: 'on', stylist: 'best' },
    requisitions: ['workshop', 'market-research'],
  };
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 4, state: old }));
  const { state: loaded, problem } = loadGame(storage);
  assert.equal(problem, null);
  assert.equal(loaded.supplies.metal, 7 + 10 * 1 + 5 * 2);
  assert.equal(loaded.supplies.copper, 5 * 6);
  assert.deepEqual([loaded.materials, loaded.madeAt], [{ card: 2 }, { card: 3 }]);
  const paid = 40 + 48 + 58; // what the three cost, each a fifth more than the one before, in whole dollars
  assert.equal(loaded.funds, 10 + paid);
  assert.deepEqual([loaded.owned, loaded.progress, loaded.switchedOff, loaded.machineModes],
    [{ stylist: 2 }, { stylist: 0.25 }, [], { stylist: 'best' }]);
  assert.deepEqual(loaded.log.map(line => [line.id, line.params]), [['mixers-returned', { n: 3, refund: paid }]]);

  // Once only: the same game saved and loaded again is as it was.
  saveGame(loaded, storage, 0);
  assert.deepEqual(loadGame(storage).state, loaded);
});

test('a save with a price in dollars starts out at the fair one, and is told so once its shop is open', () => {
  for (const [ducksMade, told] of [[tuning.shopOpensAfter, ['price-in-percent']], [1, []]]) {
    const storage = memoryStorage();
    const { pricePercent, ...before } = createState();
    storage.setItem(SAVE_KEY, JSON.stringify({ format: 5, state: { ...before, price: 0.05, ducksMade } }));
    const { state: loaded, problem } = loadGame(storage);
    assert.equal(problem, null);
    assert.equal(loaded.pricePercent, 100);
    assert.equal(Object.hasOwn(loaded, 'price'), false);
    assert.deepEqual(loaded.log.map(line => line.id), told);
  }
});

test('a save with neither paint nor a paint mixer is told nothing of either', () => {
  const storage = memoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 4, state: { ...createState(), materials: { 'red-paint': 0, card: 1 }, funds: 7 } }));
  const loaded = loadGame(storage).state;
  assert.deepEqual([loaded.funds, loaded.log, loaded.materials], [7, [], { card: 1 }]);
});

test('a game saved before cards waited to show keeps them all in sight, with no shop opening in its log', () => {
  const storage = memoryStorage();
  const old = { ...createState(), ducksMade: 200, funds: 0 };
  delete old.cardsShown;
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 2, state: old }));
  const loaded = loadGame(storage).state;
  advance(loaded, 1);
  assert.deepEqual([...loaded.cardsShown].sort(), [...waitingCards].sort());
  assert.equal(loaded.log.some(line => line.id === 'shop-opens'), false);
});

test('a save from when crafting was a robot of its own keeps what it was worth: stored extras become their materials, the robots are paid back', () => {
  const storage = memoryStorage();
  const hat = styleKinds.find(kind => kind.id === 'hat').options.findLast(option => option.uses);
  const robots = 3;
  const paid = 50 + 60 + 72; // what the three cost, each a fifth more than the one before
  const { lastWorn, ...before } = createState();
  const old = {
    ...before,
    funds: 10,
    patterns: [hat.id],
    materials: Object.fromEntries(Object.keys(hat.uses).map(id => [id, 1])),
    storeroom: { [hat.id]: 4 },
    craftedAt: { [hat.id]: 6 },
    owned: { press: 2, stylist: 2, crafter: robots },
    progress: { crafter: 0.5, stylist: 0.25 },
    switchedOff: ['crafter', 'press'],
    machineModes: { crafter: 'best', stylist: 'scarcest' },
  };
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 3, state: old }));
  const { state: loaded, problem } = loadGame(storage);
  assert.equal(problem, null);
  for (const [id, n] of Object.entries(hat.uses)) assert.equal(loaded.materials[id], 1 + 4 * n, `${id} for the hats in the storeroom`);
  assert.equal(loaded.funds, 10 + paid);
  assert.deepEqual(loaded.owned, { press: 2, stylist: 2 });
  assert.deepEqual(loaded.switchedOff, ['press']);
  assert.deepEqual(loaded.progress, { stylist: 0.25 });
  assert.equal(machineMode(loaded, machineById('stylist')).id, 'turns');
  assert.deepEqual(loaded.log.map(line => [line.id, line.params]), [['crafters-returned', { n: robots, refund: paid }]]);

  // Once only: the same game saved and loaded again is as it was.
  saveGame(loaded, storage, 0);
  assert.deepEqual(loadGame(storage).state, loaded);
});

test('a save without a machine that only crafts is told nothing of one, and a robot that dresses set to the most lucrative stays so', () => {
  const storage = memoryStorage();
  const old = { ...createState(), owned: { stylist: 1 }, machineModes: { stylist: 'best' }, requisitions: ['market-research'], funds: 7 };
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 3, state: old }));
  const loaded = loadGame(storage).state;
  assert.equal(loaded.funds, 7);
  assert.deepEqual(loaded.log, []);
  assert.equal(machineMode(loaded, machineById('stylist')).id, 'best');
});

test('a game taken along in a file is read as it was, and nothing else is taken for one', () => {
  const state = createState();
  state.ducksMade = 777;
  assert.deepEqual(readSave(saveText(state, 5)), { state, asOf: 5 });
  for (const other of ['', 'no game', '[]', '{}', 'null', `{"format":${SAVE_FORMAT}}`, `{"format":${SAVE_FORMAT},"state":[]}`, `{"format":${SAVE_FORMAT + 1},"state":{}}`]) {
    assert.throws(() => readSave(other), undefined, other);
  }
});
