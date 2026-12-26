// Where on the stage a point of the sea is seen. One camera looks at the duck's lane from a distance
// and from above; drawing back widens the view. What is far away hardly notices that, just as a
// real mountain does not when one takes a few steps back.

/** Where the water at rest is seen in the duck's lane, where the horizon is, and where the duck keeps, as shares of the stage. */
const WATER_AT = .77, HORIZON_AT = .4, DUCK_AT = .27;
/** How far off a thing as tall as the stage would fill it, in heights of the stage: more is a longer lens. */
const LENS = .95;
/** The least of the sea that is seen from side to side, how much more for the duck's speed, and the least from the water up. */
const WIDE = 20, AHEAD = .4, TALL = 12;
/** Room over a duck in the air, and how far ahead of its climb the view is, in seconds. */
const OVER = 5, CLIMBS = .45;
/** How fast the view widens and narrows again, each second as a share of what is missing. */
const WIDENS = 5, NARROWS = 1.1;

export class Camera {
  constructor() {
    this.width = 1; this.height = 1;
    /** Pixels to a unit in the duck's lane. */
    this.scale = 0;
    /** The place in the lane the camera stands before. */
    this.x = 0;
  }

  /** @param {{ x: number, y: number, speed: number, vy: number }} duck @param {number} seconds since the last picture */
  follow(duck, seconds) {
    const wanted = Math.min(this.width / (WIDE + AHEAD * duck.speed), this.height * WATER_AT / Math.max(TALL, duck.y + OVER + CLIMBS * Math.max(0, duck.vy)));
    const share = 1 - Math.exp(-seconds * (wanted < this.scale ? WIDENS : NARROWS));
    this.scale = this.scale ? this.scale + (wanted - this.scale) * share : wanted;
    this.x = duck.x + this.width * (.5 - DUCK_AT) / this.scale;
  }

  /** The length of the lens, in pixels. */
  get focal() { return this.height * LENS; }
  /** How far before the lane the camera stands, and how high over the water at rest. */
  get distance() { return this.focal / this.scale; }
  get eye() { return this.height * (WATER_AT - HORIZON_AT) / this.scale; }
  get horizon() { return this.height * HORIZON_AT; }

  /** Where a place in the lane is seen, from the left of the stage. @param {number} x */
  left(x) {
    return this.width / 2 + (x - this.x) * this.scale;
  }

  /** @param {number} h */
  top(h) {
    return this.height * WATER_AT - h * this.scale;
  }
}
