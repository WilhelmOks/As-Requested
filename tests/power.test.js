import { test } from 'node:test';
import assert from 'node:assert/strict';

import './unresisted.js';

import { buildMachine, buildWork, buyRequisition, joinTown, takeField } from '../js/game/actions.js';
import { circuit, powerLeft } from '../js/game/circuit.js';
import { leftToBurn, powerFrom, stat } from '../js/game/derived.js';
import { townPower } from '../js/game/land.js';
import { shareOut } from '../js/game/power.js';
import { createState } from '../js/game/state.js';
import { fieldById, fieldsOf, HOME } from '../js/data/fields.js';
import { improvementById, improvements } from '../js/data/improvements.js';
import { machines } from '../js/data/machines.js';
import { materials } from '../js/data/materials.js';
import { LAND } from '../js/data/requisitions.js';
import { FIRST, sectors } from '../js/data/sectors.js';
import { COAL, supplies } from '../js/data/supplies.js';
import { generator, heat, workById, works } from '../js/data/works.js';
import { powerRows } from '../js/ui/power-flow.js';

const PLANT = 'coal-plant';
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${what}: ${a} instead of ${b}`);
const total = values => values.reduce((sum, one) => sum + one, 0);
/** A mine that can stand on a field as well as at home. @param {string} field */
const mineFor = field => works.find(({ digs }) => digs && [field, HOME].every(id => fieldById(id).yields.includes(digs)));
const abroad = sectors.find(({ id, land }) => land && id !== FIRST && mineFor(land.home));
const gate = abroad.land.home, mine = mineFor(gate).id;

/** All of the first sector the AI's and the first field of the next, with nothing on them, more than enough of everything, and every kind of works known. */
function begun() {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  state.supplies = Object.fromEntries(supplies.map(({ id }) => [id, 1e9]));
  state.materials = Object.fromEntries(materials.filter(({ onLand }) => onLand).map(({ id }) => [id, 1e9]));
  state.improved = Object.fromEntries(improvements.filter(({ opens }) => opens).map(({ id }) => [id, 1]));
  state.fieldsTaken = [...fieldsOf.get(FIRST).filter(id => id !== HOME), gate];
  state.madeAt.electronics = state.time;
  return state;
}

/** Leaves nothing in such a game that the generator or a combustion plant could burn. */
function withoutCoal(state) {
  for (const { stock, thing } of leftToBurn(state)) state[stock][thing.id] = 0;
  state.supplies[COAL] = 0;
}

test('who is served first gets all there is before the others get any, and those get what is left alike', () => {
  const sources = [{ gives: 6, turn: 0 }, { gives: 4, turn: 1 }];
  for (const [first, rest, expected] of [
    [0, 0, { first: 1, rest: 1, made: [0, 0] }],
    [2, 1, { first: 1, rest: 1, made: [3, 0] }],
    [2, 5, { first: 1, rest: 1, made: [6, 1] }],
    [4, 12, { first: 1, rest: .5, made: [6, 4] }],
    [10, 3, { first: 1, rest: 0, made: [6, 4] }],
    [20, 3, { first: .5, rest: 0, made: [6, 4] }],
  ]) assert.deepEqual(shareOut(sources, first, rest), expected, `${first} and ${rest}`);
  assert.deepEqual(shareOut([], 1, 1), { first: 0, rest: 0, made: [] });
  // Those of one turn go alike, however much each of them could give.
  assert.deepEqual(shareOut([{ gives: 6, turn: 3 }, { gives: 2, turn: 3 }], 0, 4).made, [3, 1]);
});

test('a plant in one sector runs what stands in another, either way round', () => {
  for (const [plantAt, mineAt, digs] of [[gate, HOME, 'mine-coal'], [HOME, gate, mine]]) {
    const state = begun();
    withoutCoal(state);
    assert.ok(buildWork(state, mineAt, digs));
    assert.equal(circuit(state).works.get(mineAt)[digs], 0, 'it dug without any power');
    state.supplies[COAL] = 1e9;
    for (let i = 0; i < 3; i++) assert.ok(buildWork(state, plantAt, PLANT));
    const now = circuit(state);
    near(now.power.works[digs], workById(digs).takes, 'what the mine uses');
    assert.equal(now.power.rest, 1);
  }
});

test('where power runs short, towns and whatever computes still get theirs, and mines and machines everywhere the same share of it', () => {
  const state = begun(), town = fieldsOf.get(FIRST).find(id => id !== HOME && fieldById(id).people > 0);
  assert.ok(joinTown(state, town) && buildWork(state, HOME, 'data-centre') && buildWork(state, gate, mine) && buildWork(state, HOME, 'mine-coal'));
  assert.ok(buildWork(state, HOME, PLANT) && buildWork(state, gate, PLANT));
  assert.ok(buildMachine(state, 'steelworks'));
  while (circuit(state).power.rest === 1) assert.ok(buildMachine(state, 'steelworks'));
  const { power, machines: running, works: brings, towns, dug } = circuit(state), { rest } = power;
  assert.ok(rest > 0 && rest < 1 && power.first === 1 && towns.get(town) === 1 && brings.get(HOME)['data-centre'] === workById('data-centre').computes);
  near(running.steelworks.runs / running.steelworks.most, rest, 'the steelworks');
  state.owned.steelworks = 0;
  const free = circuit(state);
  assert.equal(free.power.rest, 1);
  for (const [field, work] of [[gate, mine], [HOME, 'mine-coal']]) near(brings.get(field)[work] / free.works.get(field)[work], rest, work);
  near(dug / free.dug, rest, 'all mines');
});

test('all that is made is used somewhere, and the rows of the breakdown say where, down to the last of it', () => {
  const state = begun(), town = fieldsOf.get(FIRST).find(id => id !== HOME && fieldById(id).people > 0);
  assert.ok(joinTown(state, town) && buildWork(state, gate, mine) && buildWork(state, gate, PLANT) && buildWork(state, HOME, PLANT));
  for (const id of ['steelworks', 'concrete-works']) assert.ok(buildMachine(state, id));
  assert.ok(buildWork(state, HOME, 'data-centre'));
  // With power to spare, and with too little.
  for (const more of [0, 500]) {
    state.owned.steelworks += more;
    const now = circuit(state), { power } = now;
    near(total([power.generator, ...Object.values(power.plants)]), Math.min(power.needs, power.most), 'all that is made');
    assert.equal(power.rest < 1, more > 0);
    const rows = powerRows(now), sides = rows.flatMap(({ level }, i) => (level === 'side' ? [i] : []));
    assert.equal(sides.length, 2);
    near(rows[sides[0]].rate + rows[sides[1]].rate, 0, 'both sides together');
    for (const [from, to] of [[sides[0], sides[1]], [sides[1], rows.length]]) {
      const inside = rows.slice(from + 1, to);
      near(total(inside.filter(({ depth }) => depth === 1).map(({ rate }) => rate)), rows[from].rate, rows[from].label);
      inside.forEach((card, i) => {
        if (card.level !== 'card') return;
        const after = inside.slice(i + 1), end = after.findIndex(({ depth }) => depth === 1);
        near(total(after.slice(0, end < 0 ? undefined : end).map(({ rate }) => rate)), card.rate, card.label);
      });
    }
  }
  near(circuit(state).power.towns, townPower(town), 'the towns');
});

test('a plant without fuel says so in its row, and one that has nothing to do is there without it', () => {
  const state = begun();
  assert.ok(buildWork(state, HOME, 'oil-plant') && buildWork(state, HOME, PLANT));
  const labels = () => powerRows(circuit(state)).map(({ label }) => label), fine = labels();
  assert.equal(new Set(fine).size, fine.length);
  state.supplies.oil = 0;
  const without = labels();
  assert.deepEqual(without.length, fine.length);
  assert.deepEqual(without.filter((label, i) => label !== fine[i]).length, 1);
});

test('machines that run faster need that much more power, and what computes or digs does not', () => {
  const state = begun();
  for (const { id, takes } of machines) if (takes) state.owned[id] = 1;
  assert.ok(buildWork(state, HOME, mine, true) && buildWork(state, HOME, PLANT, true) && buildWork(state, HOME, 'data-centre'));
  state.works[HOME][PLANT] = 100;
  const before = circuit(state);
  state.improved['faster-motors'] = 3;
  const now = circuit(state), faster = stat(state, 'factorySpeed');
  assert.ok(faster > 1);
  assert.deepEqual(now.power.works, before.power.works);
  assert.equal(now.computing, before.computing);
  for (const { id, takes } of machines) if (takes) near(now.power.machines[id], before.power.machines[id] * faster, id);
});

test('with less lost on the way every plant brings more power, and none burns any more for it', () => {
  const cables = improvementById('stronger-cables'), state = begun();
  state.improved['denser-building'] = improvementById('denser-building').stages.length; // room for all that stand by the water
  for (const { id, standsBy } of works.filter(({ gives }) => gives)) {
    const field = standsBy ? [...fieldsOf.values()].flat().find(at => fieldById(at).yields.includes(standsBy)) : HOME;
    if (field !== HOME && !state.fieldsTaken.includes(field)) state.fieldsTaken.push(field);
    assert.ok(buildWork(state, field, id, true), id);
  }
  // More than all of them can bring.
  state.owned.steelworks = 1e4;
  const heated = now => total(Object.entries(now.supplies).filter(([id]) => id in heat && id !== COAL).map(([, rate]) => rate));
  const plants = works.filter(({ gives }) => gives), brings = () => plants.map(work => powerFrom(state, work));
  const before = circuit(state), had = brings();
  [...cables.stages, cables.endless, cables.endless].forEach((_, i) => {
    state.improved[cables.id] = i + 1;
    // Each does as much as the one before, whether it has a name of its own or not.
    const mul = cables.endless.mul ** (i + 1);
    const now = circuit(state);
    near(now.power.most - generator.gives, (before.power.most - generator.gives) * mul, 'all plants');
    near(now.power.generator, before.power.generator, 'the generator');
    near(heated(now), heated(before), 'the fuel');
    brings().forEach((power, at) => near(power, had[at] * mul, plants[at].id));
  });
});

test('every power plant takes wire, and nothing else on the fields does', () => {
  for (const { id, gives, cost } of works) assert.equal((cost.wire ?? 0) > 0, gives !== undefined, id);
});

test('what all fields have left together is what the whole of the land has left, or lacks where it runs short', () => {
  const state = begun(), town = fieldsOf.get(FIRST).find(id => id !== HOME && fieldById(id).people > 0);
  assert.ok(joinTown(state, town) && buildWork(state, gate, mine) && buildWork(state, gate, PLANT) && buildWork(state, HOME, PLANT));
  assert.ok(buildMachine(state, 'steelworks') && buildWork(state, HOME, 'data-centre'));
  for (const more of [0, 500]) {
    state.owned.steelworks += more;
    const now = circuit(state), { most, needs } = now.power, left = powerLeft(now, [...now.fields.keys()]);
    near(left, most - needs, 'all fields together');
    assert.equal(left < 0, more > 0);
    // A field with nothing but a mine lacks what that takes, however much there is elsewhere, and one with nothing at all has none.
    assert.equal(powerLeft(now, [HOME, gate]) + powerLeft(now, [town]), left);
    assert.ok(powerLeft(now, [town]) < 0);
  }
  assert.equal(powerLeft(circuit(state), [fieldById(gate).neighbours[0]]), 0);
});

test('nothing has to be laid for a new field to have power', () => {
  const state = begun(), beside = fieldById(gate).neighbours[0];
  assert.ok(takeField(state, beside) && buildWork(state, beside, PLANT) && buildWork(state, HOME, 'mine-coal'));
  assert.ok(circuit(state).works.get(beside)[PLANT] > 0);
});
