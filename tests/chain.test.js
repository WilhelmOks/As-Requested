import { test } from 'node:test';
import assert from 'node:assert/strict';

import { machines } from '../js/data/machines.js';
import { materials } from '../js/data/materials.js';
import { styleKinds } from '../js/data/styles.js';
import { buyMachine, buyRequisition, switchMaking, switchReorder } from '../js/game/actions.js';
import { hasMakingSwitch, machineRate, machinesMake, openRequisitions, pressesIdle, visibleMachines } from '../js/game/derived.js';
import { VINYL } from '../js/data/supplies.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { plainStyle } from '../js/game/style.js';

/** A kind's plain choice. @param {string} kindId */
const plainStyleOf = kindId => plainStyle()[kindId];

const makers = machines.filter(m => m.output?.job === 'make');
/** @param {string} family */
const makerOf = family => {
  const maker = makers.find(m => m.output?.job === 'make' && m.output.family === family);
  if (!maker) throw new Error(`No machine makes the ${family} family.`);
  return maker;
};

/** The pattern options painted with or crafted from a material, cheapest to find first. @param {string} materialId */
const patternsFrom = materialId => styleKinds.flatMap(kind => kind.options)
  .filter(option => option.paint === materialId || Object.hasOwn(option.recipe?.uses ?? {}, materialId))
  .sort((a, b) => a.researchCost - b.researchCost);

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
  state.price = 1e9; // nothing sells, so the shop keeps what is made
  return state;
}

test('every material belongs to a family that exactly one machine makes', () => {
  for (const material of materials) {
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

test('a machine that lets each material be switched skips the ones switched off, and says when nothing is left on', () => {
  const maker = makers.find(m => m.output?.job === 'make' && m.output.materialSwitch);
  assert.ok(maker?.output?.job === 'make', 'no machine lets its materials be switched');
  const family = maker.output.family;
  const [kept, dropped] = materials.filter(m => m.family === family && patternsFrom(m.id).length > 0);
  assert.ok(kept && dropped, `the ${family} family has fewer than two materials patterns use`);
  const state = workshopWith([patternsFrom(kept.id)[0].id, patternsFrom(dropped.id)[0].id]);
  for (const id of Object.keys(state.supplies)) state.supplies[id] = 10000;

  assert.equal(hasMakingSwitch(state, dropped), false, 'a switch before there is a machine to switch');
  state.owned[maker.id] = 1;
  assert.equal(hasMakingSwitch(state, dropped), true);
  assert.equal(machinesMake(state, dropped), true, 'switched off to begin with');
  assert.ok(switchMaking(state, dropped.id, false));
  advance(state, 60);
  assert.ok((state.materials[kept.id] ?? 0) > 0, `${kept.id} was not made`);
  assert.equal(state.materials[dropped.id] ?? 0, 0, `${dropped.id} was made while switched off`);

  assert.ok(switchMaking(state, kept.id, false));
  const report = advance(state, 30);
  assert.equal(report.runs[maker.id].done, 0);
  assert.equal(report.runs[maker.id].short, 'chosen', 'does not say everything is switched off');

  assert.ok(switchMaking(state, dropped.id, true));
  advance(state, 30);
  assert.ok((state.materials[dropped.id] ?? 0) > 0, `${dropped.id} was not made once switched on again`);
});

test('a material whose machine does not let each be switched has no switch', () => {
  const plain = materials.find(m => { const o = makerOf(m.family).output; return o?.job === 'make' && !o.materialSwitch; });
  assert.ok(plain, 'every machine lets its materials be switched');
  const state = workshopWith([]);
  state.owned[makerOf(plain.family).id] = 1;
  assert.equal(hasMakingSwitch(state, plain), false);
  assert.throws(() => switchMaking(state, plain.id, false));
});

test('a material machine makes a run by its recipe, not the batch made by hand', () => {
  const differing = materials.filter(m => m.batchSize !== m.made.makes && patternsFrom(m.id).length > 0);
  assert.ok(differing.length > 0, 'every material makes by hand what a machine run makes');
  for (const material of differing) {
    const maker = makerOf(material.family);
    const state = workshopWith([patternsFrom(material.id)[0].id]);
    for (const id of Object.keys(state.supplies)) state.supplies[id] = 10000;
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

test('the chain runs by itself: presses mould, a material machine makes, a crafting machine crafts, a styling machine dresses', () => {
  const colour = styleKinds.find(kind => kind.id === 'colour')?.options.find(o => o.paint);
  const hat = styleKinds.find(kind => kind.id === 'hat')?.options.find(o => o.recipe);
  assert.ok(colour?.paint && hat?.recipe);
  const used = [colour.paint, ...Object.keys(hat.recipe.uses)].map(id => materials.find(m => m.id === id));
  const state = workshopWith([colour.id, hat.id]);
  state.requisitions.push('standing-order', 'supply-order');
  state.funds = 1000;
  state.owned = { press: 2, crafter: 1, stylist: 1 };
  for (const material of used) state.owned[makerOf(material.family).id] = 1;
  advance(state, 120);

  assert.ok(state.stockStyled.some(duck => duck.style.colour === colour.id), 'no duck was painted with paint made by a machine');
  assert.ok(state.stockStyled.some(duck => duck.style.hat === hat.id), 'no duck got a hat crafted from a made material');
  assert.ok(state.stockStyled.every(duck => [colour.id, plainStyleOf('colour')].includes(duck.style.colour)
    && [hat.id, null].includes(duck.style.hat) && duck.style.accessory === null), 'a duck wears what was never made');
  assert.equal(state.stockPlain + state.stockStyled.length, state.ducksMade, 'a duck was lost or made twice');
  assert.equal(state.styledMade, 0, 'nothing was styled by hand');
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
  state.price = 1e9;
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

test('research into the presses\' yield has them mould the same ducks from less vinyl', () => {
  const press = machines.find(m => m.output?.job === 'mould');
  const improver = machines.find(m => m.effect && m.effect.stat === press?.output?.yieldStat);
  assert.ok(press && improver, 'nothing raises what the presses get out of their vinyl');
  const ducks = 10;
  const used = (/** @type {boolean} */ researched) => {
    const state = createState();
    state.price = 1e9; // nothing sells, so the shop keeps what is made
    state.owned[press.id] = 1;
    if (researched) assert.ok(buyMachine(state, improver.id, true));
    const before = state.supplies[VINYL];
    while (state.ducksMade < ducks) advance(state, 0.1);
    return before - state.supplies[VINYL];
  };
  const [plain, researched] = [used(false), used(true)];
  assert.ok(Math.abs(researched - plain / improver.effect.mul) < 1e-9, `${ducks} ducks took ${researched} vinyl after research, ${plain} before`);
});
