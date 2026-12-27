import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { logTimeAway, timeOwed, wentAway } from '../js/game/away.js';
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
  logTimeAway(state, start, false);

  const line = state.log[0];
  assert.equal(line.id, 'away');
  const params = /** @type {{ seconds: number, made: number, sold: number, earned: number }} */ (line.params);
  assert.ok(Math.abs(params.seconds - away) < 1e-6, 'the line names a different stretch of time');
  assert.equal(params.made, state.ducksMade - before.made);
  assert.equal(params.sold, state.ducksSold - before.sold);
  assert.ok(Math.abs(params.earned - (state.totalEarned - before.earned)) < 1e-9);
  assert.ok(params.made > 0 && params.sold > 0 && params.earned > 0, 'the fixture makes and sells nothing to sum up');

  for (const id of ['away', 'away-stopped']) {
    const message = messages.find(m => m.id === id);
    for (const language of ['en', 'de']) {
      const shown = /** @type {(params: object) => string} */ (message?.text[language])(params);
      assert.ok(shown.includes(count(params.made)) && shown.includes(count(params.sold)), `the ${language} line "${id}" leaves out a count`);
    }
  }
});

test('an afternoon away is caught up on in full, a night only as far as the factory runs alone', () => {
  const afternoon = 3 * 60 * 60, night = 8 * 60 * 60;
  assert.deepEqual(timeOwed(0, afternoon, true), { owed: afternoon, stoodStill: false });

  const most = timeOwed(0, night, true);
  assert.ok(most.owed > afternoon && most.owed < night && most.stoodStill);
  // Closed again before it has caught up, and away for just as long once more: no more than before.
  assert.deepEqual(timeOwed(most.owed / 2, night, true), most);
});

test('with running on turned off, a page that slept owes nothing, one only out of sight still runs', () => {
  const night = 8 * 60 * 60, throttled = 60;
  assert.deepEqual(timeOwed(0, night, false), { owed: 0, stoodStill: false });
  assert.deepEqual(timeOwed(5, night, false), { owed: 5, stoodStill: false }, 'time owed from before is lost');
  assert.deepEqual(timeOwed(0, throttled, false), { owed: throttled, stoodStill: false });
});

test('a factory that stopped before the player was back says so in place of the usual line', () => {
  const state = factory();
  const start = wentAway(state);
  advance(state, tuning.awaySeconds * 2);
  logTimeAway(state, start, true);
  assert.equal(state.log[0].id, 'away-stopped');
  assert.ok(state.log.every(entry => entry.id !== 'away'));
});

test('a short absence passes without a line', () => {
  const state = factory();
  const start = wentAway(state);
  const lines = state.log.length;
  advance(state, tuning.awaySeconds / 2);
  logTimeAway(state, start, false);
  assert.ok(state.log.every(entry => entry.id !== 'away'), 'a brief absence was summed up');
  assert.ok(state.log.length >= lines);
});
