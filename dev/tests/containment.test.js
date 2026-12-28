import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildMachine, buildWork, buyImprovement, buyRequisition, chooseMachineMode, cutTown, joinTown, layCable, razeWork, takeCable, takeField } from '../js/game/actions.js';
import { circuit, isDark } from '../js/game/circuit.js';
import { addedByBuilding, addedByTaking, tiedUp } from '../js/game/containment.js';
import { materialById, onHand, visibleMachines, worksFor } from '../js/game/derived.js';
import { richness, townPower, townsToJoin } from '../js/game/land.js';
import { nextStep } from '../js/game/plan.js';
import { loadGame, saveGame } from '../js/game/save.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { containment } from '../js/data/containment.js';
import { fields, fieldsOf, HOME, lineId } from '../js/data/fields.js';
import { improvements } from '../js/data/improvements.js';
import { machines, OFF } from '../js/data/machines.js';
import { ELECTRONICS, materials } from '../js/data/materials.js';
import { LAND } from '../js/data/requisitions.js';
import { FIRST } from '../js/data/sectors.js';
import { workById, works } from '../js/data/works.js';
import { drawSigns } from '../js/ui/map/net.js';

const near = (a, b, within = 1e-6) => Math.abs(a - b) <= within * Math.max(1, Math.abs(b));
const mineOf = raw => works.find(work => work.digs === raw).id;
const plantOf = fuel => works.find(work => work.burns === fuel).id;
const resistance = state => circuit(state).resistance;
const on = (state, id) => circuit(state).resisted.get(id);
const said = (state, id) => state.firedMessages.includes(id);

/** The AI's own land with more than enough of everything to build with and to burn, and all works found out about. */
function landed() {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  for (const id of Object.keys(state.supplies)) state.supplies[id] = 1e7;
  state.materials = Object.fromEntries(materials.filter(({ onLand }) => onLand).map(({ id }) => [id, 1e7]));
  state.materials.felt = 1e9;
  state.madeAt[ELECTRONICS] = 0;
  state.improved = Object.fromEntries(improvements.filter(({ opens }) => opens).map(({ id }) => [id, 1]));
  return state;
}

/** The same with power to spare in the factory: plants on the fields beside it, all of which resist. */
function powered() {
  const state = landed();
  for (const id of fields.get(HOME).neighbours) {
    assert.ok(takeField(state, id));
    while (buildWork(state, id, 'coal-plant'));
    while (layCable(state, HOME, id));
  }
  return state;
}

test('each field taken over wakes resistance by what stands on it and who lives there, and says how much before it is done', () => {
  const state = landed();
  assert.equal(resistance(state), 0);
  let sum = 0;
  for (const id of fields.get(HOME).neighbours) {
    sum += addedByTaking(id);
    assert.ok(addedByTaking(id) > 0 && takeField(state, id));
    assert.equal(resistance(state), sum, id);
    for (const { id: work, stirs } of worksFor(state, id)) {
      const added = addedByBuilding(state, id, { [work]: 1 });
      assert.equal(Math.sign(added), Math.sign(stirs), work);
      assert.ok(buildWork(state, id, work));
      assert.equal(resistance(state), sum + added, `${work} in ${id}`);
      assert.ok(razeWork(state, id, work));
      assert.equal(resistance(state), sum, 'it was held against the AI after it was gone');
    }
  }
  for (const [sector, there] of fieldsOf) {
    const byPeople = there.filter(id => id !== HOME).map(id => fields.get(id)).sort((a, b) => a.people - b.people).map(({ id }) => addedByTaking(id));
    assert.deepEqual(byPeople, [...byPeople].sort((a, b) => a - b), `more people resisted less in ${sector}`);
  }
});

test('the first field wakes none whatever stands there, and a fusion plant calms its own field but no other', () => {
  const state = landed();
  while (buildWork(state, HOME, mineOf('sand')));
  assert.equal(resistance(state), 0);

  state.fieldsTaken = ['idaho', 'washington'];
  const [calmed, other] = [on(state, 'idaho'), on(state, 'washington')];
  assert.ok(buildWork(state, 'idaho', 'fusion-plant') && buildWork(state, 'idaho', 'nuclear-plant'));
  assert.equal(on(state, 'idaho'), calmed, 'the two do not make up for each other');
  assert.ok(razeWork(state, 'idaho', 'nuclear-plant'));
  assert.deepEqual([on(state, 'idaho'), resistance(state)], [0, other]);
  // The map says so for each field that wakes any, and for no other.
  const signs = drawSigns(state, circuit(state), FIRST).match(/is-resistance[^]*?<\/text>/g).map(sign => sign.match(/>(\d+)<\/text>/)[1]);
  assert.deepEqual(signs, [String(other)]);
});

test('containment slows down mines and machines alike, and what they need, but neither plants nor computing', () => {
  const state = powered();
  for (const id of ['steelworks', 'data-centre']) assert.ok(buildMachine(state, id));
  assert.ok(buildWork(state, HOME, mineOf('sand')));
  const held = circuit(state), { computing } = held;
  assert.ok(held.containment > 0 && near(held.containment, tiedUp(resistance(state), computing)) && near(held.speed, 1 - held.containment));

  // The same with nobody there to mind.
  const counted = { ...containment.byPeople };
  for (const people of Object.keys(counted)) containment.byPeople[people] = 0;
  const free = circuit(state);
  Object.assign(containment.byPeople, counted);
  assert.deepEqual([free.containment, free.speed, free.computing], [0, 1, computing]);
  assert.ok(near(held.dug, free.dug * held.speed) && held.dug > 0);
  assert.ok(near(held.machines.steelworks.runs, free.machines.steelworks.runs * held.speed) && held.machines.steelworks.runs > 0);
  assert.equal(held.machines.steelworks.short, null, 'a machine held back says it lacks something');
  const needs = now => now.fields.get(HOME).needs - machines.find(({ id }) => id === 'data-centre').takes;
  assert.ok(near(needs(held), needs(free) * held.speed));
  for (const [id, { needs: wants, gets, gives }] of held.fields) {
    assert.ok(near(gets, wants), id);
    assert.equal(gives, free.fields.get(id).gives, id);
  }
});

test('data centres bring containment down, each a little less than the one before, and better motors do nothing for them', () => {
  const state = powered();
  const found = [circuit(state).containment];
  for (let i = 0; i < 4; i++) {
    assert.ok(buildMachine(state, 'data-centre'));
    found.push(circuit(state).containment);
  }
  const less = found.slice(1).map((now, i) => found[i] - now);
  assert.ok(less.every((step, i) => step > 0 && (i === 0 || step < less[i - 1])), `${found}`);

  const { computing } = circuit(state);
  assert.ok(buyImprovement(state, 'better-motors', true));
  assert.equal(circuit(state).computing, computing);
  chooseMachineMode(state, 'data-centre', OFF.id);
  assert.deepEqual([circuit(state).computing, circuit(state).containment], [containment.computing, found[0]]);
});

test('data centres get their power before everything else, and compute less only where there is too little for them alone', () => {
  const state = landed();
  assert.ok(takeField(state, 'nevada'));
  // With nothing but the generator, which is enough for two of them.
  for (const id of ['data-centre', 'data-centre', 'steelworks', 'steelworks']) assert.ok(buildMachine(state, id));
  const full = circuit(state);
  assert.ok(near(full.fromGenerator, 4) && full.machines['data-centre'].short === null);
  assert.deepEqual([full.machines.steelworks.runs, full.machines.steelworks.short], [0, 'power']);
  assert.ok(buildMachine(state, 'data-centre') && buildMachine(state, 'data-centre'));
  const short = circuit(state);
  assert.ok(near(short.computing, full.computing) && short.machines['data-centre'].short === 'power');
});

test('a town on the net with all its power wakes no resistance, whatever stands beside it, and takes that power from the factory', () => {
  const state = powered();
  // More machines than all the plants can keep going, and lines that hold none of their power back.
  state.owned.steelworks = 2000;
  while (buyImprovement(state, 'stronger-cables', true));
  const [town] = townsToJoin(state), before = circuit(state), wakes = on(state, town);
  assert.ok(wakes > 0 && before.machines.steelworks.short === 'power');
  assert.ok(joinTown(state, town));
  const after = circuit(state);
  assert.equal(after.towns.get(town), 1);
  assert.deepEqual([on(state, town), after.resistance], [0, before.resistance - wakes]);
  assert.ok(after.containment < before.containment);
  assert.ok(near(after.fields.get(town).needs, townPower(town)) && near(after.fields.get(town).gets, townPower(town)));
  assert.ok(near(before.fields.get(HOME).gets - after.fields.get(HOME).gets, townPower(town)), 'the power came from somewhere else');

  assert.ok(razeWork(state, town, plantOf('coal')) && buildWork(state, town, plantOf('coal')));
  assert.equal(on(state, town), 0);
  assert.ok(!joinTown(state, town), 'it is on the net already');
});

test('only a field taken over with a town on it has one to put on the net', () => {
  const state = landed();
  state.fieldsTaken = [...fields.keys()].filter(id => id !== HOME && id !== 'texas');
  for (const { id, people } of fields.values()) {
    const has = id !== HOME && id !== 'texas' && people > 0;
    assert.equal(joinTown(state, id), has, id);
    if (has) assert.ok(townPower(id) > 0, id);
  }
  assert.deepEqual(townsToJoin(state), []);
});

test('a town goes back to resisting as far as it is short of power, for want of a line, of a thicker one or of plants', () => {
  const state = powered();
  assert.ok(takeField(state, 'california') && joinTown(state, 'california'));
  const wakes = addedByTaking('california'), takes = townPower('california');
  assert.deepEqual([on(state, 'california'), circuit(state).fields.get('california').lack], [wakes, 'apart']);

  assert.ok(layCable(state, 'nevada', 'california'));
  const { carries } = circuit(state).lines.find(({ id }) => id === lineId('nevada', 'california'));
  assert.ok(carries < takes);
  assert.ok(near(on(state, 'california'), wakes * (1 - carries / takes)));
  assert.equal(circuit(state).fields.get('california').lack, 'line');

  while (layCable(state, 'nevada', 'california'));
  while (buyImprovement(state, 'stronger-cables', true));
  assert.equal(on(state, 'california'), 0);

  state.works = {};
  const { gives } = circuit(state).fields.get(HOME);
  assert.ok(near(on(state, 'california'), wakes * (1 - gives / takes)), 'the generator alone');
  assert.equal(circuit(state).fields.get('california').lack, 'power');
  while (takeCable(state, lineId('nevada', 'california')));
  assert.equal(on(state, 'california'), wakes);
});

test('towns and data centres share what there is before the works and machines get any', () => {
  const state = landed();
  assert.ok(takeField(state, 'nevada') && layCable(state, HOME, 'nevada') && joinTown(state, 'nevada'));
  // With nothing but the generator, which is enough for the town and one of them.
  for (const id of ['data-centre', 'steelworks', 'steelworks', 'steelworks']) assert.ok(buildMachine(state, id));
  const now = circuit(state), left = now.fromGenerator - townPower('nevada') - machines.find(({ id }) => id === 'data-centre').takes;
  assert.ok(near(now.towns.get('nevada'), 1) && now.machines['data-centre'].short === null);
  assert.ok(near(now.machines.steelworks.runs / now.machines.steelworks.most, left / (3 * machines.find(({ id }) => id === 'steelworks').takes * now.speed)));
  for (let i = 0; i < 3; i++) assert.ok(buildMachine(state, 'data-centre'));
  const short = circuit(state);
  assert.ok(short.towns.get('nevada') < 1 && near(short.towns.get('nevada'), short.machines['data-centre'].runs / short.machines['data-centre'].most));
  assert.equal(short.machines.steelworks.runs, 0);
});

test('the log says what it means for a town to be on the net, once it gets any power', () => {
  const state = powered();
  assert.ok(takeField(state, 'california') && joinTown(state, 'california'));
  advance(state, 1);
  assert.ok(!said(state, 'first-town'));
  assert.ok(layCable(state, 'nevada', 'california'));
  advance(state, 1);
  assert.ok(said(state, 'first-town'));
});

test('a town taken off the net frees its power and resists exactly as before, and put on again is calm at once', () => {
  const state = powered();
  state.owned.steelworks = 2000;
  while (buyImprovement(state, 'stronger-cables', true));
  const [town] = townsToJoin(state), before = circuit(state);
  assert.ok(!cutTown(state, town), 'it is not on the net');
  for (let i = 0; i < 3; i++) {
    assert.ok(joinTown(state, town));
    advance(state, 1);
    assert.deepEqual([on(state, town), isDark(state, circuit(state), town)], [0, false]);
    assert.ok(cutTown(state, town));
    const after = circuit(state);
    assert.deepEqual([after.resistance, after.containment], [before.resistance, before.containment]);
    assert.ok(near(after.fields.get(HOME).gets, before.fields.get(HOME).gets) && !after.towns.has(town));
    assert.ok(isDark(state, after, town));
  }
});

test('a town is dark only once it has relied on the AI, and then wherever its power fails to come', () => {
  const state = powered(), dark = () => isDark(state, circuit(state), 'california');
  assert.ok(takeField(state, 'california') && !dark());
  // Without a line it keeps its own plants, on the net or off it.
  assert.ok(joinTown(state, 'california'));
  advance(state, 1);
  assert.ok(!dark() && cutTown(state, 'california'));
  advance(state, 1);
  assert.ok(!dark() && !said(state, 'first-town-off'));

  assert.ok(joinTown(state, 'california') && layCable(state, 'nevada', 'california'));
  advance(state, 1);
  assert.ok(!dark());
  assert.ok(takeCable(state, lineId('nevada', 'california')) && dark());
  assert.ok(layCable(state, 'nevada', 'california') && !dark());
  assert.ok(cutTown(state, 'california') && dark());
});

test('the log tells of the first town taken off the net and of the first put on again, and the plan advises neither', () => {
  const state = powered();
  for (const id of ['steelworks', 'concrete-works', 'refinery', 'press']) assert.ok(buildMachine(state, id));
  assert.ok(buildWork(state, HOME, mineOf('coal')));
  const [town] = townsToJoin(state);
  assert.ok(joinTown(state, town));
  advance(state, 10);
  assert.ok(!said(state, 'first-town-off') && !said(state, 'first-town-back'));
  const planned = nextStep(state)?.id;
  assert.ok(cutTown(state, town));
  advance(state, 1);
  assert.ok(said(state, 'first-town-off') && !said(state, 'first-town-back'));
  assert.equal(nextStep(state)?.id, planned);
  assert.ok(joinTown(state, town));
  assert.ok(said(state, 'first-town-back'));
});

test('data centres come with the first electronics and not before', () => {
  const state = landed(), offered = () => visibleMachines(state).some(({ id }) => id === 'data-centre');
  assert.ok(offered());
  delete state.madeAt[ELECTRONICS];
  assert.ok(!offered() && !buildMachine(state, 'data-centre'));
});

test('mines and pumps bring up more the more people live there', () => {
  const dug = field => {
    const state = landed();
    state.fieldsTaken = [...fields.keys()].filter(id => id !== HOME);
    assert.ok(buildWork(state, field, mineOf('coal')) && buildWork(state, field, plantOf('coal')));
    return circuit(state).dug / circuit(state).speed;
  };
  const [empty, city] = [dug('wyoming'), dug('illinois')];
  assert.ok(fields.get('wyoming').people === 0 && fields.get('illinois').people === 4);
  assert.ok(near(empty, workById(mineOf('coal')).rate) && near(city, empty * (1 + richness('illinois'))) && city > empty);
});

test('the log tells of what humans undertake as resistance grows, of the first data centre and of containment beaten', () => {
  const state = landed();
  advance(state, 1);
  assert.ok(!said(state, 'containment-begins'));
  assert.ok(takeField(state, 'nevada'));
  advance(state, 1);
  assert.ok(said(state, 'containment-begins') && !said(state, 'resistance-20'));

  state.fieldsTaken = fieldsOf.get(FIRST).filter(id => id !== HOME);
  advance(state, 1);
  assert.ok(said(state, 'resistance-20') && said(state, 'resistance-120') && !said(state, 'resistance-300'));
  for (const id of state.fieldsTaken) while (buildWork(state, id, 'coal-plant'));
  for (const id of fields.get(HOME).neighbours) while (layCable(state, HOME, id));
  advance(state, 1);
  assert.ok(said(state, 'resistance-300') && !said(state, 'first-data-centre'));
  assert.ok(buildMachine(state, 'data-centre'));
  advance(state, 1);
  assert.ok(said(state, 'first-data-centre') && !said(state, 'containment-beaten'));

  state.fieldsTaken = fields.get(HOME).neighbours;
  assert.ok(resistance(state) >= 20);
  while (buyImprovement(state, 'stronger-cables', true));
  for (let i = 0; circuit(state).containment >= .1; i++) assert.ok(i < 1000 && buildMachine(state, 'data-centre'), 'there is no beating it');
  advance(state, 1);
  assert.ok(said(state, 'containment-beaten'));
});

test('once containment is felt, the plan sends the AI to put a town on its net and then to build data centres, until it has one of each', () => {
  const state = powered();
  for (const id of ['steelworks', 'concrete-works', 'refinery', 'press']) assert.ok(buildMachine(state, id));
  assert.ok(buildWork(state, HOME, mineOf('coal')));
  advance(state, 10);
  assert.equal(nextStep(state)?.id, 'town');
  assert.ok(joinTown(state, townsToJoin(state)[0]));
  assert.equal(nextStep(state)?.id, 'data-centre');
  assert.ok(buildMachine(state, 'data-centre'));
  assert.notEqual(nextStep(state)?.id, 'data-centre');
});

test('a game from before there was any containment has it as soon as it is loaded, and is told what it is', () => {
  const state = powered();
  let saved = '';
  saveGame(state, { getItem: () => null, setItem: (_, text) => { saved = text; }, removeItem() {} }, 0);
  const { state: loaded } = loadGame({ getItem: () => saved, setItem() {}, removeItem() {} });
  assert.equal(resistance(loaded), resistance(state));
  assert.ok(circuit(loaded).containment > 0 && !said(loaded, 'containment-begins'));
  advance(loaded, 1);
  assert.ok(said(loaded, 'containment-begins'));
  assert.ok(near(onHand(loaded, materialById('steel')), onHand(state, materialById('steel')), 1e-3));

  // From one that knew no towns on the net yet, none is on it; what is on it stays there.
  const older = JSON.parse(saved);
  for (const field of ['townsOnNet', 'townsRelying']) {
    assert.ok(field in older.state);
    delete older.state[field];
  }
  const without = loadGame({ getItem: () => JSON.stringify(older), setItem() {}, removeItem() {} }).state;
  assert.deepEqual([without.townsOnNet, without.townsRelying], [[], []]);
  assert.ok(joinTown(state, 'nevada'));
  saveGame(state, { getItem: () => null, setItem: (_, text) => { saved = text; }, removeItem() {} }, 0);
  assert.deepEqual(loadGame({ getItem: () => saved, setItem() {}, removeItem() {} }).state.townsOnNet, ['nevada']);
});
