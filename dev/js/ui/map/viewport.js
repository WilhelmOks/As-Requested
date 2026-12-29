// The part of a map that is looked at: gliding there, and zooming and moving it by wheel, mouse or fingers.

/** How long the map takes to glide to another part, in milliseconds. */
const GLIDE = 450;
/** How much the wheel zooms for each pixel it reports. */
const WHEEL = 0.002;
/** The same for two fingers on a touchpad, which arrive as a wheel with the ctrl key and in far smaller steps. */
const TOUCHPAD = 0.01;
/** How long the map takes to come most of the way after a turn of the wheel, in milliseconds: one goes by steps, and the map is not to. */
const LAG = 70;
/** How little may be left of that way for the map to be there. */
const THERE = .002;
/** How many pixels a press may stray and still be a tap. */
const TAP = 8;

/** @typedef {[number, number, number, number]} Box  a view box: left, top, width and height, in the measure of the map */
/** @typedef {{ x: number, y: number }} Point */
/** @typedef {{ width: number, height: number }} Screen  how large the map is on the screen, in pixels */

/**
 * What the map says of how it can be looked at. A scale is how many pixels one unit of it takes.
 * @typedef {object} Ground
 * @property {(screen: Screen) => { farthest: number, nearest: number }} scales  how far off and how near one may come
 * @property {(scale: number, screen: Screen) => Box} room  the part of the map the screen has to stay in
 * @property {(place: Point, from: number, to: number, screen: Screen) => { scale: number, place: Point }} go  goes nearer to a place or
 *   farther off; returns the scale that is allowed, and where what lies at the place lies then
 */

/** @param {Point} p @param {Point} q */
const apart = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/** Where a stretch round a middle begins, kept inside all there is, or in the middle of it when it is the longer one. */
const within = (/** @type {number} */ middle, /** @type {number} */ long, /** @type {number} */ start, /** @type {number} */ all) =>
  long >= all ? start + (all - long) / 2 : Math.max(start, Math.min(start + all - long, middle - long / 2));

/** Whether nothing on the page is to move by itself. */
const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class View {
  /** The part asked for last, until the map is moved by hand. @type {Box | null} */
  #goal = null;
  /** The part that is on the screen, in the shape of the screen. @type {Box | null} */
  #shown = null;
  #glide = 0;
  /** Where the wheel takes the map: about which place of the screen, and to which scale. @type {{ at: Point, scale: number } | null} */
  #pulled = null;
  /** @type {Screen | null} */
  #screen = null;
  /** The fingers on the map, or the mouse while its button is down. @type {Map<number, Point>} */
  #held = new Map();
  /** Where the press under way began, on the screen and on the map, for as long as it can still be a tap. @type {{ from: Point, place: Point } | null} */
  #tap = null;

  /**
   * @param {SVGSVGElement} svg
   * @param {Ground} ground
   * @param {{ tapped: (at: Point) => void, moved: () => void, looked: (scale: number, screen: Screen) => void }} on
   *   tapped: at a place on the map; moved: by hand; looked: another part of the map is shown, or as large on the screen as it was not before
   * @param {AbortSignal} signal  ends it
   */
  constructor(svg, ground, on, signal) {
    this.svg = svg;
    this.ground = ground;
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
      if (tap) on.tapped(tap.place);
    }, { signal });
    svg.addEventListener('pointercancel', event => {
      this.#held.delete(event.pointerId);
      this.#tap = null;
    }, { signal });
    const size = new ResizeObserver(() => {
      const { width, height } = svg.getBoundingClientRect();
      if (width === 0 || height === 0) return; // out of sight, as in a tab not open
      this.#screen = { width, height };
      const box = this.#goal ?? this.#shown;
      if (!box) return;
      this.#stop();
      this.#look(this.#fit(box));
    });
    size.observe(svg);
    signal.addEventListener('abort', () => {
      size.disconnect();
      this.#stop();
    });
  }

  /** Turns to a part of the map at once, without gliding there. @param {Box} box */
  turnTo(box) {
    this.#stop();
    this.#goal = box;
    this.#look(this.#fit(box));
  }

  /** Glides to a part of the map. @param {Box} box */
  show(box) {
    this.#stop();
    this.#goal = box;
    const [from, to] = [this.#shown, this.#fit(box)];
    if (!from || isStill()) return this.#look(to);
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

  /** How many pixels one unit of the map takes with a part of it shown. @param {Box} box */
  scaleOf(box) {
    return this.#limit(this.#scaleFor(box));
  }

  /** How many it takes now, or will once the map has glided to where it was told to go. */
  get scale() {
    return this.scaleOf(this.#goal ?? this.#box);
  }

  /** The place in the middle of what is shown. @returns {Point} */
  get middle() {
    const [left, top, width, height] = this.#goal ?? this.#box;
    return { x: left + width / 2, y: top + height / 2 };
  }

  /** Ends all that moves the map by itself. */
  #stop() {
    cancelAnimationFrame(this.#glide);
    this.#pulled = null;
  }

  /** Has the map come nearer or go farther off about a place of the screen, on top of what it is still to do of that. @param {Point} at @param {number} zoom */
  #pull(at, zoom) {
    if (isStill()) return this.#move(at, at, zoom);
    const isUnderWay = this.#pulled !== null;
    this.#pulled = { at, scale: (this.#pulled?.scale ?? this.#scale) * zoom };
    if (isUnderWay) return;
    cancelAnimationFrame(this.#glide);
    let last = performance.now();
    /** @param {number} now */
    const step = now => {
      if (!this.#pulled) return;
      const { at: about, scale } = this.#pulled, left = scale / this.#scale;
      const isThere = Math.abs(Math.log(left)) < THERE, part = isThere ? left : left ** (1 - Math.exp(-Math.max(0, now - last) / LAG));
      const wanted = this.#scale * part;
      last = now;
      this.#move(about, about, part);
      // There it is, or as near or far off as it can go.
      if (isThere || Math.abs(this.#scale / wanted - 1) > THERE / 10) this.#pulled = null;
      else this.#glide = requestAnimationFrame(step);
    };
    this.#glide = requestAnimationFrame(step);
  }

  /** @param {PointerEvent} event */
  #press(event) {
    if (event.button !== 0) return;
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
    this.#stop();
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
    const { left, top } = this.svg.getBoundingClientRect(), { width, height } = this.#size;
    const { scale, place } = this.ground.go(this.#pointAt(from), this.#scale, this.#scale * zoom, this.#size);
    this.#goal = null;
    this.#tap = null;
    this.#look(this.#fit([place.x - (to.x - left) / scale, place.y - (to.y - top) / scale, width / scale, height / scale]));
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

  /** As it was measured last, as measuring takes longer the more there is on the map. @returns {Screen} */
  get #size() {
    return this.#screen ?? this.svg.getBoundingClientRect();
  }

  /** How many pixels one unit of the map takes. */
  get #scale() {
    return this.#size.width / this.#box[2];
  }

  /** The scale at which a box just fits on the screen. @param {Box} box */
  #scaleFor([, , wide, high]) {
    const { width, height } = this.#size;
    return Math.min(width / wide, height / high);
  }

  /** @param {number} scale */
  #limit(scale) {
    const { farthest, nearest } = this.ground.scales(this.#size);
    return Math.max(farthest, Math.min(nearest, scale));
  }

  /** A box as it can be shown: in the shape of the screen, inside the limits, and on the map. @param {Box} box @returns {Box} */
  #fit(box) {
    const { width, height } = this.#size;
    const scale = this.scaleOf(box);
    const [left, top, wide, high] = this.ground.room(scale, this.#size);
    const [w, h] = [width / scale, height / scale];
    return [within(box[0] + box[2] / 2, w, left, wide), within(box[1] + box[3] / 2, h, top, high), w, h];
  }

  /** @param {Box} box */
  #look(box) {
    this.#shown = box;
    this.svg.setAttribute('viewBox', box.map(value => value.toFixed(3)).join(' '));
    this.on.looked(this.#scale, this.#size);
  }
}
