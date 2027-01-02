// Whether things beside each other take more than one row, for the stylesheet to go by. That depends on how wide each of
// them is and how wide what they stand in, so it is found out again whenever one of those changes.

/**
 * Keeps `box` marked while the things in it take more than one row, until `signal` aborts.
 * @param {HTMLElement} box @param {AbortSignal} signal
 * @returns {(now: HTMLElement[]) => void}  to be told what those things are, in order, once they are on the page, and again whenever they are others
 */
export function markRows(box, signal) {
  /** @type {HTMLElement[]} */
  let things = [];
  function mark() {
    // Out of sight nothing has a place, and the mark stays what it was for when it comes back.
    if (things.length === 0 || things[0].offsetHeight === 0) return;
    box.classList.toggle('has-rows', things[things.length - 1].offsetTop > things[0].offsetTop);
  }

  // Once a frame however many changed. Marking within the observer's own call would change the sizes it is reporting.
  let pending = 0;
  const observer = new ResizeObserver(() => {
    if (!pending) pending = requestAnimationFrame(() => { pending = 0; mark(); });
  });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    cancelAnimationFrame(pending);
  });
  return now => {
    observer.disconnect();
    things = now;
    for (const part of [box, ...things]) observer.observe(part);
    mark();
  };
}
