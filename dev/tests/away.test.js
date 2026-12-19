import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { logTimeAway, wentAway } from '../js/game/away.js';
import { messages } from '../js/data/messages.js';
import { tuning } from '../js/data/tuning.js';
import { VINYL } from '../js/data/supplies.js';
import { count } from '../js/format.js';

/** A factory that makes and sells ducks on its own: presses with vinyl, and the shop open. */
function factory() {
  const state = createState();
  state.ducksMade = tuning.shopOpensAfter;
  state.owned.press = 3;
  state.supplies[VINYL] = 1e6;
  return state;
}

test('back after a long absence, the log sums up what was made, sold and earned meanwhile', () => {
  const state = factory();
  const start = wentAway(state);
  const before = { made: state.ducksMade, sold: state.ducksSold, earned: state.totalEarned };
  const away = tuning.awaySeconds * 4;
  advance(state, away);
  logTimeAway(state, start);

  const line = state.log[0];
  assert.equal(line.id, 'away');
  const params = /** @type {{ seconds: number, made: number, sold: number, earned: number }} */ (line.params);
  assert.ok(Math.abs(params.seconds - away) < 1e-6, 'the line names a different stretch of time');
  assert.equal(params.made, state.ducksMade - before.made);
  assert.equal(params.sold, state.ducksSold - before.sold);
  assert.ok(Math.abs(params.earned - (state.totalEarned - before.earned)) < 1e-9);
  assert.ok(params.made > 0 && params.sold > 0 && params.earned > 0, 'the fixture makes and sells nothing to sum up');

  const message = messages.find(m => m.id === 'away');
  for (const language of ['en', 'de']) {
    const shown = /** @type {(params: object) => string} */ (message?.text[language])(params);
    assert.ok(shown.includes(count(params.made)) && shown.includes(count(params.sold)), `the ${language} line leaves out a count`);
  }
});

test('a short absence passes without a line', () => {
  const state = factory();
  const start = wentAway(state);
  const lines = state.log.length;
  advance(state, tuning.awaySeconds / 2);
  logTimeAway(state, start);
  assert.ok(state.log.every(entry => entry.id !== 'away'), 'a brief absence was summed up');
  assert.ok(state.log.length >= lines);
});
