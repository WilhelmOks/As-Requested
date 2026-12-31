// Buttons beside each other that say what they do and what for, as "Buy · $200": on one line where all of them have
// the room for it, and otherwise all with the price on a line of its own.

/** @param {string} does @param {string} price */
export const pricedMarkup = (does, price) => `<span class="priced"><span>${does}</span><span class="priced-dot"> · </span><span>${price}</span></span>`;

/** Finds out again whether the buttons have the room, after what they say or their width has changed. @param {Element} buttons  what they stand in */
export function stackIfTight(buttons) {
  buttons.classList.remove('is-stacked');
  const isTight = [...buttons.querySelectorAll('.priced')].some(said => {
    const button = /** @type {HTMLElement} */ (said.parentElement), { paddingLeft, paddingRight } = getComputedStyle(button);
    return said.getBoundingClientRect().width > button.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
  });
  buttons.classList.toggle('is-stacked', isTight);
}

/** Does so for all the buttons in a card whenever the card changes its width. @param {HTMLElement} card @param {string} selector  what buttons stand in @param {AbortSignal} signal */
export function stackWhereTight(card, selector, signal) {
  let width = 0;
  const observer = new ResizeObserver(([{ contentRect }]) => {
    if (contentRect.width === width) return;
    width = contentRect.width;
    for (const buttons of card.querySelectorAll(selector)) stackIfTight(buttons);
  });
  observer.observe(card);
  signal.addEventListener('abort', () => observer.disconnect());
}
