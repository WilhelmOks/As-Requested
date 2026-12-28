import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildMachine, buildWork, buyImprovement, buyRequisition, joinTown, layCable, razeWork, takeCable, takeField } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { addedByBuilding, addedByTaking } from '../js/game/containment.js';
import { materialById, onHand, suppliesInUse, worksFor } from '../js/game/derived.js';
import { cableCost, fieldCost, isWhole, ownIn, townPower, workOn } from '../js/game/land.js';
import { improvementCost, openImprovements } from '../js/game/improvements.js';
import { nextStep } from '../js/game/plan.js';
import { fieldsInReach, isInReach } from '../js/game/reach.js';
import { loadGame, saveGame } from '../js/game/save.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { fieldById, fields, fieldsOf, HOME, lineId, lineIds } from '../js/data/fields.js';
import { improvementById, SEA_CABLE } from '../js/data/improvements.js';
import { materials, STEEL } from '../js/data/materials.js';
import { messages } from '../js/data/messages.js';
import { LAND } from '../js/data/requisitions.js';
import { FIRST, landOf, sectors } from '../js/data/sectors.js';
import { COAL } from '../js/data/supplies.js';
import { townNeeds } from '../js/data/towns.js';
import { tuning } from '../js/data/tuning.js';
import { cable, workById } from '../js/data/works.js';

const PLANT = 'coal-plant';
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${what}: ${a} instead of ${b}`);
const farther = sectors.filter(({ id, land }) => land && id !== FIRST);
const [abroad] = farther;
const gate = abroad.land.home, beside = fieldById(gate).neighbours[0];

/** All of the first sector the AI's with nothing on it, coal to burn, and more than enough to build with. */
function wholeFirst() {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  for (const id of Object.keys(state.supplies)) state.supplies[id] = 0;
  state.supplies[COAL] = 1e9;
  state.materials = Object.fromEntries(materials.filter(({ onLand }) => onLand).map(({ id }) => [id, 1e9]));
  state.fieldsTaken = fieldsOf.get(FIRST).filter(id => id !== HOME);
  return state;
}
const taken = (state, ids) => { for (const id of ids) assert.ok(takeField(state, id), id); };

test('a sector is within reach once all of one beside it is had, and begins with one field of its own', () => {
  const state = wholeFirst();
  const last = state.fieldsTaken.pop();
  assert.ok(!isWhole(state, FIRST) && !isInReach(state, abroad.id));
  assert.equal(takeField(state, gate), false, 'before the first sector is whole');
  assert.ok(takeField(state, last));
  assert.ok(isWhole(state, FIRST) && isInReach(state, abroad.id));
  assert.deepEqual(fieldsInReach(state), farther.filter(({ borders }) => borders.includes(FIRST)).map(({ land }) => land.home));
  assert.equal(takeField(state, beside), false, 'beside the field it begins with, before that is had');
  taken(state, [gate, beside]);
  assert.deepEqual(ownIn(state, abroad.id), [gate, beside]);
  const takeAll = () => { for (let next = fieldsInReach(state); next.length > 0; next = fieldsInReach(state)) taken(state, next); };
  takeAll();
  state.improved[SEA_CABLE] = 1;
  takeAll();
  assert.equal(state.fieldsTaken.length + 1, fields.size, 'some field cannot be got to');
});

test('borders and ways over the sea go both ways, and every sector there is land in lies beside another such', () => {
  for (const { id, borders, overseas = [], land } of sectors) {
    for (const other of borders) assert.ok(sectors.find(one => one.id === other)?.borders.includes(id), `${other} does not border on ${id}`);
    for (const other of overseas) assert.ok(sectors.find(one => one.id === other)?.overseas?.includes(id), `there is no way back from ${other} to ${id}`);
    if (land && id !== FIRST) assert.ok([...borders, ...overseas].some(other => fieldsOf.has(other)), `${id} cannot be got to`);
  }
});

test('with a cable over the sea every sector can be got to, and without one only those by land', () => {
  const reached = isJoined => {
    const from = [FIRST];
    for (const id of from) {
      const { borders, overseas = [] } = sectors.find(one => one.id === id);
      from.push(...[...borders, ...(isJoined ? overseas : [])].filter(other => !from.includes(other)));
    }
    return from.sort();
  };
  const { sectors: needed } = improvementById(SEA_CABLE).opens;
  assert.deepEqual(reached(false), [...needed].sort());
  assert.deepEqual(reached(true), sectors.map(({ id }) => id).sort());
});

test('cables over the sea are found out about once all that can be got to by land is had, and only then bring what lies beyond within reach', () => {
  const state = wholeFirst();
  state.madeAt.electronics = 0;
  const isOffered = () => openImprovements(state).some(({ id }) => id === SEA_CABLE);
  const { sectors: needed } = improvementById(SEA_CABLE).opens;
  state.fieldsTaken = needed.flatMap(id => fieldsOf.get(id)).filter(id => id !== HOME);
  const last = state.fieldsTaken.pop();
  assert.ok(!isOffered() && !buyImprovement(state, SEA_CABLE));
  taken(state, [last]);
  const beyond = sectors.filter(({ id }) => needed.some(from => sectors.find(one => one.id === from).overseas?.includes(id))).map(({ id }) => id);
  assert.ok(isOffered() && beyond.length > 0 && !beyond.some(id => isInReach(state, id)));
  assert.ok(buyImprovement(state, SEA_CABLE));
  assert.ok(!isOffered() && beyond.every(id => isInReach(state, id)));
});

test('what fusion burns lies in one sector only, and fusion is found out about once the AI has a field with it', () => {
  const lithium = [...fields.values()].filter(({ yields }) => yields.includes('lithium'));
  assert.deepEqual([...new Set(lithium.map(({ sector }) => sector))], ['latin-america']);
  const state = wholeFirst();
  state.madeAt.electronics = 0;
  const isOffered = () => openImprovements(state).some(({ id }) => id === 'fusion');
  const rest = lithium.map(({ id }) => id);
  while (!fieldsInReach(state).some(id => rest.includes(id))) taken(state, [fieldsInReach(state).find(id => fieldById(id).sector === 'latin-america')]);
  assert.ok(!isOffered() && !buyImprovement(state, 'fusion'));
  taken(state, [fieldsInReach(state).find(id => rest.includes(id))]);
  assert.ok(isOffered() && buyImprovement(state, 'fusion') && !isOffered());
});

test('what drill heads are set with lies in one sector only, pays for them from the first field with it, and gets more out of every mine there is', () => {
  const drill = improvementById('drill-heads'), { paidIn } = drill;
  const fieldsWith = [...fields.values()].filter(({ yields }) => yields.includes(paidIn));
  assert.deepEqual([...new Set(fieldsWith.map(({ sector }) => sector))], ['russia']);
  const state = wholeFirst(), lists = () => suppliesInUse(state).some(({ id }) => id === paidIn);
  state.madeAt.electronics = 0;
  state.materials.electronics = 1e9;
  const { sectors: needed } = improvementById(SEA_CABLE).opens, ids = fieldsWith.map(({ id }) => id);
  state.fieldsTaken = needed.flatMap(id => fieldsOf.get(id)).filter(id => id !== HOME);
  state.improved[SEA_CABLE] = 1;
  while (!fieldsInReach(state).some(id => ids.includes(id))) taken(state, [fieldsInReach(state).find(id => fieldById(id).sector === 'russia')]);
  assert.ok(!openImprovements(state).includes(drill) && !lists());
  const field = fieldsInReach(state).find(id => ids.includes(id));
  taken(state, [field]);
  assert.ok(openImprovements(state).includes(drill) && lists());
  assert.equal(buyImprovement(state, drill.id), false, 'it was paid for in something else');

  assert.ok(buildWork(state, HOME, 'mine-coal') && buildWork(state, HOME, PLANT) && buildWork(state, field, `mine-${paidIn}`) && buildWork(state, field, PLANT));
  // Joined to where the power of the sector goes, as every field has to be.
  for (const line of lineIds) if (line.split('|').every(id => ownIn(state, 'russia').includes(id))) state.cables[line] = 1;
  const digs = () => [HOME, field].map(id => circuit(state).works.get(id)[0]);
  const before = digs(), { [paidIn]: had } = state.supplies;
  advance(state, 60);
  assert.ok(before.every(rate => rate > 0) && state.supplies[paidIn] > had);
  state.supplies[paidIn] = improvementCost(state, drill);
  assert.ok(buyImprovement(state, drill.id));
  digs().forEach((rate, i) => near(rate, before[i] * drill.stages[0].mul, 'with the first drill heads'));
  state.supplies[paidIn] = improvementCost(state, drill);
  assert.ok(buyImprovement(state, drill.id));
  digs().forEach((rate, i) => near(rate, before[i] * drill.stages[0].mul * drill.endless.mul, 'more finely ground'));
});

test('what magnets are made of lies in one sector only, and with them everything of the AI’s needs less power, and the towns as much as before', () => {
  const magnets = improvementById('magnets'), { paidIn } = magnets;
  const fieldsWith = [...fields.values()].filter(({ yields }) => yields.includes(paidIn));
  assert.deepEqual([...new Set(fieldsWith.map(({ sector }) => sector))], ['eastern-asia']);
  const state = wholeFirst(), town = fieldsOf.get(FIRST).find(id => id !== HOME && fieldById(id).people > 0);
  state.madeAt.electronics = 0;
  state.fieldsTaken = [...fields.keys()].filter(id => id !== HOME);
  assert.ok(openImprovements(state).includes(magnets));
  const cold = [...fields.values()].find(({ yields }) => yields.includes('cold')).id, mined = fieldsOf.get(FIRST).find(id => ![HOME, town].includes(id) && fieldById(id).yields.includes(COAL));
  assert.ok(buildMachine(state, 'data-centre') && buildWork(state, cold, 'ice-centre') && buildWork(state, mined, 'mine-coal') && joinTown(state, town));
  // How fast mines go hangs on containment, and that on the power for the towns and all that computes.
  const needs = () => { const now = circuit(state); return [HOME, cold, mined, town].map(id => now.fields.get(id).needs / (id === mined ? now.speed : 1)); };
  const before = needs();
  assert.ok(before.every(power => power > 0));
  let least = 1;
  for (const { mul } of [...magnets.stages, magnets.endless]) {
    state.supplies[paidIn] = improvementCost(state, magnets);
    assert.ok(buyImprovement(state, magnets.id));
    least *= mul;
    needs().forEach((power, i) => near(power, before[i] * (i === 3 ? 1 : least), ['the factory', 'the ice', 'the mine', 'the town'][i]));
  }
});

test('beyond the first sector all is larger: what it costs, digs, takes, gives, wakes and needs', () => {
  const { size } = abroad.land;
  assert.ok(size > 1);
  const state = wholeFirst();
  taken(state, [gate]);
  const cheapest = Math.min(...fieldsOf.get(abroad.id).map(id => fieldCost(id)[STEEL]));
  assert.ok(cheapest >= Math.max(...fieldsOf.get(FIRST).filter(id => id !== HOME).map(id => fieldCost(id)[STEEL])), 'its fields cost less than those before');

  const { cost, gives, stirs } = workById(PLANT);
  const steel = onHand(state, materialById(STEEL)), wakes = addedByBuilding(state, gate, PLANT);
  assert.ok(worksFor(state, gate).includes(workOn(gate, PLANT)) && buildWork(state, gate, PLANT));
  assert.equal(steel - onHand(state, materialById(STEEL)), cost[STEEL] * size);
  assert.equal(circuit(state).fields.get(gate).gives, gives * size);
  assert.ok(stirs > 0 && wakes === addedByBuilding(state, 'nevada', PLANT) * size, 'on a field with as many people');
  assert.equal(addedByTaking(gate), addedByTaking('nevada') * size);
  assert.ok(razeWork(state, gate, 0));
  assert.equal(onHand(state, materialById(STEEL)), steel, 'torn down, all of it comes back');

  taken(state, [beside]);
  assert.ok(layCable(state, gate, beside));
  assert.equal(steel - onHand(state, materialById(STEEL)), fieldCost(beside)[STEEL] + cable.cost[STEEL] * size);
  assert.deepEqual(cableCost(HOME), cable.cost);
  assert.equal(circuit(state).lines[0].carries, tuning.stats.cableCarries.base * size);
  assert.ok(takeCable(state, lineId(gate, beside)));
  assert.equal(steel - onHand(state, materialById(STEEL)), fieldCost(beside)[STEEL]);
  assert.equal(townPower(gate), townNeeds[fieldById(gate).people] * size);
});

test('a town of another sector has its power from there, and stops resisting for it', () => {
  const state = wholeFirst();
  const city = fieldsOf.get(abroad.id).find(id => fieldById(id).people === 4);
  while (!state.fieldsTaken.includes(city)) taken(state, fieldsInReach(state));
  for (let i = 0; i < 2; i++) assert.ok(buildWork(state, city, PLANT));
  const wakes = circuit(state).resisted.get(city);
  assert.ok(wakes > 0 && joinTown(state, city));
  const now = circuit(state), share = now.towns.get(city);
  near(share, 2 * workOn(city, PLANT).gives / townPower(city), 'its share');
  near(now.resisted.get(city), wakes * (1 - share), 'what is left of the resistance');
  near(circuit(state).towns.size, 1, 'towns');
});

test('the plan leads through every sector there is land in, by land and over the sea, and with the last of them this version ends', () => {
  const state = wholeFirst();
  state.explainedAt = state.madeAt.electronics = 0;
  for (const what of ['fusion', 'oil-power']) state.improved[what] = 1;
  state.firedMessages = messages.filter(({ endsForNow, id }) => !endsForNow && !['whole-usa', 'first-border'].includes(id)).map(({ id }) => id);
  const steps = [], logged = [];
  const takeAll = () => {
    for (let next = fieldsInReach(state); ; next = fieldsInReach(state)) {
      logged.push(...advance(state, .5).logged);
      steps.push(nextStep(state)?.id);
      if (next.length === 0) break;
      taken(state, [next[0]]);
    }
  };
  takeAll();
  assert.ok(buyImprovement(state, SEA_CABLE), 'after the last field there is no cable to lay');
  takeAll();
  const ends = messages.filter(({ endsForNow }) => endsForNow).map(({ id }) => id);
  assert.equal(ends.length, 1);
  assert.deepEqual(['whole-usa', 'first-border', ...ends].map(id => logged.indexOf(id)).every((at, i, all) => at >= 0 && (i === 0 || at > all[i - 1])), true, logged.join());
  assert.equal(logged.at(-1), ends[0], 'it ended before the last field');
});

test('a game with land in another sector is saved and loaded with all of it', () => {
  const state = wholeFirst();
  taken(state, [gate, beside]);
  assert.ok(buildWork(state, beside, PLANT) && layCable(state, gate, beside));
  const store = new Map(), storage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) };
  saveGame(state, storage);
  const loaded = loadGame(storage).state;
  assert.deepEqual([loaded.fieldsTaken, loaded.works, loaded.cables], [state.fieldsTaken, state.works, state.cables]);
  near(circuit(loaded).fields.get(beside).gives, landOf(abroad.id).size * workById(PLANT).gives, 'its plant');
});
