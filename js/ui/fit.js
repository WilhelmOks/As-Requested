// Keeping a line of text that may not wrap within the width it is given: where it would run past
// it, its font is made just small enough to fit.

/**
 * Keeps `line` no wider than its parent, shrinking its font below the size the page's styles give
 * it only as far as that needs, and keeps doing so as the line, its parent or the window changes
 * size, until `signal` aborts.
 * @param {HTMLElement} line  text that does not wrap
 * @param {AbortSignal} signal
 */
export function fitToWidth(line, signal) {
  const room = line.parentElement;
  if (!room) throw new Error('A line can only be fitted into a parent.');

  function fit() {
    line.style.fontSize = '';
    const wide = line.getBoundingClientRect().width;
    const free = room.clientWidth;
    if (wide <= free) return;
    const size = parseFloat(getComputedStyle(line).fontSize);
    // Rounded down, so the line fits rather than running over by a fraction of a pixel.
    line.style.fontSize = `${Math.floor(size * free / wide * 10) / 10}px`;
  }

  // A size changing fits the line again, once a frame however many changed. Fitting within the
  // observer's own call would change the sizes it is reporting.
  let pending = 0;
  const observer = new ResizeObserver(() => {
    if (!pending) pending = requestAnimationFrame(() => { pending = 0; fit(); });
  });
  observer.observe(line);
  observer.observe(room);
  window.addEventListener('resize', fit, { signal });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    cancelAnimationFrame(pending);
    line.style.fontSize = '';
  });
  fit();
}
