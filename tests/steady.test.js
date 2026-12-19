import { test } from 'node:test';
import assert from 'node:assert/strict';

import { machines } from '../js/data/machines.js';
import { requisitions } from '../js/data/requisitions.js';
import { styleKinds } from '../js/data/styles.js';
import { tuning } from '../js/data/tuning.js';
import { shopOpen, stat } from '../js/game/derived.js';
import { advance, tick } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';

/** A whole factory that has made nothing yet, so that the shop opens and lines are written while it runs. */
function factory() {
  const state = createState();
  for (const machine of machines) state.owned[machine.id] = machine.output ? 6 : 2;
  state.requisitions = requisitions.flatMap(req => Array(req.stages?.length ?? 1).fill(req.id));
  state.patterns = styleKinds.flatMap(kind => kind.options).filter(option => option.researchCost > 0).map(option => option.id);
  state.price = stat(state, 'fairPrice');
  state.funds = 2000;
  return state;
}

/** Runs something with chance made repeatable, so that two games can meet the same luck. @template T @param {() => T} run */
function withSameLuck(run) {
  const chance = Math.random;
  let seed = 1;
  Math.random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  try {
    return run();
  } finally {
    Math.random = chance;
  }
}

test('time run in one go comes to the very same game as when every step works everything out anew', () => {
  const seconds = 900;
  const inOneGo = factory(), stepByStep = factory();
  withSameLuck(() => advance(inOneGo, seconds));
  withSameLuck(() => {
    for (let left = seconds; left > 0; left -= Math.min(left, tuning.tickSeconds)) tick(stepByStep, Math.min(left, tuning.tickSeconds));
  });
  assert.ok(shopOpen(inOneGo) && inOneGo.ducksSold > 0 && inOneGo.lastWorn.length > 0 && inOneGo.log.length > 1, 'too little happened to tell the two apart');
  assert.deepEqual(inOneGo, stepByStep);
});

test('what the player buys between two runs counts from the next one on', () => {
  const faster = machines.find(machine => machine.effect?.stat === 'pressRate');
  assert.ok(faster, 'nothing makes the presses faster');
  const state = factory();
  state.owned[faster.id] = 0;
  const runs = () => advance(state, 60).runs.press.due;
  const before = runs();
  state.owned[faster.id] = 10;
  assert.ok(runs() > 2 * before);
});

test('time run off until told to stop leaves the rest to be run, and nothing is lost between', () => {
  const inOneGo = factory(), inParts = factory();
  const seconds = 120;
  withSameLuck(() => advance(inOneGo, seconds));
  let parts = 0;
  withSameLuck(() => {
    for (let owed = seconds; owed > 0; parts++) {
      let steps = 0;
      const { seconds: run } = advance(inParts, owed, () => ++steps < 70);
      assert.ok(run > 0 && run <= owed, `ran ${run} of ${owed} seconds`);
      owed -= run;
    }
  });
  assert.ok(parts > 2, 'it was never told to stop');
  assert.equal(inParts.ducksMade, inOneGo.ducksMade);
  assert.equal(inParts.ducksSold, inOneGo.ducksSold);
  assert.equal(inParts.funds, inOneGo.funds);
});
