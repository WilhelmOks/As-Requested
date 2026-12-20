// Which of the page's cards are folded away to their heading. A card is open until the player
// folds it, so a card the page gains later arrives open — unless one-open is on, which folds
// every card but the one being opened, shown or not yet. A part of a card folds the same way inside
// it, each by itself and whatever one-open does with the cards.

/**
 * @typedef {object} Folding
 * @property {string[]} folded  cards folded to their heading, by their `data-card` name
 * @property {boolean} oneOpen  opening a card folds every other
 * @property {string[]} foldedParts  parts of cards folded to their heading, by their `data-fold` name
 */

/**
 * Folds an open card, or opens a folded one.
 * @param {Folding} folding
 * @param {string} card
 * @param {string[]} cards  every card on the page, shown or not
 * @returns {Folding}
 */
export function foldOrOpen(folding, card, cards) {
  if (!folding.folded.includes(card)) return { ...folding, folded: [...folding.folded, card] };
  const others = folding.oneOpen ? cards : folding.folded;
  return { ...folding, folded: others.filter(other => other !== card) };
}

/**
 * Switches one-open on or off. Switched on, it keeps the first shown card that is open and folds
 * the rest, so that from then on one at most is open.
 * @param {Folding} folding
 * @param {boolean} on
 * @param {string[]} cards  every card on the page, shown or not
 * @param {string[]} shown  the cards on screen, in the order the page reads
 * @returns {Folding}
 */
export function chooseOneOpen(folding, on, cards, shown) {
  if (!on) return { ...folding, oneOpen: false };
  const kept = shown.find(card => !folding.folded.includes(card));
  return { ...folding, folded: cards.filter(card => card !== kept), oneOpen: true };
}

/**
 * Folds an open part of a card, or opens a folded one.
 * @param {Folding} folding
 * @param {string} part
 * @returns {Folding}
 */
export function foldOrOpenPart(folding, part) {
  const { foldedParts } = folding;
  return { ...folding, foldedParts: foldedParts.includes(part) ? foldedParts.filter(other => other !== part) : [...foldedParts, part] };
}
