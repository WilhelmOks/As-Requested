import { test } from 'node:test';
import assert from 'node:assert/strict';

import './unresisted.js';

import { buildMachine, buildWork, buyRequisition, razeWork, takeField } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { leftToBurn, machineById, worksFor } from '../js/game/derived.js';
import { fieldsInReach } from '../js/game/reach.js';
import { createState } from '../js/game/state.js';
import { contest } from '../js/data/resistance.js';
import { fieldById, fields, fieldsOf, HOME } from '../js/data/fields.js';
import { improvements } from '../js/data/improvements.js';
import { materials } from '../js/data/materials.js';
import { LAND } from '../js/data/requisitions.js';
import { FIRST, landOf } from '../js/data/sectors.js';
import { supplies } from '../js/data/supplies.js';
import { tuning } from '../js/data/tuning.js';
import { workById } from '../js/data/works.js';

const CENTRE = 'ice-centre';
const cold = [...fields.values()].filter(({ yields }) => yields.includes('cold'));
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${what}: ${a} instead of ${b}`);

/** All of the first sector the AI's and the first field of the next, with more than enough of everything, and every kind of works known. */
function begun() {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  state.supplies = Object.fromEntries(supplies.map(({ id }) => [id, 1e9]));
  state.materials = Object.fromEntries(materials.filter(({ onLand }) => onLand).map(({ id }) => [id, 1e9]));
  state.improved = Object.fromEntries(improvements.filter(({ opens }) => opens).map(({ id }) => [id, 1]));
  state.fieldsTaken = [...fieldsOf.get(FIRST).filter(id => id !== HOME), landOf('antarctica').home];
  state.madeAt.electronics = state.time;
  return state;
}

/** Takes fields until one that is cold, and yields something else besides, is the AI's. @param {ReturnType<typeof begun>} state @param {string[]} besides */
function reach(state, ...besides) {
  const isIt = id => ['cold', ...besides].every(found => fieldById(id).yields.includes(found));
  while (!state.fieldsTaken.some(isIt)) assert.ok(takeField(state, fieldsInReach(state)[0]));
  return state.fieldsTaken.find(isIt);
}

/** Leaves nothing in such a game that the generator or a combustion plant could burn. */
function withoutCoal(state) {
  for (const { stock, thing } of leftToBurn(state)) state[stock][thing.id] = 0;
  state.supplies.coal = 0;
}

test('it is cold only beyond the first sector, and only there a data centre can stand on a field', () => {
  assert.ok(cold.length > 0 && cold.every(({ sector }) => sector !== FIRST));
  const state = begun();
  const where = [...fields.keys()].filter(id => worksFor(state, id).some(({ id: work }) => work === CENTRE));
  assert.deepEqual(where, cold.map(({ id }) => id));
});

test('a data centre in the cold computes many times what one in the factory does, for its power as well as for what it is made of', () => {
  const { computes, takes, cost } = workById(CENTRE), inside = machineById('data-centre');
  const there = tuning.stats.dataCentrePower.base;
  assert.ok(computes / takes >= 3 * there / inside.takes, 'by power');
  for (const [id, n] of Object.entries(inside.madeOf)) assert.ok(computes / cost[id] >= 2 * there / n, id);
});

test('it computes with the power of any plant there is, and not at all without', () => {
  const state = begun(), field = reach(state, 'wind');
  assert.ok(buildWork(state, field, CENTRE));
  const { coal } = state.supplies;
  withoutCoal(state);
  const without = circuit(state);
  assert.deepEqual([without.computing, without.works.get(field)], [contest.computing, { [CENTRE]: 0 }], 'it computes without any power');
  // The one nearest to it, and the one farthest off.
  for (const [at, plant] of [[field, 'wind-park'], [HOME, 'coal-plant']]) {
    const powered = structuredClone(state), { computes } = workById(CENTRE);
    powered.supplies.coal = plant === 'coal-plant' ? coal : 0;
    while (circuit(powered).computing < contest.computing + computes) assert.ok(buildWork(powered, at, plant), `too little of the ${plant}`);
    near(circuit(powered).works.get(field)[CENTRE], computes, 'what the field shows');
  }
});

test('it has its power before the mines beside it, and less of that is less computing power', () => {
  const state = begun(), field = reach(state, 'wind', 'iron-ore'), { computes, takes } = workById(CENTRE), { gives } = workById('wind-park');
  const mine = worksFor(state, field).find(({ digs }) => digs).id;
  assert.ok(buildWork(state, field, 'wind-park') && buildWork(state, field, mine));
  near(circuit(state).power.rest, 1, 'the mine alone');
  assert.ok(razeWork(state, field, 'wind-park'));
  Object.assign(state.improved, { 'denser-building': improvements.find(({ id }) => id === 'denser-building').stages.length, 'titanium-frames': 1 });
  // More than the one park has power for, and nothing to burn for the generator.
  withoutCoal(state);
  const centres = Math.floor(gives / takes) + 1;
  assert.ok(buildWork(state, field, 'wind-park'));
  let built = 0;
  while (built < centres && buildWork(state, field, CENTRE, true)) built += 1;
  assert.ok(built * takes >= gives, `there is room for only ${built}`);
  const now = circuit(state);
  near(now.computing - contest.computing, computes * gives / takes, 'the computing power');
  near(now.power.rest, 0, 'the mine');
});

test('those in the cold and those in the factory add up, and go short of power alike', () => {
  const state = begun(), field = reach(state, 'wind'), { computes, takes } = workById(CENTRE);
  assert.ok(buildWork(state, field, CENTRE) && buildWork(state, field, 'wind-park') && buildMachine(state, 'data-centre'));
  const now = circuit(state), inside = now.machines['data-centre'];
  assert.equal(inside.short, null);
  near(now.computing, contest.computing + inside.runs + computes, 'all of it');
  state.owned['data-centre'] = 200;
  const short = circuit(state), { runs, most } = short.machines['data-centre'];
  assert.ok(runs < most && takes > 0);
  near(short.works.get(field)[CENTRE] / computes, runs / most, 'the share of the one in the cold');
});
