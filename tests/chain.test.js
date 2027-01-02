import { test } from 'node:test';
import assert from 'node:assert/strict';

import { machines, machinesSold } from '../js/data/machines.js';
import { materials } from '../js/data/materials.js';
import { styleKinds } from '../js/data/styles.js';
import { buyMachine, buyRequisition, switchReorder } from '../js/game/actions.js';
import { machineRate, openRequisitions, pressesIdle, visibleMachines } from '../js/game/derived.js';
import { VINYL } from '../js/data/supplies.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { plainStyle } from '../js/game/style.js';
import { shelvedDucks } from './shelved.js';

/** A kind's plain choice. @param {string} kindId */
const plainStyleOf = kindId => plainStyle()[kindId];

const makers = machinesSold.filter(m => m.output?.job === 'make');
/** @param {string} family */
const makerOf = family => {
  const maker = makers.find(m => m.output?.job === 'make' && m.output.family === family);
  if (!maker) throw new Error(`No machine makes the ${family} family.`);
  return maker;
};

/** The pattern options crafted from a material, kind by kind, each kind's first to find first. @param {string} materialId */
const patternsFrom = materialId => styleKinds.flatMap(kind => kind.options)
  .filter(option => Object.hasOwn(option.uses ?? {}, materialId));

/** A family with at least two materials that patterns are crafted from, and those two. */
function familyWithTwo() {
  for (const maker of makers) {
    if (maker.output?.job !== 'make') continue;
    const family = maker.output.family;
    const used = materials.filter(m => m.family === family && patternsFrom(m.id).length > 0);
    const unused = materials.filter(m => m.family === family && !used.includes(m));
    if (used.length >= 3) return { maker, a: used[0], b: used[1], other: used[2], unused };
  }
  throw new Error('No family has three materials patterns are crafted from.');
}

/** A state with the workshop set up and the given patterns found. @param {string[]} patterns */
function workshopWith(patterns) {
  const state = createState();
  state.requisitions.push('workshop');
  state.patterns.push(...patterns);
  state.pricePercent = 1e9; // nothing sells, so the shop keeps what is made
  return state;
}

test('every material a duck is dressed or packed in belongs to a family that exactly one machine makes', () => {
  for (const material of materials.filter(m => m.price !== undefined)) {
    assert.equal(makers.filter(m => m.output?.job === 'make' && m.output.family === material.family).length, 1,
      `${material.id} (${material.family})`);
  }
});

test('a material machine is offered once the workshop is set up and a found pattern needs something it makes', () => {
  const material = materials.find(m => patternsFrom(m.id).length > 0);
  assert.ok(material);
  const maker = makerOf(material.family);
  const state = createState();
  state.patterns.push(patternsFrom(material.id)[0].id);
  assert.ok(!visibleMachines(state).includes(maker), 'offered before the workshop');
  const bare = workshopWith([]);
  assert.ok(!visibleMachines(bare).includes(maker), 'offered with nothing to make');
  state.requisitions.push('workshop');
  assert.ok(visibleMachines(state).includes(maker));
});

test('a material machine makes whatever its found patterns need least of, from raw supplies, and nothing else', () => {
  const { maker, a, b, other, unused } = familyWithTwo();
  const state = workshopWith([patternsFrom(a.id)[0].id, patternsFrom(b.id)[0].id]);
  for (const id of Object.keys(state.supplies)) state.supplies[id] = 10000;
  const before = { ...state.supplies };
  state.materials[a.id] = 10;
  state.owned[maker.id] = 3;
  advance(state, 120);

  const [nA, nB] = [a, b].map(m => state.materials[m.id] ?? 0);
  assert.ok(nB > 10, `${b.id} was not caught up`);
  assert.ok(Math.abs(nA - nB) <= Math.max(a.made.makes, b.made.makes), `${a.id} ${nA}, ${b.id} ${nB}: not kept level`);
  for (const material of [other, ...unused]) assert.equal(state.materials[material.id] ?? 0, 0, `${material.id} made unasked`);
  const runs = (nA - 10) / a.made.makes + nB / b.made.makes;
  for (const [id, had] of Object.entries(before)) {
    const used = (a.made.uses[id] ?? 0) * (nA - 10) / a.made.makes + (b.made.uses[id] ?? 0) * nB / b.made.makes;
    assert.equal(state.supplies[id], had - used, `${id} used does not match what was made`);
  }
  assert.ok(runs > 0);
});

test('a material used up as fast as it is made does not keep its machine from the others it needs', () => {
  const { maker, a, b } = familyWithTwo();
  const state = workshopWith([patternsFrom(a.id)[0].id, patternsFrom(b.id)[0].id]);
  for (const id of Object.keys(state.supplies)) state.supplies[id] = 10000;
  state.owned[maker.id] = 1;
  const runs = { [a.id]: 0, [b.id]: 0 };
  for (let second = 0; second < 120; second++) {
    advance(state, 1);
    // Whatever was made is taken at once, so every run finds none of either on hand.
    for (const material of [a, b]) {
      runs[material.id] += (state.materials[material.id] ?? 0) / material.made.makes;
      state.materials[material.id] = 0;
    }
  }
  assert.ok(runs[a.id] > 0 && runs[b.id] > 0, `runs ${JSON.stringify(runs)}: one was never made`);
  assert.ok(Math.abs(runs[a.id] - runs[b.id]) <= 1, `runs ${JSON.stringify(runs)}: not made in turn`);
});

test('an extra that takes several of a material is crafted even while another uses up the rest of its family as fast as it is made', () => {
  const items = styleKinds.flatMap(kind => kind.options).filter(option => option.uses);
  const familyOf = (/** @type {string} */ id) => materials.find(m => m.id === id)?.family;
  let pairs = 0;
  for (const option of items) {
    for (const [id, n] of Object.entries(option.uses)) {
      const maker = makerOf(/** @type {string} */ (familyOf(id)));
      const rivals = items.filter(rival => Object.keys(rival.uses).some(other => familyOf(other) === familyOf(id))
        && !Object.keys(rival.uses).some(other => Object.hasOwn(option.uses, other)));
      for (const rival of n > 1 ? rivals : []) {
        pairs++;
        const state = workshopWith([option.id, rival.id]);
        for (const supply of Object.keys(state.supplies)) state.supplies[supply] = 1e6;
        for (const material of materials.filter(m => m.family !== familyOf(id))) state.materials[material.id] = 1e6;
        state.stockPlain = 1e6;
        // Far more crafting robots than one material machine can keep busy.
        state.owned = { [maker.id]: 1, stylist: 20 };
        advance(state, 300);
        for (const worn of [option, rival]) assert.ok(state.lastWorn.includes(worn.id), `${option.id} beside ${rival.id}: ${worn.id} was never put on a duck`);
      }
    }
  }
  assert.ok(pairs > 0, 'no extra takes several of a material beside another of its family');
});

test('a material machine makes a run by its recipe, not the batch made by hand', () => {
  const differing = materials.filter(m => m.batchSize !== m.made.makes && patternsFrom(m.id).length > 0);
  assert.ok(differing.length > 0, 'every material makes by hand what a machine run makes');
  for (const material of differing) {
    const maker = makerOf(material.family);
    const state = workshopWith([patternsFrom(material.id)[0].id]);
    for (const id of Object.keys(state.supplies)) state.supplies[id] = 10000;
    // Plenty of whatever else the pattern takes, so that this is what the machine makes.
    for (const other of materials.filter(m => m !== material)) state.materials[other.id] = 1000;
    state.owned[maker.id] = 1;
    const report = advance(state, 1.5 / machineRate(state, maker));
    assert.equal(report.runs[maker.id].done, 1, `${maker.id} did not make exactly one run`);
    assert.equal(state.materials[material.id], material.made.makes, `${material.id} made per run`);
    for (const [id, n] of Object.entries(material.made.uses)) assert.equal(state.supplies[id], 10000 - n, `${id} used for a run of ${material.id}`);
  }
});

test('without raw supplies a material machine waits and says so; the standing order buys what it lacks while there is money', () => {
  const material = materials.find(m => patternsFrom(m.id).length > 0);
  assert.ok(material);
  const maker = makerOf(material.family);
  const state = workshopWith([patternsFrom(material.id)[0].id]);
  state.owned[maker.id] = 1;
  let report = advance(state, 30);
  assert.equal(state.materials[material.id] ?? 0, 0);
  assert.equal(report.runs[maker.id].done, 0);
  assert.equal(report.runs[maker.id].short, 'supplies');

  const order = openRequisitions(state).find(r => r.flag === 'autoSupplies');
  assert.ok(order, 'no standing supply order on offer once a material machine is owned');
  state.funds = order.cost + 100;
  assert.ok(buyRequisition(state, order.id));
  report = advance(state, 30);
  assert.ok((state.materials[material.id] ?? 0) > 0, 'the standing order bought nothing to make it from');
  assert.ok(state.funds < 100, 'the supplies came free');
  assert.ok(report.runs[maker.id].done > 0);

  state.funds = 0;
  for (const id of Object.keys(material.made.uses)) state.supplies[id] = 0;
  report = advance(state, 30);
  assert.equal(report.runs[maker.id].done, 0, 'made something with no supplies and no money');
  assert.equal(report.runs[maker.id].short, 'supplies', 'does not say it waits with no supplies and no money');
});

test('the chain runs by itself: presses mould, the material machines make, a crafting robot paints, crafts and dresses', () => {
  const colour = styleKinds.find(kind => kind.id === 'colour')?.options.find(o => o.paint);
  const hat = styleKinds.find(kind => kind.id === 'hat')?.options.find(o => o.uses);
  assert.ok(colour?.paint && hat?.uses);
  const used = Object.keys(hat.uses).map(id => materials.find(m => m.id === id));
  const state = workshopWith([colour.id, hat.id]);
  state.requisitions.push('standing-order', 'supply-order');
  state.funds = 1000;
  state.owned = { press: 2, stylist: 1 };
  for (const material of used) state.owned[makerOf(material.family).id] = 1;
  advance(state, 120);

  assert.ok(shelvedDucks(state).some(duck => duck.style.colour === colour.id), 'no duck was painted from raw supplies');
  assert.ok(shelvedDucks(state).some(duck => duck.style.hat === hat.id), 'no duck got a hat crafted from a made material');
  assert.ok(shelvedDucks(state).every(duck => [colour.id, plainStyleOf('colour')].includes(duck.style.colour)
    && [hat.id, null].includes(duck.style.hat) && duck.style.accessory === null), 'a duck wears what was never made');
  assert.equal(state.stockPlain + shelvedDucks(state).length, state.ducksMade, 'a duck was lost or made twice');
  assert.equal(state.styledMade, 0, 'nothing was styled by hand');
});

test('a crafting robot buys the raw supplies its paint is mixed from through the standing order, while there is money', () => {
  const colour = styleKinds.find(kind => kind.id === 'colour')?.options.find(o => o.paint);
  const styler = machines.find(m => m.output?.job === 'dress');
  assert.ok(colour?.paint && styler);
  const state = workshopWith([colour.id]);
  state.stockPlain = 1000;
  state.owned[styler.id] = 1;
  let report = advance(state, 30);
  assert.equal(shelvedDucks(state).length, 0, 'painted from nothing');
  assert.equal(report.runs[styler.id].short, 'materials');

  const order = openRequisitions(state).find(r => r.flag === 'autoSupplies');
  assert.ok(order, 'no standing supply order on offer once a crafting robot is owned');
  state.funds = order.cost + 100;
  assert.ok(buyRequisition(state, order.id));
  report = advance(state, 30);
  assert.ok(report.runs[styler.id].done > 0, 'the standing order bought nothing to mix the paint from');
  assert.equal(shelvedDucks(state).length, report.runs[styler.id].done);
  assert.ok(shelvedDucks(state).every(duck => duck.style.colour === colour.id));
  assert.ok(state.funds < 100, 'the supplies came free');

  state.funds = 0;
  for (const id of Object.keys(colour.paint)) state.supplies[id] = 0;
  report = advance(state, 30);
  assert.equal(report.runs[styler.id].done, 0, 'painted with no supplies and no money');
});

test('a standing order switched off for one supply stops reordering that one alone, until it is switched back on', () => {
  // Two materials of one family made from supplies that do not overlap, so one can go without.
  const pair = makers.flatMap(maker => {
    if (maker.output?.job !== 'make') return [];
    const family = maker.output.family;
    const used = materials.filter(m => m.family === family && patternsFrom(m.id).length > 0);
    return used.flatMap(a => used.filter(b => b !== a
      && Object.keys(a.made.uses).every(id => !Object.hasOwn(b.made.uses, id))).map(b => ({ maker, a, b })));
  })[0];
  assert.ok(pair, 'no family has two materials made from different supplies');
  const { maker, a, b } = pair;
  const state = workshopWith([patternsFrom(a.id)[0].id, patternsFrom(b.id)[0].id]);
  state.requisitions.push('supply-order');
  state.funds = 1e6;
  state.owned[maker.id] = 2;
  for (const id of Object.keys(a.made.uses)) assert.ok(switchReorder(state, id, false));
  advance(state, 60);

  assert.equal(state.materials[a.id] ?? 0, 0, `${a.id} made with its standing order off`);
  for (const id of Object.keys(a.made.uses)) assert.equal(state.supplies[id], 0, `${id} reordered while switched off`);
  assert.ok((state.materials[b.id] ?? 0) > 0, `${b.id} stopped too`);

  for (const id of Object.keys(a.made.uses)) switchReorder(state, id, true);
  advance(state, 60);
  assert.ok((state.materials[a.id] ?? 0) > 0, `${a.id} not made once switched back on`);
});

test('with the vinyl order switched off the presses stand idle once the vinyl is gone, and say so', () => {
  const state = createState();
  state.requisitions.push('standing-order');
  state.funds = 1e6;
  state.pricePercent = 1e9;
  state.stockPlain = 1; // a duck in the shop, so the team sees no need to hand over vinyl
  state.owned.press = 2;
  switchReorder(state, VINYL, false);
  advance(state, 120);
  assert.equal(state.supplies[VINYL], 0);
  assert.equal(pressesIdle(state), true);
  const made = state.ducksMade;

  switchReorder(state, VINYL, true);
  assert.equal(pressesIdle(state), false);
  advance(state, 10);
  assert.ok(state.ducksMade > made, 'the presses did not start again');
});

/** The machines whose levels multiply a stat of a material machine's, with that machine. @param {'stat' | 'yieldStat'} which */
function improving(which) {
  return machines.flatMap(improver => {
    const statId = improver.effect?.stat;
    if (!statId) return [];
    const maker = makers.find(m => m.output?.job === 'make' && m.output[which] === statId);
    return maker ? [{ improver, maker, mul: improver.effect.mul }] : [];
  });
}

/** A workshop with one of a material machine, a pattern found that needs one of its materials, and raw supplies aplenty. */
function oneMakerAt(maker) {
  const material = materials.find(m => m.family === maker.output.family && patternsFrom(m.id).length > 0);
  assert.ok(material, `nothing found needs what ${maker.id} makes`);
  const state = workshopWith([patternsFrom(material.id)[0].id]);
  for (const id of Object.keys(state.supplies)) state.supplies[id] = 1e6;
  state.owned[maker.id] = 1;
  return { state, material };
}

test('an upgrade to a material machine\'s speed has it make more runs in the same time, and leaves the other machines as they were', () => {
  const upgrades = improving('stat');
  assert.ok(upgrades.length > 0, 'no upgrade speeds up a material machine');
  for (const { improver, maker, mul } of upgrades) {
    const plain = oneMakerAt(maker).state;
    const upgraded = oneMakerAt(maker).state;
    const others = makers.filter(m => m !== maker).map(m => [m, machineRate({ ...upgraded, owned: { [m.id]: 1 } }, m)]);
    assert.ok(buyMachine(upgraded, improver.id, true));
    const runs = (/** @type {typeof plain} */ state) => advance(state, 600).runs[maker.id].done;
    const [before, after] = [runs(plain), runs(upgraded)];
    assert.ok(Math.abs(after - before * mul) <= 1, `${improver.id}: ${before} runs became ${after}, not ×${mul}`);
    for (const [other, rate] of others) {
      assert.equal(machineRate({ ...upgraded, owned: { [other.id]: 1 } }, other), rate, `${improver.id} changed ${other.id}`);
    }
  }
});

test('research into a material machine\'s yield has each run make more from the same raw supplies', () => {
  const research = improving('yieldStat');
  assert.ok(research.length > 0, 'no research raises what a material machine makes');
  for (const { improver, maker, mul } of research) {
    const { state, material } = oneMakerAt(maker);
    assert.ok(buyMachine(state, improver.id, true));
    const report = advance(state, 1.5 / machineRate(state, maker));
    assert.equal(report.runs[maker.id].done, 1, `${maker.id} did not make exactly one run`);
    assert.equal(state.materials[material.id], material.made.makes * mul, `${improver.id}: ${material.id} made per run`);
    for (const [id, n] of Object.entries(material.made.uses)) assert.equal(state.supplies[id], 1e6 - n, `${improver.id}: ${id} used for a run`);
  }
});

test('research into the presses\' yield has them mould more ducks, from the same vinyl and in the same time', () => {
  const press = machines.find(m => m.output?.job === 'mould');
  const improver = machines.find(m => m.effect && m.effect.stat === press?.output?.yieldStat);
  assert.ok(press && improver, 'nothing raises what the presses get out of their vinyl');
  const after = (/** @type {boolean} */ researched) => {
    const state = createState();
    state.owned[press.id] = 1;
    state.supplies[VINYL] = 1e6;
    if (researched) assert.ok(buyMachine(state, improver.id, true));
    advance(state, 3600);
    return { ducks: state.ducksMade, vinyl: 1e6 - state.supplies[VINYL] };
  };
  const [plain, researched] = [after(false), after(true)];
  assert.ok(Math.abs(researched.ducks - plain.ducks * improver.effect.mul) <= 2, `${plain.ducks} ducks became ${researched.ducks}, not ×${improver.effect.mul}`);
  assert.ok(Math.abs(researched.vinyl - plain.vinyl) <= 1, `they took ${researched.vinyl} vinyl after research, ${plain.vinyl} before`);
});
