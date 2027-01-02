import { test } from 'node:test';
import assert from 'node:assert/strict';

import './unresisted.js';

import { buildMachine, buildWork, buyImprovement, buyRequisition, mineByHand, razeWork, takeField } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { roomOn, suppliesInUse, worksFor } from '../js/game/derived.js';
import { nextStep } from '../js/game/plan.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { fields, HOME } from '../js/data/fields.js';
import { improvements } from '../js/data/improvements.js';
import { ELECTRONICS, materials } from '../js/data/materials.js';
import { LAND } from '../js/data/requisitions.js';
import { COAL, OIL } from '../js/data/supplies.js';
import { generator, heat, sitesFor, workById, works } from '../js/data/works.js';
import { models } from '../js/ui/map/models.js';
import { sectors } from '../js/data/sectors.js';
import { drawWorks } from '../js/ui/map/built.js';

const plants = works.filter(work => work.gives);
const found = works.filter(work => work.research);
/** What each kind of plant can burn, by id. */
const fuels = [...new Set(plants.flatMap(({ burns }) => burns ?? []))];
/** Whether a field yields what one of the works needs there. */
const fits = ({ digs, standsBy }, { yields }) => [digs, standsBy].every(needed => needed === undefined || yields.includes(needed));
const mineOf = raw => works.find(work => work.digs === raw).id;
const near = (a, b) => Math.abs(a - b) < 1e-6;

/** All of the land as the AI's own, all it can find out about power found out, more than enough to build with, and nothing to burn. */
function landed() {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  for (const id of Object.keys(state.supplies)) state.supplies[id] = 0;
  state.materials = Object.fromEntries(materials.filter(({ onLand }) => onLand).map(({ id }) => [id, 1e6]));
  state.madeAt[ELECTRONICS] = 0;
  // Both of the first works built once, as nobody gets this far without them.
  state.owned = { steelworks: 0, 'concrete-works': 0 };
  state.fieldsTaken = [...fields.keys()].filter(id => id !== HOME);
  for (const { id, opens } of improvements) if (opens) assert.ok(buyImprovement(state, id, true));
  return state;
}

/** A field beside the first that yields something, if there is any. */
const besideWith = yielded => fields.get(HOME).neighbours.find(id => fields.get(id).yields.includes(yielded));

/** Has the factory need this much more power, in whole numbers. */
function needing(state, power) {
  state.supplies.sand = state.supplies.limestone = 1e6;
  for (let need = 0; need < power; need += 1) assert.ok(buildMachine(state, 'concrete-works', true));
}

test('what has to be found out about is built only then, and only where a field yields what it needs there', () => {
  assert.ok(found.length > 0);
  const state = landed(), known = structuredClone(state.improved);
  for (const work of found) {
    const fit = [...fields.values()].filter(field => fits(work, field)).map(({ id }) => id);
    state.improved = {};
    for (const id of fields.keys()) assert.ok(!worksFor(state, id).includes(work) && !buildWork(state, id, work.id), `${work.id} unheard of in ${id}`);
    state.improved = known;
    const built = [...fields.keys()].filter(id => buildWork(state, id, work.id) && razeWork(state, id, work.id));
    assert.deepEqual(built, fit, work.id);
    assert.ok(fit.length > 0, `there is no field for ${work.id}`);
  }
  assert.ok(Object.values(state.materials).every(n => n === 1e6), 'not everything came back');
});

/** All the power there is at the moment. @param {import('../js/game/circuit.js').Circuit} now */
const madeIn = ({ power }) => Object.values(power.plants).reduce((sum, made) => sum + made, power.generator);

test('each kind of plant runs the factory on its own, and only what burns something uses anything up', () => {
  for (const work of plants) {
    const state = landed();
    const field = work.standsBy ? besideWith(work.standsBy) ?? [...fields.values()].find(one => fits(work, one)).id : besideWith('uranium');
    assert.ok(buildWork(state, field, work.id));
    needing(state, 3);
    if (work.burns) state.supplies[work.burns] = 1e4;
    const before = { ...state.supplies };
    advance(state, 100);
    const now = circuit(state);
    assert.ok(near(madeIn(now), 3), `${work.id} brings ${madeIn(now)}`);
    // Where it burns coal, the generator beside the factory does its share.
    if (work.burns !== generator.burns) assert.equal(now.power.generator, 0);
    for (const id of fuels) {
      const burnt = before[id] - state.supplies[id];
      assert.ok(near(burnt, work.burns === id ? 100 * 3 / heat[id] : 0), `${work.id} takes ${burnt} ${id}`);
    }
  }
});

test('what burns nothing gives first, even from far away, and saves the coal', () => {
  const state = landed();
  const sunny = besideWith('sun');
  assert.ok(buildWork(state, sunny, 'solar-park') && buildWork(state, 'illinois', 'coal-plant'));
  state.supplies[COAL] = 1e4;
  const { gives } = workById('solar-park'), enough = Math.floor(gives);
  needing(state, enough);
  advance(state, 60);
  assert.equal(state.supplies[COAL], 1e4, 'coal was burnt while the sun was enough');
  needing(state, 2);
  const now = circuit(state);
  assert.ok(near(madeIn(now), enough + 2) && near(now.supplies[COAL], -(enough + 2 - gives) / heat[COAL]));
});

test('of the plants that use up a fuel, the one that gets the most out of it gives first', () => {
  const state = landed(), [first, second] = ['fusion-plant', 'nuclear-plant'].map(workById);
  assert.ok(heat[first.burns] > heat[second.burns] && heat[second.burns] > heat[COAL]);
  // The nearer a plant is, the later its turn.
  assert.ok(buildWork(state, 'illinois', 'coal-plant') && buildWork(state, 'british-columbia', second.id) && buildWork(state, 'quebec', first.id));
  for (const id of fuels) state.supplies[id] = 1e4;
  const used = () => fuels.filter(id => circuit(state).supplies[id] < 0);
  needing(state, 5);
  assert.deepEqual(used(), [first.burns]);
  state.supplies[first.burns] = 0;
  assert.deepEqual(used(), [second.burns]);
  state.supplies[second.burns] = 0;
  assert.deepEqual(used(), [COAL]);
});

test('living on fire alone uses up what mines bring, and living on the rest alone takes more plants, and more room for each', () => {
  const [burning, living] = [plants.filter(({ burns }) => burns), plants.filter(({ burns }) => !burns)];
  for (const { id, burns, gives } of burning) {
    const { rate } = workById(mineOf(burns));
    assert.ok(gives / heat[burns] > rate / 2, `one mine feeds many of the ${id}`);
    for (const other of living) assert.ok(other.gives < gives && sitesFor(other) > sitesFor(workById(id)), `${other.id} is no worse than the ${id}`);
  }
  // Mines and pumps must still bring up more than their own power takes, or the first factory never starts and a plant is a trap.
  for (const fuel of fuels) {
    const mine = workById(mineOf(fuel));
    assert.ok(mine.rate * heat[fuel] > mine.takes, `${mine.id} takes more than it is good for`);
  }
});

test('what lives on sun, wind or water takes up its sites, is not built where too few are left, and frees them again', () => {
  for (const work of plants.filter(({ burns }) => !burns)) {
    const state = landed(), { id: field } = [...fields.values()].find(one => fits(work, one)), takes = sitesFor(work), free = roomOn(state, field);
    const have = JSON.stringify(state.materials);
    assert.ok(takes > 1 && free >= takes, `${work.id} on ${field}`);
    assert.ok(buildWork(state, field, work.id));
    assert.equal(roomOn(state, field), free - takes, work.id);
    while (roomOn(state, field) >= takes) assert.ok(buildWork(state, field, 'coal-plant'));
    const before = JSON.stringify([state.works, state.materials]);
    assert.ok(roomOn(state, field) > 0 && !buildWork(state, field, work.id) && !buildWork(state, field, work.id, true), `${work.id} with too little room`);
    assert.equal(JSON.stringify([state.works, state.materials]), before);
    assert.ok(buildWork(state, field, 'coal-plant'), 'what takes one site still fits');
    while (state.works[field]) assert.ok(razeWork(state, field, Object.keys(state.works[field])[0]));
    assert.deepEqual([roomOn(state, field), JSON.stringify(state.materials)], [free, have]);
  }
});

test('what only a plant has a use for is neither dug by hand nor listed before that plant is found out about', () => {
  for (const { digs, research } of works.filter(work => work.digs && work.research)) {
    const state = landed(), field = [...fields.values()].find(({ yields }) => yields.includes(digs)).id;
    const listed = () => suppliesInUse(state).some(({ id }) => id === digs);
    const known = structuredClone(state.improved);
    delete state.improved[research];
    mineByHand(state, field);
    assert.ok(state.supplies[digs] === 0 && !listed(), `${digs} before`);
    state.improved = known;
    assert.ok(mineByHand(state, field) && state.supplies[digs] === 1 && listed(), `${digs} after`);
  }
});

test('an oil plant burns oil and none of what is left over, goes before the refinery, and says when it is oil that is short', () => {
  const state = landed(), field = besideWith('uranium');
  assert.ok(buildWork(state, field, 'oil-plant'));
  needing(state, 4);
  state.supplies[OIL] = 1000;
  state.materials.felt = 0;
  advance(state, 60);
  assert.ok(near(madeIn(circuit(state)), 4));
  assert.deepEqual(circuit(state).lacksFuel, [COAL], 'the generator has no coal');

  state.materials.felt = 500;
  const { burnt, supplies } = circuit(state);
  assert.ok(burnt > 0 || supplies[OIL] < 0);
  assert.ok(near(burnt * heat.leftover - supplies[OIL] * heat[OIL], 4), 'both together make what is needed');
  state.materials.felt = 0;

  // A pump that brings more than the plant takes, but less than it and the refineries together would.
  state.improved['deeper-mines'] = 2;
  assert.ok(buildWork(state, 'louisiana', mineOf(OIL)));
  for (let i = 0; i < 2; i++) assert.ok(buildMachine(state, 'refinery', true));
  advance(state, 3000);
  const now = circuit(state);
  assert.ok(now.power.rest === 1 && now.machines.refinery.short === 'supplies', 'the refineries leave the plant too little');
  assert.ok(now.machines.refinery.runs > 0);

  assert.ok(razeWork(state, 'louisiana', mineOf(OIL)));
  state.supplies[OIL] = 0;
  assert.deepEqual(circuit(state).lacksFuel.sort(), [COAL, OIL].sort());
});

test('the first of each new kind of plant is told of once it gives power, and not before', () => {
  const rawIn = id => fields.get(id).yields.find(raw => works.some(({ digs }) => digs === raw));
  for (const work of plants.filter(plant => plant.research)) {
    const state = landed(), line = `first-${work.id}`;
    state.improved['denser-building'] = 1; // room for two of each
    const { id: field, neighbours } = [...fields.values()].find(one => fits(work, one) && one.neighbours.some(rawIn));
    assert.ok(buildWork(state, field, work.id) && buildWork(state, field, work.id));
    if (work.burns) state.supplies[work.burns] = 100;
    const told = () => state.log.filter(({ id }) => id === line).length;
    advance(state, 5);
    assert.equal(told(), 0, `${work.id} gives nobody any power yet`);
    const mine = neighbours.find(rawIn);
    assert.ok(buildWork(state, mine, mineOf(rawIn(mine))));
    advance(state, 30);
    assert.equal(told(), 1, line);
  }
});

test('the plan sends the AI to find out about another kind of plant once it has electronics, until it has', () => {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  Object.assign(state.madeAt, { concrete: 0, [ELECTRONICS]: 0 });
  Object.assign(state.owned, { steelworks: 1, 'concrete-works': 1 });
  assert.ok(takeField(state, 'saskatchewan', true) && buildWork(state, HOME, mineOf('coal'), true) && buildWork(state, 'saskatchewan', 'coal-plant', true));
  assert.equal(nextStep(state).id, 'energy');
  assert.ok(buyImprovement(state, 'renewables', true));
  assert.notEqual(nextStep(state).id, 'energy');
});

test('all that is drawn on the map has a model by day and by night, and smoke rises only from what burns something and is at work', () => {
  const state = landed();
  for (const work of works) {
    const field = [...fields.values()].find(({ id }) => worksFor(state, id).some(({ id: fits }) => fits === work.id) && !state.works[id]).id;
    assert.ok(buildWork(state, field, work.id), work.id);
  }
  const drawnFor = now => sectors.map(({ id }) => drawWorks(state, now, id)).join('');
  const smoking = drawn => [...drawn.matchAll(/#model-([a-z-]+)-smoke/g)].map(([, id]) => id);
  assert.deepEqual(smoking(drawnFor(circuit(state))), []);
  const atWork = { ...circuit(state), works: new Map(Object.entries(state.works).map(([id, there]) => [id, Object.fromEntries(Object.keys(there).map(work => [work, 1]))])) };
  const drawn = drawnFor(atWork);
  assert.deepEqual(smoking(drawn).sort(), works.filter(work => work.burns).map(({ id }) => id).sort());
  for (const look of ['day', 'night']) {
    const there = models(look);
    for (const [, name] of drawn.matchAll(/href="#([^"]+)"/g)) assert.ok(there.includes(`id="${name}"`), `${name} by ${look}`);
  }
});
