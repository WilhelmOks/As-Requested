import { test } from 'node:test';
import assert from 'node:assert/strict';

/** What was asked to be drawn in the next frame, and what is watched for its size. @type {(() => void)[]} */
const frames = [], watched = new Set();
/** @type {() => void} */
let resized = () => {};
Object.assign(globalThis, {
  requestAnimationFrame: (/** @type {() => void} */ draw) => frames.push(draw),
  cancelAnimationFrame: () => { frames.length = 0; },
  ResizeObserver: class {
    constructor(/** @type {() => void} */ hear) { resized = hear; }
    observe(/** @type {any} */ part) { watched.add(part); }
    disconnect() { watched.clear(); }
  },
});
const { markRows } = await import('../js/ui/rows.js');
const { stackWhereTight } = await import('../js/ui/two-lines.js');

/** A box that keeps the names it is marked with. */
function boxOf() {
  const marks = new Set();
  return { marks, classList: { toggle: (/** @type {string} */ name, /** @type {boolean} */ on) => (on ? marks.add(name) : marks.delete(name)) } };
}
/** Things standing at these heights. @param {number[]} tops */
const at = (...tops) => tops.map(offsetTop => ({ offsetTop, offsetHeight: 26 }));
function nextFrame() {
  for (const draw of frames.splice(0)) draw();
}

test('a box is marked only while the things in it take more than one row, whether they or their widths have changed', () => {
  const box = boxOf(), stop = new AbortController(), tell = markRows(/** @type {any} */ (box), stop.signal);
  tell(/** @type {any} */ (at(0, 0)));
  assert.equal(box.marks.size, 0, 'marked with a single row');
  const three = at(0, 0, 31);
  tell(/** @type {any} */ (three));
  assert.equal(box.marks.size, 1, 'a second row goes unmarked');
  assert.deepEqual(watched, new Set([box, ...three]), 'something else is watched than what there is now');

  three[2].offsetTop = 0;
  resized();
  assert.equal(box.marks.size, 1, 'marked while the sizes are still being reported');
  nextFrame();
  assert.equal(box.marks.size, 0, 'still marked once all fit into one row');
  stop.abort();
  assert.equal(watched.size, 0);
});

test('the buttons in a card that has become narrower are set right only once its size has been told of', () => {
  let asked = 0;
  const card = { clientWidth: 300, querySelectorAll: () => { asked++; return []; } };
  stackWhereTight(/** @type {any} */ (card), '', new AbortController().signal);
  resized();
  assert.equal(asked, 0, 'changed while the sizes are still being reported, which a browser reports as an error');
  nextFrame();
  assert.equal(asked, 1);
  resized();
  nextFrame();
  assert.equal(asked, 1, 'set right again without having changed its width');
});

test('out of sight, where nothing has a place, a box stays marked as it was', () => {
  const box = boxOf(), two = at(0, 31);
  markRows(/** @type {any} */ (box), new AbortController().signal)(/** @type {any} */ (two));
  for (const thing of two) Object.assign(thing, { offsetTop: 0, offsetHeight: 0 });
  resized();
  nextFrame();
  assert.equal(box.marks.size, 1);
});
