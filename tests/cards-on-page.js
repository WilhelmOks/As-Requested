// Cards on a page that has only what growing, moving and placing them asks of it, and animations as a
// browser runs them, by a clock that is moved by hand.

import { GLIDE_MS } from '../js/ui/glide.js';

/** What is shown of a value on its way, evenly here. @param {number} from @param {number} to @param {number} part */
const between = (from, to, part) => from + (to - from) * part;

let clock = 0, still = false;
/** Every animation under way. @type {Set<Motion>} */
export const running = new Set();

/** An animation as a browser runs one, by a clock that is moved by hand. */
class Motion {
  startTime = clock;
  onfinish = () => {};
  /** @param {any} target @param {any[]} frames */
  constructor(target, frames) {
    this.effect = Object.assign(new KeyframeEffect(), { target });
    this.frames = frames;
    running.add(this);
  }
  get part() { return Math.min(1, (clock - this.startTime) / GLIDE_MS); }
  cancel() { running.delete(this); }
}

/** A card on a page: as tall as what is in it, or as an animation has it, and where it is put. */
export class Card {
  head = 40;
  left = 0;
  top = 0;
  hidden = false;
  /** @type {Record<string, string>} */
  style = {};
  dataset = { card: 'machines' };
  /** @type {Set<string>} */
  classes = new Set();
  classList = {
    contains: (/** @type {string} */ name) => this.classes.has(name),
    add: (/** @type {string} */ name) => this.classes.add(name),
    remove: (/** @type {string[]} */ ...names) => names.forEach(name => this.classes.delete(name)),
    toggle: (/** @type {string} */ name, /** @type {boolean} */ on) => (on ? this.classes.add(name) : this.classes.delete(name)),
  };
  /** @param {number} body  how tall what is under its heading is */
  constructor(body) { this.body = body; }
  get showsBody() { return !this.classes.has('is-folded') || this.classes.has('is-closing'); }
  #on(/** @type {string} */ name) { return [...running].find(({ effect, frames }) => effect.target === this && name in frames[0]); }
  getBoundingClientRect() {
    if (this.hidden) return { left: 0, top: 0, bottom: 0, height: 0 };
    const sizing = this.#on('height'), moving = this.#on('transform');
    const height = sizing ? between(parseFloat(sizing.frames[0].height), parseFloat(sizing.frames[1].height), sizing.part) : this.head + (this.showsBody ? this.body : 0);
    const [x, y] = moving ? moving.frames[0].transform.match(/-?[\d.]+/g).map(Number) : [0, 0];
    const left = this.left + between(x, 0, moving?.part ?? 1), top = this.top + between(y, 0, moving?.part ?? 1);
    return { left, top, bottom: top + height, height };
  }
  querySelector() { return { getBoundingClientRect: () => ({ bottom: this.getBoundingClientRect().top + this.head }) }; }
  animate(/** @type {any[]} */ frames) { return new Motion(this, frames); }
}

/** Lets time go by, and ends what is over by then. @param {number} ms */
export function wait(ms) {
  clock += ms;
  for (const motion of [...running]) if (motion.part === 1) motion.onfinish();
}

/** Has the page begin anew. @param {boolean} [lessMotion]  whether less motion is asked for */
export function newPage(lessMotion = false) {
  still = lessMotion;
  running.clear();
  Object.assign(globalThis, {
    KeyframeEffect: class {},
    matchMedia: () => ({ matches: still }),
    getComputedStyle: () => ({ paddingBottom: '0px', borderBottomWidth: '0px' }),
    document: { timeline: { get currentTime() { return clock; } } },
  });
}
