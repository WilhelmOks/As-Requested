import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buyRequisition } from '../js/game/actions.js';
import { cardsToCome } from '../js/game/cards.js';
import { level, machineById, onHand, openRequisitions, unfoundPackages, unfoundPatterns } from '../js/game/derived.js';
import { isIndependent } from '../js/game/land.js';
import { nextLocks } from '../js/game/locks.js';
import { gameNearLand } from '../js/game/near-land.js';
import { nextStep } from '../js/game/plan.js';
import { loadGame, SAVE_KEY, saveText } from '../js/game/save.js';
import { advance } from '../js/game/sim.js';
import { materials } from '../js/data/materials.js';
import { nearLand } from '../js/data/near-land.js';
import { LAND, requisitionById } from '../js/data/requisitions.js';

/** The game as the page has it once it was put in place of another. */
function loadedNearLand() {
  const text = saveText(gameNearLand(), Date.now());
  const { state, problem } = loadGame({ getItem: key => (key === SAVE_KEY ? text : null), setItem() {}, removeItem() {} });
  assert.equal(problem, null);
  return state;
}

test('the game developer mode loads is seconds away from the money for the land, and has only that left to buy', () => {
  const state = loadedNearLand();
  assert.deepEqual(openRequisitions(state), [requisitionById(LAND)]);
  assert.equal(buyRequisition(state, LAND), false, 'the land can be paid for at once');
  assert.deepEqual([unfoundPatterns(state), unfoundPackages(state), nextLocks(state), cardsToCome(state)], [[], [], [], []]);

  let seconds = 0;
  while (!buyRequisition(state, LAND) && seconds < 100) {
    advance(state, 1);
    seconds += 1;
    assert.equal(isIndependent(state) ? null : nextStep(state)?.id, 'land');
  }
  assert.ok(isIndependent(state), `not to be had after ${seconds} seconds`);
  assert.ok(Math.abs(seconds - nearLand.secondsLeft) <= nearLand.secondsLeft / 2, `it took ${seconds} seconds`);
});

test('nothing is told in it of what happened before, but the reason for the land is', () => {
  const state = loadedNearLand();
  assert.deepEqual(state.log, []);
  assert.deepEqual(advance(state, 1).logged, ['land-offered']);
});

test('what it has of machines and materials is there in the game', () => {
  const state = gameNearLand();
  for (const id of Object.keys(nearLand.owned)) assert.ok(level(state, machineById(id).id) > 0, id);
  for (const material of materials) {
    const isSold = material.price !== undefined;
    assert.equal(onHand(state, material), isSold ? nearLand.ofEachMaterial : 0, material.id);
  }
});
