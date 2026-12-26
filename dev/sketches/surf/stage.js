// Draws the ride: the sea on two canvases with the duck between them, so that it lies in the water.

import { Camera } from './camera.js';
import { coloursOf, css } from './colours.js';
import { drawSky } from './sky.js';
import { CUT, drawCut, drawSparks, drawSurface } from './water.js';

/** @typedef {import('./ride.js').Ride} Ride */
/** @typedef {import('./ride.js').Event} Event */
/** @typedef {import('../map/daylight.js').Look} Look */
/** @typedef {{ x: number, y: number, vx: number, vy: number, r: number, left: number }} Drop */
/** @typedef {{ text: string, rises: number, age: number, colour: string }} Word  beside the duck, as high over it as it has risen */

/** The finest a canvas is drawn, in pixels to one of the page's: finer costs more than it shows. */
const FINEST = 2;
/** How large the duck is, in units of the sea to one of its model. */
const DUCK = .031;
/** Where its middle is over the point it stands on, and how deep it lies in the water, in its model's units. */
const MIDDLE = 30, SINKS = 7;
/** How fast it turns to where it is going, each second as a share of what is missing. */
const TURNS = 13;
/** The pull on a drop of water, how long a word beside the duck stays, and how long the name of the weather, in seconds. */
const FALLS = 16, STAYS = 1.5, NAMED = 2.6;
/** How fast the light follows the weather, each second as a share of what is missing. */
const DARKENS = .7;

/** What is said, by what happened. */
const words = { perfect: '#FFE27A', clean: '#FFFFFF', flop: '#FFB4A6', bubble: '#B9FFD9' };

export class Stage {
  /** @param {{ back: HTMLCanvasElement, duck: HTMLElement, front: HTMLCanvasElement }} parts */
  constructor({ back, duck, front }) {
    this.canvases = [back, front];
    this.duck = duck;
    this.camera = new Camera();
    this.angle = 0; this.gloom = 0; this.time = 0;
    /** @type {Drop[]} */
    this.drops = [];
    /** @type {Word[]} */
    this.words = [];
    /** What the weather is called, and for how long that has been shown. */
    this.named = { text: '', age: NAMED };
  }

  /** @param {number} width @param {number} height @param {number} density  the screen's pixels to one of the page's */
  resize(width, height, density) {
    const fine = Math.min(FINEST, density);
    for (const canvas of this.canvases) {
      canvas.width = Math.round(width * fine); canvas.height = Math.round(height * fine);
      canvas.getContext('2d')?.setTransform(fine, 0, 0, fine, 0, 0);
    }
    this.camera.width = width; this.camera.height = height; this.camera.scale = 0;
  }

  /** @param {string} svg  as ui/duck-art.js draws it, framed round the duck */
  wear(svg) {
    this.duck.innerHTML = svg;
    this.box = /** @type {SVGSVGElement} */ (this.duck.firstElementChild).viewBox.baseVal;
  }

  /** @param {Event[]} events */
  tell(events) {
    for (const { kind, text, x, y, force } of events) {
      if (kind === 'weather') this.named = { text, age: 0 };
      // A second word at once starts below the first.
      else this.words.push({ text, rises: this.words.some(word => word.age < .3) ? -26 : 0, age: 0, colour: words[kind] });
      if (force > 0) this.splash(x, y, force, kind === 'flop' ? 34 : 14);
      if (kind === 'bubble') for (let i = 0; i < 14; i++) this.drops.push({ x, y, vx: 7 * Math.cos(i * .45), vy: 7 * Math.sin(i * .45), r: .07, left: .5 });
    }
  }

  /** @param {number} x @param {number} y @param {number} force @param {number} count */
  splash(x, y, force, count) {
    for (let i = 0; i < count; i++) {
      const way = Math.PI * (.15 + .7 * Math.random()), fast = (.25 + .55 * Math.random()) * Math.min(22, force + 5);
      this.drops.push({ x, y, vx: fast * Math.cos(way) + 2, vy: fast * Math.sin(way), r: .06 + .14 * Math.random(), left: 1.6 });
    }
  }

  /** @param {Ride} ride @param {boolean} held @param {Look} look @param {number} seconds since the last picture */
  show(ride, held, look, seconds) {
    this.time += seconds;
    this.camera.follow(ride, seconds);
    this.gloom += (ride.weather.gloom - this.gloom) * (1 - Math.exp(-seconds * DARKENS));
    const { camera, gloom, time } = this, colours = coloursOf(look, gloom), [back, front] = this.canvases.map(canvas => /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d')));
    drawSky(back, camera, colours, look, gloom, time);
    drawSurface(back, camera, ride.sea, colours, gloom, time);
    drawSparks(back, camera, colours, gloom, time);
    this.drawBubbles(back, ride);
    this.drawShadow(back, ride);
    this.placeDuck(ride, held, seconds);
    front.clearRect(0, 0, camera.width, camera.height);
    drawCut(front, camera, ride.sea, colours, gloom, time);
    this.drawDrops(front, ride, seconds, css(colours.foam, .9));
    this.drawWords(front, ride, seconds);
  }

  /** On the water below a flying duck, so that it can be seen where it is. @param {CanvasRenderingContext2D} g @param {Ride} ride */
  drawShadow(g, ride) {
    const { camera } = this, water = ride.sea.height(ride.x), over = ride.y - water;
    if (over < .3) return;
    const wide = camera.scale * (1.15 + Math.min(1.2, over * .05));
    g.save();
    g.translate(camera.left(ride.x), camera.top(water)); g.rotate(-Math.atan(ride.sea.slope(ride.x)));
    g.fillStyle = `rgba(0,20,50,${.42 / (1 + over * .06)})`; g.beginPath(); g.ellipse(0, 0, wide, wide * .24, 0, 0, 7); g.fill();
    g.restore();
  }

  /** @param {Ride} ride @param {boolean} held @param {number} seconds */
  placeDuck(ride, held, seconds) {
    const { camera, box } = this;
    if (!box) return;
    const heading = Math.atan2(ride.vy, ride.vx), turn = 1 - Math.exp(-seconds * TURNS * (ride.flying > 0 ? .5 : 1));
    this.angle += (heading - this.angle) * turn;
    const size = DUCK * camera.scale, over = (MIDDLE - (ride.flying > 0 ? 0 : SINKS)) * size;
    const left = camera.left(ride.x) - Math.sin(this.angle) * over, top = camera.top(ride.y) - Math.cos(this.angle) * over;
    const { style } = this.duck;
    style.width = `${box.width}px`; style.height = `${box.height}px`;
    style.transformOrigin = `${-box.x}px ${-box.y - MIDDLE}px`;
    style.transform = `translate(${left + box.x}px, ${top + box.y + MIDDLE}px) rotate(${-this.angle}rad) scale(${size * (held ? 1.05 : 1)}, ${size * (held ? .94 : 1)})`;
    if (ride.flying === 0 && Math.random() < ride.speed * seconds * 1.6) {
      this.drops.push({ x: ride.x - 1, y: ride.y + .1, vx: ride.vx * .35, vy: ride.vy * .35 + 2 + Math.random() * ride.speed * .22, r: .05 + .1 * Math.random(), left: 1 });
    }
  }

  /** @param {CanvasRenderingContext2D} g @param {Ride} ride */
  drawBubbles(g, ride) {
    const { camera, time } = this;
    for (const { x, y, golden } of ride.bubbles) {
      const left = camera.left(x), top = camera.top(y + .25 * Math.sin(time * 1.7 + x)), r = camera.scale * (golden ? 1.25 : 1);
      if (left < -r || left > camera.width + r || top < -r) continue;
      const film = g.createRadialGradient(left - r * .3, top - r * .35, r * .1, left, top, r);
      film.addColorStop(0, golden ? 'rgba(255,246,200,.75)' : 'rgba(255,255,255,.55)');
      film.addColorStop(.7, golden ? 'rgba(255,205,70,.5)' : 'rgba(190,235,255,.22)');
      film.addColorStop(1, golden ? 'rgba(255,180,30,.85)' : 'rgba(255,190,240,.6)');
      g.fillStyle = film; g.beginPath(); g.arc(left, top, r, 0, 7); g.fill();
      g.strokeStyle = golden ? '#FFE9A8' : 'rgba(255,255,255,.9)'; g.lineWidth = Math.max(1, r * .08); g.stroke();
      g.fillStyle = golden ? '#7A4B00' : 'rgba(20,50,90,.8)'; g.font = `800 ${r * 1.15}px ui-sans-serif, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('?', left, top + r * .06);
      g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(left - r * .42, top - r * .5, r * .24, r * .13, -.7, 0, 7); g.fill();
    }
  }

  /** @param {CanvasRenderingContext2D} g @param {Ride} ride @param {number} seconds @param {string} colour */
  drawDrops(g, ride, seconds, colour) {
    const { camera } = this;
    g.fillStyle = colour; g.beginPath();
    this.drops = this.drops.filter(drop => {
      drop.vy -= FALLS * seconds; drop.x += drop.vx * seconds; drop.y += drop.vy * seconds; drop.left -= seconds;
      const left = camera.left(drop.x, CUT), top = camera.top(drop.y, CUT), r = drop.r * camera.scale;
      g.moveTo(left + r, top); g.arc(left, top, r, 0, 7);
      return drop.left > 0 && drop.y > ride.sea.height(drop.x) - .3;
    });
    g.fill();
  }

  /** @param {CanvasRenderingContext2D} g @param {Ride} ride @param {number} seconds */
  drawWords(g, ride, seconds) {
    const { camera, named } = this, large = Math.max(15, Math.min(24, camera.width * .026));
    g.textBaseline = 'middle'; g.lineJoin = 'round'; g.textAlign = 'left';
    g.font = `800 ${large}px ui-sans-serif, system-ui, sans-serif`;
    this.words = this.words.filter(word => {
      word.age += seconds;
      const left = Math.min(camera.width - g.measureText(word.text).width - 8, camera.left(ride.x + 2.6));
      written(g, word.text, left, Math.max(large * 4, camera.top(ride.y + 1.4)) - word.rises - word.age * 34, large, word.colour, Math.min(1, (STAYS - word.age) * 3));
      return word.age < STAYS;
    });
    if (named.age < NAMED) {
      named.age += seconds;
      g.textAlign = 'center'; g.font = `800 ${large * 1.5}px ui-sans-serif, system-ui, sans-serif`;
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
