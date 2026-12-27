import { test } from 'node:test';
import assert from 'node:assert/strict';

import { messages } from '../js/data/messages.js';
import { machinesSold } from '../js/data/machines.js';
import { requisitions } from '../js/data/requisitions.js';
import { createState } from '../js/game/state.js';
import { tick } from '../js/game/sim.js';
import { buyMachine, buyRequisition, researchPattern } from '../js/game/actions.js';
import { toastChoiceFrom, toastChoices, toastSeconds, toastStayFrom, toastStays } from '../js/ui/toasts.js';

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
    ...machinesSold.map(m => (/** @type {any} */ state) => {
      for (let i = 0; i <= (m.stages?.length ?? 0); i++) buyMachine(state, m.id, true);
    }),
    ...requisitions.map(r => (/** @type {any} */ state) => buyRequisition(state, r.id, true)),
    (/** @type {any} */ state) => researchPattern(state, true),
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

test('a long line stays up longer than a short one, and longer by the one choice than by the other', () => {
  const short = 'Ten ducks.';
  const long = short.repeat(10);
  const [shorter, longer] = ['shorter', 'longer'].map(toastStayFrom);
  for (const stay of [shorter, longer]) assert.ok(toastSeconds(stay, long) > toastSeconds(stay, short));
  for (const line of [short, long]) assert.ok(toastSeconds(longer, line) > toastSeconds(shorter, line));
});

test('toasts a player closes themselves never go on their own, not even an empty one', () => {
  assert.equal(toastSeconds(toastStayFrom('until-closed'), ''), Infinity);
});

test('toasts stay for the longer time until the player chooses otherwise', () => {
  assert.equal(toastStayFrom(null).id, 'longer');
  assert.equal(toastStayFrom('forever').id, 'longer');
  assert.equal(new Set(toastStays.map(s => s.id)).size, toastStays.length);
});
