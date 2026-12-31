import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { Glide, GLIDE_MS } from '../js/ui/glide.js';
import { Card, newPage, running, wait } from './cards-on-page.js';

/** @param {number[]} bodies  how tall what is in each card is */
function cardsInSight(...bodies) {
  const glide = new Glide(), cards = /** @type {any[]} */ (bodies.map(body => new Card(body)));
  for (const card of cards) glide.jump(card);
  glide.place(cards, () => {});
  return { glide, cards };
}
const height = (/** @type {any} */ card) => card.getBoundingClientRect().height;

beforeEach(() => newPage());

test('a card grows from the size it had, also when more comes on the way, and ends as tall as what is in it', () => {
  const { glide, cards: [card] } = cardsInSight(100);
  card.body = 300;
  glide.resize(card);
  assert.deepEqual([height(card), glide.heightOf(card), card.classes.has('is-sizing')], [140, 340, true]);
  wait(GLIDE_MS / 2);
  assert.equal(height(card), 240);
  // Told of again with nothing new, it goes on as it was.
  glide.resize(card);
  wait(GLIDE_MS / 4);
  assert.equal(height(card), 290);
  card.body = 60;
  glide.resize(card);
  assert.deepEqual([height(card), glide.heightOf(card)], [290, 100]);
  wait(GLIDE_MS);
  assert.deepEqual([height(card), running.size, card.classes.size], [100, 0, 0]);
});

test('a card that comes into sight or leaves it does so at once', () => {
  const { glide, cards: [card] } = cardsInSight(100);
  for (const hidden of [true, false]) {
    card.hidden = hidden;
    glide.resize(card);
    assert.deepEqual([running.size, glide.heightOf(card)], [0, hidden ? 0 : 140]);
  }
});

test('a card closes over what is in it, and turns back from where it is when it is opened on the way', () => {
  const { glide, cards: [card] } = cardsInSight(100);
  glide.fold(card, true);
  assert.deepEqual([height(card), glide.heightOf(card), card.showsBody], [140, 40, true]);
  wait(GLIDE_MS / 2);
  glide.fold(card, false);
  assert.deepEqual([height(card), glide.heightOf(card), card.showsBody], [90, 140, true]);
  wait(GLIDE_MS);
  assert.deepEqual([height(card), running.size], [140, 0]);
  glide.fold(card, true);
  // What changes in it meanwhile neither opens it nor holds it up.
  card.body = 500;
  glide.resize(card);
  wait(GLIDE_MS);
  assert.deepEqual([height(card), glide.heightOf(card), card.showsBody, running.size], [40, 40, false, 0]);
});

test('a card taken out of sight while it closes takes up no room from then on', () => {
  const { glide, cards: [card] } = cardsInSight(100);
  glide.fold(card, true);
  card.hidden = true;
  wait(GLIDE_MS);
  assert.equal(glide.heightOf(card), 0);
});

test('a card pushed along is never run into by the one that grows, and one that is new is there at once', () => {
  const { glide, cards: [upper, lower] } = cardsInSight(100, 100);
  lower.top = 150;
  upper.body = 300;
  glide.resize(upper);
  // The places are given out a moment later.
  wait(GLIDE_MS / 10);
  const added = /** @type {any} */ (new Card(50));
  glide.jump(added);
  glide.move([upper, lower, added], () => { lower.top = 350; added.top = 600; });
  assert.equal(added.getBoundingClientRect().top, 600);
  for (let step = 0; step < 10; step++) {
    assert.equal(Math.round(lower.getBoundingClientRect().top - upper.getBoundingClientRect().bottom), 10);
    wait(GLIDE_MS / 10);
  }
  assert.deepEqual([lower.getBoundingClientRect().top, running.size], [350, 0]);
});

test('where less motion is asked for, cards have their size and place at once', () => {
  newPage(true);
  const { glide, cards: [upper, lower] } = cardsInSight(100, 100);
  glide.fold(upper, true);
  glide.move([upper, lower], () => { lower.top = 50; });
  assert.deepEqual([height(upper), upper.showsBody, lower.getBoundingClientRect().top, running.size], [40, false, 50, 0]);
});
