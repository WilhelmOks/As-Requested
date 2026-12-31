import { test } from 'node:test';
import assert from 'node:assert/strict';

import { devMode, devModeSwitchShown, findDevMode, keepDevModeOn, pressedFree, setDevMode, setFreeClicks } from '../js/dev.js';
import { buyRequisition } from '../js/game/actions.js';
import { requisitionCost } from '../js/game/derived.js';
import { createState } from '../js/game/state.js';
import { requisitions } from '../js/data/requisitions.js';

const [offer] = requisitions;

/** Presses the button of something to buy, as the page does, and says what it cost; null if it was not bought. @param {number} funds @param {boolean} [shift] */
function press(funds, shift = false) {
  const state = createState();
  state.funds = funds;
  const greyed = funds < requisitionCost(state, offer);
  const free = pressedFree({ shift, greyed });
  if (greyed && !free) return null;
  return buyRequisition(state, offer.id, free) ? funds - state.funds : null;
}

// One after another, as the last of them turns developer mode on for good.
test('in the released game a press buys what can be paid for, and with developer mode chosen Shift buys anything for free', () => {
  const price = requisitionCost(createState(), offer);
  assert.ok(price > 0);
  assert.equal(press(0), null);
  assert.equal(press(0, true), null, 'Shift bought something without developer mode');
  assert.equal(press(price), price);

  setDevMode(true);
  assert.equal(press(0), null, 'a press without Shift bought something for free');
  assert.equal(press(0, true), 0);
  assert.equal(press(price, true), 0);
  assert.equal(press(price), price);
  assert.ok(devModeSwitchShown());

  setFreeClicks(false);
  assert.equal(press(0, true), null, 'something came free although that was turned off');
  assert.equal(press(price, true), price);
  setFreeClicks(true);
  setDevMode(false);
});

test('in the version in development a plain press buys anything: paid where the money is there, free where it is not', () => {
  const price = requisitionCost(createState(), offer);
  keepDevModeOn();
  setDevMode(false);
  assert.ok(devMode(), 'a choice made earlier turned developer mode off');
  assert.equal(press(0), 0);
  assert.equal(press(price), price);
  assert.equal(press(price, true), 0);
  findDevMode();
  assert.ok(!devModeSwitchShown(), 'there is a switch that would do nothing');

  setFreeClicks(false);
  assert.deepEqual([press(0), press(0, true), press(price)], [null, null, price], 'something came free although that was turned off');
  setFreeClicks(true);
});
