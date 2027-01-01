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
  /** What it is on. */
  board = new Card(0);
  /** How much room the page has given it, and how much of that it takes. */
  given = 0;
  taken = 0;
  #use = 5000;
  /** How much it has a use for. */
  get use() { return this.#use; }
  set use(use) {
    this.#use = use;
    this.take();
  }
  style = Object.assign(/** @type {any} */ ({}), {
    setProperty: (/** @type {string} */ name, /** @type {string} */ value) => {
      assert.equal(name, '--room-given');
      this.given = parseFloat(value);
      this.take();
    },
    removeProperty: () => this.style.setProperty('--room-given', '0px'),
  });
  /** Has it be as tall as it has a use for with what it was given. */
  take() {
    const taken = Math.min(this.given, this.use);
    this.body += taken - this.taken;
    this.taken = taken;
  }
  get children() { return this.parts; }
  getBoundingClientRect() {
    // In hand its place is counted from the window's corner.
    const from = this.classes.has('is-held') ? { left: 0, top: 0 } : this.board;
    const [across, down] = (this.style.translate || '0px 0px').split(' ').map(parseFloat);
    this.left = from.left + parseFloat(this.style.left || '0') + across;
    this.top = from.top + parseFloat(this.style.top || '0') + down;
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

/** A card of one column that takes the room there is, as the log does. @param {number} body @param {number} use */
function growing(body, use) {
  const card = new BoardCard(body);
  card.classList.add('takes-room');
  card.use = use;
  return card;
}

/** Lays out a board of such groups of cards, as the player has arranged them where that has been. @param {BoardCard[][]} groups @param {import('../js/ui/arrangement.js').Arrangements} [arrangements] */
function boardOf(groups, arrangements = {}) {
  /** The outline of the place of a card in hand. @type {any[]} */
  const outlines = [];
  const node = Object.assign(new Card(0), { querySelectorAll: () => groups.map(children => ({ children })), prepend: (/** @type {any} */ outline) => outlines.push(outline) });
  Object.assign(globalThis.document, { createElement: () => ({ style: {}, remove: () => outlines.pop() }) });
  groups.flat().forEach((card, i) => {
    card.dataset = { card: `card ${i + 1}` };
    card.board = node;
  });
  const glide = new Glide(), kept = { times: 0 };
  const hand = spreadBoard(/** @type {any} */ (node), {
    above: /** @type {any} */ (above), glide, arrangements, arranged: () => { kept.times += 1; }, changed: () => { laidOut += 1; }, signal: new AbortController().signal,
  });
  return { node, glide, hand, arrangements, kept, outlines, cards: groups.flat() };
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
    documentElement: { get clientWidth() { return room; }, style: { setProperty() {}, removeProperty() {} }, classList: { contains: (/** @type {string} */ name) => classes.has(name), add: (/** @type {string} */ name) => classes.add(name), remove: (/** @type {string} */ name) => classes.delete(name) } },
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

// Boards of three columns, each so far from the one before.
const STEP = 350;
const wideEnough = 1040;
/** Where the cards lie: how far across, in columns, and how far down. @param {BoardCard[]} cards */
const lie = cards => cards.map(card => [parseFloat(card.style.left) / STEP, parseFloat(card.style.top)]);
/** Lets everything on its way get there. */
function arrive() {
  for (let step = 0; step < 4; step++) {
    wait(GLIDE_MS);
    draw();
  }
}

test('a card carried to another column lies there once it is let go, and the others close up', () => {
  room = wideEnough;
  const { hand, cards, arrangements, kept, outlines } = board([100, 100], [200], [300]), [upper, lower, beside, last] = cards;
  assert.deepEqual(lie(cards), [[0, 0], [0, 150], [1, 0], [2, 0]]);
  assert.equal(hand.take(/** @type {any} */ (upper), { x: 30, y: 20 }), true);
  assert.deepEqual([outlines[0].style.top, running.size], ['0px', 0], 'taken up, nothing moves yet');
  hand.carry({ x: 400, y: 200 });
  assert.deepEqual([upper.getBoundingClientRect().left, top(upper)], [370, 180], 'it is where the mouse is');
  assert.deepEqual([outlines[0].style.left, outlines[0].style.top, outlines[0].style.height], [`${STEP}px`, '250px', '140px']);
  arrive();
  assert.equal(top(lower), 0);
  hand.drop(true);
  assert.deepEqual([upper.getBoundingClientRect().left, top(upper)], [370, 180], 'let go, it sets out from there');
  arrive();
  assert.deepEqual([upper.getBoundingClientRect().left, top(upper), outlines.length, running.size], [STEP, 250, 0, 0]);
  assert.deepEqual(lie([lower, beside, last]), [[0, 0], [1, 0], [2, 0]]);
  assert.deepEqual([Object.keys(arrangements), kept.times], [['3'], 1]);
});

test('a card goes above another as soon as it begins higher than the middle of that', () => {
  room = wideEnough;
  const { hand, cards } = board([100, 100], [200], [300]), [upper, , , last] = cards;
  hand.take(/** @type {any} */ (last), { x: 2 * STEP, y: 0 });
  hand.carry({ x: 0, y: 75 });
  assert.deepEqual(lie([upper, last]), [[0, 0], [0, 150]]);
  hand.carry({ x: 0, y: 65 });
  assert.deepEqual(lie([last, upper]), [[0, 0], [0, 350]]);
});

test('put back or given up, a carried card leaves the board to be arranged by itself', () => {
  room = wideEnough;
  const { hand, cards, arrangements, kept } = board([100, 100], [200], [300]), before = lie(cards);
  for (const isKept of [true, false]) {
    hand.take(/** @type {any} */ (cards[0]), { x: 0, y: 0 });
    hand.carry({ x: 400, y: 200 });
    if (isKept) hand.carry({ x: 5, y: 5 });
    hand.drop(isKept);
    arrive();
    assert.deepEqual([lie(cards), arrangements, kept.times], [before, {}, 0]);
  }
});

test('an arrangement is found again, and is only for a window with as many columns', () => {
  room = wideEnough;
  const first = board([100, 100], [200], [300]);
  first.hand.take(/** @type {any} */ (first.cards[0]), { x: 0, y: 0 });
  first.hand.carry({ x: STEP, y: 300 });
  first.hand.drop(true);
  const kept = JSON.parse(JSON.stringify(first.arrangements));
  const { cards, arrangements } = boardOf([[new BoardCard(100), new BoardCard(100)], [new BoardCard(200)], [new BoardCard(300)]], kept);
  assert.deepEqual(lie(cards), lie(first.cards));
  room = 690;
  tellWindow();
  assert.deepEqual(lie(cards).map(([column]) => column), [0, 0, 1, 1], 'as the page has them');
  room = wideEnough;
  tellWindow();
  assert.deepEqual(lie(cards), lie(first.cards));
  delete arrangements[3];
  tellWindow();
  assert.deepEqual(lie(cards), [[0, 0], [0, 150], [1, 0], [2, 0]], 'arranged by itself again');
});

test('a card that comes later finds its place among those arranged, and one that goes keeps its own', () => {
  room = wideEnough;
  const { hand, cards, arrangements, kept } = board([100, 100], [200], [300]), [upper, lower, beside, last] = cards;
  lower.hidden = true;
  settle(lower.parts[0]);
  hand.take(/** @type {any} */ (upper), { x: 0, y: 0 });
  hand.carry({ x: STEP, y: 300 });
  hand.drop(true);
  arrive();
  assert.deepEqual(lie([upper, beside, last]), [[0, 250], [0, 0], [1, 0]], 'the page begins with the first column that has any');
  lower.hidden = false;
  settle(lower.parts[0]);
  assert.equal(arrangements[3].length, 4);
  assert.equal(kept.times, 2);
  const after = lie(cards);
  assert.equal(new Set(after.map(String)).size, 4, 'no two cards in one place');
  lower.hidden = true;
  settle(lower.parts[0]);
  lower.hidden = false;
  settle(lower.parts[0]);
  assert.deepEqual([lie(cards), kept.times], [after, 2]);
});

test('a wide card can be carried below others, and still takes the room that is left there', () => {
  room = wideEnough;
  const map = roomy(300), { hand, cards: [upper, lower] } = boardOf([[new BoardCard(100), new BoardCard(100)], [map]]);
  assert.deepEqual([lie([map, upper, lower]), height(map)], [[[1, 0], [0, 0], [0, 150]], MOST]);
  hand.take(/** @type {any} */ (map), { x: STEP, y: 0 });
  hand.carry({ x: 0, y: 400 });
  arrive();
  hand.drop(true);
  arrive();
  assert.deepEqual([lie([map, upper, lower]), height(map)], [[[0, 300], [0, 0], [0, 150]], MOST - 300]);
});

test('scrolled, a card in hand stays with the mouse and goes to where the page is by then', () => {
  room = wideEnough;
  const { node, hand, cards: [, , beside, last] } = board([100, 100], [200], [300]);
  hand.take(/** @type {any} */ (beside), { x: STEP, y: 0 });
  hand.carry({ x: 2 * STEP, y: 100 });
  assert.deepEqual(lie([beside, last]), [[2, 0], [2, 250]]);
  node.top = -200;
  hand.carry({ x: 2 * STEP, y: 100 });
  assert.deepEqual([top(beside), lie([beside, last])], [100, [[2, 350], [2, 0]]]);
});

test('where only one column fits there is no card to take up, and one in hand is let go as the window changes', () => {
  room = wideEnough;
  const { hand, cards: [card], outlines, arrangements } = board([100], [200]);
  hand.take(/** @type {any} */ (card), { x: 0, y: 0 });
  hand.carry({ x: STEP, y: 300 });
  room = 500;
  tellWindow();
  assert.deepEqual([outlines.length, card.style.translate, card.classes.has('is-held'), arrangements], [0, '', false, {}]);
  hand.carry({ x: 0, y: 0 });
  hand.drop(true);
  assert.equal(hand.take(/** @type {any} */ (card), { x: 0, y: 0 }), false);
});

test('a card of one column takes the room below it as more comes into it, and no further than the window goes', () => {
  const log = growing(300, 0), { cards: [upper, , beside] } = boardOf([[new BoardCard(100), log], [new BoardCard(700)]]);
  assert.deepEqual([top(log), height(log)], [150, 340]);
  for (const [use, tall] of [[60, 400], [200, 540], [5000, MOST - 150]]) {
    log.use = use;
    settle(log.parts[0]);
    assert.deepEqual([height(log), running.size], [tall, 0]);
  }
  upper.body = 300;
  settle(upper.parts[0]);
  assert.deepEqual([top(log), height(log), top(beside)], [350, MOST - 350, 0]);
  log.use = 0;
  settle(log.parts[0]);
  assert.equal(height(log), 340);
});

test('what came into it while it had no more room is no reason to go out of sight once it has', () => {
  const log = growing(300, 400), { cards: [upper] } = boardOf([[new BoardCard(500), log], [new BoardCard(100)]]);
  assert.equal(log.getBoundingClientRect().bottom, MOST);
  log.use = 5000;
  settle(log.parts[0]);
  upper.body = 100;
  settle(upper.parts[0]);
  assert.deepEqual([top(log), log.getBoundingClientRect().bottom], [150, MOST]);
});

test('it never has another card go elsewhere, nor out of sight', () => {
  room = wideEnough;
  const bodies = [[700], [400, 400], [400]], group = () => bodies.map(heights => heights.map(height => new BoardCard(height)));
  const plain = boardOf([...group(), [new BoardCard(100)]]), log = growing(100, 5000), { cards } = boardOf([...group(), [log]]);
  assert.deepEqual(lie(cards), lie(plain.cards));
  assert.equal(log.getBoundingClientRect().bottom, MOST);
  room = 690;
  const first = growing(100, 5000), under = new BoardCard(200);
  const spots = [{ card: 'card 1', column: 0 }, { card: 'card 2', column: 0 }, { card: 'card 3', column: 1 }];
  boardOf([[first, under], [new BoardCard(2000)]], { 2: spots });
  assert.deepEqual([top(under), under.getBoundingClientRect().bottom], [MOST - 240, MOST]);
});

test('where the page is longer than the window already it takes nothing', () => {
  const log = growing(300, 5000);
  boardOf([[new BoardCard(1000), log], [new BoardCard(1400)]]);
  assert.deepEqual([log.given, height(log)], [0, 340]);
});

test('beside a wide card that takes room as well, each gets what is left in its own columns', () => {
  room = wideEnough;
  const map = roomy(300), log = growing(200, 5000);
  boardOf([[new BoardCard(100)], [map], [log]]);
  assert.deepEqual([height(map), top(log), log.getBoundingClientRect().bottom], [MOST, 150, MOST]);
});

test('opened again it is as tall as what has come into it meanwhile', () => {
  const log = growing(300, 50), { glide } = boardOf([[log], [new BoardCard(100)]]);
  glide.fold(/** @type {any} */ (log), true);
  settle(log.parts[0]);
  assert.equal(height(log), 40);
  log.use = 250;
  glide.fold(/** @type {any} */ (log), false);
  settle(log.parts[0]);
  assert.equal(height(log), 590);
});
