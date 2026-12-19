// Taking a line out of the page without a jump: its words fade, then the room they had closes, so
// that everything below glides up. The script does all of it and hides the line by the clock, so
// that the line is gone in the end whatever became of the animation, or of the stylesheet, which a
// browser may still have from an older version.

/** How long a line takes to go. Longer is easier to notice, and keeps the page moving for longer. */
export const LEAVE_MS = 1400;

/** Which part of that the words fade for, before their room closes. */
const FADING = 0.55;

/** The lines on their way out. @type {WeakSet<HTMLElement>} */
const leaving = new WeakSet();

/** Lets a line go, unless it is gone or going already; it ends up hidden. @param {HTMLElement} line */
export function leave(line) {
  if (line.hidden || leaving.has(line)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    line.hidden = true;
    return;
  }
  leaving.add(line);
  const { height, marginTop } = window.getComputedStyle(line);
  const animation = line.animate([
    { opacity: 1, height, minHeight: height, marginTop, easing: 'ease' },
    { opacity: 0, height, minHeight: height, marginTop, offset: FADING, easing: 'ease' },
    { opacity: 0, height: '0px', minHeight: '0px', marginTop: '0px' },
  ], { duration: LEAVE_MS, fill: 'forwards' });
  window.setTimeout(() => {
    line.hidden = true;
    animation.cancel();
    leaving.delete(line);
  }, LEAVE_MS);
}
