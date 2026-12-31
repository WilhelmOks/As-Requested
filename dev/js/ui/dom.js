// Changing what is on the page only where it differs from what is there already, as most of the page
// is gone over again at every step of the game.

/** @param {Element} node @param {string} value */
export function setText(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

/** @type {WeakMap<Element, string>} */
const markups = new WeakMap();

/** Sets what stands in an element that nothing else writes into. @param {Element} node @param {string} markup */
export function setMarkup(node, markup) {
  if (markups.get(node) === markup) return;
  markups.set(node, markup);
  node.innerHTML = markup;
}

/** @param {Element} node @param {string} name @param {string} value */
export function setAttr(node, name, value) {
  if (node.getAttribute(name) !== value) node.setAttribute(name, value);
}

/**
 * Has all in an element that has just come back into sight stand as it did before: a browser starts
 * every animation the stylesheet gives there over again, as though the things had only now arrived.
 * @param {Element} shown
 */
export function settle(shown) {
  for (const animation of shown.getAnimations({ subtree: true })) if ('animationName' in animation) animation.finish();
}

/** Whether nothing on the page is to move by itself. */
export const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Greys a button out, or back in. It is marked rather than disabled, so that it still hears a
 * click: the click handler is where a greyed-out button is turned away, or in developer mode
 * pressed anyway.
 * @param {HTMLButtonElement} button @param {boolean} greyed
 */
export function setDisabled(button, greyed) {
  setAttr(button, 'aria-disabled', String(greyed));
}
