import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildWork, buyImprovement, buyRequisition, carryOut, razeWork, takeField } from '../js/game/actions.js';
import { hasCome } from '../js/game/cards.js';
import { balances, circuit } from '../js/game/circuit.js';
import { bringRate, roomOn, worksFor } from '../js/game/derived.js';
import { improvementCost, nextNeeds } from '../js/game/improvements.js';
import { ownFields, ownIn } from '../js/game/land.js';
import { mostTime, POWER, proposals } from '../js/game/planning.js';
import { fieldsInReach } from '../js/game/reach.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { fieldById, fields, fieldsOf, HOME } from '../js/data/fields.js';
import { improvementById } from '../js/data/improvements.js';
import { materials } from '../js/data/materials.js';
import { planning } from '../js/data/planning.js';
import { LAND } from '../js/data/requisitions.js';
import { FIRST } from '../js/data/sectors.js';
import { VINYL } from '../js/data/supplies.js';
import { sitesFor, workById } from '../js/data/works.js';
import { mineable } from '../js/data/yields.js';

const PLANNING = improvementById('planned-economy');
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${what}: ${a} instead of ${b}`);

/** The first sector the AI's as a whole, with nothing on it, no machine, the planning found out, and more than enough of everything. */
function planner() {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  // The first of those that all others wait for were built once.
  state.owned = { steelworks: 0, 'concrete-works': 0 };
  // Nothing is left over from before to be burnt in place of coal.
  for (const id of Object.keys(state.supplies)) state.supplies[id] = [...mineable.map(raw => raw.id), VINYL].includes(id) ? 1e9 : 0;
  state.materials = Object.fromEntries(materials.map(({ id, onLand }) => [id, onLand ? 1e9 : 0]));
  state.fieldsTaken = fieldsOf.get(FIRST).filter(id => id !== HOME);
  state.improved[PLANNING.id] = 1;
  state.computingTime = mostTime;
  return state;
}
const about = (list, what) => list.find(proposal => proposal.about === what);
/** So much power from every plant, and so much computing power, that neither coal to burn nor resistance has a say in what is short. */
const unhindered = state => Object.assign(state.improved, { 'stronger-cables': 50, 'foreign-computers': 50 });
/** Builds so many works on the fields that can have them, one after another. */
function buildSome(state, work, n, on = ownFields(state)) {
  for (const id of on) while (n > 0 && worksFor(state, id).some(({ id: known }) => known === work) && buildWork(state, id, work, true)) n--;
  assert.equal(n, 0, `no room for all of ${work}`);
}

test('the planning waits for two thirds of the first sector, and its card comes once it is found out', () => {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  Object.assign(state.materials, improvementCost(state, PLANNING));
  const share = () => ownIn(state, FIRST).length / fieldsOf.get(FIRST).length;
  while (share() < 2 / 3) {
    assert.ok(nextNeeds(state, PLANNING) && !buyImprovement(state, PLANNING.id), `offered with ${share()} of it`);
    assert.ok(takeField(state, fieldsInReach(state)[0], true));
  }
  assert.equal(nextNeeds(state, PLANNING), undefined);
  assert.equal(hasCome(state, 'planning'), false);
  assert.ok(buyImprovement(state, PLANNING.id));
  assert.equal(hasCome(state, 'planning'), true);
});

test('with nothing short, what is taken and got is what the land really does', () => {
  const state = planner();
  Object.assign(state.owned, { steelworks: 3, 'concrete-works': 2, 'silicon-works': 2, refinery: 1, press: 5 });
  buildSome(state, 'coal-plant', 12, [...ownFields(state)].reverse());
  for (const id of ['coal', 'iron', 'sand', 'limestone']) buildSome(state, `mine-${id}`, 3);
  const { supplies, power } = balances(state), now = circuit(state);
  assert.equal(now.power.rest, 1, 'the power does not go round');
  near(power.takes, now.power.needs, 'power needed');
  near(power.gets, now.power.most, 'power there is');
  for (const id of ['coal', 'iron', 'sand', 'limestone', 'oil']) {
    const { takes, gets } = supplies.get(id);
    assert.ok(takes > 0, id);
    near(gets - takes, now.supplies[id], id);
  }
});

test('what is short is told though its machines have slowed down to what comes in', () => {
  const state = planner();
  state.owned['silicon-works'] = 20;
  buildSome(state, 'coal-plant', 20, [...ownFields(state)].reverse());
  buildSome(state, 'mine-sand', 1);
  state.supplies.sand = 0;
  advance(state, 60);
  assert.ok(Math.abs(circuit(state).supplies.sand) < 1, 'the stock still shrinks');
  const { balance } = about(proposals(state).build, 'sand');
  assert.ok(balance.takes > 5 * balance.gets, `${balance.gets} of ${balance.takes}`);
});

test('what takes more than one site is only proposed where there is room for it', () => {
  const state = planner();
  state.improved.renewables = 1;
  state.owned['silicon-works'] = 20;
  const clean = () => about(proposals(state).build, POWER).steps.filter(({ work }) => !work.burns);
  const [{ work, field }] = clean();
  assert.ok(sitesFor(work) > 1 && roomOn(state, field) >= sitesFor(work));
  for (const id of ownFields(state)) state.works[id] = { 'mine-iron': roomOn(state, id) - sitesFor(work) + 1 };
  assert.deepEqual(clean(), []);
  assert.equal(about(proposals(state).build, POWER).steps.length, 1, 'what burns something still fits');
});

test('nothing is short while something left over is used up in its place, nor are its mines too many', () => {
  const state = planner(), leftOver = (/** @type {number} */ n) => { state.materials.glass = state.materials.yarn = n; };
  Object.assign(state.owned, { 'concrete-works': 8, 'silicon-works': 1 });
  // Against so much resistance a coal mine has to go deep to bring up more than its own power takes.
  state.improved['deeper-mines'] = 2;
  buildSome(state, 'coal-plant', 12, [...ownFields(state)].reverse());
  const of = (/** @type {string} */ id) => balances(state).supplies.get(id);
  const told = (/** @type {'build' | 'raze'} */ does) => ['sand', 'coal'].filter(id => about(proposals(state)[does], id));
  leftOver(1e6);
  // More mines than it takes while there is something left over, but not enough for what it takes after that.
  for (const id of ['sand', 'coal']) {
    while (of(id).gets < (of(id).takes + of(id).lasting) / 2) buildSome(state, `mine-${id}`, 1);
  }
  const now = circuit(state);
  for (const id of ['sand', 'coal']) {
    const { takes, lasting, gets } = of(id), mines = Object.values(state.works).reduce((sum, there) => sum + (there[`mine-${id}`] ?? 0), 0);
    near(gets - takes, now.supplies[id], id);
    assert.ok(gets < lasting && gets - gets / mines > takes, `${id}: ${gets} from ${mines} mines, ${takes} taken, ${lasting} for good`);
  }
  assert.deepEqual([told('build'), told('raze')], [[], []]);
  leftOver(0);
  assert.deepEqual([told('build').sort(), told('raze')], [['coal', 'sand'], []]);
});

test('of what is short a mine is proposed where it is in the way of nothing else that is, and of what is too much one that is', () => {
  const state = planner();
  state.owned['silicon-works'] = 6;
  const has = (id, ...raws) => raws.some(raw => fieldById(id).yields.includes(raw)), own = ownFields(state);
  buildSome(state, 'coal-plant', 12, own.filter(id => !has(id, 'sand', 'iron', 'coal')));
  // Coal is short too, as the plants burn it, so sand is not to be mined where there is any while there is another place.
  assert.ok(['sand', 'coal'].every(raw => about(proposals(state).build, raw)) && own.some(id => has(id, 'sand') && has(id, 'coal')));
  const [{ field, work }] = about(proposals(state).build, 'sand').steps;
  assert.ok(work.digs === 'sand' && has(field, 'sand') && !has(field, 'coal'), `${work.id} on ${field}`);
  assert.deepEqual(proposals(state).raze.filter(proposal => proposal.about !== POWER), [], 'there is no mine yet to be torn down');

  // Iron is of no use here, and one of two fields full of its mines has coal.
  const iron = own.filter(id => has(id, 'iron')), alone = iron.find(id => !has(id, 'coal', 'sand')), shared = iron.filter(id => has(id, 'coal')).at(-1);
  for (const id of [alone, shared]) while (roomOn(state, id) > 0) buildSome(state, 'mine-iron', 1, [id]);
  assert.ok(bringRate(state, alone, workById('mine-iron')) < bringRate(state, shared, workById('mine-iron')), 'it would be that one anyway');
  assert.deepEqual(about(proposals(state).raze, 'iron').steps.map(step => step.field), [shared]);
});

test('what is to be torn down says what that makes room for, which can be built there then and not before', () => {
  const state = planner();
  Object.assign(state.owned, { 'silicon-works': 6, 'concrete-works': 4 });
  state.improved.renewables = 1;
  const own = ownFields(state), iron = workById('mine-iron'), step = () => about(proposals(state).raze, 'iron').steps[0];
  for (const id of own) if (worksFor(state, id).includes(iron)) while (buildWork(state, id, iron.id, true));
  const { field, frees } = step();
  assert.ok(frees.length > 0 && frees.every(work => worksFor(state, field).includes(work)), `nothing for ${field}`);
  const short = proposals(state).build.map(proposal => proposal.about);
  for (const { digs, gives } of frees) assert.ok(short.includes(digs ?? (gives && POWER)), `${digs} is not short`);
  const [{ id: wanted }] = frees;
  assert.ok(!buildWork(state, field, wanted, true));
  assert.ok(carryOut(state, 'raze', field, iron.id, true));

  // With room on every field there is none to be made.
  for (const id of own) while (roomOn(state, id) < 2 && razeWork(state, id, iron.id));
  assert.deepEqual(step().frees, []);
  assert.ok(buildWork(state, field, wanted, true));
});

test('where something short has no room anywhere, what stands in its way and is needed too is proposed to be moved, and then nothing is short', () => {
  const state = planner(), has = (id, raw) => fieldById(id).yields.includes(raw), own = ownFields(state), balance = id => balances(state).supplies.get(id);
  unhindered(state);
  buildSome(state, 'coal-plant', 3, own.filter(id => !['sand', 'iron', 'coal'].some(raw => has(id, raw))));
  const sandy = own.filter(id => has(id, 'sand')), both = sandy.filter(id => has(id, 'iron')), onlyIron = own.filter(id => has(id, 'iron') && !has(id, 'sand'));
  for (const id of sandy) while (buildWork(state, id, both.includes(id) ? 'mine-iron' : 'mine-sand', true));
  // Every one of the iron mines is needed, and there is less sand than is taken.
  const least = () => Math.min(...both.map(id => bringRate(state, id, workById('mine-iron')))) * circuit(state).speed;
  while (balance('iron').gets - least() >= balance('iron').takes) state.owned.steelworks++;
  state.owned['silicon-works'] = 1;
  while (balance('sand').takes <= balance('sand').gets) state.owned['silicon-works']++;
  for (let coal; (coal = about(proposals(state).build, 'coal'));) assert.ok(carryOut(state, 'build', coal.steps[0].field, 'mine-coal', true));
  assert.ok(balance('iron').gets >= balance('iron').takes);

  assert.deepEqual(about(proposals(state).build, 'sand').steps, []);
  const [{ about: moved, steps: [step] }] = proposals(state).raze;
  assert.ok(moved === 'iron' && both.includes(step.field) && onlyIron.includes(step.again), `${moved} from ${step.field} to ${step.again}`);
  assert.deepEqual(step.frees.map(({ digs }) => digs).filter(raw => raw === 'sand'), ['sand']);

  assert.ok(carryOut(state, 'raze', step.field, step.work.id, true));
  const next = Object.fromEntries(['sand', 'iron'].map(raw => [raw, about(proposals(state).build, raw).steps[0].field]));
  assert.deepEqual(next, { sand: step.field, iron: step.again });
  for (const raw of ['sand', 'iron']) assert.ok(carryOut(state, 'build', next[raw], `mine-${raw}`, true));
  for (const raw of ['sand', 'iron']) assert.ok(balance(raw).gets >= balance(raw).takes, `${raw} is short`);

  // With no room for it anywhere else it stays, and so it does where it would only be in the way of something wanted even more.
  while (balance('sand').takes <= balance('sand').gets) state.owned['silicon-works']++;
  for (const id of own) while (buildWork(state, id, 'coal-plant', true));
  const isMoved = () => proposals(state).raze.some(({ about: what, steps }) => what === 'iron' && steps[0].again !== undefined);
  while (balance('iron').gets - least() >= balance('iron').takes) state.owned.steelworks++;
  assert.ok(balance('iron').gets >= balance('iron').takes && balance('coal').gets >= balance('coal').takes);
  assert.ok(!isMoved(), 'to where there is no room');
  const further = [...fields.values()].filter(({ id, yields }) => !own.includes(id) && yields.includes('iron') && !yields.includes('sand'));
  const rare = further.find(({ yields }) => yields.includes('cobalt')), plain = further.find(({ yields }) => yields.length === 1 || yields.every(raw => ['iron', 'copper'].includes(raw)));
  state.fieldsTaken.push(rare.id);
  assert.ok(roomOn(state, rare.id) > 0 && !isMoved(), 'to where it is in the way of what is found nowhere else');
  state.fieldsTaken.push(plain.id);
  assert.ok(isMoved());
});

test('what makes room for something short stands above what there is only too much of', () => {
  const state = planner(), own = ownFields(state);
  unhindered(state);
  state.owned['silicon-works'] = 50;
  for (const id of own) if (fieldById(id).yields.includes('sand')) while (buildWork(state, id, 'mine-sand', true));
  const [full] = own.filter(id => fieldById(id).yields.includes('sand'));
  assert.ok(razeWork(state, full, 'mine-sand') && buildWork(state, full, 'coal-plant', true));
  // Far more power than it takes, and far more still of all else.
  for (const id of own) while (!fieldById(id).yields.some(raw => ['sand', 'coal'].includes(raw)) && buildWork(state, id, worksFor(state, id).find(work => work.digs)?.id ?? 'coal-plant', true));
  const { raze } = proposals(state);
  assert.ok(raze.length === planning.offers, `only ${raze.length} things too many`);
  assert.deepEqual([raze[0].about, raze[0].steps[0].field], [POWER, full]);
});

test('nothing is proposed to be torn down that would then be missed', () => {
  const state = planner();
  state.owned.steelworks = 4;
  buildSome(state, 'coal-plant', 20, [...ownFields(state)].reverse());
  buildSome(state, 'mine-iron', 12);
  let razed = 0;
  for (let step; (step = about(proposals(state).raze, 'iron')?.steps[0]); razed++) assert.ok(carryOut(state, 'raze', step.field, step.work.id, true));
  const { takes, gets } = balances(state).supplies.get('iron');
  assert.ok(razed > 0 && gets >= takes, `${gets} of ${takes} after ${razed}`);
  assert.equal(about(proposals(state).build, 'iron'), undefined, 'one is to be built again right away');
  const least = Math.min(...ownFields(state).filter(id => state.works[id]?.['mine-iron']).map(id => bringRate(state, id, workById('mine-iron'))));
  assert.ok(gets - least * circuit(state).speed < takes, 'there is still one too many');
});

test('for more power there is a plant that burns nothing and one that does, with fuel there is', () => {
  const state = planner();
  state.owned['silicon-works'] = 20;
  Object.assign(state.improved, { 'oil-power': 1, renewables: 1, fission: 1 });
  buildSome(state, 'pump-oil', 12);
  const { balance, steps } = about(proposals(state).build, POWER);
  assert.ok(balance.takes > balance.gets);
  assert.deepEqual(steps.map(({ work }) => work.burns), [undefined, 'oil']);
  for (const { work, field } of steps) assert.ok(worksFor(state, field).includes(work) && roomOn(state, field) > 0, work.id);
  // With far more than is needed it is one of them that goes.
  state.owned['silicon-works'] = 1;
  buildSome(state, 'oil-plant', 10);
  assert.ok(about(proposals(state).raze, POWER).steps[0].work.gives > 0);
});

test('where there is no room for more of something it is still told of, with nothing to be done', () => {
  const state = planner();
  state.owned['silicon-works'] = 200;
  for (const id of ownFields(state)) if (fieldById(id).yields.includes('sand')) while (buildWork(state, id, 'mine-sand', true));
  assert.deepEqual(about(proposals(state).build, 'sand').steps, []);
});

test('what only improvements take is never proposed, but kept a site for', () => {
  const state = planner(), wanted = 'diamonds';
  state.fieldsTaken = [...fields.keys()].filter(id => id !== HOME);
  state.owned['silicon-works'] = 1;
  const [field] = ownFields(state).filter(id => fieldById(id).yields.includes(wanted));
  while (buildWork(state, field, `mine-${wanted}`, true));
  const { build, raze } = proposals(state);
  assert.ok(![...build, ...raze].some(proposal => proposal.about === wanted));
  for (const { steps } of build) for (const { field: there } of steps) assert.ok(!fieldById(there).yields.includes(wanted), there);
});

test('carrying a proposal out takes the same computing time every time, and otherwise what it takes by hand', () => {
  const [planned, byHand] = [planner(), planner()];
  for (const state of [planned, byHand]) state.owned['silicon-works'] = 50;
  for (let left = planning.holds; left > 0; left--) {
    assert.equal(planned.computingTime, left * planning.price);
    const [{ field, work }] = proposals(planned).build.flatMap(({ steps }) => steps);
    assert.ok(carryOut(planned, 'build', field, work.id) && buildWork(byHand, field, work.id));
  }
  assert.deepEqual([planned.works, planned.materials, planned.supplies], [byHand.works, byHand.materials, byHand.supplies]);
  const field = Object.keys(planned.works).find(id => planned.works[id]['mine-sand']), before = structuredClone(planned);
  for (const does of ['build', 'raze']) assert.equal(carryOut(planned, does, field, 'mine-sand'), false, `${does} without the time`);
  assert.deepEqual(planned, before);
  planned.computingTime = planning.price;
  assert.ok(carryOut(planned, 'raze', field, 'mine-sand') && razeWork(byHand, field, 'mine-sand'));
  assert.deepEqual([planned.computingTime, planned.materials], [0, byHand.materials]);
  // Nor does it take any time to find that there is not the material for it.
  planned.computingTime = planning.price;
  planned.materials.steel = 0;
  assert.deepEqual([carryOut(planned, 'build', field, 'mine-sand'), planned.computingTime], [false, planning.price]);
  planned.improved = {};
  assert.equal(carryOut(planned, 'raze', field, 'mine-sand'), false, 'without the planning');
});

test('computing time gathers from what resistance leaves of the computing power, up to so much', () => {
  const gathered = (computers, planned = true) => {
    const state = planner();
    state.computingTime = 0;
    if (!planned) state.improved = {};
    if (computers) state.improved['foreign-computers'] = computers;
    advance(state, 10);
    return { time: state.computingTime, now: circuit(state) };
  };
  const { time, now } = gathered(0);
  assert.ok(now.tied > 0, 'nobody resists');
  near(time, now.computing * (1 - now.tied) * 10, 'in ten seconds');
  assert.ok(gathered(3).time > 1.5 * time, 'more computing power hardly helps');
  assert.equal(gathered(0, false).time, 0);
  const state = planner();
  state.computingTime = mostTime - 1;
  advance(state, 60);
  assert.equal(state.computingTime, mostTime);
});
