import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildMachine, buildWork, buyImprovement, buyRequisition, chooseMachineMode, layCable, razeWork, takeField } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { addedByBuilding, addedByTaking, resistance, resistanceOn, tiedUp } from '../js/game/containment.js';
import { materialById, onHand, visibleMachines, worksFor } from '../js/game/derived.js';
import { richness } from '../js/game/land.js';
import { nextStep } from '../js/game/plan.js';
import { loadGame, saveGame } from '../js/game/save.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { containment } from '../js/data/containment.js';
import { fields, HOME } from '../js/data/fields.js';
import { improvements } from '../js/data/improvements.js';
import { machines, OFF } from '../js/data/machines.js';
import { ELECTRONICS, materials } from '../js/data/materials.js';
import { LAND } from '../js/data/requisitions.js';
import { workById, works } from '../js/data/works.js';
import { drawSigns } from '../js/ui/map/net.js';

const near = (a, b, within = 1e-6) => Math.abs(a - b) <= within * Math.max(1, Math.abs(b));
const mineOf = raw => works.find(work => work.digs === raw).id;
const plantOf = fuel => works.find(work => work.burns === fuel).id;
const said = (state, id) => state.firedMessages.includes(id);

/** The AI's own land with more than enough of everything to build with and to burn, and all works found out about. */
function landed() {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  for (const id of Object.keys(state.supplies)) state.supplies[id] = 1e7;
  state.materials = Object.fromEntries(materials.filter(({ onLand }) => onLand).map(({ id }) => [id, 1e7]));
  state.materials.felt = 1e9;
  state.madeAt[ELECTRONICS] = 0;
  for (const { id, opens } of improvements) if (opens) assert.ok(buyImprovement(state, id, true));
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
      const added = addedByBuilding(state, id, work);
      assert.equal(Math.sign(added), Math.sign(stirs), work);
      assert.ok(buildWork(state, id, work));
      assert.equal(resistance(state), sum + added, `${work} in ${id}`);
      assert.ok(razeWork(state, id, 0));
      assert.equal(resistance(state), sum, 'it was held against the AI after it was gone');
    }
  }
  const byPeople = [...fields.values()].filter(({ id }) => id !== HOME).sort((a, b) => a.people - b.people).map(({ id }) => addedByTaking(id));
  assert.deepEqual(byPeople, [...byPeople].sort((a, b) => a - b), 'more people resisted less');
});

test('the first field wakes none whatever stands there, and a fusion plant calms its own field but no other', () => {
  const state = landed();
  while (buildWork(state, HOME, mineOf('sand')));
  assert.equal(resistance(state), 0);

  state.fieldsTaken = ['idaho', 'washington'];
  const [calmed, other] = [resistanceOn(state, 'idaho'), resistanceOn(state, 'washington')];
  assert.ok(buildWork(state, 'idaho', 'fusion-plant') && buildWork(state, 'idaho', 'nuclear-plant'));
  assert.equal(resistanceOn(state, 'idaho'), calmed, 'the two do not make up for each other');
  assert.ok(razeWork(state, 'idaho', 1));
  assert.deepEqual([resistanceOn(state, 'idaho'), resistance(state)], [0, other]);
  // The map says so for each field that wakes any, and for no other.
  const signs = drawSigns(state, circuit(state)).match(/is-resistance[^]*?<\/text>/g).map(sign => sign.match(/>(\d+)<\/text>/)[1]);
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

  state.fieldsTaken = [...fields.keys()].filter(id => id !== HOME);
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

test('once containment is felt, the plan sends the AI to build data centres, until it has one', () => {
  const state = powered();
  for (const id of ['steelworks', 'concrete-works', 'refinery', 'press']) assert.ok(buildMachine(state, id));
  assert.ok(buildWork(state, HOME, mineOf('coal')));
  advance(state, 10);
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
});
