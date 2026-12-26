// Where on the stage a point of the sea is seen. The duck's lane has depth zero; deeper is further
// away, up to the horizon.

/** Where the water at rest lies in the duck's lane, and where the duck keeps, as shares of the stage. */
const WATER_AT = .76, DUCK_AT = .27;
/** How high over the water at rest the eye is. Waves above this stand against the sky. */
const EYE = 6.5;
/** How soon things shrink with their depth; a smaller one draws the horizon nearer. */
const DEPTH = 15;
/** The least of the sea that is seen from side to side, how much more for the duck's speed, and the least from the water up. */
const WIDE = 20, AHEAD = .4, TALL = 12;
/** Room over a duck in the air, and how far ahead of its climb the view is, in seconds. */
const OVER = 5, CLIMBS = .45;
/** How fast the view widens and narrows again, each second as a share of what is missing. */
const WIDENS = 6, NARROWS = 1.1;

export class Camera {
  constructor() {
    this.width = 1; this.height = 1;
    /** Pixels to a unit in the duck's lane. */
    this.scale = 0;
    /** The place in the lane that is seen at the vanishing point. */
    this.x = 0;
  }

  /** @param {import('./ride.js').Ride} ride @param {number} seconds since the last picture */
  follow(ride, seconds) {
    const wanted = Math.min(this.width / (WIDE + AHEAD * ride.speed), this.height * WATER_AT / Math.max(TALL, ride.y + OVER + CLIMBS * Math.max(0, ride.vy)));
    const share = 1 - Math.exp(-seconds * (wanted < this.scale ? WIDENS : NARROWS));
    this.scale = this.scale ? this.scale + (wanted - this.scale) * share : wanted;
    this.x = ride.x + this.width * (.5 - DUCK_AT) / this.scale;
  }

  /** How large things look at a depth, against the duck's lane. @param {number} z */
  size(z) {
    return DEPTH / (DEPTH + z);
  }

  get horizon() {
    return this.height * WATER_AT - EYE * this.scale;
  }

  /** @param {number} x @param {number} [z] */
  left(x, z = 0) {
    return this.width / 2 + (x - this.x) * this.scale * this.size(z);
  }

  /** @param {number} h @param {number} [z] */
  top(h, z = 0) {
    return this.horizon + (EYE - h) * this.scale * this.size(z);
  }

  /** The place that is seen at a distance from the left of the stage. @param {number} left @param {number} [z] */
  at(left, z = 0) {
    return this.x + (left - this.width / 2) / (this.scale * this.size(z));
  }
}
