import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cadenceMeter } from '../js/ui/cadence.js';

/** Payments of an amount every so many seconds, from a start, up to an end. */
function steady(meter, { from = 0, every, amount, until }) {
  for (let time = from; time <= until + 1e-9; time += every) meter.record(time, amount);
}

test('payments at a steady pace read the same rate at every moment between them', () => {
  const meter = cadenceMeter(3);
  steady(meter, { every: 8, amount: 20, until: 80 });
  const rates = [];
  for (let now = 80; now <= 88; now += 0.1) rates.push(meter.rate(now));
  for (const rate of rates) assert.ok(Math.abs(rate - 2.5) < 1e-9, `read ${rate} rather than 2.5 between payments`);
});

test('the stretch follows how far apart the payments come, short or long', () => {
  for (const every of [0.5, 3, 40]) {
    const meter = cadenceMeter(3);
    steady(meter, { every, amount: 10, until: every * 10 });
    assert.ok(Math.abs(meter.rate(every * 10.5) - 10 / every) < 1e-9, `payments ${every} s apart`);
  }
});

test('once the next payment is overdue the rate falls, and keeps falling while none comes', () => {
  const meter = cadenceMeter(3);
  steady(meter, { every: 5, amount: 10, until: 50 });
  const due = meter.rate(55);
  const late = meter.rate(60);
  const later = meter.rate(120);
  assert.equal(due, 2);
  assert.ok(late < due && later < late && later > 0, `${due}, ${late}, ${later}`);
});

test('a change of pace is followed within the intervals it averages over', () => {
  const meter = cadenceMeter(3);
  steady(meter, { every: 4, amount: 8, until: 40 });
  steady(meter, { from: 42, every: 2, amount: 8, until: 46 });
  assert.equal(meter.rate(46), 4);
});

test('nothing reads until two payments have come to measure between', () => {
  const meter = cadenceMeter(3);
  assert.equal(meter.rate(10), 0);
  meter.record(10, 50);
  assert.equal(meter.rate(12), 0);
  meter.record(14, 50);
  assert.equal(meter.rate(14), 12.5);
});
