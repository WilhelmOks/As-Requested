import { test } from 'node:test';
import assert from 'node:assert/strict';

/** What was asked to be drawn in the next frame. @type {(() => void)[]} */
const frames = [];
/** @type {() => void} */
let resized = () => {};
Object.assign(globalThis, {
  requestAnimationFrame: (/** @type {() => void} */ draw) => frames.push(draw),
  cancelAnimationFrame: () => { frames.length = 0; },
  ResizeObserver: class {
    constructor(/** @type {() => void} */ hear) { resized = hear; }
    observe() {}
    disconnect() {}
  },
});
const { stackWhereTight } = await import('../js/ui/two-lines.js');

function nextFrame() {
  for (const draw of frames.splice(0)) draw();
}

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
