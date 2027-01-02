// The part of a map that is looked at: gliding there, and zooming and moving it by wheel, mouse or fingers.

import { isStill } from '../dom.js';

/** How long the map takes to glide to another part, and to turn into another map, in milliseconds. */
const GLIDE = 450, CROSS = 700;
/** How much the wheel zooms for each pixel it reports. */
const WHEEL = 0.002;
/** The same for two fingers on a touchpad, which arrive as a wheel with the ctrl key and in far smaller steps. */
const TOUCHPAD = 0.01;
/** How long the map takes to come most of the way after a turn of the wheel, in milliseconds: one goes by steps, and the map is not to. */
const LAG = 70;
/** How little may be left of that way for the map to be there. */
const THERE = .002;
/** How long the wheel or the fingers may rest for what comes next to still belong to the same turn or pinch, in milliseconds. */
const PAUSE = 250;
/** How many pixels a press may stray and still be a tap. */
const TAP = 8;
/** How soon after a tap the next one makes the two of them a double one, in milliseconds. */
const TWICE = 400;
/** How much of its height what lies over the map may keep clear at the most, for a very low screen to have a map at all. */
const COVERED = .5;

/** @typedef {[number, number, number, number]} Box  a view box: left, top, width and height, in the measure of the map */
/** @typedef {{ x: number, y: number }} Point */
/** A part of the screen nothing lies over, by how far it is from the top, the foot and either side, in pixels. @typedef {{ top: number, foot: number, side: number }} Clearing */
/** @typedef {{ width: number, height: number, clearings: Clearing[] }} Screen  how large the map is on the screen, in pixels, and where on that all of it could be shown with nothing over it */
/** What lies over the map: along its top, along its foot, and in a corner there. @typedef {{ top: Element[], foot: Element[], corner: Element[] }} Over */

/**
 * What the map says of how it can be looked at. A scale is how many pixels one unit of it takes.
 * @typedef {object} Ground
 * @property {Box} whole  all there is to see
 * @property {number} nearest  the largest scale there is, unless all of it is larger than that already
 */

/** @param {Point} p @param {Point} q */
const apart = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/** Where a stretch round a middle begins, kept inside all there is, or in the middle of it when it is the longer one. */
const within = (/** @type {number} */ middle, /** @type {number} */ long, /** @type {number} */ start, /** @type {number} */ all) =>
  long >= all ? start + (all - long) / 2 : Math.max(start, Math.min(start + all - long, middle - long / 2));

export class View {
  /** The part asked for last, until the map is moved by hand. @type {Box | null} */
  #goal = null;
  /** All that is on the screen, in the shape of that, with what other things lie over. @type {Box | null} */
  #shown = null;
  #glide = 0;
  /** Has the map be at once where it is on its way to from another map; null while it is not. @type {(() => void) | null} */
  #arrive = null;
  /** Where the wheel takes the map: about which place of the screen, and to which scale. @type {{ at: Point, scale: number } | null} */
  #pulled = null;
  /** The turn of the wheel or the pinch under way: from which scale to which it would take the map if that had no end, and when it last did. */
  #wish = { from: 1, to: 1, last: -Infinity };
  /** @type {Screen | null} */
  #screen = null;
  /** The fingers on the map, or the mouse while its button is down. @type {Map<number, Point>} */
  #held = new Map();
  /** Where the press under way began, on the screen and on the map, for as long as it can still be a tap. @type {{ from: Point, place: Point } | null} */
  #tap = null;
  /** When the last tap was that the next could still make a double one. */
  #tapped = -Infinity;

  /**
   * @param {SVGSVGElement} svg
   * @param {Ground} ground
   * @param {Over} over  what the map keeps clear of with all there is to see
   * @param {{ tapped: (at: Point, isSecond: boolean) => void, moved: () => void, zoomed: (scale: number) => void, wished: (place: Point, from: number, to: number) => boolean }} on
   *   tapped: at a place on the map, and whether as the second of a double tap or click; moved: by hand; zoomed: to so many pixels for one unit of the map;
   *   wished: to come from one scale to another about a place, which may be past what the map has; returns whether it is over on another map now
   * @param {AbortSignal} signal  ends it
   */
  constructor(svg, ground, over, on, signal) {
    this.svg = svg;
    this.ground = ground;
    this.over = over;
    this.on = on;
    svg.addEventListener('wheel', event => {
      event.preventDefault();
      const at = { x: event.clientX, y: event.clientY };
      this.#pull(at, Math.exp(-event.deltaY * (event.ctrlKey ? TOUCHPAD : WHEEL)));
    }, { passive: false, signal });
    svg.addEventListener('pointerdown', event => this.#press(event), { signal });
    svg.addEventListener('pointermove', event => this.#drag(event), { signal });
    svg.addEventListener('pointerup', event => {
      this.#held.delete(event.pointerId);
      const tap = this.#tap;
      this.#tap = null;
      if (!tap) return;
      const isSecond = event.timeStamp - this.#tapped <= TWICE;
      this.#tapped = isSecond ? -Infinity : event.timeStamp;
      on.tapped(tap.place, isSecond);
    }, { signal });
    svg.addEventListener('pointercancel', event => {
      this.#held.delete(event.pointerId);
      this.#tap = null;
    }, { signal });
    const size = new ResizeObserver(() => {
      const had = this.#screen, screen = this.#measured();
      if (screen.width === 0 || screen.height === 0) return; // out of sight, as in a tab not open
      if (JSON.stringify(had) === JSON.stringify(screen)) return;
      const isAsLarge = had?.width === screen.width && had.height === screen.height;
      const part = this.#shown && this.#part;
      this.#screen = screen;
      // What lies over the map may change with the map it is of, which ends no way there.
      if (!part || (isAsLarge && this.#arrive)) return;
      this.rest();
      this.#look(this.#fit(part));
    });
    for (const element of [svg, ...over.top, ...over.foot, ...over.corner]) size.observe(element);
    signal.addEventListener('abort', () => {
      size.disconnect();
      cancelAnimationFrame(this.#glide);
      this.#arrive = null;
    });
  }

  /** Ends all that moves the map by itself. On its way from another map it is there at once. */
  rest() {
    cancelAnimationFrame(this.#glide);
    this.#pulled = null;
    this.#arrive?.();
  }

  /**
   * Goes over to a part of another map, which the ground has to be of already. Whatever the player still does to
   * the map until it is there does not count.
   * @param {Box} box
   * @param {(part: number) => void} turn  has the one map turn into the other, as far as there is a part of the way behind
   */
  cross(box, turn) {
    this.rest();
    const from = this.#shown;
    this.#goal = box;
    this.#held.clear();
    this.#tap = null;
    this.#tapped = -Infinity;
    this.#wish.last = -Infinity;
    const arrive = () => {
      this.#arrive = null;
      turn(1);
      this.#look(this.#fit(box));
    };
    if (!from || isStill()) return arrive();
    this.#arrive = arrive;
    const middleOf = (/** @type {Box} */ [left, top, wide, high]) => [left + wide / 2, top + high / 2];
    const start = middleOf(from);
    this.#run(CROSS, part => {
      if (part === 1) return arrive();
      // Where it ends is found anew every time: what lies over the map changes with the map it is of, only once it has set out.
      const to = this.#fit(box), end = middleOf(to);
      const eased = part * part * (3 - 2 * part), wide = from[2] * (to[2] / from[2]) ** eased, high = wide * to[3] / to[2];
      // As if it only came nearer to one place, or went farther off from it.
      const along = to[2] === from[2] ? eased : (wide - from[2]) / (to[2] - from[2]);
      const [x, y] = start.map((side, i) => side + (end[i] - side) * along);
      turn(eased);
      this.#look([x - wide / 2, y - high / 2, wide, high]);
    });
  }

  /** Glides to a part of the map. @param {Box} box */
  show(box) {
    this.rest();
    this.#goal = box;
    const [from, to] = [this.#shown, this.#fit(box)];
    if (!from || isStill()) return this.#look(to);
    this.#run(GLIDE, part => {
      const eased = 1 - (1 - part) ** 3;
      this.#look(/** @type {Box} */ (to.map((end, i) => from[i] + (end - from[i]) * eased)));
    });
  }

  /** @param {number} long  in milliseconds @param {(part: number) => void} show  how the map lies once such a part of that is over */
  #run(long, show) {
    const start = performance.now();
    /** @param {number} now */
    const step = now => {
      const part = Math.min(1, Math.max(0, (now - start) / long));
      if (part < 1) this.#glide = requestAnimationFrame(step);
      show(part);
    };
    this.#glide = requestAnimationFrame(step);
  }

  /** How many pixels one unit of the map takes with a part of it shown. @param {Box} box */
  scaleOf(box) {
    return this.#limit(this.#scaleFor(box));
  }

  /** How many it takes now, or will once the map has glided to where it was told to go. */
  get scale() {
    return this.scaleOf(this.#part);
  }

  /** The place in the middle of what is shown. @returns {Point} */
  get middle() {
    const [left, top, width, height] = this.#part;
    return { x: left + width / 2, y: top + height / 2 };
  }

  /**
   * Takes in how many times nearer the player wants to be about a place of the screen, or farther off.
   * @param {Point} at @param {number} zoom
   * @returns {number | null}  the scale that makes, as far as the map has it; null where it leads over to another map
   */
  #take(at, zoom) {
    const now = performance.now(), wish = this.#wish;
    if (now - wish.last > PAUSE) wish.from = wish.to = this.#scale;
    wish.to *= zoom;
    wish.last = now;
    return this.on.wished(this.#pointAt(at), wish.from, wish.to) ? null : this.#limit(wish.to);
  }

  /** Has the map come nearer or go farther off about a place of the screen. @param {Point} at @param {number} zoom */
  #pull(at, zoom) {
    if (this.#arrive) return;
    const scale = this.#take(at, zoom);
    if (scale === null) return;
    if (isStill()) return this.#move(at, at, scale / this.#scale);
    const isUnderWay = this.#pulled !== null;
    this.#pulled = { at, scale };
    if (isUnderWay) return;
    cancelAnimationFrame(this.#glide);
    let last = performance.now();
    /** @param {number} now */
    const step = now => {
      if (!this.#pulled) return;
      const { at: about, scale: goal } = this.#pulled, left = goal / this.#scale, isThere = Math.abs(Math.log(left)) < THERE;
      if (isThere) this.#pulled = null;
      else this.#glide = requestAnimationFrame(step);
      this.#move(about, about, isThere ? left : left ** (1 - Math.exp(-Math.max(0, now - last) / LAG)));
      last = now;
    };
    this.#glide = requestAnimationFrame(step);
  }

  /** @param {PointerEvent} event */
  #press(event) {
    if (event.button !== 0 || this.#arrive) return;
    const at = { x: event.clientX, y: event.clientY };
    this.svg.setPointerCapture(event.pointerId);
    this.#tap = this.#held.size === 0 ? { from: at, place: this.#pointAt(at) } : null;
    this.#held.set(event.pointerId, at);
  }

  /** @param {PointerEvent} event */
  #drag(event) {
    if (!this.#held.has(event.pointerId)) return;
    const before = this.#hold();
    this.#held.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const after = this.#hold();
    if (this.#tap && apart(this.#tap.from, after.middle) <= TAP) return;
    const zoom = this.#held.size > 1 ? after.spread / before.spread : 1;
    if (zoom !== 1 && this.#take(after.middle, zoom) === null) return;
    this.rest();
    this.#move(before.middle, after.middle, zoom);
  }

  /** The middle of all fingers on the map, and how far they are from it. */
  #hold() {
    const at = [...this.#held.values()];
    const middle = { x: at.reduce((sum, p) => sum + p.x, 0) / at.length, y: at.reduce((sum, p) => sum + p.y, 0) / at.length };
    return { middle, spread: at.reduce((sum, p) => sum + apart(p, middle), 0) / at.length };
  }

  /** Takes what is at one place of the screen to another, and zooms about it. @param {Point} from @param {Point} to @param {number} zoom */
  #move(from, to, zoom) {
    const { left, top } = this.svg.getBoundingClientRect(), { width, height } = this.#size;
    const scale = this.#limit(this.#scale * zoom), place = this.#pointAt(from);
    this.#goal = null;
    this.#tap = null;
    this.#look(this.#fit(this.#clear([place.x - (to.x - left) / scale, place.y - (to.y - top) / scale, width / scale, height / scale])));
    this.on.moved();
  }

  /** The place on the map under a place on the screen. @param {Point} at */
  #pointAt({ x, y }) {
    const { left, top } = this.svg.getBoundingClientRect();
    const [mapLeft, mapTop] = this.#box;
    return { x: mapLeft + (x - left) / this.#scale, y: mapTop + (y - top) / this.#scale };
  }

  get #box() {
    if (!this.#shown) throw new Error('The map was used before it was told what to show.');
    return this.#shown;
  }

  /** The part asked for, or else what is seen of the map with nothing over it. @returns {Box} */
  get #part() {
    return this.#goal ?? this.#clear(this.#box);
  }

  /** What nothing lies over, of what is on the screen. @param {Box} box @returns {Box} */
  #clear([left, top, wide, high]) {
    const { top: above, foot, side } = this.#clearing, scale = this.#size.width / wide;
    return [left + side / scale, top + above / scale, wide - 2 * side / scale, high - (above + foot) / scale];
  }

  /** As it was measured last, as measuring takes longer the more there is on the map. @returns {Screen} */
  get #size() {
    return this.#screen ?? this.#measured();
  }

  /** @returns {Screen} */
  #measured() {
    const { width, height, left, right, top, bottom } = this.svg.getBoundingClientRect();
    /** What there is to see of some things. @param {Element[]} things */
    const seen = things => things.map(thing => thing.getBoundingClientRect()).filter(rect => rect.height > 0);
    const above = Math.max(0, ...seen(this.over.top).map(rect => Math.ceil(rect.bottom - top)));
    const [foot, corner] = [this.over.foot, this.over.corner].map(things => Math.max(0, ...seen(things).map(rect => Math.ceil(bottom - rect.top))));
    const side = Math.max(0, ...seen(this.over.corner).map(rect => Math.ceil(Math.min(rect.right - left, right - rect.left))));
    // Either above all that is at the foot, or beside what is in the corner.
    const clearings = [{ foot: Math.max(foot, corner), side: 0 }, { foot, side }].map(({ foot, side }) => {
      const kept = Math.min(1, COVERED * height / Math.max(1, above + foot));
      return { top: above * kept, foot: foot * kept, side };
    });
    return { width, height, clearings };
  }

  /** The clearing in which all of the map is shown the largest. */
  get #clearing() {
    const { clearings } = this.#size, [first, ...others] = clearings;
    return others.reduce((best, clearing) => (this.#scaleIn(clearing, this.ground.whole) > this.#scaleIn(best, this.ground.whole) ? clearing : best), first);
  }

  /** The scale at which a box just fits into a clearing. @param {Clearing} clearing @param {Box} box */
  #scaleIn({ top, foot, side }, [, , wide, high]) {
    const { width, height } = this.#size;
    return Math.min((width - 2 * side) / wide, (height - top - foot) / high);
  }

  /** How many pixels one unit of the map takes. */
  get #scale() {
    return this.#size.width / this.#box[2];
  }

  /** The scale at which a box just fits on the screen, with nothing over it. @param {Box} box */
  #scaleFor(box) {
    return this.#scaleIn(this.#clearing, box);
  }

  /** No farther off than the whole map, and no nearer than anybody may come. @param {number} scale */
  #limit(scale) {
    return Math.max(this.#scaleFor(this.ground.whole), Math.min(this.ground.nearest, scale));
  }

  /** What is on the screen where nothing is to lie over a box: in the shape of the screen, inside the limits, and on the map. @param {Box} box @returns {Box} */
  #fit(box) {
    const { width, height } = this.#size, { top: over, foot, side } = this.#clearing, scale = this.scaleOf(box);
    const [left, top, wide, high] = this.ground.whole;
    const [w, h, above, below, beside] = [width, height, over, foot, side].map(long => long / scale);
    return [within(box[0] + box[2] / 2, w, left - beside, wide + 2 * beside), within(box[1] + (box[3] + below - above) / 2, h, top - above, high + above + below), w, h];
  }

  /** @param {Box} box */
  #look(box) {
    this.#shown = box;
    this.svg.setAttribute('viewBox', box.map(value => value.toFixed(3)).join(' '));
    this.on.zoomed(this.#scale);
  }
}
