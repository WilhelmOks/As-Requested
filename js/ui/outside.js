// Closing a dialog by a click or a tap beside it, as its × does.

/**
 * Has a dialog close by that, until `signal` aborts.
 * @param {HTMLDialogElement} dialog @param {AbortSignal} signal
 */
export function closeFromOutside(dialog, signal) {
  /** Whether the press began beside it too. One that began in it, as in marking text, may end anywhere. */
  let hasBegun = false;

  /** What lies behind a dialog counts as the dialog itself, which its own bare places do as well. @param {MouseEvent} event */
  function isBeside({ target, clientX, clientY }) {
    if (target !== dialog) return false;
    const { left, top, right, bottom } = dialog.getBoundingClientRect();
    return clientX < left || clientX > right || clientY < top || clientY > bottom;
  }

  dialog.addEventListener('pointerdown', event => { hasBegun = isBeside(event); }, { signal });
  dialog.addEventListener('click', event => {
    if (hasBegun && isBeside(event)) dialog.close();
    hasBegun = false;
  }, { signal });
}
