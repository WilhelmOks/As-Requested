// How the duck rides the sea, and what buyers pay for it. Nothing here draws or asks for the time.

import { GOLDEN, bubbleOver } from './bubbles.js';
import { Sea } from './sea.js';

/** @typedef {import('../map/chance.js').Chance} Chance */
/** @typedef {import('./bubbles.js').Bubble} Bubble */
/** @typedef {'perfect' | 'clean' | 'rough' | 'flop' | 'bubble' | 'weather'} Kind */
/**
 * @typedef {object} Event  something that happened, and where
 * @property {Kind} kind
 * @property {number} x @property {number} y
 * @property {number} [force]  how hard the duck hit the water
 * @property {number} [more]  what it added to what buyers pay, or a bubble to the bonus
 * @property {string} [name]  of what was in a bubble, or of the weather
 */

/** One step of the reckoning, in seconds. */
export const STEP = 1 / 120;

/** How strongly the duck is pulled down by itself, and while the player holds. */
const LIGHT = 9, HEAVY = 34;
/** What the air and the water take off its speed each second, as a share of it; both grow with the speed itself. */
const AIR = .0012, WATER = .0032;
/** The current that carries a duck nobody steers, and how fast it brings it up to that. */
const DRIFT = 6, CURRENT = 6;
/** The fastest it can go; beyond this no one could see what comes. */
const FASTEST = 46;

/** How long it has to have been in the air for coming down to count as a landing, in seconds. */
const FLIGHT = .35;
/** How much of its speed the water may take at a landing that is perfect, or clean; from `FLOP` on it is a belly flop. */
const PERFECT = .16, CLEAN = .34, FLOP = .62;
/** How hard it has to hit the water for that; a little hop hurts no one. */
const HARD = 12;
/** What a clean landing after a second in the air adds to what buyers pay, and how much faster than the flight that grows: one long flight pays more than two short ones. */
const PAYS = .12, BOLD = 2;
/** How much more a perfect one adds, and what is left after a fault: of the bonus, and after a belly flop also of what they already paid on top. */
const PERFECT_PAYS = 2, LEFT = .5;
/** The most that buyers pay, as a multiple of the usual price. */
export const MOST = 10;
/** How long it takes until half of what they pay on top is gone again, in seconds. */
const FADES = 11;

/** How near the duck has to come to a bubble to burst it. */
const TOUCH = 2.8;

export class Ride {
  /** @param {Chance} chance */
  constructor(chance) {
    this.sea = new Sea(chance);
    /** @type {Bubble[]} */
    this.bubbles = [];
    this.sea.onCrest = crest => {
      const bubble = bubbleOver(crest, chance);
      if (bubble) this.bubbles.push(bubble);
    };
    this.x = 4; this.y = 0;
    /** Where it was a step ago. */
    this.was = { x: 0, y: 0 };
    this.vx = DRIFT; this.vy = 0;
    /** Seconds since it left the water, zero while it swims. */
    this.flying = 0;
    /** What the bubbles of this flight added to its bonus. */
    this.found = 0;
    /** What buyers pay, as a multiple of the usual price. */
    this.price = 1;
    this.time = 0;
    /** What the ride has brought on top so far, in seconds of the usual takings. */
    this.earned = 0;
    this.sea.reach(this.x, this.x);
    this.y = this.sea.height(this.x);
    this.was = { x: this.x, y: this.y };
    this.weather = this.sea.weatherAt(this.x);
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  /** The bonus so far, which a clean landing would add to the price. */
  get bonus() {
    return this.found + (this.flying > FLIGHT ? PAYS * this.flying ** BOLD : 0);
  }

  /**
   * Where the duck is between its last two steps. Pictures seldom fall on a step, and showing the
   * nearest one instead makes the duck jerk.
   * @param {number} share  how much of the way from the one to the other
   */
  between(share) {
    const { was } = this;
    return { x: was.x + (this.x - was.x) * share, y: was.y + (this.y - was.y) * share, vx: this.vx, vy: this.vy, speed: this.speed };
  }

  /** @param {boolean} held  whether the player makes the duck heavy @returns {Event[]} what happened meanwhile */
  step(held) {
    /** @type {Event[]} */
    const events = [];
    this.sea.reach(this.x, this.x);
    this.was = { x: this.x, y: this.y };
    const swims = this.flying === 0;
    this.vy -= (held ? HEAVY : LIGHT) * STEP;
    const slowed = Math.max(0, 1 - (swims ? WATER : AIR) * this.speed * STEP);
    this.vx *= slowed; this.vy *= slowed;
    this.x += this.vx * STEP; this.y += this.vy * STEP;
    const water = this.sea.height(this.x);
    if (this.y <= water) events.push(...this.meet(water));
    else this.flying += STEP;

    this.price = 1 + (this.price - 1) * .5 ** (STEP / FADES);
    this.earned += (this.price - 1) * STEP;
    this.time += STEP;
    this.burst(events);
    const weather = this.sea.weatherAt(this.x);
    if (weather !== this.weather) events.push({ kind: 'weather', name: weather.name, x: this.x, y: this.y });
    this.weather = weather;
    return events;
  }

  /** The duck meets the water: what speed goes into it is lost, and the rest carries on along it. @param {number} water */
  meet(water) {
    const slope = this.sea.slope(this.x), long = Math.hypot(1, slope);
    const along = (this.vx + this.vy * slope) / long, into = Math.max(0, (this.vx * slope - this.vy) / long);
    const lost = into / Math.max(1, this.speed), { bonus } = this;
    let kept = Math.min(FASTEST, along);
    if (kept < DRIFT) kept = Math.min(DRIFT, Math.max(DRIFT / 2, kept) + CURRENT * STEP);
    this.vx = kept / long; this.vy = kept * slope / long;
    this.y = water; this.flying = 0; this.found = 0;
    return bonus > 0 ? this.judge(lost, bonus, into) : [];
  }

  /** @param {number} lost  share of the speed the water took @param {number} bonus @param {number} force @returns {Event[]} */
  judge(lost, bonus, force) {
    const at = { x: this.x, y: this.y, force };
    if (lost >= FLOP && force >= HARD) {
      this.price = 1 + (this.price - 1) * LEFT;
      this.raise(bonus * LEFT);
      return [{ kind: 'flop', ...at }];
    }
    if (lost >= CLEAN) return [{ kind: 'rough', more: this.raise(bonus * LEFT), ...at }];
    const perfect = lost < PERFECT;
    return [{ kind: perfect ? 'perfect' : 'clean', more: this.raise(bonus * (perfect ? PERFECT_PAYS : 1)), ...at }];
  }

  /** @param {number} by @returns {number} what it came to */
  raise(by) {
    const was = this.price;
    this.price = Math.min(MOST, was + by);
    return this.price - was;
  }

  /** @param {Event[]} events */
  burst(events) {
    this.bubbles = this.bubbles.filter(({ x, y, golden, prize }) => {
      if (Math.hypot(x - this.x, y - this.y - 1) > TOUCH) return x > this.x - 40;
      const more = prize.bonus * (golden ? GOLDEN : 1);
      this.found += more;
      events.push({ kind: 'bubble', name: prize.name, more, x, y });
      return false;
    });
  }
}
