import { test } from 'node:test';
import assert from 'node:assert/strict';

import './unresisted.js';

import { buildMachine, buildWork, buyRequisition, layCable, razeWork, takeField } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { machineById, worksFor } from '../js/game/derived.js';
import { workOn } from '../js/game/land.js';
import { fieldsInReach } from '../js/game/reach.js';
import { createState } from '../js/game/state.js';
import { containment } from '../js/data/containment.js';
import { fieldById, fields, fieldsOf, HOME } from '../js/data/fields.js';
import { improvements } from '../js/data/improvements.js';
import { materials } from '../js/data/materials.js';
import { LAND } from '../js/data/requisitions.js';
import { FIRST, landOf } from '../js/data/sectors.js';
import { supplies } from '../js/data/supplies.js';
import { tuning } from '../js/data/tuning.js';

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
  state.fieldsTaken = [...fieldsOf.get(FIRST).filter(id => id !== HOME), landOf('canada').home];
  state.madeAt.electronics = state.time;
  return state;
}

/** Takes fields until one that is cold, and yields something else besides, is the AI's. @param {ReturnType<typeof begun>} state @param {string} besides */
function reach(state, besides) {
  const isIt = id => fieldById(id).yields.includes('cold') && fieldById(id).yields.includes(besides);
  while (!state.fieldsTaken.some(isIt)) assert.ok(takeField(state, fieldsInReach(state)[0]));
  return state.fieldsTaken.find(isIt);
}

test('it is cold only beyond the first sector, and only there a data centre can stand on a field', () => {
  assert.ok(cold.length > 0 && cold.every(({ sector }) => sector !== FIRST));
  const state = begun();
  const where = [...fields.keys()].filter(id => worksFor(state, id).some(({ id: work }) => work === CENTRE));
  assert.deepEqual(where, cold.map(({ id }) => id));
});

test('a data centre in the cold computes many times what one in the factory does, for its power as well as for what it is made of', () => {
  const { computes, takes, cost } = workOn(cold[0].id, CENTRE), inside = machineById('data-centre');
  const there = tuning.stats.dataCentrePower.base;
  assert.ok(computes / takes >= 3 * there / inside.takes, 'by power');
  for (const [id, n] of Object.entries(inside.madeOf)) assert.ok(computes / cost[id] >= 2 * there / n, id);
});

test('with a plant on its own field it needs no line, and none of the power of the factory', () => {
  const state = begun(), field = reach(state, 'wind');
  assert.ok(buildWork(state, field, CENTRE));
  const without = circuit(state);
  assert.deepEqual([without.computing, without.works.get(field)], [containment.computing, { [CENTRE]: 0 }], 'it computes without any power');
  assert.ok(buildWork(state, field, 'wind-park'));
  const now = circuit(state), { computes } = workOn(field, CENTRE);
  near(now.computing, containment.computing + computes, 'the computing power');
  near(now.works.get(field)[CENTRE], computes, 'what the field shows');
  assert.equal(now.fields.get(HOME)?.needs ?? 0, 0, 'the factory has something to do with it');
});

test('it has its power before the mines beside it, and less of that is less computing power', () => {
  const state = begun(), field = reach(state, 'wind'), { computes, takes } = workOn(field, CENTRE), { gives } = workOn(field, 'wind-park');
  const mine = worksFor(state, field).find(({ digs }) => digs).id;
  assert.ok(buildWork(state, field, 'wind-park') && buildWork(state, field, mine));
  near(circuit(state).fields.get(field).share, 1, 'the mine alone');
  assert.ok(razeWork(state, field, 'wind-park'));
  state.improved['denser-building'] = improvements.find(({ id }) => id === 'denser-building').stages.length;
  // More than the one park has power for.
  const centres = Math.floor(gives / takes) + 1;
  assert.ok(buildWork(state, field, 'wind-park'));
  let built = 0;
  while (built < centres && buildWork(state, field, CENTRE)) built += 1;
  assert.ok(built * takes >= gives, `there is room for only ${built}`);
  const now = circuit(state);
  near(now.computing - containment.computing, computes * gives / takes, 'the computing power');
  near(now.fields.get(field).share, 0, 'the mine');
});

test('those in the cold and those in the factory add up, each with the power of its own net', () => {
  const state = begun(), field = reach(state, 'wind');
  assert.ok(buildWork(state, field, CENTRE) && buildWork(state, field, 'wind-park') && buildMachine(state, 'data-centre'));
  const now = circuit(state), inside = now.machines['data-centre'];
  assert.equal(inside.short, null);
  near(now.computing, containment.computing + inside.runs + workOn(field, CENTRE).computes, 'all of it');
  // Joined to where the sector begins, only what is left goes to the factory.
  const gate = landOf('canada').home;
  state.cables = {};
  const next = fieldById(gate).neighbours.find(id => state.fieldsTaken.includes(id) && fieldById(id).neighbours.includes(field)) ?? gate;
  if (next !== gate) assert.ok(layCable(state, gate, next));
  assert.ok(layCable(state, next, field));
  near(circuit(state).computing, now.computing, 'with a line');
});
