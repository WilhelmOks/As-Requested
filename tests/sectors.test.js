import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildMachine, buildWork, buyImprovement, buyRequisition, joinTown, layCable, razeWork, takeCable, takeField } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { addedByBuilding, addedByTaking, fullResistance } from '../js/game/containment.js';
import { materialById, onHand, roomOn, suppliesInUse, worksFor } from '../js/game/derived.js';
import { cableCost, entryCost, fieldCost, isWhole, ownIn, townPower, workOn } from '../js/game/land.js';
import { improvementCost, openImprovements } from '../js/game/improvements.js';
import { fieldsInReach, isAllTaken, isInReach } from '../js/game/reach.js';
import { loadGame, saveGame, saveText } from '../js/game/save.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { fieldById, fields, fieldsOf, HOME, lineId, lineIds } from '../js/data/fields.js';
import { improvementById } from '../js/data/improvements.js';
import { ELECTRONICS, materials, STEEL } from '../js/data/materials.js';
import { messages } from '../js/data/messages.js';
import { LAND } from '../js/data/requisitions.js';
import { beyond, FIRST, landOf, sectors } from '../js/data/sectors.js';
import { COAL } from '../js/data/supplies.js';
import { townNeeds } from '../js/data/towns.js';
import { tuning } from '../js/data/tuning.js';
import { cable, storeyFrame, workById, works } from '../js/data/works.js';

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

test('once the first sector is had as a whole every other is within reach, and begins with one field of its own', () => {
  const state = wholeFirst();
  const last = state.fieldsTaken.pop();
  assert.ok(!isWhole(state, FIRST) && !isInReach(state, abroad.id));
  assert.equal(takeField(state, gate), false, 'before the first sector is whole');
  assert.ok(takeField(state, last));
  assert.ok(isWhole(state, FIRST) && isInReach(state, abroad.id));
  assert.deepEqual(fieldsInReach(state), farther.map(({ land }) => land.home));
  assert.equal(takeField(state, beside), false, 'beside the field it begins with, before that is had');
  taken(state, [gate, beside]);
  assert.deepEqual(ownIn(state, abroad.id), [gate, beside]);
  for (const { land } of farther.slice(1)) assert.ok(fieldsInReach(state).includes(land.home), 'one begun shuts out the others');
  state.materials = Object.fromEntries(Object.keys(state.materials).map(id => [id, 1e15]));
  for (let next = fieldsInReach(state); next.length > 0; next = fieldsInReach(state)) {
    assert.ok(!isAllTaken(state));
    taken(state, next);
  }
  assert.equal(state.fieldsTaken.length + 1, fields.size, 'some field cannot be got to');
  assert.ok(isAllTaken(state));
});

test('the way in costs the same whichever sector it is, more than any field before or behind it, and many times more with every sector begun', () => {
  const state = wholeFirst(), steel = id => fieldCost(state, id)[STEEL];
  const dearest = Math.max(...fieldsOf.get(FIRST).filter(id => id !== HOME).map(steel));
  const order = [...farther].reverse();
  let last = 0;
  order.forEach(({ id: sector, land }, i) => {
    const left = order.slice(i).map(other => fieldCost(state, other.land.home));
    for (const cost of left) assert.deepEqual(cost, left[0]);
    assert.deepEqual(left[0], entryCost(state));
    assert.ok(steel(land.home) > dearest && steel(land.home) >= last * beyond.growth && left[0][ELECTRONICS] > 0);
    last = steel(land.home);
    const inside = fieldsOf.get(sector).filter(id => id !== land.home);
    assert.ok(inside.every(id => steel(id) > 0 && steel(id) < last), `${sector} has a field dearer than the way in`);
    const before = inside.map(steel), had = onHand(state, materialById(ELECTRONICS));
    taken(state, [land.home]);
    assert.equal(had - onHand(state, materialById(ELECTRONICS)), left[0][ELECTRONICS]);
    assert.deepEqual(inside.map(steel), before, 'begun with, its fields cost something else than they were said to');
    if (i > 0) assert.ok(fieldCost(state, order[0].land.home)[STEEL] < last, 'the first begun has become dearer');
  });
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
  const ids = fieldsWith.map(({ id }) => id);
  while (!fieldsInReach(state).some(id => ids.includes(id))) taken(state, [fieldsInReach(state).find(id => fieldById(id).sector === 'russia')]);
  assert.ok(!openImprovements(state).includes(drill) && !lists());
  const field = fieldsInReach(state).find(id => ids.includes(id));
  taken(state, [field]);
  assert.ok(openImprovements(state).includes(drill) && lists());
  assert.equal(buyImprovement(state, drill.id), false, 'it was paid for in something else');

  assert.ok(buildWork(state, HOME, 'mine-coal') && buildWork(state, HOME, PLANT) && buildWork(state, field, `mine-${paidIn}`) && buildWork(state, field, PLANT));
  // Joined to where the power of the sector goes, as every field has to be.
  for (const line of lineIds) if (line.split('|').every(id => ownIn(state, 'russia').includes(id))) state.cables[line] = 1;
  const digs = () => [[HOME, 'mine-coal'], [field, `mine-${paidIn}`]].map(([id, mine]) => circuit(state).works.get(id)[mine]);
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

test('what the frames for more storeys are made of lies in one sector only, and with each every field anywhere has room for as many works again', () => {
  const frames = improvementById('titanium-frames'), { paidIn } = frames;
  assert.deepEqual([...new Set([...fields.values()].filter(({ yields }) => yields.includes(paidIn)).map(({ sector }) => sector))], ['australia']);
  const state = wholeFirst();
  state.madeAt.electronics = 0;
  assert.ok(!openImprovements(state).includes(frames), 'offered before there is any titanium');
  state.fieldsTaken = [...fields.keys()].filter(id => id !== HOME);
  const had = id => { state.works = {}; let built = 0; while (buildWork(state, id, PLANT, true)) built += 1; return built; };
  for (const denser of [0, improvementById('denser-building').stages.length]) {
    state.improved = { 'denser-building': denser };
    const before = [HOME, gate, beside].map(had);
    for (let storeys = 2; storeys < 12; storeys++) {
      state.supplies[paidIn] = improvementCost(state, frames);
      assert.ok(buyImprovement(state, frames.id));
      assert.deepEqual([HOME, gate, beside].map(had), before.map(n => storeys * n));
    }
  }
});

test('cobalt lies in one sector only, and stored with it, sun and wind give many times as much, and nothing else gives any more', () => {
  const storage = improvementById('battery-storage'), machines = improvementById('construction-machines'), { paidIn } = storage;
  assert.equal(machines.paidIn, paidIn);
  const fieldsWith = [...fields.values()].filter(({ yields }) => yields.includes(paidIn));
  assert.deepEqual([...new Set(fieldsWith.map(({ sector }) => sector))], ['africa']);
  const state = wholeFirst();
  state.madeAt.electronics = 0;
  assert.ok(![storage, machines].some(improvement => openImprovements(state).includes(improvement)), 'offered before there is any cobalt');
  state.fieldsTaken = [...fields.keys()].filter(id => id !== HOME);
  assert.ok([storage, machines].every(improvement => openImprovements(state).includes(improvement)));
  // Each kind of plant on a field of its own.
  const stands = new Map(), plants = works.filter(({ gives }) => gives);
  for (const { id, standsBy, research } of plants) {
    if (research) state.improved[research] = 1;
    const field = [...fields.values()].find(there => ![HOME, ...stands.values()].includes(there.id) && (!standsBy || there.yields.includes(standsBy))).id;
    assert.ok(buildWork(state, field, id, true), id);
    stands.set(id, field);
  }
  const gives = () => plants.map(({ id }) => circuit(state).fields.get(stands.get(id)).gives), before = gives();
  let more = 1;
  for (const { mul } of [...storage.stages, storage.endless, storage.endless]) {
    state.supplies[paidIn] = improvementCost(state, storage);
    assert.ok(buyImprovement(state, storage.id));
    more *= mul;
    gives().forEach((power, i) => near(power, before[i] * (['sun', 'wind'].includes(plants[i].standsBy) ? more : 1), plants[i].id));
  }
});

test('works above the ground take titanium besides, as much more as they are larger, and give it back when one is torn down', () => {
  const { titanium } = storeyFrame.cost;
  for (const [id, size] of [[HOME, 1], [gate, landOf(fieldById(gate).sector).size]]) {
    const state = wholeFirst();
    state.fieldsTaken = [...fields.keys()].filter(field => field !== HOME);
    const ground = roomOn(state, id);
    state.improved['titanium-frames'] = 1;
    for (let i = 0; i < ground; i++) assert.ok(buildWork(state, id, PLANT), 'on the ground');
    const steel = () => onHand(state, materialById(STEEL)), before = steel();
    state.supplies.titanium = titanium * size - 1;
    assert.equal(buildWork(state, id, PLANT), false, 'without enough of it');
    assert.equal(steel(), before, 'and paid for all the same');
    state.supplies.titanium += 1;
    assert.ok(buildWork(state, id, PLANT));
    assert.deepEqual([state.supplies.titanium, before - steel()], [0, workOn(id, PLANT).cost[STEEL]]);
    assert.ok(razeWork(state, id, PLANT));
    assert.deepEqual([state.supplies.titanium, steel()], [titanium * size, before]);
    assert.ok(razeWork(state, id, PLANT));
    assert.equal(state.supplies.titanium, titanium * size, 'one on the ground had a frame');
  }
});

test('many works of a kind bring, take and wake as many times what one does', () => {
  const stand = n => {
    const state = wholeFirst();
    state.fieldsTaken = [...fields.keys()].filter(field => field !== HOME);
    Object.assign(state.supplies, { coal: 1e9 });
    state.works = { [gate]: { 'mine-coal': n, [PLANT]: n } };
    const { works: brings, fields: used, speed } = circuit(state), { gives, needs } = used.get(gate);
    return [brings.get(gate)['mine-coal'] / speed, gives, needs / speed, addedByBuilding(state, gate, { [PLANT]: 1 }), fullResistance(state, gate) - addedByTaking(gate)];
  };
  const one = stand(1), many = stand(12);
  assert.ok(one.every(amount => amount > 0), one.join());
  one.forEach((amount, i) => near(many[i], i === 3 ? amount : 12 * amount, `number ${i + 1}`));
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

test('the special machines stand in one sector only, and with them the same supplies make many times as much electronics', () => {
  const finer = improvementById('finer-circuits');
  const fieldsWith = [...fields.values()].filter(({ yields }) => yields.includes(finer.yields));
  assert.deepEqual([...new Set(fieldsWith.map(({ sector }) => sector))], ['europe']);
  assert.ok(fieldsWith.every(({ id }) => id !== landOf('europe').home), 'they are to be had with the way in already');
  const state = wholeFirst();
  state.madeAt.electronics = 0;
  const made = () => {
    const tried = structuredClone(state);
    assert.ok(buildWork(tried, HOME, PLANT, true) && ['steelworks', 'concrete-works', 'electronics-factory'].every(id => buildMachine(tried, id, true)));
    Object.assign(tried.materials, { silicon: 1e6, 'gold-leaf': 1e6, [ELECTRONICS]: 0 });
    tried.supplies.copper = 1e6;
    advance(tried, 60);
    return onHand(tried, materialById(ELECTRONICS)) / (1e6 - onHand(tried, materialById('silicon')));
  };
  const before = made();
  while (!openImprovements(state).includes(finer)) {
    const next = fieldsInReach(state).filter(id => fieldById(id).sector === 'europe');
    assert.ok(next.length > 0 && !ownIn(state, 'europe').some(id => fieldById(id).yields.includes(finer.yields)));
    taken(state, [next[0]]);
  }
  assert.ok(before > 0 && buyImprovement(state, finer.id));
  near(made(), before * finer.stages[0].mul, 'electronics of the same silicon');
});

test('beyond the first sector all is larger: what it costs, digs, takes, gives, wakes and needs', () => {
  const { size } = abroad.land;
  assert.ok(size > 1);
  const state = wholeFirst();
  taken(state, [gate]);
  const { cost, gives, stirs } = workById(PLANT);
  const steel = onHand(state, materialById(STEEL)), wakes = addedByBuilding(state, gate, { [PLANT]: 1 });
  assert.ok(worksFor(state, gate).includes(workOn(gate, PLANT)) && buildWork(state, gate, PLANT));
  assert.equal(steel - onHand(state, materialById(STEEL)), cost[STEEL] * size);
  assert.equal(circuit(state).fields.get(gate).gives, gives * size);
  assert.ok(stirs > 0 && wakes === addedByBuilding(state, 'nevada', { [PLANT]: 1 }) * size, 'on a field with as many people');
  assert.equal(addedByTaking(gate), addedByTaking('nevada') * size);
  assert.ok(razeWork(state, gate, PLANT));
  assert.equal(onHand(state, materialById(STEEL)), steel, 'torn down, all of it comes back');

  taken(state, [beside]);
  assert.ok(layCable(state, gate, beside));
  assert.equal(steel - onHand(state, materialById(STEEL)), fieldCost(state, beside)[STEEL] + cable.cost[STEEL] * size);
  assert.deepEqual(cableCost(HOME), cable.cost);
  assert.equal(circuit(state).lines[0].carries, tuning.stats.cableCarries.base * size);
  assert.ok(takeCable(state, lineId(gate, beside)));
  assert.equal(steel - onHand(state, materialById(STEEL)), fieldCost(state, beside)[STEEL]);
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

test('whichever way the player goes, the log tells of every sector as it is had, and of the first two ways over the sea one after the other', () => {
  for (const pickOne of [ids => ids[0], ids => ids[ids.length - 1]]) {
    const state = wholeFirst();
    state.materials = Object.fromEntries(Object.keys(state.materials).map(id => [id, 1e15]));
    state.explainedAt = state.madeAt.electronics = 0;
    for (const what of ['fusion', 'oil-power']) state.improved[what] = 1;
    const wholes = [FIRST, ...farther.map(({ id }) => id)].map(id => `whole-${id}`), told = [...wholes, 'first-border', 'first-over-sea', 'over-the-sea'];
    state.firedMessages = messages.filter(({ id }) => !told.includes(id)).map(({ id }) => id);
    const logged = [];
    for (let next = fieldsInReach(state); ; next = fieldsInReach(state)) {
      logged.push(...advance(state, .5).logged);
      if (next.length === 0) break;
      taken(state, [pickOne(next)]);
    }
    assert.deepEqual([...logged].sort(), [...told].sort());
    assert.ok(logged.indexOf('first-over-sea') < logged.indexOf('over-the-sea'), logged.join());
    assert.ok(isAllTaken(state) && wholes.includes(logged.at(-1)));
  }
});

test('a game saved when there were cables over the sea to find out about loads without them, and keeps the rest', () => {
  const state = wholeFirst();
  taken(state, [gate]);
  Object.assign(state.improved, { 'sea-cable': 1, 'deeper-mines': 2 });
  state.log = ['sea-cable', 'deeper-mines'].map(improvement => ({ id: 'improved', at: 0, params: { improvement, times: 1 } }));
  const { state: loaded, problem } = loadGame({ getItem: () => saveText(state, 0), setItem() {}, removeItem() {} });
  assert.equal(problem, null);
  assert.deepEqual([loaded.improved, loaded.log.map(({ params }) => params.improvement), loaded.fieldsTaken], [{ 'deeper-mines': 2 }, ['deeper-mines'], state.fieldsTaken]);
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
