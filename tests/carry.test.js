import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { carryCards } from '../js/ui/carry.js';

/** What the hand was told, in order. @type {any[]} */
let told = [];
let takes = true;
/** Everything that listens on the page, by what for. @type {Map<string, ((event: any) => void)[]>} */
const listeners = new Map();
const listening = { addEventListener: (/** @type {string} */ name, /** @type {(event: any) => void} */ hear) => listeners.set(name, [...(listeners.get(name) ?? []), hear]) };
const tell = (/** @type {string} */ name, /** @type {any} */ event = {}) => listeners.get(name)?.forEach(hear => hear(event));

class Element {
  parentElement = 'card';
  captured = 0;
  /** @param {boolean} isHeading */
  constructor(isHeading) { this.isHeading = isHeading; }
  closest(/** @type {string} */ selector) {
    assert.equal(selector, '.card-head');
    return this.isHeading ? this : null;
  }
  setPointerCapture(/** @type {number} */ id) { this.captured = id; }
}
const mouse = { pointerType: 'mouse', pointerId: 7, button: 0 };
const press = (/** @type {any} */ more = {}) => {
  const target = new Element(true);
  tell('pointerdown', { ...mouse, target, clientX: 100, clientY: 50, ...more });
  return target;
};
const move = (/** @type {number} */ clientX, /** @type {number} */ clientY) => tell('pointermove', { ...mouse, clientX, clientY });
/** Whether a click gets as far as what answers it. @param {number} [detail] */
function clicks(detail = 1) {
  let stopped = false;
  tell('click', { detail, stopPropagation: () => { stopped = true; } });
  return !stopped;
}

beforeEach(() => {
  told = [];
  takes = true;
  listeners.clear();
  Object.assign(globalThis, { Element, document: listening });
  carryCards(/** @type {any} */ (listening), {
    take: (card, at) => { told.push(['take', card, at]); return takes; },
    carry: to => told.push(['carry', to]),
    drop: isKept => told.push(['drop', isKept]),
  }, new AbortController().signal);
});

test('a press on the heading that hardly moves still folds the card', () => {
  press();
  move(103, 52);
  tell('pointerup');
  assert.deepEqual([told, clicks()], [[], true]);
});

test('a card is taken up by where it was pressed, and letting it go folds nothing', () => {
  const heading = press();
  move(110, 50);
  move(300, 80);
  tell('scroll');
  tell('pointerup');
  assert.deepEqual(told, [['take', 'card', { x: 100, y: 50 }], ['carry', { x: 110, y: 50 }], ['carry', { x: 300, y: 80 }], ['carry', { x: 300, y: 80 }], ['drop', true]]);
  assert.equal(heading.captured, mouse.pointerId);
  assert.deepEqual([clicks(), clicks()], [false, true], 'only the click of that press is none');
  move(400, 80);
  assert.equal(told.length, 5);
});

test('a heading pressed by the keyboard or the mouse afterwards folds the card, though the browser made no click of the carrying', () => {
  press();
  move(200, 50);
  tell('pointerup');
  assert.equal(clicks(0), true);
  press();
  tell('pointerup');
  assert.equal(clicks(), true);
});

test('Escape has the card go back, and the press is over', () => {
  press();
  move(200, 50);
  tell('keydown', { key: 'Escape' });
  move(300, 50);
  tell('pointerup');
  assert.deepEqual([told.at(-1), clicks()], [['drop', false], false]);
});

test('only the mouse with its first button takes a card along, by nothing but the heading, and only where there are places', () => {
  press({ pointerType: 'touch' });
  move(200, 50);
  press({ button: 2 });
  move(200, 50);
  press({ target: new Element(false) });
  move(200, 50);
  assert.deepEqual(told, []);
  takes = false;
  press();
  move(200, 50);
  move(300, 50);
  tell('pointerup');
  assert.deepEqual([told.length, clicks()], [1, true]);
});
