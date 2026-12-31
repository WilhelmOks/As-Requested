import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';

import { leave, LEAVE_MS } from '../js/ui/leave.js';

let lessMotion = false;

/** A line on a page where an animation never reports that it is done. */
function lineOnPage() {
  const line = { hidden: false, animated: 0, cancelled: 0, animate: () => { line.animated += 1; return { cancel: () => { line.cancelled += 1; } }; } };
  return line;
}

beforeEach(() => {
  lessMotion = false;
  mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.matchMedia = () => ({ matches: lessMotion });
  globalThis.window = {
    getComputedStyle: () => ({ height: '20px', marginTop: '8px' }),
    setTimeout: (...args) => setTimeout(...args),
  };
});
afterEach(() => {
  mock.timers.reset();
  delete globalThis.window;
  delete globalThis.matchMedia;
});

test('a line let go is in sight while it fades and hidden after, however often the page asks meanwhile', () => {
  const line = lineOnPage();
  for (let ms = 0; ms < LEAVE_MS; ms += 100) {
    leave(line);
    assert.equal(line.hidden, false, `hidden after ${ms} ms`);
    mock.timers.tick(100);
  }
  assert.equal(line.hidden, true);
  assert.deepEqual([line.animated, line.cancelled], [1, 1]);
  leave(line);
  assert.equal(line.animated, 1, 'a line already gone went again');
});

test('a line that came back can go again', () => {
  const line = lineOnPage();
  for (let time = 1; time <= 2; time++) {
    line.hidden = false;
    leave(line);
    mock.timers.tick(LEAVE_MS);
    assert.equal(line.hidden, true);
    assert.equal(line.animated, time);
  }
});

test('where less motion is asked for, a line is gone at once', () => {
  lessMotion = true;
  const line = lineOnPage();
  leave(line);
  assert.deepEqual([line.hidden, line.animated], [true, 0]);
});
