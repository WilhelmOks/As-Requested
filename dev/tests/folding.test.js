import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseOneOpen, foldOrOpen, foldOrOpenPart } from '../js/ui/folding.js';

const cards = ['bench', 'shop', 'supplies', 'machines'];
const open = (/** @type {import('../js/ui/folding.js').Folding} */ folding) => cards.filter(c => !folding.folded.includes(c));

test('a card folds and opens again, and the others stay as they were', () => {
  let folding = { folded: [], oneOpen: false };
  folding = foldOrOpen(folding, 'shop', cards);
  folding = foldOrOpen(folding, 'supplies', cards);
  assert.deepEqual(open(folding), ['bench', 'machines']);
  folding = foldOrOpen(folding, 'shop', cards);
  assert.deepEqual(open(folding), ['bench', 'shop', 'machines']);
});

test('with one-open on, opening a card folds every other, shown or not', () => {
  const folding = foldOrOpen({ folded: ['shop'], oneOpen: true }, 'shop', cards);
  assert.deepEqual(open(folding), ['shop']);
});

test('switching one-open on keeps the first shown open card and folds the rest', () => {
  const folding = chooseOneOpen({ folded: ['bench'], oneOpen: false }, true, cards, ['bench', 'shop', 'supplies']);
  assert.deepEqual(open(folding), ['shop']);
  assert.equal(folding.oneOpen, true);
});

test('switching one-open on with every shown card folded leaves none open, not a hidden one', () => {
  const folding = chooseOneOpen({ folded: ['bench', 'shop', 'supplies'], oneOpen: false }, true, cards, ['bench', 'shop', 'supplies']);
  assert.deepEqual(open(folding), []);
});

test('a part of a card folds and opens by itself, and what one-open does with the cards leaves it alone', () => {
  const start = { folded: [], oneOpen: false, foldedParts: ['extras'] };
  const folded = foldOrOpenPart(start, 'preview');
  assert.deepEqual(folded, { ...start, foldedParts: ['extras', 'preview'] });
  assert.deepEqual(foldOrOpenPart(folded, 'extras').foldedParts, ['preview']);
  const oneOpen = chooseOneOpen(folded, true, cards, cards);
  assert.deepEqual(foldOrOpen(oneOpen, 'shop', cards).foldedParts, folded.foldedParts);
});

test('switching one-open off folds and opens nothing', () => {
  const folding = chooseOneOpen({ folded: ['shop', 'supplies'], oneOpen: true }, false, cards, cards);
  assert.deepEqual(folding, { folded: ['shop', 'supplies'], oneOpen: false });
});
