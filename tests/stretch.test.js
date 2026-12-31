import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stretchMeter } from '../js/ui/stretch.js';

// Money per second: the takings of each step against its seconds.
const income = () => {
  const meter = stretchMeter(10);
  return { meter, take: (/** @type {number} */ seconds, /** @type {number} */ revenue) => meter.record(seconds, revenue, seconds) };
};

test('the ratio is over the last stretch, and what came before it no longer counts', () => {
  const { meter, take } = income();
  for (let second = 0; second < 10; second++) take(1, 100);
  assert.equal(meter.ratio(), 100);
  for (let second = 0; second < 10; second++) take(1, 0);
  assert.equal(meter.ratio(), 0);
});

test('before a whole stretch has been played, the ratio is over what has been, and before any, there is none', () => {
  const { meter, take } = income();
  assert.equal(meter.ratio(), null);
  take(1, 6);
  take(1, 0);
  assert.equal(meter.ratio(), 3);
});

test('what a part came to is an average over the parts of the last stretch, and there is none without any', () => {
  const meter = stretchMeter(10);
  assert.equal(meter.mix(), null);
  meter.record(5, 2, 2, { felt: 2 });
  meter.record(5, 2, 4, { yarn: 6 });
  assert.deepEqual(meter.mix(), { felt: .5, yarn: 1.5 });
  meter.record(5, 0, 2);
  assert.deepEqual(meter.mix(), { yarn: 3 }, 'the oldest step has gone');
  meter.record(5, 0, 2);
  assert.equal(meter.mix(), null);
});

test('one long step, as after a background tab, counts at its own average rather than as a spike', () => {
  const { meter, take } = income();
  take(300, 600);
  assert.equal(meter.ratio(), 2);
  take(1, 5);
  assert.equal(meter.ratio(), 605 / 301);
});

test('steps much shorter than the stretch add up to it, give or take a step', () => {
  const { meter, take } = income();
  for (let step = 0; step < 1000; step++) take(0.1, step < 900 ? 0 : 1);
  // The last hundred steps took in ten a second; one step more or less of rounding is 1%.
  const ratio = /** @type {number} */ (meter.ratio());
  assert.ok(ratio > 9.8 && ratio <= 10, String(ratio));
});

test('runs done against runs due: every run done reads as all of them, steps with none due count for nothing', () => {
  const meter = stretchMeter(10);
  meter.record(1, 2, 2);
  meter.record(1, 0, 0);
  assert.equal(meter.ratio(), 1);
  meter.record(1, 1, 2);
  assert.equal(meter.ratio(), 3 / 4);
  for (let second = 0; second < 10; second++) meter.record(1, 0, 0);
  assert.equal(meter.ratio(), null, 'no run due in the whole stretch, yet a ratio');
});

test('runs in fractions read as all of them again once a shortage is past, and as none once nothing has been done', () => {
  const meter = stretchMeter(10);
  const play = (/** @type {number} */ steps, /** @type {number} */ share) => {
    for (let step = 0; step < steps; step++) {
      const due = 0.1 + (step % 7) * 0.013;
      meter.record(0.1, due * share, due);
    }
  };
  for (const share of [0.3, 0.77]) {
    play(150, share);
    assert.ok(/** @type {number} */ (meter.ratio()) < 1);
    play(150, 1);
    assert.equal(meter.ratio(), 1);
    play(150, 0);
    assert.equal(meter.ratio(), 0);
  }
});
