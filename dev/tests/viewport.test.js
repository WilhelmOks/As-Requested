import { test } from 'node:test';
import assert from 'node:assert/strict';

import { View } from '../js/ui/map/viewport.js';

/** A picture on a page that has only what the view asks of it, and a clock that is moved by hand. @param {number} [height] */
function stage(height = 400) {
  const width = 800;
  /** @type {Map<string, (event: object) => void>} */
  const heard = new Map();
  let box = '', clock = 0, next = 0, resized = () => {};
  /** @type {Map<number, (now: number) => void>} */
  const frames = new Map();
  Object.assign(globalThis, {
    ResizeObserver: class { constructor(/** @type {() => void} */ hear) { resized = hear; } observe() {} disconnect() {} },
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: (/** @type {(now: number) => void} */ show) => (frames.set(++next, show), next),
    cancelAnimationFrame: (/** @type {number} */ id) => frames.delete(id),
  });
  performance.now = () => clock;
  const svg = /** @type {SVGSVGElement} */ (/** @type {unknown} */ ({
    addEventListener: (/** @type {string} */ name, /** @type {(event: object) => void} */ hear) => heard.set(name, hear),
    getBoundingClientRect: () => ({ left: 0, right: width, top: 0, bottom: height, width, height }),
    setPointerCapture() {},
    setAttribute: (/** @type {string} */ name, /** @type {string} */ value) => { if (name === 'viewBox') box = value; },
  }));
  return {
    svg,
    /** @param {string} name @param {object} event */
    tell: (name, event) => heard.get(name)?.({ button: 0, pointerId: 1, clientX: width / 2, clientY: height / 2, preventDefault() {}, ...event }),
    /** @param {number} long  in milliseconds */
    pass(long) {
      for (const end = clock + long; clock < end;) {
        clock += 10;
        const now = [...frames.values()];
        frames.clear();
        for (const show of now) show(clock);
      }
    },
    /** Tells the view that something it keeps an eye on has another size now. */
    resize: () => resized(),
    isMoving: () => frames.size > 0,
    box: () => box.split(' ').map(Number),
  };
}

/** Something that lies over the picture. @param {number} top @param {number} bottom @param {number} [left] @param {number} [right] */
const over = (top, bottom, left = 0, right = 300) => /** @type {Element} */ (/** @type {unknown} */ ({ getBoundingClientRect: () => ({ top, bottom, left, right, height: bottom - top }) }));

/** @typedef {[number, number, number, number]} Box */
const FAR = /** @type {Box} */ ([0, 0, 800, 400]), NEAR = /** @type {Box} */ ([300, 100, 200, 100]);

/** A view of a map that goes over to another one when the wheel or the fingers lead past the first. */
function twoMaps() {
  const page = stage(), ground = { whole: FAR, nearest: 2 };
  /** @type {number[]} */
  const turned = [];
  let taps = 0;
  /** @type {View} */
  const view = new View(page.svg, ground, { top: [], foot: [], corner: [] }, {
    tapped: () => { taps += 1; }, moved() {}, zoomed() {},
    wished(_, from, to) {
      if (ground.whole === NEAR || to < 2.5 || to < from) return false;
      view.rest();
      Object.assign(ground, { whole: NEAR, nearest: 20 });
      view.cross(NEAR, part => turned.push(part));
      return true;
    },
  }, new AbortController().signal);
  view.show(FAR);
  return { page, view, turned, taps: () => taps };
}

test('once on its way to another map the view arrives there, whatever the wheel and the fingers do meanwhile', () => {
  const { page, turned, taps } = twoMaps();
  for (let i = 0; i < 5; i++) page.tell('wheel', { deltaY: -100 });
  page.pass(100);
  assert.ok(turned.length > 0 && turned.at(-1) < 1);
  for (let i = 0; i < 20; i++) {
    page.tell('wheel', { deltaY: i % 2 ? -100 : 100 });
    page.tell('pointerdown', {});
    page.tell('pointermove', { clientX: 10 * i });
    page.tell('pointerup', {});
    page.pass(10);
  }
  page.pass(2000);
  assert.deepEqual([turned.at(-1), turned.filter(part => part === 1).length, page.box(), page.isMoving(), taps()], [1, 1, NEAR, false, 0]);
  assert.deepEqual(turned, [...turned].sort((p, q) => p - q));
});

test('two fingers that led to another map do not move that until they are put down again', () => {
  const { page, turned } = twoMaps();
  page.tell('pointerdown', { pointerId: 1, clientX: 390 });
  page.tell('pointerdown', { pointerId: 2, clientX: 410 });
  for (let i = 1; i < 40; i++) page.tell('pointermove', { pointerId: 2, clientX: 410 + 5 * i });
  page.pass(2000);
  for (let i = 1; i < 40; i++) page.tell('pointermove', { pointerId: 2, clientX: 610 + i });
  assert.deepEqual([turned.at(-1), page.box()], [1, NEAR]);
  page.tell('pointerup', { pointerId: 2 });
  page.tell('pointerup', { pointerId: 1 });
  page.tell('pointerdown', { pointerId: 3, clientX: 390 });
  page.tell('pointerdown', { pointerId: 4, clientX: 410 });
  page.tell('pointermove', { pointerId: 4, clientX: 450 });
  assert.ok(page.box()[2] < NEAR[2]);
});

test('what comes to lie over the map with the one it goes over to makes no leap at the end of the way there', () => {
  const height = 500, page = stage(height), button = { bottom: 0 }, ground = { whole: FAR, nearest: 20 };
  const top = /** @type {Element} */ (/** @type {unknown} */ ({ getBoundingClientRect: () => ({ top: 0, bottom: button.bottom, left: 0, right: 30, height: button.bottom }) }));
  const view = new View(page.svg, ground, { top: [top], foot: [], corner: [] }, { tapped() {}, moved() {}, zoomed() {}, wished: () => false }, new AbortController().signal);
  page.resize();
  view.show(FAR);
  for (const [whole, bottom] of /** @type {[Box, number][]} */ ([[NEAR, 120], [FAR, 0]])) {
    ground.whole = whole;
    view.cross(whole, () => {});
    button.bottom = bottom;
    page.resize();
    const boxes = [page.box()];
    while (page.isMoving()) {
      page.pass(10);
      boxes.push(page.box());
    }
    /** How far the ends of the map come on the screen with every step, in pixels. */
    const steps = boxes.slice(1).map((box, i) => Math.max(...[0, 1].map(side => Math.abs(box[side] - boxes[i][side]) / box[2] * 800)));
    assert.ok(boxes.length > 20 && Math.max(...steps) > 5, 'it did not go there bit by bit');
    assert.ok(/** @type {number} */ (steps.at(-1)) < 1, `the last step is one of ${steps.at(-1)} pixels`);
    assert.ok((whole[1] - page.box()[1]) / page.box()[3] * height > bottom - .01, 'the button lies over the map');
  }
});

test('asked to go elsewhere while on its way to another map, the view is on that first', () => {
  const { page, view, turned } = twoMaps();
  for (let i = 0; i < 5; i++) page.tell('wheel', { deltaY: -100 });
  page.pass(100);
  view.show([350, 125, 100, 50]);
  assert.equal(turned.at(-1), 1);
  page.pass(2000);
  assert.deepEqual([turned.filter(part => part === 1).length, page.box()], [1, [350, 125, 100, 50]]);
});

test('two taps soon after each other are a double one, a third begins anew, and none reaches over to another map', () => {
  const page = stage();
  /** @type {boolean[]} */
  const taps = [];
  const view = new View(page.svg, { whole: FAR, nearest: 2 }, { top: [], foot: [], corner: [] }, {
    tapped: (_, isSecond) => taps.push(isSecond), moved() {}, zoomed() {}, wished: () => false,
  }, new AbortController().signal);
  view.show(FAR);
  /** What each of some taps was, by when they came in milliseconds. @param {number[]} times */
  const said = times => {
    taps.length = 0;
    for (const timeStamp of times) for (const name of ['pointerdown', 'pointerup']) page.tell(name, { timeStamp });
    return [...taps];
  };
  assert.deepEqual(said([1000, 1200]), [false, true]);
  assert.deepEqual(said([3000, 3200, 3400, 3600]), [false, true, false, true]);
  assert.deepEqual(said([5000, 6000, 7000]), [false, false, false], 'one at a time');
  assert.deepEqual(said([9000]), [false]);
  view.cross(FAR, () => {});
  page.pass(1000);
  assert.deepEqual(said([9200]), [false], 'on the map come to since');
});

test('a turn of the wheel moves the map evenly on, and as far as it asks for', () => {
  const { page } = twoMaps();
  page.tell('wheel', { deltaY: -200 });
  const wides = [];
  for (let i = 0; i < 100; i++) {
    page.pass(10);
    wides.push(page.box()[2]);
  }
  assert.ok(wides[0] > .9 * FAR[2] && wides.every((wide, i) => i === 0 || wide <= wides[i - 1]));
  assert.ok(Math.abs(wides.at(-1) - FAR[2] / Math.exp(.4)) < 1 && !page.isMoving());
});

test('all of a map is shown clear of what lies over its top and its foot, and so are its ends from close up', () => {
  const height = 500, page = stage(height), [left, top, wide, high] = FAR;
  // A button that is hidden is nowhere, and has nothing kept clear of it.
  const view = new View(page.svg, { whole: FAR, nearest: 4 }, { top: [over(8, 40)], foot: [over(430, 490), over(0, 0)], corner: [] }, { tapped() {}, moved() {}, zoomed() {}, wished: () => false }, new AbortController().signal);
  /** Where a place of the map is on the screen, from its top. @param {number} y */
  const onScreen = y => (y - page.box()[1]) / page.box()[3] * height;
  view.show(FAR);
  const scale = 390 / high;
  assert.ok(Math.abs(onScreen(top) - 40) < .01 && Math.abs(onScreen(top + high) - 430) < .01);
  assert.ok(Math.abs(page.box()[0] + page.box()[2] / 2 - left - wide / 2) < .01 && Math.abs(view.scale - scale) < 1e-9);
  page.tell('wheel', { deltaY: -400 });
  page.pass(2000);
  const near = view.scale;
  assert.ok(near > 2 * scale);
  for (const [far, y, at] of [[5000, top, 40], [-5000, top + high, 430]]) {
    page.tell('pointerdown', {});
    page.tell('pointermove', { clientY: far });
    page.tell('pointerup', {});
    assert.ok(Math.abs(onScreen(y) - at) < .01, `the end at ${y} stops at ${onScreen(y)}`);
    assert.ok(Math.abs(view.scale - near) < 1e-9, 'moving it zoomed it');
  }
});

test('what lies in a corner takes no room from a map that is shown beside it', () => {
  const height = 500, rows = { top: [over(8, 40)], foot: [over(460, 490)], corner: [over(400, 490, 740, 790)] };
  for (const [whole, foot] of /** @type {[Box, number][]} */ ([[[0, 0, 100, 400], 460], [[0, 0, 800, 200], 460], [[0, 0, 800, 380], 400]])) {
    const page = stage(height), view = new View(page.svg, { whole, nearest: 100 }, rows, { tapped() {}, moved() {}, zoomed() {}, wished: () => false }, new AbortController().signal);
    view.show(whole);
    const [left, top, wide, high] = page.box(), scale = 800 / wide, [, , w, h] = whole;
    const [start, end, head, bottom] = [-left * scale, (w - left) * scale, -top * scale, (h - top) * scale];
    assert.ok(head >= 40 - .01 && bottom <= foot + .01, `from ${head} to ${bottom}`);
    assert.ok(end <= 740.01 || bottom <= 400.01, 'the corner lies over it');
    assert.ok(Math.abs(start + end - 800) < .01, 'it is not in the middle');
  }
});
