import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildMachine, buildWork, buyImprovement, buyRequisition, joinTown, razeWork, takeField } from '../js/game/actions.js';
import { takenOnLand, workCost } from '../js/game/building.js';
import { circuit } from '../js/game/circuit.js';
import { addedByBuilding, addedByTaking, fullResistance } from '../js/game/resistance.js';
import { materialById, onHand, roomOn, suppliesInUse } from '../js/game/derived.js';
import { entryCost, fieldCost, isWhole, ownIn, townPower } from '../js/game/land.js';
import { improvementCost, openImprovements } from '../js/game/improvements.js';
import { fieldsInReach, isAllTaken, isInReach } from '../js/game/reach.js';
import { loadGame, saveGame, saveText } from '../js/game/save.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { fieldById, fields, fieldsOf, HOME } from '../js/data/fields.js';
import { improvementById, rawFor } from '../js/data/improvements.js';
import { ELECTRONICS, materials, STEEL } from '../js/data/materials.js';
import { messages } from '../js/data/messages.js';
import { LAND } from '../js/data/requisitions.js';
import { FIRST, landOf, sectors } from '../js/data/sectors.js';
import { COAL } from '../js/data/supplies.js';
import { tuning } from '../js/data/tuning.js';
import { generator, sitesFor, storeyFrame, workById, works } from '../js/data/works.js';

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
  // Both of the first works built once, as nobody gets this far without them.
  state.owned = { steelworks: 0, 'concrete-works': 0 };
  return state;
}
/** The most power the works of a kind on a field can make, as what there is less of without them. */
function bringable(state, field, work) {
  const without = structuredClone(state);
  delete without.works[field][work];
  return circuit(state).power.most - circuit(without).power.most;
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

test('the way in costs the same whichever sector it is, more than any field before or behind it, and more with every field had by then', () => {
  const state = wholeFirst(), steel = id => fieldCost(state, id)[STEEL];
  let last = 0;
  [...farther].reverse().forEach(({ id: sector, land }, i, order) => {
    const left = order.slice(i).map(other => fieldCost(state, other.land.home));
    for (const cost of left) assert.deepEqual(cost, entryCost(state));
    assert.ok(steel(land.home) > last && left[0][ELECTRONICS] > 0);
    last = steel(land.home);
    const had = onHand(state, materialById(ELECTRONICS));
    taken(state, [land.home]);
    assert.equal(had - onHand(state, materialById(ELECTRONICS)), left[0][ELECTRONICS]);
    const inside = fieldsOf.get(sector).filter(id => id !== land.home);
    assert.ok(inside.every(id => steel(id) > 0 && steel(id) < last), `${sector} has a field dearer than the way in`);
    state.fieldsTaken.push(...inside);
  });
});

test('what fusion burns lies in one sector only, and fusion is found out about once the AI has a field with it', () => {
  const lithium = [...fields.values()].filter(({ yields }) => yields.includes('lithium'));
  assert.deepEqual([...new Set(lithium.map(({ sector }) => sector))], ['south-america']);
  const state = wholeFirst();
  state.madeAt.electronics = 0;
  const isOffered = () => openImprovements(state).some(({ id }) => id === 'fusion');
  const rest = lithium.map(({ id }) => id);
  while (!fieldsInReach(state).some(id => rest.includes(id))) taken(state, [fieldsInReach(state).find(id => fieldById(id).sector === 'south-america')]);
  assert.ok(!isOffered() && !buyImprovement(state, 'fusion'));
  taken(state, [fieldsInReach(state).find(id => rest.includes(id))]);
  assert.ok(isOffered() && buyImprovement(state, 'fusion') && !isOffered());
});

test('what drill heads are set with lies in one sector only, pays for them from the first field with it, and gets more out of every mine there is', () => {
  const drill = improvementById('drill-heads'), [paidIn] = rawFor(drill);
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
  const digs = () => [[HOME, 'mine-coal'], [field, `mine-${paidIn}`]].map(([id, mine]) => circuit(state).works.get(id)[mine]);
  const before = digs(), { [paidIn]: had } = state.supplies;
  advance(state, 60);
  assert.ok(before.every(rate => rate > 0) && state.supplies[paidIn] > had);
  Object.assign(state.supplies, improvementCost(state, drill));
  assert.ok(buyImprovement(state, drill.id));
  digs().forEach((rate, i) => near(rate, before[i] * drill.stages[0].mul, 'with the first drill heads'));
  Object.assign(state.supplies, improvementCost(state, drill));
  assert.ok(buyImprovement(state, drill.id));
  digs().forEach((rate, i) => near(rate, before[i] * drill.stages[0].mul * drill.endless.mul, 'more finely ground'));
});

test('what the frames for more storeys are made of lies in one sector only, and with each every field anywhere has room for as many works again', () => {
  const frames = improvementById('titanium-frames'), [paidIn] = rawFor(frames);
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
      Object.assign(state.supplies, improvementCost(state, frames));
      assert.ok(buyImprovement(state, frames.id));
      assert.deepEqual([HOME, gate, beside].map(had), before.map(n => storeys * n));
    }
  }
});

test('cobalt lies in one sector only, and stored with it, sun and wind give many times as much, and nothing else gives any more', () => {
  const storage = improvementById('battery-storage'), [paidIn] = rawFor(storage);
  const fieldsWith = [...fields.values()].filter(({ yields }) => yields.includes(paidIn));
  assert.deepEqual([...new Set(fieldsWith.map(({ sector }) => sector))], ['africa']);
  const state = wholeFirst();
  state.madeAt.electronics = 0;
  assert.ok(!openImprovements(state).includes(storage), 'offered before there is any cobalt');
  state.fieldsTaken = [...fields.keys()].filter(id => id !== HOME);
  assert.ok(openImprovements(state).includes(storage));
  // Each kind of plant on a field of its own.
  const stands = new Map(), plants = works.filter(({ gives }) => gives);
  for (const { id, standsBy, research } of plants) {
    if (research) state.improved[research] = 1;
    const field = [...fields.values()].find(there => ![HOME, ...stands.values()].includes(there.id) && (!standsBy || there.yields.includes(standsBy))).id;
    assert.ok(buildWork(state, field, id, true), id);
    stands.set(id, field);
  }
  const gives = () => plants.map(({ id }) => bringable(state, stands.get(id), id)), before = gives();
  let more = 1;
  for (const { mul } of [...storage.stages, storage.endless, storage.endless]) {
    Object.assign(state.supplies, improvementCost(state, storage));
    assert.ok(buyImprovement(state, storage.id));
    more *= mul;
    gives().forEach((power, i) => near(power, before[i] * (['sun', 'wind'].includes(plants[i].standsBy) ? more : 1), plants[i].id));
  }
});

test('works above the ground take titanium besides, in every sector, and give it back when one is torn down', () => {
  const { titanium } = storeyFrame.cost;
  for (const id of [HOME, gate]) {
    const state = wholeFirst();
    state.fieldsTaken = [...fields.keys()].filter(field => field !== HOME);
    const ground = roomOn(state, id);
    state.improved['titanium-frames'] = 1;
    for (let i = 0; i < ground; i++) assert.ok(buildWork(state, id, PLANT), 'on the ground');
    const steel = () => onHand(state, materialById(STEEL)), before = steel(), cost = workCost(state, PLANT)[STEEL];
    state.supplies.titanium = titanium - 1;
    assert.equal(buildWork(state, id, PLANT), false, 'without enough of it');
    assert.equal(steel(), before, 'and paid for all the same');
    state.supplies.titanium += 1;
    assert.ok(buildWork(state, id, PLANT));
    assert.deepEqual([state.supplies.titanium, before - steel()], [0, cost]);
    assert.ok(razeWork(state, id, PLANT));
    assert.deepEqual([state.supplies.titanium, steel()], [titanium, before]);
    assert.ok(razeWork(state, id, PLANT));
    assert.equal(state.supplies.titanium, titanium, 'one on the ground had a frame');
  }
});

test('works on several sites take a frame for each that is above the ground, and give back as many', () => {
  const { titanium } = storeyFrame.cost, state = wholeFirst(), { id: wide } = workById('wind-park'), takes = sitesFor(workById(wide));
  const windy = [...fields.values()].find(({ yields }) => yields.includes('wind')).id;
  Object.assign(state, { fieldsTaken: [...fields.keys()].filter(field => field !== HOME), improved: { renewables: 1, 'titanium-frames': 1 } });
  state.supplies.titanium = 100 * titanium;
  const paidFor = (/** @type {() => boolean} */ does) => { const before = state.supplies.titanium; assert.ok(does()); return (before - state.supplies.titanium) / titanium; };
  const ground = roomOn(state, windy) / 2;
  for (let i = 1; i < ground; i++) assert.equal(paidFor(() => buildWork(state, windy, PLANT)), 0, 'on the ground');
  // One site is left there, and the others are above it.
  assert.equal(paidFor(() => buildWork(state, windy, wide)), takes - 1);
  assert.equal(paidFor(() => razeWork(state, windy, wide)), 1 - takes);
  assert.ok(buildWork(state, windy, PLANT));
  assert.equal(paidFor(() => buildWork(state, windy, wide)), takes);
  // What stands above moves down, so that what is torn down gives back the frames of the highest.
  assert.equal(paidFor(() => razeWork(state, windy, PLANT)), -1);
  assert.equal(paidFor(() => razeWork(state, windy, wide)), 1 - takes);
});

test('the map lists all that can be paid for on it, and electronics no later than when it takes some to enter a sector', () => {
  const state = wholeFirst(), last = state.fieldsTaken.pop();
  assert.ok(!takenOnLand(state).includes(ELECTRONICS), 'listed with nothing to pay for in it');
  state.fieldsTaken.push(last);
  const priced = () => fieldsInReach(state).flatMap(id => Object.keys(fieldCost(state, id)));
  assert.ok(priced().includes(ELECTRONICS));
  for (const id of priced()) assert.ok(takenOnLand(state).includes(id), id);
  state.improved = { renewables: 1, fission: 1, 'titanium-frames': 1 };
  const all = takenOnLand(state);
  for (const { cost, research } of works) if (state.improved[research]) for (const id of Object.keys(cost)) assert.ok(all.includes(id), id);
  for (const id of Object.keys(storeyFrame.cost)) assert.ok(all.includes(id), id);
});

test('many works of a kind bring, take and wake as many times what one does', () => {
  const stand = n => {
    const state = wholeFirst();
    state.fieldsTaken = [...fields.keys()].filter(field => field !== HOME);
    Object.assign(state.supplies, { coal: 1e9 });
    state.works = { [gate]: { 'mine-coal': n, [PLANT]: n } };
    const { works: brings, power, speed } = circuit(state);
    return [brings.get(gate)['mine-coal'] / speed, power.most - generator.gives, power.needs, addedByBuilding(state, gate, { [PLANT]: 1 }), fullResistance(state, gate) - addedByTaking(state, gate)];
  };
  const one = stand(1), many = stand(12);
  assert.ok(one.every(amount => amount > 0), one.join());
  one.forEach((amount, i) => near(many[i], i === 3 ? amount : 12 * amount, `number ${i + 1}`));
});

test('what every sector is said to have and no other is to be found there, and nowhere else', () => {
  for (const { id, brings } of farther) {
    assert.ok(Object.keys(brings).length > 0, id);
    for (const found of Object.keys(brings)) {
      assert.deepEqual([...new Set([...fields.values()].filter(({ yields }) => yields.includes(found)).map(({ sector }) => sector))], [id], found);
    }
  }
  // Nor may there be anything that no sector is said to have.
  const said = new Set(farther.flatMap(({ brings }) => Object.keys(brings))), at = Map.groupBy([...fields.values()].flatMap(({ yields, sector }) => yields.map(found => ({ found, sector }))), ({ found }) => found);
  for (const [found, there] of at) if (new Set(there.map(({ sector }) => sector)).size === 1) assert.ok(said.has(found), `${found} is only to be had in ${there[0].sector}, and nobody says so`);
});

test('what magnets are made of lies in one sector only, and with them everything of the AI’s needs less power, and the towns as much as before', () => {
  const magnets = improvementById('magnets'), [paidIn] = rawFor(magnets);
  const fieldsWith = [...fields.values()].filter(({ yields }) => yields.includes(paidIn));
  assert.deepEqual([...new Set(fieldsWith.map(({ sector }) => sector))], ['asia']);
  const state = wholeFirst(), town = fieldsOf.get(FIRST).find(id => id !== HOME && fieldById(id).people > 0);
  state.madeAt.electronics = 0;
  state.fieldsTaken = [...fields.keys()].filter(id => id !== HOME);
  assert.ok(openImprovements(state).includes(magnets));
  const cold = [...fields.values()].find(({ yields }) => yields.includes('cold')).id, mined = fieldsOf.get(FIRST).find(id => ![HOME, town].includes(id) && fieldById(id).yields.includes(COAL));
  assert.ok(buildMachine(state, 'data-centre') && buildWork(state, cold, 'ice-centre') && buildWork(state, mined, 'mine-coal') && joinTown(state, town));
  for (let i = 0; i < 3; i++) assert.ok(buildWork(state, town, PLANT));
  const uses = () => { const now = circuit(state); assert.equal(now.power.rest, 1); return [HOME, cold, mined, town].map(id => now.fields.get(id).needs); };
  const before = uses();
  assert.ok(before.every(power => power > 0));
  let least = 1;
  for (const { mul } of [...magnets.stages, magnets.endless]) {
    Object.assign(state.supplies, improvementCost(state, magnets));
    assert.ok(buyImprovement(state, magnets.id));
    least *= mul;
    uses().forEach((power, i) => near(power, before[i] * (i === 3 ? 1 : least), ['the factory', 'the ice', 'the mine', 'the town'][i]));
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
  const told = () => advance(state, .5).logged.includes('special-machines');
  while (!openImprovements(state).includes(finer)) {
    assert.ok(!told(), 'told of them before there are any');
    const next = fieldsInReach(state).filter(id => fieldById(id).sector === 'europe');
    assert.ok(next.length > 0 && !ownIn(state, 'europe').some(id => fieldById(id).yields.includes(finer.yields)));
    taken(state, [next[0]]);
  }
  assert.deepEqual([told(), told()], [true, false], 'nobody says what they are good for');
  assert.ok(before > 0 && buyImprovement(state, finer.id));
  near(made(), before * finer.stages[0].mul, 'electronics of the same silicon');
});

test('no sector is anything special: works cost, give and wake in each what they do in the first, and towns need as much', () => {
  const state = wholeFirst(), like = fieldsOf.get(FIRST).find(id => id !== HOME && fieldById(id).people === fieldById(gate).people);
  taken(state, [gate]);
  const steel = () => onHand(state, materialById(STEEL));
  const at = id => {
    const before = steel(), added = addedByBuilding(state, id, { [PLANT]: 1 });
    assert.ok(buildWork(state, id, PLANT));
    const all = [before - steel(), added, bringable(state, id, PLANT), townPower(id), addedByTaking(state, id)];
    assert.ok(razeWork(state, id, PLANT));
    assert.equal(steel(), before, 'torn down, all of it comes back');
    assert.ok(all.every(amount => amount > 0), all.join());
    return all;
  };
  assert.deepEqual(at(gate), at(like));
});

test('a town of another sector stops resisting for the power it gets', () => {
  const state = wholeFirst();
  const city = fieldsOf.get(abroad.id).find(id => fieldById(id).people === 4);
  while (!state.fieldsTaken.includes(city)) taken(state, fieldsInReach(state));
  const wakes = circuit(state).resisted.get(city);
  assert.ok(wakes > 0 && joinTown(state, city));
  const now = circuit(state), share = now.towns.get(city);
  // All there is goes to it, and is too little for it.
  assert.ok(share < 1);
  near(share, generator.gives / townPower(city), 'its share');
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
  assert.ok(buildWork(state, beside, PLANT));
  const store = new Map(), storage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) };
  saveGame(state, storage);
  const loaded = loadGame(storage).state;
  assert.deepEqual([loaded.fieldsTaken, loaded.works], [state.fieldsTaken, state.works]);
  near(bringable(loaded, beside, PLANT), workById(PLANT).gives, 'its plant');
});
