import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { Glide, GLIDE_MS } from '../js/ui/glide.js';
import { spreadBoard } from '../js/ui/spread.js';
import { Card, newPage, running, wait } from './cards-on-page.js';

/** What the browser tells of a change in size, and of the window's. */
let tellSize = (/** @type {{ target: any }[]} */ _) => {}, tellWindow = () => {};
/** @type {Set<any>} */
const watched = new Set();
let frame = () => {}, room = 1000, laidOut = 0;

/** A card of a board, put where its style says. */
class BoardCard extends Card {
  parts = [{ parentElement: this }];
  get children() { return this.parts; }
  getBoundingClientRect() {
    this.left = parseFloat(this.style.left || '0');
    this.top = parseFloat(this.style.top || '0');
    return super.getBoundingClientRect();
  }
}

/** Has the frame drawn that a change asks for. */
function draw() {
  const show = frame;
  frame = () => {};
  show();
}

/** Lays out a board of two columns' width, each group of cards by how tall what is in them is. @param {number[][]} bodies */
function board(...bodies) {
  const groups = bodies.map(group => group.map(body => new BoardCard(body)));
  groups.flat().forEach((card, i) => { card.dataset = { card: `card ${i + 1}` }; });
  const node = Object.assign(new Card(0), { querySelectorAll: () => groups.map(children => ({ children })) });
  const glide = new Glide();
  spreadBoard(/** @type {any} */ (node), { glide, changed: () => { laidOut += 1; }, signal: new AbortController().signal });
  return { glide, cards: groups.flat() };
}
const top = (/** @type {Card} */ card) => card.getBoundingClientRect().top;

beforeEach(() => {
  newPage();
  watched.clear();
  room = 1000;
  laidOut = 0;
  const classes = new Set();
  Object.assign(globalThis.document, {
    documentElement: { get clientWidth() { return room; }, style: { setProperty() {}, removeProperty() {} }, classList: { contains: (/** @type {string} */ name) => classes.has(name), add: (/** @type {string} */ name) => classes.add(name) } },
  });
  Object.assign(globalThis, {
    window: { innerHeight: 1000, scrollY: 0, addEventListener: (/** @type {string} */ name, /** @type {() => void} */ hear) => { if (name === 'resize') tellWindow = hear; } },
    getComputedStyle: () => ({ paddingBottom: '0px', borderBottomWidth: '0px', paddingLeft: '0px', paddingRight: '0px', columnGap: '10px', rowGap: '10px', getPropertyValue: () => '340' }),
    ResizeObserver: class { constructor(/** @type {typeof tellSize} */ hear) { tellSize = hear; } observe(/** @type {any} */ part) { watched.add(part); } disconnect() {} },
    requestAnimationFrame: (/** @type {() => void} */ show) => { frame = show; return 1; },
    cancelAnimationFrame() {},
  });
});

test('the cards under one that grows are pushed along with it, and those beside it stay', () => {
  const { cards: [upper, lower, beside] } = board([100, 100], [100]);
  assert.deepEqual([top(upper), top(lower), top(beside), running.size], [0, 150, 0, 0]);
  upper.body = 300;
  tellSize([{ target: upper.parts[0] }]);
  assert.equal(upper.getBoundingClientRect().height, 140);
  draw();
  assert.equal(laidOut, 1);
  for (let step = 0; step < 5; step++) {
    assert.equal(Math.round(top(lower) - upper.getBoundingClientRect().bottom), 10);
    wait(GLIDE_MS / 5);
    draw();
  }
  assert.deepEqual([top(lower), top(beside), running.size], [350, 0, 0]);
});

test('a change that moves nothing leaves a card on its way there alone', () => {
  const { cards: [upper, lower] } = board([100, 100], [100, 300]);
  upper.body = 200;
  tellSize([{ target: upper.parts[0] }]);
  draw();
  wait(GLIDE_MS / 2);
  tellSize([{ target: upper.parts[0] }]);
  draw();
  assert.equal(top(lower), 200);
  wait(GLIDE_MS / 2);
  assert.equal(top(lower), 250);
});

test('with the window every card is in its place at once', () => {
  const { cards: [upper, lower, beside] } = board([100, 100], [100]);
  room = 800;
  upper.body = 200;
  tellWindow();
  assert.deepEqual([top(lower), beside.style.left, running.size], [250, '405px', 0]);
});

test('no card is itself watched for its size, as it is given that for being told of it', () => {
  const { cards } = board([100, 100], [100]);
  assert.deepEqual([...watched], cards.flatMap(card => card.parts));
});

test('the card that fills the screen has its size at once', () => {
  const { cards: [card] } = board([100]);
  document.documentElement.classList.add('wide-tab-open');
  card.body = 300;
  tellSize([{ target: card.parts[0] }]);
  assert.deepEqual([card.getBoundingClientRect().height, running.size], [340, 0]);
});
