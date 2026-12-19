import { test } from 'node:test';
import assert from 'node:assert/strict';

import { messages } from '../js/data/messages.js';
import { machines } from '../js/data/machines.js';
import { requisitions } from '../js/data/requisitions.js';
import { createState } from '../js/game/state.js';
import { tick } from '../js/game/sim.js';
import { buyMachine, buyRequisition, research } from '../js/game/actions.js';
import { toastChoiceFrom, toastChoices } from '../js/ui/toasts.js';

/** @param {string} id */
const message = id => {
  const found = messages.find(m => m.id === id);
  if (!found) throw new Error(`No message "${id}".`);
  return found;
};

/**
 * The lines one purchase writes, by its own hand and on the step after it.
 * @param {(state: ReturnType<typeof createState>) => void} buy
 */
function linesWrittenBy(buy) {
  const state = createState();
  tick(state, 0); // the lines a new test opens with
  const before = state.log.length;
  buy(state);
  tick(state, 0);
  return state.log.slice(0, state.log.length - before).map(entry => entry.id);
}

test('everything a purchase writes to the log is marked as answering the player', () => {
  const purchases = [
    // One level past its last stage, for a machine that has stages.
    ...machines.map(m => (/** @type {any} */ state) => {
      for (let i = 0; i <= (m.stages?.length ?? 0); i++) buyMachine(state, m.id, true);
    }),
    ...requisitions.map(r => (/** @type {any} */ state) => buyRequisition(state, r.id, true)),
    (/** @type {any} */ state) => research(state, true),
  ];
  const written = purchases.flatMap(linesWrittenBy);
  assert.ok(written.length > 0, 'no purchase wrote anything, so this test checks nothing');
  for (const id of written) assert.ok(message(id).answersPlayer, `"${id}" follows a purchase but would come up as a toast`);
});

test('each choice shows the lines it names as toasts', () => {
  const milestone = message('ducks-10');
  const answer = message('first-press');
  const shows = (/** @type {string} */ id) => [milestone, answer].map(m => toastChoiceFrom(id).shows(m));
  assert.deepEqual(shows('all'), [true, true]);
  assert.deepEqual(shows('unprompted'), [true, false]);
  assert.deepEqual(shows('none'), [false, false]);
});

test('a choice the game does not know comes to showing all, as a new player starts', () => {
  assert.equal(toastChoiceFrom(null).id, 'all');
  assert.equal(toastChoiceFrom('loud').id, 'all');
  assert.equal(new Set(toastChoices.map(c => c.id)).size, toastChoices.length);
});
