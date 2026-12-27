// The card of the wave test: the player's hand on the ride, its pictures, and what the ride does to
// what buyers pay.

import { tuning } from '../../data/tuning.js';
import { hundredths } from '../../format.js';
import { land, mostSurcharge } from '../../game/waves/surcharge.js';
import { Ride, STEP } from '../../game/waves/ride.js';
import { lookAt } from '../daylight.js';
import { duckSvg } from '../duck-art.js';
import { Stage } from './stage.js';
import { cardOf } from './water.js';

/** The longest a picture may take to follow the last, in seconds; after a longer break the ride goes on where it was. */
const LONGEST = .1;

/** The ride, kept while the page is built again for another language. */
const ride = new Ride(Math.random);

/**
 * @typedef {object} Parts
 * @property {HTMLElement} box  holds the others; it is what the player presses
 * @property {HTMLCanvasElement} back @property {HTMLElement} duck @property {HTMLCanvasElement} front
 * @property {HTMLElement} price @property {HTMLElement} meter
 * @property {HTMLElement} unseen  shown where the browser cannot draw the sea
 */

/**
 * Lets the wave test be played in its card until `signal` aborts. The ride goes on only while the
 * player does: it stands still some time after the last press and as soon as the card is out of
 * sight, and the next press sets it going again.
 * @param {import('../../game/state.js').GameState} state @param {Parts} parts
 * @param {() => void} onPress  called whenever the player presses the ride
 * @param {AbortSignal} signal
 * @returns {{ update: () => void, riding: () => boolean }}
 *   `update` brings the price and the duck's looks up to date with the state; `riding` says whether
 *   the ride is going on
 */
export function playWaves(state, { box, back, duck, front, price, meter, unseen }, onPress, signal) {
  /** Made when the card is first in sight, as it takes the graphics card a moment. @type {Stage | null} */
  let stage = null;
  let inSight = false, playing = false, held = false;
  /** When the player last pressed or let go, and when the last picture was drawn, as performance.now() has it. */
  let touched = 0, last = 0;
  /** Seconds not reckoned yet, less than a step of them. */
  let behind = 0;
  let frame = 0, worn = '';

  /** @param {number} seconds since the last picture */
  function draw(seconds) {
    stage?.show(ride, behind / STEP, held, lookAt(new Date()), seconds);
  }

  /** @param {number} now */
  function next(now) {
    if (now - touched > tuning.waves.restsAfter * 1000) {
      stop();
      return;
    }
    // The first picture may be timed a little before the press that asked for it.
    const seconds = Math.max(0, Math.min(LONGEST, (now - last) / 1000));
    last = now;
    for (behind += seconds; behind >= STEP; behind -= STEP) {
      for (const event of ride.step(held)) {
        stage?.tell(event, 'force' in event ? land(state, event.kind, event.bonus) : 0);
      }
    }
    draw(seconds);
    frame = requestAnimationFrame(next);
  }

  function press() {
    onPress();
    if (!stage) return;
    held = true;
    touched = performance.now();
    if (playing) return;
    playing = true;
    last = touched;
    frame = requestAnimationFrame(next);
  }

  function release() {
    if (!held) return;
    held = false;
    touched = performance.now();
  }

  function stop() {
    cancelAnimationFrame(frame);
    playing = held = false;
  }

  function open() {
    const card = cardOf(back);
    unseen.hidden = card !== null;
    if (!card) return;
    stage = new Stage({ back, card, duck, front, onBack: () => draw(0) });
    // Known before the first picture, so the duck is made as large as it will ever be shown.
    stage.resize(box.clientWidth, box.clientHeight, devicePixelRatio);
  }

  /** The duck looks like the one set up at the workbench. */
  function dress() {
    const looks = JSON.stringify(state.bench);
    if (!stage || looks === worn) return;
    worn = looks;
    stage.wear(duckSvg(state.bench, { frame: 'duck' }));
    draw(0);
  }

  function update() {
    const times = `×${hundredths(1 + state.waveSurcharge)}`;
    if (price.textContent !== times) price.textContent = times;
    meter.style.transform = `scaleX(${state.waveSurcharge / mostSurcharge})`;
    if (inSight) dress();
  }

  const sight = new IntersectionObserver(entries => {
    inSight = entries[entries.length - 1].isIntersecting;
    if (!inSight) {
      stop();
      return;
    }
    if (!stage) open();
    dress();
    draw(0);
  });
  // A canvas that changes size loses its picture, so it is drawn again at once.
  const size = new ResizeObserver(([{ contentRect: { width, height } }]) => {
    if (!stage || width === 0 || height === 0) return;
    stage.resize(width, height, devicePixelRatio);
    draw(0);
  });
  sight.observe(box);
  size.observe(box);

  box.addEventListener('pointerdown', event => { if (event.button === 0) press(); }, { signal });
  box.addEventListener('contextmenu', event => event.preventDefault(), { signal });
  // iOS answers a finger held down, or put down twice, by marking the nearest text it can, even
  // where the picture itself allows none; it leaves that be only if the touch is taken from it.
  // The pointer's events still come, but no click does.
  box.addEventListener('touchstart', event => event.preventDefault(), { signal, passive: false });
  box.addEventListener('keydown', event => {
    if (event.code !== 'Space') return;
    event.preventDefault();
    if (!event.repeat) press();
  }, { signal });
  box.addEventListener('keyup', event => { if (event.code === 'Space') release(); }, { signal });
  for (const end of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(end, release, { signal });
  signal.addEventListener('abort', () => {
    stop();
    sight.disconnect();
    size.disconnect();
    stage?.picture.close();
    stage = null;
  });
  return { update, riding: () => playing };
}
