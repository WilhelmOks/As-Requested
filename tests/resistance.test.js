import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildMachine, buildWork, buyImprovement, buyRequisition, cutTown, joinTown, razeWork, takeField } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { addedByBuilding, addedByTaking, tiedUp } from '../js/game/resistance.js';
import { leftToBurn, materialById, onHand, roomOn, worksFor } from '../js/game/derived.js';
import { count, nearest, signedDecimal } from '../js/format.js';
import { richness, townPower, townsToJoin } from '../js/game/land.js';
import { nextStep } from '../js/game/plan.js';
import { fieldsInReach } from '../js/game/reach.js';
import { loadGame, saveGame } from '../js/game/save.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { contest } from '../js/data/resistance.js';
import { fields, fieldsOf, HOME } from '../js/data/fields.js';
import { improvementById, improvements } from '../js/data/improvements.js';
import { machines } from '../js/data/machines.js';
import { ELECTRONICS, materials } from '../js/data/materials.js';
import { LAND } from '../js/data/requisitions.js';
import { FIRST } from '../js/data/sectors.js';
import { generator, workById, works } from '../js/data/works.js';
import { drawSigns } from '../js/ui/map/signs.js';

const near = (a, b, within = 1e-6) => Math.abs(a - b) <= within * Math.max(1, Math.abs(b));
const mineOf = raw => works.find(work => work.digs === raw).id;
const CENTRE = workById('data-centre');
/** What the data centres on a field add, in the computing power they have. */
const computed = (state, field = HOME) => circuit(state).works.get(field)[CENTRE.id];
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
  // Both of the first works built once, as nobody gets this far without them.
  state.owned = { steelworks: 0, 'concrete-works': 0 };
  state.improved = Object.fromEntries(improvements.filter(({ opens }) => opens).map(({ id }) => [id, 1]));
  return state;
}

/** The same with power to spare in the factory: plants on the fields beside it, all of which resist. */
function powered() {
  const state = landed();
  for (const id of fields.get(HOME).neighbours) {
    assert.ok(takeField(state, id));
    while (buildWork(state, id, 'coal-plant'));
  }
  return state;
}

/** Leaves nothing there is to burn for power in such a game. */
function withoutFuel(state) {
  for (const { stock, thing } of leftToBurn(state)) state[stock][thing.id] = 0;
  state.supplies.coal = 0;
}

test('each field taken over wakes resistance by what stands on it and who lives there, and says how much before it is done', () => {
  const state = landed();
  assert.equal(resistance(state), 0);
  let sum = 0;
  for (const id of fields.get(HOME).neighbours) {
    sum += addedByTaking(state, id);
    assert.ok(addedByTaking(state, id) > 0 && takeField(state, id));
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
    const byPeople = there.filter(id => id !== HOME).map(id => fields.get(id)).sort((a, b) => a.people - b.people).map(({ id }) => addedByTaking(state, id));
    assert.deepEqual(byPeople, [...byPeople].sort((a, b) => a - b), `more people resisted less in ${sector}`);
  }
});

test('the first field wakes none whatever stands there, and a fusion plant calms its own field but no other', () => {
  const state = landed();
  while (buildWork(state, HOME, mineOf('sand')));
  assert.equal(resistance(state), 0);

  state.fieldsTaken = ['british-columbia', 'california'];
  const [calmed, other] = [on(state, 'british-columbia'), on(state, 'california')];
  assert.ok(buildWork(state, 'british-columbia', 'fusion-plant') && buildWork(state, 'british-columbia', 'nuclear-plant'));
  assert.equal(on(state, 'british-columbia'), calmed, 'the two do not make up for each other');
  assert.ok(razeWork(state, 'british-columbia', 'nuclear-plant'));
  assert.deepEqual([on(state, 'british-columbia'), resistance(state)], [0, other]);
  // The map says so for each field that wakes any, and for no other.
  const signs = () => [...drawSigns(state, circuit(state), FIRST, ['resistance']).matchAll(/class="field-sign"[^]*?<text[^>]*>([^<>]+)<\/text>/g)].map(([, n]) => n);
  assert.deepEqual(signs(), [String(other)]);
  // In whole numbers, though noise protection leaves a share of it.
  assert.ok(buyImprovement(state, 'noise-protection', true));
  const left = on(state, 'california'), [sign] = signs();
  assert.ok(!Number.isInteger(left) && sign === String(Math.round(left)), `${sign} for ${left}`);
});

test('resistance slows down mines and machines alike, but neither plants nor computing, and nothing needs less power for it', () => {
  const state = powered();
  assert.ok(buildMachine(state, 'steelworks') && buildWork(state, HOME, CENTRE.id) && buildWork(state, HOME, mineOf('sand')));
  const held = circuit(state), { computing } = held;
  assert.ok(held.tied > 0 && near(held.tied, tiedUp(resistance(state), computing)) && near(held.speed, 1 - held.tied));

  // The same with nobody there to mind.
  const counted = { ...contest.byPeople };
  for (const people of Object.keys(counted)) contest.byPeople[people] = 0;
  const free = circuit(state);
  Object.assign(contest.byPeople, counted);
  assert.deepEqual([free.tied, free.speed, free.computing], [0, 1, computing]);
  assert.ok(near(held.dug, free.dug * held.speed) && held.dug > 0);
  assert.ok(near(held.machines.steelworks.runs, free.machines.steelworks.runs * held.speed) && held.machines.steelworks.runs > 0);
  assert.equal(held.machines.steelworks.short, null, 'a machine held back says it lacks something');
  assert.ok(near(held.power.needs, free.power.needs));
  assert.deepEqual([held.power.rest, held.power.most], [1, free.power.most]);
});

test('one more mine takes just the power it is said to, however much more resistance it wakes', () => {
  const state = powered(), field = fieldsInReach(state).find(id => fields.get(id).yields.includes('oil')), mine = mineOf('oil');
  assert.ok(takeField(state, field));
  const before = circuit(state);
  assert.ok(buildWork(state, field, mine));
  const after = circuit(state);
  assert.ok(after.tied > before.tied && before.tied > 0, 'nobody minds it');
  assert.ok(near(after.power.needs - before.power.needs, works.find(({ id }) => id === mine).takes));
});

test('data centres bring down how much resistance slows, each a little less than the one before, and faster motors do nothing for them', () => {
  const state = powered();
  const found = [circuit(state).tied];
  while (buildWork(state, HOME, CENTRE.id)) found.push(circuit(state).tied);
  assert.ok(found.length > 3, 'too few to tell');
  const less = found.slice(1).map((now, i) => found[i] - now);
  assert.ok(less.every((step, i) => step > 0 && (i === 0 || step < less[i - 1])), `${found}`);

  const { computing } = circuit(state);
  assert.ok(buyImprovement(state, 'faster-motors', true));
  assert.equal(circuit(state).computing, computing);
  while (razeWork(state, HOME, CENTRE.id));
  assert.deepEqual([circuit(state).computing, circuit(state).tied], [contest.computing, found[0]]);
});

test('noise protection takes its share off the resistance of every field, and off what is told beforehand of more', () => {
  const state = powered(), protection = improvementById('noise-protection');
  for (const id of fieldsInReach(state).slice(0, 3)) assert.ok(takeField(state, id));
  const told = () => {
    const { resisted, resistance: all } = circuit(state), [next] = fieldsInReach(state), [own] = resisted.keys();
    return [...resisted.values(), all, addedByTaking(state, next), addedByBuilding(state, own, { [mineOf('coal')]: 1 })];
  };
  const loud = told();
  assert.ok(loud.every(n => n > 0));
  for (const { mul } of protection.stages) {
    assert.ok(mul > 0 && buyImprovement(state, protection.id, true));
    told().forEach((n, i) => assert.ok(near(n, loud[i] * mul), `${n} of ${loud[i]}`));
  }
});

test('computers of others add as much to every computer of its own, and to what the AI has without any data centre', () => {
  const state = powered(), computers = improvementById('foreign-computers');
  const computing = () => circuit(state).computing;
  const [alone, tied] = [computing(), circuit(state).tied], [{ mul }] = computers.stages;
  assert.ok(buildWork(state, HOME, CENTRE.id));
  const each = computing() - alone;
  assert.ok(near(each, CENTRE.computes) && buyImprovement(state, computers.id, true));
  assert.ok(near(computing(), (alone + each) * mul) && near(computed(state), each * mul));
  assert.ok(razeWork(state, HOME, CENTRE.id));
  assert.ok(near(computing(), alone * mul) && circuit(state).tied < tied);
});

test('data centres get their power before everything else, and compute less only where there is too little for them alone', () => {
  const state = landed();
  assert.ok(takeField(state, 'saskatchewan'));
  // With nothing but the generator, which is enough for two of them.
  for (const id of ['steelworks', 'steelworks']) assert.ok(buildMachine(state, id) && buildWork(state, HOME, CENTRE.id));
  const full = circuit(state), { runs, most, short: lacks } = full.machines.steelworks;
  assert.ok(near(full.power.generator, generator.gives) && near(computed(state), 2 * CENTRE.computes));
  assert.ok(lacks === 'power' && near(runs / most, (generator.gives - 2 * CENTRE.takes) / (2 * machines.find(({ id }) => id === 'steelworks').takes)), 'the machines get what is left');
  for (let i = 0; i < 2; i++) assert.ok(buildWork(state, 'saskatchewan', CENTRE.id));
  const all = generator.gives / CENTRE.takes * CENTRE.computes;
  assert.ok(near(computed(state), all / 2) && near(computed(state, 'saskatchewan'), all / 2));
  assert.equal(circuit(state).machines.steelworks.runs, 0);
});

/** The power all machines, mines and pumps get together. @param {import('../js/game/circuit.js').Circuit} now */
const forWork = ({ power }) => [power.machines, power.works].flatMap(used => Object.values(used)).reduce((sum, n) => sum + n, 0);

test('a town on the net with all its power wakes no resistance, whatever stands beside it, and takes that power from the factory', () => {
  const state = powered();
  // More machines than all the plants can keep going.
  state.owned.steelworks = 2000;
  const [town] = townsToJoin(state), before = circuit(state), wakes = on(state, town);
  assert.ok(wakes > 0 && before.machines.steelworks.short === 'power');
  assert.ok(joinTown(state, town));
  const after = circuit(state);
  assert.equal(after.towns.get(town), 1);
  assert.deepEqual([on(state, town), after.resistance], [0, before.resistance - wakes]);
  assert.ok(after.tied < before.tied);
  assert.ok(near(after.fields.get(town).needs, townPower(town)) && near(after.power.towns, townPower(town)));
  assert.ok(near(forWork(before) - forWork(after), townPower(town)), 'the power came from somewhere else');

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

test('a town goes back to resisting as far as it is short of power, for want of plants or of what they burn', () => {
  const state = powered(), [other] = townsToJoin(state);
  assert.ok(takeField(state, 'new-york') && joinTown(state, other));
  const wakes = addedByTaking(state, 'new-york'), takes = townPower('new-york') + townPower(other);
  assert.equal(on(state, 'new-york'), wakes);
  assert.ok(joinTown(state, 'new-york'));
  assert.equal(on(state, 'new-york'), 0, 'the plants stand elsewhere');

  state.works = {};
  assert.ok(generator.gives < takes && near(on(state, 'new-york'), wakes * (1 - generator.gives / takes)), 'the generator alone, for two towns');
  withoutFuel(state);
  assert.equal(on(state, 'new-york'), wakes);
});

test('in the look at the resistance a town on the net has the power it takes in place of that, and both where it gets too little', () => {
  const state = landed(), signs = () => drawSigns(state, circuit(state), FIRST, ['resistance']);
  /** What is said on the signs of the one field taken, and how many fields are tinted. */
  const shown = () => [[...signs().matchAll(/class="field-sign"[^]*?<text[^>]*>([^<]+)<\/text>/g)].map(([, text]) => text), signs().split('class="resisted"').length - 1];
  assert.ok(takeField(state, 'illinois'));
  while (buildWork(state, HOME, 'coal-plant'));
  const wakes = addedByTaking(state, 'illinois'), takes = townPower('illinois');
  assert.deepEqual(shown(), [[count(nearest(wakes))], 1]);
  assert.ok(joinTown(state, 'illinois'));
  assert.deepEqual(shown(), [[signedDecimal(-takes)], 0]);
  // With nothing but the generator, which has to do for data centres as well.
  state.works = {};
  for (let i = 0; i < 3; i++) assert.ok(buildWork(state, HOME, CENTRE.id));
  const share = generator.gives / (takes + 3 * CENTRE.takes);
  assert.deepEqual(shown(), [[count(nearest(wakes * (1 - share))), signedDecimal(-takes * share)], 1]);
});

test('towns and data centres share what there is before the works and machines get any', () => {
  const state = landed();
  assert.ok(takeField(state, 'saskatchewan') && joinTown(state, 'saskatchewan'));
  // With nothing but the generator, which is enough for the town and one of them.
  assert.ok(buildWork(state, HOME, CENTRE.id));
  for (let i = 0; i < 3; i++) assert.ok(buildMachine(state, 'steelworks'));
  const now = circuit(state), left = now.power.generator - townPower('saskatchewan') - CENTRE.takes;
  assert.ok(near(now.towns.get('saskatchewan'), 1) && near(computed(state), CENTRE.computes));
  assert.ok(near(now.machines.steelworks.runs / now.machines.steelworks.most, left / (3 * machines.find(({ id }) => id === 'steelworks').takes)));
  for (let i = 0; i < 3; i++) assert.ok(buildWork(state, 'saskatchewan', CENTRE.id));
  const short = circuit(state);
  assert.ok(short.towns.get('saskatchewan') < 1 && near(short.towns.get('saskatchewan'), computed(state) / CENTRE.computes));
  assert.equal(short.machines.steelworks.runs, 0);
});

test('the log says what it means for a town to be on the net, once it gets any power', () => {
  const state = powered(), { coal } = state.supplies;
  assert.ok(takeField(state, 'new-york') && joinTown(state, 'new-york'));
  withoutFuel(state);
  advance(state, 1);
  assert.ok(!said(state, 'first-town'));
  state.supplies.coal = coal;
  advance(state, 1);
  assert.ok(said(state, 'first-town'));
});

test('a town taken off the net frees its power and resists exactly as before, and put on again is calm at once', () => {
  const state = powered();
  state.owned.steelworks = 2000;
  const [town] = townsToJoin(state), before = circuit(state);
  assert.ok(!cutTown(state, town), 'it is not on the net');
  for (let i = 0; i < 3; i++) {
    assert.ok(joinTown(state, town));
    advance(state, 1);
    assert.equal(on(state, town), 0);
    assert.ok(cutTown(state, town));
    const after = circuit(state);
    assert.deepEqual([after.resistance, after.tied], [before.resistance, before.tied]);
    assert.ok(near(forWork(after), forWork(before)) && !after.towns.has(town));
  }
});

test('once a town has been on the net, the plan does not advise it again to whoever takes it off', () => {
  const state = powered();
  for (const id of ['steelworks', 'concrete-works', 'refinery', 'press']) assert.ok(buildMachine(state, id));
  assert.ok(buildWork(state, HOME, mineOf('coal')));
  const [town] = townsToJoin(state);
  assert.ok(joinTown(state, town));
  advance(state, 10);
  const planned = nextStep(state)?.id;
  assert.ok(cutTown(state, town));
  advance(state, 1);
  assert.equal(nextStep(state)?.id, planned);
});

test('data centres come with the first electronics and not before, and take up room that a mine could have had', () => {
  const state = landed(), offered = () => worksFor(state, HOME).includes(CENTRE), room = roomOn(state, HOME);
  assert.ok(offered() && buildWork(state, HOME, CENTRE.id));
  assert.equal(roomOn(state, HOME), room - 1);
  delete state.madeAt[ELECTRONICS];
  assert.ok(!offered() && !buildWork(state, HOME, CENTRE.id, true));
});

test('mines and pumps bring up more the more people live there', () => {
  const dug = field => {
    const state = landed();
    state.fieldsTaken = [...fields.keys()].filter(id => id !== HOME);
    assert.ok(buildWork(state, field, mineOf('coal')) && buildWork(state, field, plantOf('coal')));
    return circuit(state).dug / circuit(state).speed;
  };
  const [empty, city] = [dug('tierra-del-fuego'), dug('illinois')];
  assert.ok(fields.get('tierra-del-fuego').people === 0 && fields.get('illinois').people === 4);
  assert.ok(near(empty, workById(mineOf('coal')).rate) && near(city, empty * (1 + richness('illinois'))) && city > empty);
});

test('the log tells of what humans undertake as resistance grows, of the first data centre and of resistance hardly felt', () => {
  const state = landed();
  advance(state, 1);
  assert.ok(!said(state, 'containment-begins'));
  assert.ok(takeField(state, 'saskatchewan'));
  advance(state, 1);
  assert.ok(said(state, 'containment-begins') && !said(state, 'resistance-20'));

  state.fieldsTaken = [FIRST, 'south-america', 'europe'].flatMap(sector => fieldsOf.get(sector)).filter(id => id !== HOME);
  advance(state, 1);
  assert.ok(said(state, 'resistance-20') && said(state, 'resistance-120') && !said(state, 'resistance-300'));
  for (const id of state.fieldsTaken) while (buildWork(state, id, 'coal-plant', true));
  advance(state, 1);
  assert.ok(said(state, 'resistance-300') && !said(state, 'first-data-centre'));
  assert.ok(buildWork(state, HOME, CENTRE.id));
  advance(state, 1);
  assert.ok(said(state, 'first-data-centre') && !said(state, 'containment-beaten'));

  state.fieldsTaken = fields.get(HOME).neighbours;
  assert.ok(resistance(state) >= 20);
  // However many that takes, and whether or not there is room for them.
  while (circuit(state).tied >= .1) assert.ok((state.works[HOME][CENTRE.id] += 1) < 1000, 'there is no beating it');
  advance(state, 1);
  assert.ok(said(state, 'containment-beaten'));
});

test('once resistance is felt, the plan sends the AI to put a town on its net and then to build data centres, until it has one of each', () => {
  const state = powered();
  for (const id of ['steelworks', 'concrete-works', 'refinery', 'press']) assert.ok(buildMachine(state, id));
  assert.ok(buildWork(state, HOME, mineOf('coal')));
  advance(state, 10);
  assert.equal(nextStep(state)?.id, 'town');
  assert.ok(joinTown(state, townsToJoin(state)[0]));
  assert.equal(nextStep(state)?.id, 'data-centre');
  assert.ok(buildWork(state, HOME, CENTRE.id));
  assert.notEqual(nextStep(state)?.id, 'data-centre');
});

test('a game from before there was any resistance has it as soon as it is loaded, and is told what it is', () => {
  const state = powered();
  let saved = '';
  saveGame(state, { getItem: () => null, setItem: (_, text) => { saved = text; }, removeItem() {} }, 0);
  const { state: loaded } = loadGame({ getItem: () => saved, setItem() {}, removeItem() {} });
  assert.equal(resistance(loaded), resistance(state));
  assert.ok(circuit(loaded).tied > 0 && !said(loaded, 'containment-begins'));
  advance(loaded, 1);
  assert.ok(said(loaded, 'containment-begins'));
  assert.ok(near(onHand(loaded, materialById('steel')), onHand(state, materialById('steel')), 1e-3));

  // From one that knew no towns on the net yet, none is on it; what is on it stays there.
  const older = JSON.parse(saved);
  assert.ok('townsOnNet' in older.state);
  delete older.state.townsOnNet;
  const without = loadGame({ getItem: () => JSON.stringify(older), setItem() {}, removeItem() {} }).state;
  assert.deepEqual(without.townsOnNet, []);
  assert.ok(joinTown(state, 'saskatchewan'));
  saveGame(state, { getItem: () => null, setItem: (_, text) => { saved = text; }, removeItem() {} }, 0);
  assert.deepEqual(loadGame({ getItem: () => saved, setItem() {}, removeItem() {} }).state.townsOnNet, ['saskatchewan']);
});
