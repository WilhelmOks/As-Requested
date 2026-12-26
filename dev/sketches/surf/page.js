// The page of the sketch: the clock, the player's hand and the figures round the ride.

import { styleKinds } from '../../js/data/styles.js';
import { duckSvg } from '../../js/ui/duck-art.js';
import { chanceOf } from '../map/chance.js';
import { followClock } from '../map/daylight.js';
import { Ride, STEP, shown, spell } from './ride.js';
import { Stage } from './stage.js';

/** The longest a picture may take to follow the last; after a longer break the ride goes on where it was. */
const LONGEST = .1;

/** @template {HTMLElement} T @param {string} id @param {new () => T} type @returns {T} */
function part(id, type) {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`The page has no "${id}".`);
  return found;
}
const sea = part('stage', HTMLElement), price = part('price', HTMLElement), earned = part('earned', HTMLElement), average = part('average', HTMLElement);
const stage = new Stage({ back: part('back', HTMLCanvasElement), duck: part('duck', HTMLElement), front: part('front', HTMLCanvasElement) });

const start = () => new Ride(chanceOf(String(Math.random())));
let ride = start(), held = false, behind = 0, last = performance.now();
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

/** @param {number} now */
function picture(now) {
  const seconds = Math.min(LONGEST, (now - last) / 1000);
  last = now;
  for (behind += seconds; behind >= STEP; behind -= STEP) stage.tell(ride.step(held));
  stage.show(ride, held, look, seconds);
  write(price, `×${shown(ride.price)}`);
  write(earned, `+${spell(ride.earned)}`);
  // Before the first second there is nothing to compare with.
  write(average, ride.time < 1 ? '' : `In ${spell(ride.time)} hat das Wellenreiten so viel gebracht wie ${spell(ride.earned)} normale Einnahmen. Das sind ${Math.round(ride.earned / ride.time * 100)} % mehr.`);
  requestAnimationFrame(picture);
}

dress();
requestAnimationFrame(now => { last = now; picture(now); });
