import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { takeBooked } from '../js/game/ledger.js';
import { hasCome } from '../js/game/cards.js';
import { buyRequisition } from '../js/game/actions.js';
import { demand } from '../js/game/derived.js';
import { nextLocks } from '../js/game/locks.js';
import { neededAmount } from '../js/game/unlocks.js';
import { loadGame, SAVE_FORMAT, SAVE_KEY } from '../js/game/save.js';
import { chanceOf } from '../js/game/chance.js';
import { land, mostSurcharge } from '../js/game/waves/surcharge.js';
import { HEAVY, LIGHT, Ride, STEP } from '../js/game/waves/ride.js';
import { requisitions } from '../js/data/requisitions.js';
import { tuning } from '../js/data/tuning.js';
import { withSameLuck } from './luck.js';

const waveTest = requisitions.find(req => req.flag === 'waves');
assert.ok(waveTest);

/** A game whose shop is open and has more ducks than anyone will buy. */
function selling() {
  const state = createState();
  state.ducksMade = tuning.shopOpensAfter;
  advance(state, tuning.tickSeconds);
  state.stockPlain = 1e6;
  takeBooked(state);
  return state;
}

/** Seconds between two looks a player takes at the ride. */
const LOOKS = .1;

/** Plays the ride for a while. @param {string} seed @param {number} seconds @param {(ride: Ride) => boolean} hand  whether the player holds */
function play(seed, seconds, hand) {
  const state = createState(), ride = new Ride(chanceOf(seed)), seen = new Set();
  let onTop = 0, held = false, looked = 0;
  for (let time = 0; time < seconds; time += STEP) {
    if (time >= looked) {
      held = hand(ride);
      looked += LOOKS;
    }
    for (const event of ride.step(held)) {
      seen.add(event.kind);
      if ('force' in event) land(state, event.kind, event.bonus);
    }
    state.waveSurcharge *= .5 ** (STEP / tuning.waves.halfLife);
    onTop += state.waveSurcharge * STEP;
    assert.ok(state.waveSurcharge >= 0, 'riding waves made buyers pay less');
  }
  return { gain: onTop / seconds, seen };
}
/** How steeply the water rises where the duck would come down, pulled as strongly as this from now on. @param {Ride} ride @param {number} pull */
function landsOn(ride, pull) {
  let { x, y, vx, vy } = ride;
  while (y > ride.sea.height(x)) {
    vy -= pull * LOOKS / 4;
    x += vx * LOOKS / 4;
    y += vy * LOOKS / 4;
  }
  return ride.sea.slope(x);
}
/** Plays well: holds down every wave, and in the air whenever that brings the duck down on a steeper way down. @param {Ride} ride */
const playsWell = ride => (ride.flying > 0 ? landsOn(ride, HEAVY) < Math.min(-.08, landsOn(ride, LIGHT)) : ride.sea.slope(ride.x) < -.04);

test('what buyers pay on top brings in more for the same ducks, on an account of its own', () => {
  const plain = selling(), waving = selling();
  waving.waveSurcharge = 1;
  assert.equal(demand(waving), demand(plain), 'a higher price paid for the waves drives buyers away');
  const [usual, more] = [plain, waving].map(state => withSameLuck(() => advance(state, 20)));
  assert.equal(more.sold, usual.sold);
  assert.ok(more.revenue > usual.revenue);
  const booked = takeBooked(waving);
  const onTop = booked.find(({ id }) => id === 'waves')?.amount ?? 0;
  assert.ok(Math.abs(more.revenue - usual.revenue - onTop) < 1e-6);
  assert.ok(!takeBooked(plain).some(({ id }) => id === 'waves'), 'a game without waves has an account for them');
});

test('it fades by half in the time it is meant to, however time is cut up, and after a long absence nothing is left', () => {
  for (const seconds of [tuning.tickSeconds, tuning.waves.halfLife / 3]) {
    const state = createState();
    state.waveSurcharge = 4;
    for (let left = tuning.waves.halfLife; left > 1e-9; left -= seconds) advance(state, Math.min(left, seconds));
    assert.ok(Math.abs(state.waveSurcharge - 2) < 1e-6);
  }
  const away = createState();
  away.waveSurcharge = mostSurcharge;
  advance(away, 60 * tuning.waves.halfLife);
  assert.ok(away.waveSurcharge < 1e-9);
});

test('a better landing raises the price by more, a fault never lowers it to less than some of what it was', () => {
  const after = Object.fromEntries(/** @type {const} */ (['perfect', 'clean', 'rough', 'flop']).map(landing => {
    const state = createState();
    state.waveSurcharge = 2;
    const more = land(state, landing, .5);
    assert.ok(more > 0);
    return [landing, state.waveSurcharge];
  }));
  assert.ok(after.perfect > after.clean && after.clean > after.rough && after.rough > after.flop && after.flop >= 1);
});

test('there is an end to what buyers pay, and a landing says only what it really added', () => {
  const state = createState();
  assert.equal(land(state, 'clean', 1000), mostSurcharge);
  assert.equal(land(state, 'perfect', 1), 0);
  assert.equal(state.waveSurcharge, mostSurcharge);
});

test('riding along with the waves pays far more than leaving the duck alone, on every sea', () => {
  for (const seed of ['one', 'two', 'three']) {
    const idle = play(seed, 300, () => false), ridden = play(seed, 300, playsWell);
    assert.ok(ridden.gain > 3 * idle.gain, `${seed}: ${ridden.gain} against ${idle.gain}`);
  }
});

test('a ride of some minutes meets everything there is: every landing, bubbles and a change of the waves', () => {
  const { seen } = play('one', 600, playsWell);
  assert.deepEqual([...seen].sort(), ['bubble', 'clean', 'flop', 'perfect', 'rough', 'weather']);
});

test('the wave test is told of as a lock in its card until enough ducks are sold, and its own card comes once it is bought', () => {
  const state = selling();
  const goal = neededAmount(waveTest.needs);
  state.ducksSold = goal - 1;
  assert.deepEqual(nextLocks(state).filter(lock => lock.count.id === waveTest.needs.count).map(({ card, goal }) => [card, goal]), [[waveTest.card, goal]]);
  state.ducksSold = goal;
  state.funds = 1e6;
  assert.equal(hasCome(state, 'waves'), false);
  assert.ok(buyRequisition(state, waveTest.id));
  assert.equal(hasCome(state, 'waves'), true);
  advance(state, tuning.tickSeconds);
  assert.ok(state.log.some(line => line.id === waveTest.id), 'the log says nothing of it');
});

test('a save from before there were waves loads with nothing paid on top', () => {
  const { waveSurcharge, ...old } = selling();
  const kept = new Map([[SAVE_KEY, JSON.stringify({ format: SAVE_FORMAT, asOf: 0, state: old })]]);
  const { state } = loadGame({ getItem: key => kept.get(key) ?? null, setItem() {}, removeItem() {} });
  assert.equal(waveSurcharge, 0);
  assert.equal(state?.waveSurcharge, 0);
});
