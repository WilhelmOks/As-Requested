import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildMachine, buildWork, takeField } from '../js/game/actions.js';
import { ownFields } from '../js/game/land.js';
import { gameNearWorld } from '../js/game/near-world.js';
import { fieldsInReach } from '../js/game/reach.js';
import { mostResistance } from '../js/game/resistance.js';
import { advance } from '../js/game/sim.js';
import { fieldById, fields } from '../js/data/fields.js';
import { landOf } from '../js/data/sectors.js';
import { workById } from '../js/data/works.js';

const YARD = 'breaking-yard', MAKERS = { steel: 'steelworks', concrete: 'concrete-works' };
const { breaksInto, standsBy } = workById(YARD);
const isBeach = (/** @type {string} */ id) => fieldById(id).yields.includes(standsBy);
const { sector } = [...fields.values()].find(({ id }) => isBeach(id)), { home } = landOf(sector);

/** A game that has just come to the first field for a yard, with resistance and with more than enough to build with. */
function justArrived() {
  const state = gameNearWorld();
  for (const id of Object.keys(state.materials)) state.materials[id] += 1e6;
  while (!fieldsInReach(state).includes(home)) assert.ok(takeField(state, fieldsInReach(state)[0]));
  // Field after field away from the first one there, until one of them is a beach.
  const from = new Map([[home, [home]]]);
  for (const [id, way] of from) for (const next of fieldById(id).neighbours) if (!from.has(next)) from.set(next, [...way, next]);
  const [beach, way] = [...from].find(([id]) => isBeach(id));
  for (const id of way) assert.ok(takeField(state, id));
  return { state, beach };
}

/** How much of each material comes in per second once everything goes evenly. @param {import('../js/game/state.js').GameState} state */
function income(state) {
  const go = (/** @type {number} */ seconds) => { for (let t = 0; t < seconds; t++) advance(state, 1); };
  go(60);
  const before = { ...state.materials };
  go(30);
  return Object.fromEntries(breaksInto.map(id => [id, (state.materials[id] - before[id]) / 30]));
}

test('the first yard brings more of everything it gives than one more machine for it, and wakes no resistance', () => {
  const plain = income(justArrived().state), { state, beach } = justArrived(), had = mostResistance(state), count = ownFields(state).length;
  assert.ok(had > 0, 'nobody resists, so this says nothing about a real game');
  assert.ok(buildWork(state, beach, YARD));
  const withYard = income(state);
  assert.deepEqual([mostResistance(state), ownFields(state).length], [had, count]);
  for (const id of breaksInto) {
    const other = justArrived().state;
    assert.ok(buildMachine(other, MAKERS[id]));
    const withMachine = income(other);
    assert.ok(withMachine[id] > plain[id], `one more machine brings no more ${id}`);
    assert.ok(withYard[id] - plain[id] > withMachine[id] - plain[id], `${id}: ${withYard[id] - plain[id]} from a yard, ${withMachine[id] - plain[id]} from a machine`);
  }
});
