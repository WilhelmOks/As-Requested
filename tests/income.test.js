import { test } from 'node:test';
import assert from 'node:assert/strict';
import { incomeMeter } from '../js/ui/income.js';

test('the rate is the takings over the last stretch, and what came before it no longer counts', () => {
  const meter = incomeMeter(10);
  for (let second = 0; second < 10; second++) meter.record(1, 100);
  assert.equal(meter.rate(), 100);
  for (let second = 0; second < 10; second++) meter.record(1, 0);
  assert.equal(meter.rate(), 0);
});

test('before a whole stretch has been played, the rate is over what has been', () => {
  const meter = incomeMeter(10);
  assert.equal(meter.rate(), 0);
  meter.record(1, 6);
  meter.record(1, 0);
  assert.equal(meter.rate(), 3);
});

test('one long step, as after a background tab, counts at its own average rather than as a spike', () => {
  const meter = incomeMeter(10);
  meter.record(300, 600);
  assert.equal(meter.rate(), 2);
  meter.record(1, 5);
  assert.equal(meter.rate(), 605 / 301);
});

test('steps much shorter than the stretch add up to it, give or take a step', () => {
  const meter = incomeMeter(10);
  for (let step = 0; step < 1000; step++) meter.record(0.1, step < 900 ? 0 : 1);
  // The last hundred steps took in ten a second; one step more or less of rounding is 1%.
  assert.ok(meter.rate() > 9.8 && meter.rate() <= 10, String(meter.rate()));
});
