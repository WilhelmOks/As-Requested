import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { unfoundPatterns } from '../js/game/derived.js';
import { requisitions } from '../js/data/requisitions.js';

/** A test with every pattern found and every requisition bought to its end. */
function withEverything() {
  const state = createState();
  state.patterns = unfoundPatterns(state).map(option => option.id);
  state.requisitions = requisitions.flatMap(req => Array(req.stages?.length ?? 1).fill(req.id));
  return state;
}

const closings = state => state.log.filter(line => line.id === 'phase-complete').length;

test('the test phase closes once nothing is left to unlock, and only once', () => {
  const state = withEverything();
  const report = advance(state, 1);
  assert.ok(report.logged.includes('phase-complete'));
  advance(state, 60);
  assert.equal(closings(state), 1);
});

test('the test phase does not close while a pattern or a requisition stage is left', () => {
  const pattern = withEverything();
  pattern.patterns.pop();
  advance(pattern, 60);
  assert.equal(closings(pattern), 0);

  const stage = withEverything();
  const staged = requisitions.find(req => req.stages);
  stage.requisitions.splice(stage.requisitions.lastIndexOf(staged.id), 1);
  advance(stage, 60);
  assert.equal(closings(stage), 0);
});

test('what a later version adds closes the phase again once it is all unlocked', () => {
  const state = withEverything();
  advance(state, 1);
  const added = state.patterns.pop(); // as a new version would offer a pattern not yet found
  advance(state, 1);
  state.patterns.push(added);
  advance(state, 1);
  assert.equal(closings(state), 2);
});
