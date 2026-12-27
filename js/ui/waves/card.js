// The page of the sketch: the clock, the player's hand and the figures round the ride.

import { styleKinds } from '../../js/data/styles.js';
import { duckSvg } from '../../js/ui/duck-art.js';
import { chanceOf } from '../map/chance.js';
import { followClock } from '../map/daylight.js';
import { MOST, Ride, STEP } from './ride.js';
import { Stage } from './stage.js';
import { TAKINGS, count, money, percent, times } from './words.js';

/** The longest a picture may take to follow the last; after a longer break the ride goes on where it was. */
const LONGEST = .1;
/** Over how long it is told how evenly the pictures come, in seconds. */
const PACED = 2;

/** @template {HTMLElement} T @param {string} id @param {new () => T} type @returns {T} */
function part(id, type) {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`The page has no "${id}".`);
  return found;
}
const sea = part('stage', HTMLElement), price = part('price', HTMLElement), meter = part('meter', HTMLElement), earned = part('earned', HTMLElement);
const average = part('average', HTMLElement), pace = part('pace', HTMLElement);
const stage = new Stage({ back: part('back', HTMLCanvasElement), duck: part('duck', HTMLElement), front: part('front', HTMLCanvasElement) });

const start = () => new Ride(chanceOf(String(Math.random())));
let ride = start(), held = false, behind = 0, last = performance.now();
let pictures = 0, longest = 0, since = last, told = -1;
/** @type {import('../map/daylight.js').Look} */
let look = 'day';
followClock(sea, now => { look = now; });

function dress() {
  /** @param {typeof styleKinds[number]} kind */
  const any = kind => kind.options[Math.floor(Math.random() * kind.options.length)].id;
  stage.wear(duckSvg(Object.fromEntries(styleKinds.map(kind => [kind.id, any(kind)])), { frame: 'duck' }));
}

sea.addEventListener('pointerdown', event => { if (event.button === 0) held = true; });
for (const end of ['pointerup', 'pointercancel', 'blur']) addEventListener(end, () => { held = false; });
sea.addEventListener('contextmenu', event => event.preventDefault());
addEventListener('keydown', event => {
  if (event.code !== 'Space' || event.target instanceof HTMLButtonElement) return;
  event.preventDefault(); held = true;
});
addEventListener('keyup', event => { if (event.code === 'Space') held = false; });
part('restart', HTMLButtonElement).addEventListener('click', event => { ride = start(); /** @type {HTMLElement} */ (event.currentTarget).blur(); });
part('dress', HTMLButtonElement).addEventListener('click', event => { dress(); /** @type {HTMLElement} */ (event.currentTarget).blur(); });

new ResizeObserver(([{ contentRect: { width, height } }]) => {
  if (width > 0 && height > 0) stage.resize(width, height, devicePixelRatio);
}).observe(sea);

/** @param {HTMLElement} at @param {string} text */
const write = (at, text) => { if (at.textContent !== text) at.textContent = text; };

/** How evenly the pictures came lately, which only the device itself can tell. @param {number} now */
function countPicture(now) {
  pictures++; longest = Math.max(longest, now - last);
  if (now - since < PACED * 1000) return;
  write(pace, `Bildrate: ${count(pictures / (now - since) * 1000)} Bilder pro Sekunde, längster Abstand ${count(longest)} ms.`);
  pictures = 0; longest = 0; since = now;
}

/** @param {number} now */
function picture(now) {
  const seconds = Math.min(LONGEST, (now - last) / 1000);
  countPicture(now);
  last = now;
  for (behind += seconds; behind >= STEP; behind -= STEP) stage.tell(ride.step(held));
  stage.show(ride, behind / STEP, held, look, seconds);
  write(price, `×${times(ride.price)}`);
  meter.style.transform = `scaleX(${(ride.price - 1) / (MOST - 1)})`;
  write(earned, `+${money(ride.earned)}`);
  requestAnimationFrame(picture);
  // Once a second, or no one could read it.
  if (Math.floor(ride.time) === told) return;
  told = Math.floor(ride.time);
  const gain = ride.earned / ride.time;
  write(average, told < 1 ? '' : `Beispiel: Das Spiel nimmt ohne Wellenreiten ${count(TAKINGS)} $ pro Sekunde ein. Mit deinem Wellenreiten sind es bisher im Schnitt ${money(1 + gain)}, also ${percent(gain)} mehr.`);
}

dress();
// Known before the first picture, so the duck is made as large as it will ever be shown.
stage.resize(sea.clientWidth, sea.clientHeight, devicePixelRatio);
requestAnimationFrame(now => { last = since = now; picture(now); });
