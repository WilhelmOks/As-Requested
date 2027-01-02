// Setting things on the page right again after some of them have changed their size.

/**
 * Has `act` run whenever one of some things has changed its size or come into sight, once a frame however many did, until
 * `signal` aborts. It runs in the next frame and never while the sizes are being told of: a browser reports it as an
 * error when what it tells of is changed for being told of, and the game would show that to the player as one of its own.
 * @param {() => void} act @param {AbortSignal} signal
 * @returns {(things: Element[]) => void}  to be told what those things are, and again whenever they are others
 */
export function whenResized(act, signal) {
  let pending = 0;
  const observer = new ResizeObserver(() => {
    if (!pending) pending = requestAnimationFrame(() => { pending = 0; act(); });
  });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    cancelAnimationFrame(pending);
  });
  return things => {
    observer.disconnect();
    for (const thing of things) observer.observe(thing);
  };
}
