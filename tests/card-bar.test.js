import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardAtTop } from '../js/ui/card-bar.js';

// Cards' tops on screen, with the line cards are scrolled to at 40 and a gap of 10 between them.
const at = (/** @type {number[]} */ tops) => cardAtTop(tops, 40, 10);

test('the card at the top is the last that has come up to the line', () => {
  assert.equal(at([-500, -100, 40, 600]), 2);
  assert.equal(at([-500, -100, 300, 600]), 1);
});

test('a card scrolled to the line counts as there though it stops a pixel short', () => {
  assert.equal(at([-200, 41]), 1);
});

test('until any card has come up to the line, the first is at the top', () => {
  assert.equal(at([300, 600]), 0);
});
