// The part of a map that is looked at: gliding there, and zooming and moving it by wheel, mouse or
// fingers. While something is pulled over the map, one finger does that instead of moving it.

/** How long the map takes to glide to another part, in milliseconds. */
const GLIDE = 450;
/** How much the wheel zooms for each pixel it reports. */
const WHEEL = 0.002;
/** The same for two fingers on a touchpad, which arrive as a wheel with the ctrl key and in far smaller steps. */
const TOUCHPAD = 0.01;
/** How many pixels a press may stray and still be a tap. */
const TAP = 8;

/** @typedef {[number, number, number, number]} Box  a view box: left, top, width and height, in the measure of the map */
/** @typedef {{ x: number, y: number }} Point */

/** @param {Point} p @param {Point} q */
const apart = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/** Where a stretch round a middle begins, kept inside all there is, or in the middle of it when it is the longer one. */
const within = (/** @type {number} */ middle, /** @type {number} */ long, /** @type {number} */ start, /** @type {number} */ all) =>
  long >= all ? start + (all - long) / 2 : Math.max(start, Math.min(start + all - long, middle - long / 2));

export class View {
  /** The part asked for last, until the map is moved by hand. @type {Box | null} */
  #goal = null;
  /** The part that is on the screen, in the shape of the screen. @type {Box | null} */
  #shown = null;
  #glide = 0;
  /** The fingers on the map, or the mouse while its button is down. @type {Map<number, Point>} */
  #held = new Map();
  /** Where the press under way began, on the screen and on the map, for as long as it can still be a tap. @type {{ from: Point, place: Point } | null} */
  #tap = null;
  /** The finger that pulls something over the map. @type {number | null} */
  #pulling = null;
  /** Whether a finger alone on the map pulls something over it, rather than the map itself. */
  pulls = false;

  /**
   * @param {SVGSVGElement} svg
   * @param {Box} whole  all there is to see
   * @param {number} nearest  how many pixels one unit of the map takes at the most
   * @param {{ tapped: (at: Point) => void, moved: () => void, zoomed: (scale: number) => void, pulled: (at: Point | null) => void }} on
   *   tapped: at a place on the map; moved: by hand; zoomed: to so many pixels for one unit of the map;
   *   pulled: to a place on the map, or null once let go
   * @param {AbortSignal} signal  ends it
   */
  constructor(svg, whole, nearest, on, signal) {
    this.svg = svg;
    this.whole = whole;
    this.nearest = nearest;
    this.on = on;
    svg.addEventListener('wheel', event => {
      event.preventDefault();
      const at = { x: event.clientX, y: event.clientY };
      this.#move(at, at, Math.exp(-event.deltaY * (event.ctrlKey ? TOUCHPAD : WHEEL)));
    }, { passive: false, signal });
    svg.addEventListener('pointerdown', event => this.#press(event), { signal });
    svg.addEventListener('pointermove', event => this.#drag(event), { signal });
    svg.addEventListener('pointerup', event => {
      this.#held.delete(event.pointerId);
      this.#letGo();
      const tap = this.#tap;
      this.#tap = null;
      if (tap) on.tapped(tap.place);
    }, { signal });
    svg.addEventListener('pointercancel', event => {
      this.#held.delete(event.pointerId);
      this.#letGo();
      this.#tap = null;
    }, { signal });
    const size = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      const box = this.#goal ?? this.#shown;
      if (!box || width === 0 || height === 0) return; // out of sight, as in a tab not open
      cancelAnimationFrame(this.#glide);
      this.#look(this.#fit(box));
    });
    size.observe(svg);
    signal.addEventListener('abort', () => {
      size.disconnect();
      cancelAnimationFrame(this.#glide);
    });
  }

  /** Ends the pull under way, if there is one. */
  #letGo() {
    if (this.#pulling === null) return;
    this.#pulling = null;
    this.on.pulled(null);
  }

  /** Turns to another map, at once and without gliding there. @param {Box} whole @param {number} nearest @param {Box} box  the part to show of it */
  turnTo(whole, nearest, box) {
    cancelAnimationFrame(this.#glide);
    this.whole = whole;
    this.nearest = nearest;
    this.#goal = box;
    this.#look(this.#fit(box));
  }

  /** Glides to a part of the map. @param {Box} box */
  show(box) {
    this.#goal = box;
    cancelAnimationFrame(this.#glide);
    const [from, to] = [this.#shown, this.#fit(box)];
    if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return this.#look(to);
    const start = performance.now();
    /** @param {number} now */
    const step = now => {
      const part = Math.min(1, Math.max(0, (now - start) / GLIDE));
      const eased = 1 - (1 - part) ** 3;
      this.#look(/** @type {Box} */ (to.map((end, i) => from[i] + (end - from[i]) * eased)));
      if (part < 1) this.#glide = requestAnimationFrame(step);
    };
    this.#glide = requestAnimationFrame(step);
  }

  /** @param {PointerEvent} event */
  #press(event) {
    if (event.button !== 0) return;
    const at = { x: event.clientX, y: event.clientY };
    this.svg.setPointerCapture(event.pointerId);
    // A second finger moves and zooms the map, whatever the first was doing.
    this.#letGo();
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
    if (this.pulls && this.#tap) {
      this.#pulling = event.pointerId;
      this.on.pulled(this.#tap.place);
      this.#tap = null;
    }
    if (this.#pulling !== null) return this.on.pulled(this.#pointAt(after.middle));
    this.#move(before.middle, after.middle, this.#held.size > 1 ? after.spread / before.spread : 1);
  }

  /** The middle of all fingers on the map, and how far they are from it. */
  #hold() {
    const at = [...this.#held.values()];
    const middle = { x: at.reduce((sum, p) => sum + p.x, 0) / at.length, y: at.reduce((sum, p) => sum + p.y, 0) / at.length };
    return { middle, spread: at.reduce((sum, p) => sum + apart(p, middle), 0) / at.length };
  }

  /** Takes what is at one place of the screen to another, and zooms about it. @param {Point} from @param {Point} to @param {number} zoom */
  #move(from, to, zoom) {
    cancelAnimationFrame(this.#glide);
    const { left, top, width, height } = this.svg.getBoundingClientRect();
    const scale = this.#limit(this.#scale * zoom);
    const at = this.#pointAt(from);
    this.#goal = null;
    this.#tap = null;
    this.#look(this.#fit([at.x - (to.x - left) / scale, at.y - (to.y - top) / scale, width / scale, height / scale]));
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

  /** How many pixels one unit of the map takes. */
  get #scale() {
    return this.svg.getBoundingClientRect().width / this.#box[2];
  }

  /** The scale at which a box just fits on the screen. @param {Box} box */
  #scaleFor([, , wide, high]) {
    const { width, height } = this.svg.getBoundingClientRect();
    return Math.min(width / wide, height / high);
  }

  /** No farther off than the whole map, and no nearer than anybody may come. @param {number} scale */
  #limit(scale) {
    return Math.max(this.#scaleFor(this.whole), Math.min(this.nearest, scale));
  }

  /** A box as it can be shown: in the shape of the screen, inside the limits, and on the map. @param {Box} box @returns {Box} */
  #fit(box) {
    const { width, height } = this.svg.getBoundingClientRect();
    const scale = this.#limit(this.#scaleFor(box));
    const [left, top, wide, high] = this.whole;
    const [w, h] = [width / scale, height / scale];
    return [within(box[0] + box[2] / 2, w, left, wide), within(box[1] + box[3] / 2, h, top, high), w, h];
  }

  /** @param {Box} box */
  #look(box) {
    this.#shown = box;
    this.svg.setAttribute('viewBox', box.map(value => value.toFixed(2)).join(' '));
    this.on.zoomed(this.#scale);
  }
}
