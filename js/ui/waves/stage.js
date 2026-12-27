// Draws the ride: the sea behind, the duck on it, and in front of both what flies and what is said.

import { Camera } from './camera.js';
import { coloursOf, css } from './colours.js';
import { Picture } from './water.js';
import { bonusSoFar, said } from './words.js';

/** @typedef {import('../../game/waves/ride.js').Ride} Ride */
/** @typedef {import('../../game/waves/ride.js').RideEvent} RideEvent */
/** @typedef {import('../daylight.js').Look} Look */
/** @typedef {{ x: number, y: number, vx: number, vy: number, r: number, left: number }} Drop */
/** @typedef {{ text: string, risen: number, age: number, colour: string, size: number }} Word  beside the duck, as high over it as it has risen */

/** The finest and the coarsest the sea is drawn, in pixels to one of the page's: finer costs more than it shows, coarser frays its edges. */
const FINEST = 2, COARSEST = 1.5;
/** How large the duck is, in units of the sea to one of its model, when the view is as wide as `USUAL` pixels to a unit. */
const DUCK = .031, USUAL = 30;
/** How far it shrinks along when the view widens: at one as much as the sea does, below that it stays easier to see. */
const SHRINKS = .62;
/** In its model's units: where its middle is over the point it stands on, how far its belly reaches below that, and how deep it lies in the water. */
const MIDDLE = 30, BELLY = 15, SINKS = 8;
/** How fast it turns to where it is going, in the water and in the air, and how fast it sinks in; each second as a share of what is missing. */
const TURNS = 14, TURNS_FLYING = 7, SETTLES = 16;
/** The pull on a drop of water, how long a word beside the duck stays, and how long the name of the weather, in seconds. */
const FALLS = 16, STAYS = 1.6, NAMED = 2.6;
/** How fast a word rises, in pixels a second, and how far one keeps from the next. */
const RISES = 34, LINE = 36;
/** How much larger than the others the word for a bubble is. */
const FOUND = 1.4;
/** How fast the light follows the weather, each second as a share of what is missing. */
const DARKENS = .7;
const FONT = 'px ui-sans-serif, system-ui, sans-serif';

export class Stage {
  /** @param {{ back: HTMLCanvasElement, card: WebGL2RenderingContext, duck: HTMLElement, front: HTMLCanvasElement, onBack: () => void }} parts  `card` and `onBack` as Picture takes them */
  constructor({ back, card, duck, front, onBack }) {
    this.picture = new Picture(back, card, onBack);
    this.back = back; this.front = front; this.duck = duck;
    const g = front.getContext('2d');
    if (!g) throw new Error('There is no canvas to draw on.');
    this.g = g;
    this.camera = new Camera();
    this.angle = 0; this.sunk = 1; this.gloom = 0; this.time = 0;
    /** @type {Drop[]} */
    this.drops = [];
    /** @type {Word[]} */
    this.words = [];
    /** What the weather is called, and for how long that has been shown. */
    this.named = { text: '', age: NAMED };
  }

  /** @param {number} width @param {number} height @param {number} density  the screen's pixels to one of the page's */
  resize(width, height, density) {
    const fine = Math.min(FINEST, Math.max(COARSEST, density)), sharp = Math.min(FINEST, density);
    this.back.width = Math.round(width * fine); this.back.height = Math.round(height * fine);
    this.front.width = Math.round(width * sharp); this.front.height = Math.round(height * sharp);
    this.g.setTransform(sharp, 0, 0, sharp, 0, 0);
    this.camera.width = width; this.camera.height = height; this.camera.scale = 0;
  }

  /** @param {string} svg  as duck-art.js draws it, framed round the duck */
  wear(svg) {
    this.duck.innerHTML = svg;
    this.worn = /** @type {SVGSVGElement} */ (this.duck.firstElementChild);
    const box = this.box = this.worn.viewBox.baseVal;
    // Cut off below the belly: what sinks below that is under water.
    this.duck.style.width = `${box.width}px`; this.duck.style.height = `${BELLY - box.y}px`;
    this.worn.style.width = `${box.width}px`; this.worn.style.height = `${box.height}px`;
    this.duck.style.transformOrigin = `${-box.x}px ${-box.y - MIDDLE}px`;
  }

  /** @param {RideEvent} event @param {number} more  what a landing raised the price by */
  tell(event, more) {
    const { kind, x, y } = event, { text, colour } = said(event, more);
    if (kind === 'weather') {
      this.named = { text, age: 0 };
      return;
    }
    // Words still standing where the new one begins make room for it.
    const room = Math.max(0, ...this.words.map(word => LINE - word.risen));
    for (const word of this.words) word.risen += room;
    this.words.push({ text, risen: 0, age: 0, colour, size: kind === 'bubble' ? FOUND : 1 });
    if (kind !== 'bubble') this.splash(x, y, event.force, kind === 'flop' ? 38 : 14);
    else for (let i = 0; i < 14; i++) this.drops.push({ x, y, vx: 7 * Math.cos(i * .45), vy: 7 * Math.sin(i * .45), r: .07, left: .5 });
  }

  /** @param {number} x @param {number} y @param {number} force @param {number} count */
  splash(x, y, force, count) {
    for (let i = 0; i < count; i++) {
      const way = Math.PI * (.15 + .7 * Math.random()), fast = (.25 + .55 * Math.random()) * Math.min(22, force + 5);
      this.drops.push({ x, y, vx: fast * Math.cos(way) + 2, vy: fast * Math.sin(way), r: .06 + .14 * Math.random(), left: 1.6 });
    }
  }

  /** @param {Ride} ride @param {number} share  how far the picture falls between the ride's last two steps @param {boolean} held @param {Look} look @param {number} seconds since the last picture */
  show(ride, share, held, look, seconds) {
    const duck = ride.between(share), { camera, g } = this;
    this.time += seconds;
    camera.follow(duck, seconds);
    this.gloom += (ride.weather.gloom - this.gloom) * (1 - Math.exp(-seconds * DARKENS));
    const colours = coloursOf(look, this.gloom);
    this.picture.draw({ camera, sea: ride.sea, colours, gloom: this.gloom, night: look === 'night' ? 1 : 0, time: this.time, duck });
    this.placeDuck(ride, duck, held, seconds);
    g.clearRect(0, 0, camera.width, camera.height);
    this.drawBubbles(ride);
    this.drawDrops(ride, seconds, css(colours.foam, .92));
    this.drawWords(ride, duck, seconds);
  }

  /** @param {Ride} ride @param {ReturnType<Ride['between']>} duck @param {boolean} held @param {number} seconds */
  placeDuck(ride, duck, held, seconds) {
    const { camera, box, worn } = this, flies = ride.flying > .06;
    if (!box || !worn) return;
    this.angle += (Math.atan2(duck.vy, duck.vx) - this.angle) * (1 - Math.exp(-seconds * (flies ? TURNS_FLYING : TURNS)));
    this.sunk += ((flies ? 0 : 1) - this.sunk) * (1 - Math.exp(-seconds * SETTLES));
    const size = DUCK * USUAL * (camera.scale / USUAL) ** SHRINKS, over = (MIDDLE + BELLY) * size;
    const left = camera.left(duck.x) - Math.sin(this.angle) * over, top = camera.top(duck.y) - Math.cos(this.angle) * over;
    this.duck.style.transform = `translate3d(${left + box.x}px, ${top + box.y + MIDDLE}px, 0) rotate(${-this.angle}rad) scale(${size * (held ? 1.05 : 1)}, ${size * (held ? .94 : 1)})`;
    worn.style.transform = `translate3d(0, ${this.sunk * SINKS}px, 0)`;
    if (!flies && Math.random() < ride.speed * seconds * 1.6) {
      this.drops.push({ x: duck.x - 1, y: duck.y + .1, vx: duck.vx * .35, vy: duck.vy * .35 + 2 + Math.random() * ride.speed * .22, r: .05 + .1 * Math.random(), left: 1 });
    }
  }

  /** @param {Ride} ride */
  drawBubbles(ride) {
    const { camera, time, g } = this;
    for (const { x, y, golden } of ride.bubbles) {
      const left = camera.left(x), top = camera.top(y + .25 * Math.sin(time * 1.7 + x)), r = camera.scale * (golden ? 1.5 : 1.2);
      if (left < -r || left > camera.width + r || top < -r) continue;
      const film = g.createRadialGradient(left - r * .3, top - r * .35, r * .1, left, top, r);
      film.addColorStop(0, golden ? 'rgba(255,246,200,.75)' : 'rgba(255,255,255,.55)');
      film.addColorStop(.7, golden ? 'rgba(255,205,70,.5)' : 'rgba(190,235,255,.22)');
      film.addColorStop(1, golden ? 'rgba(255,180,30,.85)' : 'rgba(255,190,240,.6)');
      g.fillStyle = film; g.beginPath(); g.arc(left, top, r, 0, 7); g.fill();
      g.strokeStyle = golden ? '#FFE9A8' : 'rgba(255,255,255,.9)'; g.lineWidth = Math.max(1, r * .08); g.stroke();
      g.fillStyle = golden ? '#7A4B00' : 'rgba(20,50,90,.8)'; g.font = `800 ${r * 1.15}${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('?', left, top + r * .06);
      g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(left - r * .42, top - r * .5, r * .24, r * .13, -.7, 0, 7); g.fill();
    }
  }

  /** @param {Ride} ride @param {number} seconds @param {string} colour */
  drawDrops(ride, seconds, colour) {
    const { camera, g } = this;
    g.fillStyle = colour; g.beginPath();
    this.drops = this.drops.filter(drop => {
      drop.vy -= FALLS * seconds; drop.x += drop.vx * seconds; drop.y += drop.vy * seconds; drop.left -= seconds;
      const left = camera.left(drop.x), top = camera.top(drop.y), r = drop.r * camera.scale;
      g.moveTo(left + r, top); g.arc(left, top, r, 0, 7);
      return drop.left > 0 && drop.y > ride.sea.height(drop.x) - .3;
    });
    g.fill();
  }

  /** @param {Ride} ride @param {{ x: number, y: number }} duck @param {number} seconds */
  drawWords(ride, duck, seconds) {
    const { camera, named, g } = this, large = Math.max(15, Math.min(24, camera.width * .026));
    const beside = camera.left(duck.x) + large * 2.6, above = Math.max(large * 4, camera.top(duck.y) - large * 2);
    g.textBaseline = 'middle'; g.lineJoin = 'round'; g.textAlign = 'left';
    // What the flight is worth so far, until the landing decides on it.
    if (ride.bonus > 0) {
      g.font = `800 ${large * 1.15}${FONT}`;
      written(g, bonusSoFar(ride.bonus), beside, above, large, '#FFFFFF', .92);
    }
    this.words = this.words.filter(word => {
      let size = large * word.size;
      g.font = `800 ${size}${FONT}`;
      // Smaller where the stage is too narrow for it.
      const wide = g.measureText(word.text).width, fits = Math.min(1, (camera.width - 16) / wide);
      if (fits < 1) { size *= fits; g.font = `800 ${size}${FONT}`; }
      word.age += seconds; word.risen += RISES * seconds;
      const left = Math.max(8, Math.min(camera.width - wide * fits - 8, beside));
      written(g, word.text, left, above - large * 1.7 - word.risen, size, word.colour, Math.min(1, (STAYS - word.age) * 3));
      return word.age < STAYS;
    });
    if (named.age < NAMED) {
      named.age += seconds;
      g.textAlign = 'center'; g.font = `800 ${large * 1.5}${FONT}`;
      written(g, named.text, camera.width / 2, camera.height - large * 1.6, large * 1.5, '#FFFFFF', Math.min(1, named.age * 4, (NAMED - named.age) * 2));
    }
    g.globalAlpha = 1;
  }
}

/** @param {CanvasRenderingContext2D} g @param {string} text @param {number} left @param {number} top @param {number} large @param {string} colour @param {number} seen */
function written(g, text, left, top, large, colour, seen) {
  g.globalAlpha = Math.max(0, seen);
  g.strokeStyle = 'rgba(10,30,60,.75)'; g.lineWidth = large * .26; g.strokeText(text, left, top);
  g.fillStyle = colour; g.fillText(text, left, top);
}
