// Cards that change while they are in sight: one that becomes taller or shorter grows or shrinks to
// that, and the ones it pushes about glide to their new places at the same time. What only comes
// into sight or leaves it does so at once, as it has no size and no place to come from.

import { isStill } from './dom.js';

/** How long a card takes to its new size or place. Longer is easier to follow, and keeps the player waiting for longer. */
export const GLIDE_MS = 250;

/** Gently off and gently to a stop. It holds its last picture until it is taken away. @type {KeyframeAnimationOptions} */
const pace = { duration: GLIDE_MS, easing: 'ease', fill: 'forwards' };

/** Whether two heights or places are so far apart, in pixels, that it is seen. Measured in two ways the same one differs a little. @param {number} one @param {number} other */
const differ = (one, other) => Math.abs(one - other) >= .5;

/** @param {HTMLElement} card */
const heightInSight = card => card.getBoundingClientRect().height;

export class Glide {
  /** How tall each card is or is on its way to be, nought while it is out of sight. @type {Map<HTMLElement, number>} */
  #heights = new Map();
  /** The cards growing or shrinking. @type {Map<HTMLElement, Animation>} */
  #sizing = new Map();
  /** The cards on their way to another place. @type {Map<HTMLElement, Animation>} */
  #moving = new Map();
  /** Those of the growing and shrinking that nothing has moved along with yet. @type {Set<Animation>} */
  #begun = new Set();
  /** The cards that had a place in sight when places were last given out. @type {Set<HTMLElement>} */
  #placed = new Set();
  /** The card in the player's hand, which goes where that takes it. @type {HTMLElement | null} */
  #held = null;
  /** The card let go last and what has it lie over all others, as long as it has not set out for its place. @type {{ card: HTMLElement, zIndex: string } | null} */
  #landing = null;

  /** Called when a card has another size to come to, or has come to it, for whoever places the cards by that. */
  changed = () => {};

  /** How tall a card is, or is on its way to be; nought while it is out of sight. @param {HTMLElement} card */
  heightOf(card) {
    return this.#heights.get(card) ?? 0;
  }

  /** Takes a card to be as tall as what is in it makes it, at once. @param {HTMLElement} card */
  jump(card) {
    this.#stop(card);
    this.#heights.set(card, heightInSight(card));
  }

  /** Has a card come to the size that what is in it has made it, from the one it is seen at, and says whether that is another than it was to have. @param {HTMLElement} card */
  resize(card) {
    // One that is closing still shows what it is about to hide, and is on its way already.
    if (card.classList.contains('is-closing')) return false;
    const to = this.natural(card);
    if (!differ(to, this.heightOf(card))) return false;
    const from = this.#from(card);
    this.#stop(card);
    this.#size(card, from, to);
    return true;
  }

  /** Folds a card to its heading, or opens it. What is in it stays in sight until it has closed over it. @param {HTMLElement} card @param {boolean} folded */
  fold(card, folded) {
    const from = this.#from(card);
    this.#stop(card);
    const to = folded && from > 0 ? headOnly(card) : 0;
    card.classList.toggle('is-folded', folded);
    if (!folded) this.#size(card, from, heightInSight(card));
    else if (this.#size(card, from, to)) card.classList.add('is-closing');
    this.changed();
  }

  /** Leaves a card to the player's hand. @param {HTMLElement} card */
  hold(card) {
    this.#moving.get(card)?.cancel();
    this.#moving.delete(card);
    this.#held = card;
  }

  /** Takes the card back from the player's hand, to glide to the place it is given next as far over the others as it is now. */
  release() {
    if (!this.#held) throw new Error('No card is in hand to be let go.');
    this.#landing = { card: this.#held, zIndex: getComputedStyle(this.#held).zIndex };
    this.#held = null;
  }

  /** Has what grows or shrinks do so with nothing moving along, as all are in their places. */
  stay() {
    this.#begun.clear();
  }

  /**
   * Gives the cards in sight their places at once.
   * @param {HTMLElement[]} cards @param {() => void} place  puts them there
   */
  place(cards, place) {
    for (const animation of this.#moving.values()) animation.cancel();
    this.#moving.clear();
    this.#begun.clear();
    this.#landing = null;
    place();
    this.#placed = new Set(cards);
  }

  /**
   * Gives the cards in sight their places, and has each that had one glide there from where it is seen.
   * @param {HTMLElement[]} cards @param {() => void} place  puts them there
   */
  move(cards, place) {
    const begun = [...this.#begun], landing = this.#landing;
    const seen = new Map(cards.filter(card => this.#placed.has(card) && card !== this.#held).map(card => [card, card.getBoundingClientRect()]));
    this.place(cards, place);
    if (isStill()) return;
    for (const [card, { left, top }] of seen) {
      const there = card.getBoundingClientRect();
      const across = left - there.left, down = top - there.top;
      if (!differ(across, 0) && !differ(down, 0)) continue;
      const over = card === landing?.card ? { zIndex: landing.zIndex } : {};
      const animation = card.animate([{ transform: `translate(${across}px, ${down}px)`, ...over }, { transform: 'none', ...over }], pace);
      animation.onfinish = () => {
        animation.cancel();
        this.#moving.delete(card);
      };
      this.#moving.set(card, animation);
      begun.push(animation);
    }
    // All from the same moment on, or a card growing would run into the one it pushes along.
    for (const animation of begun) animation.startTime = document.timeline.currentTime;
  }

  /** Has every card be where and as it is to be, at once. */
  stop() {
    for (const card of [...this.#sizing.keys()]) this.#stop(card);
    this.place([], () => {});
  }

  /** How tall what is in a card makes it, whatever it is on its way there. @param {HTMLElement} card */
  natural(card) {
    const effect = this.#sizing.get(card)?.effect;
    if (!(effect instanceof KeyframeEffect)) return heightInSight(card);
    effect.target = null;
    const height = heightInSight(card);
    effect.target = card;
    return height;
  }

  /** How tall a card is seen to be before a change, whatever it has grown to unseen. @param {HTMLElement} card */
  #from(card) {
    return this.#sizing.has(card) ? heightInSight(card) : this.heightOf(card);
  }

  /**
   * Has a card grow or shrink, if it is in sight before and after, and says whether it does.
   * @param {HTMLElement} card @param {number} from @param {number} to
   */
  #size(card, from, to) {
    this.#heights.set(card, to);
    if (from === 0 || to === 0 || !differ(from, to) || isStill()) return false;
    card.classList.add('is-sizing');
    const animation = card.animate([{ height: `${from}px` }, { height: `${to}px` }], pace);
    animation.onfinish = () => {
      this.#stop(card);
      // What became of it while it was closing.
      this.resize(card);
      this.changed();
    };
    this.#sizing.set(card, animation);
    this.#begun.add(animation);
    return true;
  }

  /** Has a card be as tall as what is in it makes it. @param {HTMLElement} card */
  #stop(card) {
    const animation = this.#sizing.get(card);
    if (!animation) return;
    animation.cancel();
    this.#sizing.delete(card);
    this.#begun.delete(animation);
    card.classList.remove('is-sizing', 'is-closing');
  }
}

/** How tall an open card is once it is folded to its heading. @param {HTMLElement} card */
function headOnly(card) {
  const head = card.querySelector(':scope > .card-head');
  if (!head) throw new Error(`Card "${card.dataset.card}" has no heading to fold it to.`);
  const { paddingBottom, borderBottomWidth } = getComputedStyle(card);
  return head.getBoundingClientRect().bottom - card.getBoundingClientRect().top + parseFloat(paddingBottom) + parseFloat(borderBottomWidth);
}
