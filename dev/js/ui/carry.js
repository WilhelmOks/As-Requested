// Carrying a card about by its heading with the mouse. A press on the heading folds the card, so it
// is only taken up once the mouse has gone some way with the button held, and folds nothing then.

/** Where the mouse is in the window. @typedef {{ x: number, y: number }} Point */

/**
 * What a card is carried with.
 * @typedef {object} Hand
 * @property {(card: HTMLElement, at: Point) => boolean} take  takes a card up by a point in it, unless the cards lie where none can be carried
 * @property {(to: Point) => void} carry
 * @property {(isKept: boolean) => void} drop  lets the card go where it is, or has it go back to where it was
 */

/** How far the mouse goes, in pixels, before it takes a card along. Less, and a press of an unsteady hand carries a card off instead of folding it. */
const TAKE_DISTANCE = 6;

/**
 * Has the mouse carry the cards of a board about, until `signal` aborts.
 * @param {HTMLElement} board @param {Hand} hand @param {AbortSignal} signal
 */
export function carryCards(board, hand, signal) {
  /** Where a heading was pressed, and its card, until the mouse has gone far enough to take that along. @type {{ card: HTMLElement, heading: Element, at: Point } | null} */
  let pressed = null;
  /** Where the mouse is with a card in hand. @type {Point | null} */
  let carried = null;
  /** Whether the press that is ending has carried a card, so that it is none on the heading. */
  let hasCarried = false;

  /** @param {boolean} isKept */
  function drop(isKept) {
    pressed = null;
    if (!carried) return;
    carried = null;
    hand.drop(isKept);
  }

  board.addEventListener('pointerdown', event => {
    hasCarried = false;
    const heading = event.target instanceof Element ? event.target.closest('.card-head') : null;
    if (!heading || event.pointerType !== 'mouse' || event.button !== 0) return;
    pressed = { card: /** @type {HTMLElement} */ (heading.parentElement), heading, at: { x: event.clientX, y: event.clientY } };
  }, { signal });
  document.addEventListener('pointermove', event => {
    const to = { x: event.clientX, y: event.clientY };
    if (pressed && Math.hypot(to.x - pressed.at.x, to.y - pressed.at.y) >= TAKE_DISTANCE) {
      const { card, heading, at } = pressed;
      pressed = null;
      if (!hand.take(card, at)) return;
      // From here on the heading is told of the mouse wherever that goes, out of the window too.
      heading.setPointerCapture(event.pointerId);
      hasCarried = true;
      carried = to;
    }
    if (!carried) return;
    carried = to;
    hand.carry(to);
  }, { signal });
  // The page scrolls away under a card in hand.
  document.addEventListener('scroll', () => {
    if (carried) hand.carry(carried);
  }, { signal });
  document.addEventListener('pointerup', () => drop(true), { signal });
  document.addEventListener('pointercancel', () => drop(false), { signal });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') drop(false);
  }, { signal });
  // The browser makes a click of the press all the same. One made by the keyboard has no count of clicks.
  document.addEventListener('click', event => {
    if (!hasCarried || event.detail === 0) return;
    hasCarried = false;
    event.stopPropagation();
  }, { capture: true, signal });
}
