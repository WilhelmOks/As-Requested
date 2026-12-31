import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { Glide, GLIDE_MS } from '../js/ui/glide.js';
import { spreadBoard } from '../js/ui/spread.js';
import { Card, newPage, running, wait } from './cards-on-page.js';

/** What the browser tells of a change of the window's size. */
let tellWindow = () => {};
/** Who is to be told of a change in size, by what it is of. @type {Map<any, (seen: { target: any }[]) => void>} */
const watched = new Map();
/** Tells of a change in the size of something. @param {any} target */
const tellSize = target => watched.get(target)?.([{ target }]);
/** What stands above the board. */
const above = new Card(0);
let frame = () => {}, room = 1000, laidOut = 0;

/** A card of a board, put where its style says. */
class BoardCard extends Card {
  parts = [{ parentElement: this }];
  /** How much taller the page has made it, and how much it has a use for. */
  taken = 0;
  use = 5000;
  style = Object.assign(/** @type {any} */ ({}), {
    setProperty: (/** @type {string} */ name, /** @type {string} */ value) => {
      assert.equal(name, '--room-taken');
      const taken = Math.min(parseFloat(value), this.use);
      this.body += taken - this.taken;
      this.taken = taken;
    },
    removeProperty: () => this.style.setProperty('--room-taken', '0px'),
  });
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
const board = (...bodies) => boardOf(bodies.map(group => group.map(body => new BoardCard(body))));

/** A wide card that takes the room there is. @param {number} body */
function roomy(body) {
  const card = new BoardCard(body);
  card.classList.add('is-wide');
  card.classList.add('takes-room');
  return card;
}

/** Lays out a board of such groups of cards. @param {BoardCard[][]} groups */
function boardOf(groups) {
  groups.flat().forEach((card, i) => { card.dataset = { card: `card ${i + 1}` }; });
  const node = Object.assign(new Card(0), { querySelectorAll: () => groups.map(children => ({ children })) });
  const glide = new Glide();
  spreadBoard(/** @type {any} */ (node), { above: /** @type {any} */ (above), glide, changed: () => { laidOut += 1; }, signal: new AbortController().signal });
  return { node, glide, cards: groups.flat() };
}
const top = (/** @type {Card} */ card) => card.getBoundingClientRect().top;
const height = (/** @type {Card} */ card) => card.getBoundingClientRect().height;
/** Tells of a change in the size of something, and lets all come to where that sends it. @param {any} target */
function settle(target) {
  tellSize(target);
  for (let step = 0; step < 4; step++) {
    draw();
    wait(GLIDE_MS);
  }
}

beforeEach(() => {
  newPage();
  watched.clear();
  room = 1000;
  above.body = 0;
  laidOut = 0;
  const classes = new Set();
  Object.assign(globalThis.document, {
    documentElement: { get clientWidth() { return room; }, style: { setProperty() {}, removeProperty() {} }, classList: { contains: (/** @type {string} */ name) => classes.has(name), add: (/** @type {string} */ name) => classes.add(name) } },
  });
  Object.assign(globalThis, {
    window: { innerHeight: 1000, scrollY: 0, addEventListener: (/** @type {string} */ name, /** @type {() => void} */ hear) => { if (name === 'resize') tellWindow = hear; } },
    getComputedStyle: () => ({ paddingBottom: '0px', borderBottomWidth: '0px', paddingLeft: '0px', paddingRight: '0px', marginBottom: '40px', columnGap: '10px', rowGap: '10px', getPropertyValue: () => '340' }),
    ResizeObserver: class { constructor(/** @type {(seen: { target: any }[]) => void} */ hear) { this.hear = hear; } observe(/** @type {any} */ part) { watched.set(part, this.hear); } disconnect() {} },
    requestAnimationFrame: (/** @type {() => void} */ show) => { frame = show; return 1; },
    cancelAnimationFrame() {},
  });
});

test('the cards under one that grows are pushed along with it, and those beside it stay', () => {
  const { cards: [upper, lower, beside] } = board([100, 100], [100]);
  assert.deepEqual([top(upper), top(lower), top(beside), running.size], [0, 150, 0, 0]);
  upper.body = 300;
  tellSize(upper.parts[0]);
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
  tellSize(upper.parts[0]);
  draw();
  wait(GLIDE_MS / 2);
  tellSize(upper.parts[0]);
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
  assert.deepEqual([...watched.keys()], [...cards.flatMap(card => card.parts), above]);
});

test('the card that fills the screen has its size at once', () => {
  const { cards: [card] } = board([100]);
  document.documentElement.classList.add('wide-tab-open');
  card.body = 300;
  tellSize(card.parts[0]);
  assert.deepEqual([card.getBoundingClientRect().height, running.size], [340, 0]);
});

// Of the window's height the page's margin at its foot is left free.
const MOST = 960;

test('the card that takes room reaches down to the foot of the window, and what would lie under it goes elsewhere', () => {
  room = 1060;
  const map = roomy(300);
  const { cards } = boardOf([[new BoardCard(100)], [map], [new BoardCard(100), new BoardCard(100)]]);
  assert.deepEqual([top(map), height(map)], [0, MOST]);
  assert.deepEqual(cards.filter(card => card !== map).map(card => [card.style.left, top(card)]), [['0px', 0], ['0px', 150], ['0px', 300]]);
});

test('it leaves the cards under it as much as they need where they have no other place', () => {
  const map = roomy(300), { cards: [, left, right] } = boardOf([[map], [new BoardCard(300)], [new BoardCard(200)]]);
  assert.deepEqual([height(map), top(left), top(right), left.getBoundingClientRect().bottom], [610, 620, 620, MOST]);
  room = 1060;
  tellWindow();
  assert.equal(height(map), MOST);
});

test('it takes no more than it has a use for, and leaves the rest to the cards under it', () => {
  room = 1060;
  const map = roomy(300), under = new BoardCard(200);
  map.use = 250;
  const { cards: [long] } = boardOf([[new BoardCard(700)], [map], [under]]);
  assert.deepEqual([height(long), height(map), top(under)], [740, 590, 600]);
  map.use = 100;
  tellWindow();
  assert.deepEqual([height(map), top(under)], [440, 450]);
  settle(under.parts[0]);
  assert.deepEqual([map.taken, running.size], [100, 0]);
});

test('where the page is longer than the window it still ends in sight, and has the page get no longer', () => {
  room = 1060;
  const map = roomy(300), under = new BoardCard(1000);
  const { cards: [long] } = boardOf([[new BoardCard(1460)], [map], [under]]);
  assert.deepEqual([height(long), height(map), under.getBoundingClientRect().bottom], [1500, 450, 1500]);
  under.body = 100;
  settle(under.parts[0]);
  assert.deepEqual([height(map), top(under)], [MOST, MOST + 10]);
});

test('it has no less than it needs in a window too low for it', () => {
  const map = roomy(1200);
  boardOf([[map], [new BoardCard(100)]]);
  assert.deepEqual([height(map), map.taken], [1240, 0]);
});

test('it grows and shrinks in sight as the room there is does, and comes to rest', () => {
  const map = roomy(300), { node, cards: [, under] } = boardOf([[map], [new BoardCard(200)]]);
  assert.deepEqual([height(map), top(under)], [MOST - 250, MOST - 240]);
  under.body = 300;
  tellSize(under.parts[0]);
  draw();
  assert.deepEqual([height(map), top(under)], [MOST - 250, MOST - 240], 'nothing leaps');
  wait(GLIDE_MS / 2);
  assert.equal(Math.round(top(under) - map.getBoundingClientRect().bottom), 10);
  settle(map.parts[0]);
  assert.deepEqual([height(map), top(under), running.size], [MOST - 350, MOST - 340, 0]);
  node.top = 50;
  settle(above);
  assert.deepEqual([height(map), running.size], [MOST - 400, 0]);
  const before = laidOut, { taken } = map;
  for (let again = 0; again < 3; again++) settle(map.parts[0]);
  assert.deepEqual([map.taken, running.size, laidOut - before], [taken, 0, 3]);
});

test('folded it is no more than its heading, and opened again as tall as before', () => {
  const map = roomy(300), { glide, cards: [, under] } = boardOf([[map], [new BoardCard(200)]]);
  const tall = height(map);
  glide.fold(/** @type {any} */ (map), true);
  settle(map.parts[0]);
  assert.deepEqual([height(map), top(under)], [40, 50]);
  glide.fold(/** @type {any} */ (map), false);
  settle(map.parts[0]);
  assert.deepEqual([height(map), top(under)], [tall, tall + 10]);
});

test('where only one column fits it is as tall as what is in it', () => {
  const map = roomy(300);
  boardOf([[map], [new BoardCard(200)]]);
  room = 500;
  tellWindow();
  assert.deepEqual([height(map), map.taken], [340, 0]);
});
