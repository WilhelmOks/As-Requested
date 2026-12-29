import { test } from 'node:test';
import assert from 'node:assert/strict';

import { View } from '../js/ui/map/viewport.js';

/** A picture on a page that has only what the view asks of it, and a clock that is moved by hand. */
function stage() {
  const width = 800, height = 400;
  /** @type {Map<string, (event: object) => void>} */
  const heard = new Map();
  let box = '', clock = 0, next = 0;
  /** @type {Map<number, (now: number) => void>} */
  const frames = new Map();
  Object.assign(globalThis, {
    ResizeObserver: class { observe() {} disconnect() {} },
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: (/** @type {(now: number) => void} */ show) => (frames.set(++next, show), next),
    cancelAnimationFrame: (/** @type {number} */ id) => frames.delete(id),
  });
  performance.now = () => clock;
  const svg = /** @type {SVGSVGElement} */ (/** @type {unknown} */ ({
    addEventListener: (/** @type {string} */ name, /** @type {(event: object) => void} */ hear) => heard.set(name, hear),
    getBoundingClientRect: () => ({ left: 0, top: 0, width, height }),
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
    isMoving: () => frames.size > 0,
    box: () => box.split(' ').map(Number),
  };
}

/** @typedef {[number, number, number, number]} Box */
const FAR = /** @type {Box} */ ([0, 0, 800, 400]), NEAR = /** @type {Box} */ ([300, 100, 200, 100]);

/** A view of a map that goes over to another one when the wheel or the fingers lead past the first. */
function twoMaps() {
  const page = stage(), ground = { whole: FAR, nearest: 2 };
  /** @type {number[]} */
  const turned = [];
  let taps = 0;
  /** @type {View} */
  const view = new View(page.svg, ground, {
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

test('asked to go elsewhere while on its way to another map, the view is on that first', () => {
  const { page, view, turned } = twoMaps();
  for (let i = 0; i < 5; i++) page.tell('wheel', { deltaY: -100 });
  page.pass(100);
  view.show([350, 125, 100, 50]);
  assert.equal(turned.at(-1), 1);
  page.pass(2000);
  assert.deepEqual([turned.filter(part => part === 1).length, page.box()], [1, [350, 125, 100, 50]]);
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
