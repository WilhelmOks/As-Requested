// How the duck of the wave test rides the sea, and what each flight is worth. What buyers make of it is
// in surcharge.js; nothing here draws or asks for the time.

import { tuning } from '../../data/tuning.js';
import { GOLDEN } from '../../data/waves.js';
import { bubbleOver } from './bubbles.js';
import { Sea } from './sea.js';

/** @typedef {import('../chance.js').Chance} Chance */
/** @typedef {import('./bubbles.js').Bubble} Bubble */
/** @typedef {import('./surcharge.js').Landing} Landing */
/** @typedef {import('../../lang.js').Localized} Localized */
/** @typedef {{ x: number, y: number }} Place */
/** @typedef {Place & { kind: Landing, bonus: number, force: number }} Landed  the duck came down: with what bonus, and how hard it hit the water */
/** @typedef {Place & { kind: 'bubble', name: Localized, bonus: number }} Burst  a bubble burst: what was in it, and what that adds to the bonus */
/** @typedef {Place & { kind: 'weather', name: Localized }} Changed  the waves are of another kind from here on */
/** @typedef {Landed | Burst | Changed} RideEvent */

/** One step of the reckoning, in seconds. */
export const STEP = 1 / 120;

/** How strongly the duck is pulled down by itself, and while the player holds. */
export const LIGHT = 9, HEAVY = 34;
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
    this.sea.reach(this.x, this.x);
    this.y = this.sea.height(this.x);
    this.was = { x: this.x, y: this.y };
    this.weather = this.sea.weatherAt(this.x);
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  /** The bonus of the flight so far, which a clean landing would add to the price. */
  get bonus() {
    const { flightPays, flightGrows } = tuning.waves;
    return this.found + (this.flying > FLIGHT ? flightPays * this.flying ** flightGrows : 0);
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

  /** @param {boolean} held  whether the player makes the duck heavy @returns {RideEvent[]} what happened meanwhile */
  step(held) {
    /** @type {RideEvent[]} */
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

    this.burst(events);
    const weather = this.sea.weatherAt(this.x);
    if (weather !== this.weather) events.push({ kind: 'weather', name: weather.name, x: this.x, y: this.y });
    this.weather = weather;
    return events;
  }

  /** The duck meets the water: what speed goes into it is lost, and the rest carries on along it. @param {number} water @returns {Landed[]} */
  meet(water) {
    const slope = this.sea.slope(this.x), long = Math.hypot(1, slope);
    const along = (this.vx + this.vy * slope) / long, into = Math.max(0, (this.vx * slope - this.vy) / long);
    const lost = into / Math.max(1, this.speed), { bonus } = this;
    let kept = Math.min(FASTEST, along);
    if (kept < DRIFT) kept = Math.min(DRIFT, Math.max(DRIFT / 2, kept) + CURRENT * STEP);
    this.vx = kept / long; this.vy = kept * slope / long;
    this.y = water; this.flying = 0; this.found = 0;
    return bonus > 0 ? [{ kind: judged(lost, into), bonus, force: into, x: this.x, y: this.y }] : [];
  }

  /** @param {RideEvent[]} events */
  burst(events) {
    this.bubbles = this.bubbles.filter(({ x, y, golden, prize }) => {
      if (Math.hypot(x - this.x, y - this.y - 1) > TOUCH) return x > this.x - 40;
      const bonus = prize.bonus * (golden ? GOLDEN : 1);
      this.found += bonus;
      events.push({ kind: 'bubble', name: prize.name, bonus, x, y });
      return false;
    });
  }
}

/** @param {number} lost  share of its speed the water took @param {number} force @returns {Landing} */
function judged(lost, force) {
  if (lost >= FLOP && force >= HARD) return 'flop';
  return lost >= CLEAN ? 'rough' : lost >= PERFECT ? 'clean' : 'perfect';
}
