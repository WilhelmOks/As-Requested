// The sky over the sea: sun or moon, clouds, stars and far islands.

import { css, mix } from './colours.js';
import { chanceOf } from '../map/chance.js';

/** @typedef {import('./camera.js').Camera} Camera */
/** @typedef {import('./colours.js').Colours} Colours */
/** @typedef {import('../map/daylight.js').Look} Look */

/** Where the sun or moon stands, as shares of the stage's width and of the sky's height. */
export const LAMP = [.72, .34];
/** How far clouds and islands move for each unit the duck does, in shares of what the water beside it does. */
const CLOUDS_MOVE = .1, ISLES_MOVE = .025;

const chance = chanceOf('sky');
const stars = Array.from({ length: 130 }, () => ({ x: chance(), y: chance() ** 1.3, r: .5 + chance() ** 3 * 1.4, phase: chance() * 7 }));
const clouds = Array.from({ length: 5 }, (_, i) => {
  const puffs = 5 + Math.floor(chance() * 3);
  return {
    x: i / 5 + chance() * .1, y: .16 + chance() * .42, size: .55 + chance() * .6,
    puffs: Array.from({ length: puffs }, (_, k) => {
      const out = (k + .5) / puffs * 2 - 1;
      return { x: out, r: .2 + .24 * (1 - out * out) + chance() * .09 };
    }),
  };
});
const isles = Array.from({ length: 4 }, (_, i) => ({ x: i / 4 + chance() * .12, wide: .07 + chance() * .09, humps: Array.from({ length: 3 }, () => ({ at: chance(), high: .3 + chance() * .7 })) }));

/** @param {CanvasRenderingContext2D} g @param {Camera} camera @param {Colours} colours @param {Look} look @param {number} gloom @param {number} time */
export function drawSky(g, camera, colours, look, gloom, time) {
  const { width: w, horizon } = camera, tall = Math.max(horizon, 1);
  const air = g.createLinearGradient(0, 0, 0, horizon);
  air.addColorStop(0, css(colours.top)); air.addColorStop(.62, css(mix(colours.top, colours.low, .62))); air.addColorStop(1, css(colours.low));
  g.fillStyle = air; g.fillRect(0, 0, w, camera.height);
  if (look === 'night') drawStars(g, w, tall, gloom, time);
  drawLamp(g, w * LAMP[0], tall * LAMP[1], Math.min(w, camera.height) * .055, colours, look, gloom);
  const moved = camera.x * camera.scale;
  for (const cloud of clouds) drawCloud(g, cloud, wrapped(cloud.x * w * 1.6 - moved * CLOUDS_MOVE, -.3 * w, w * 1.6), tall * cloud.y, Math.min(w, 1000) * .085 * cloud.size, colours, gloom);
  for (const isle of isles) drawIsle(g, isle, wrapped(isle.x * w * 1.5 - moved * ISLES_MOVE, -.25 * w, w * 1.5), horizon, w, colours);
}

/** @param {number} x @param {number} from @param {number} long */
const wrapped = (x, from, long) => ((x - from) % long + long) % long + from;

/** @param {CanvasRenderingContext2D} g @param {number} w @param {number} tall @param {number} gloom @param {number} time */
function drawStars(g, w, tall, gloom, time) {
  g.fillStyle = '#FFFFFF';
  for (const { x, y, r, phase } of stars) {
    g.globalAlpha = (1 - gloom * .9) * (1 - y) * (.55 + .45 * Math.sin(time * 1.4 + phase));
    g.beginPath(); g.arc(x * w, y * tall, r, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}

/** @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} r @param {Colours} colours @param {Look} look @param {number} gloom */
function drawLamp(g, x, y, r, colours, look, gloom) {
  const seen = 1 - gloom * .75, reach = r * (look === 'day' ? 7 : 4.5);
  const halo = g.createRadialGradient(x, y, r * .6, x, y, reach);
  halo.addColorStop(0, css(colours.light, .75 * seen)); halo.addColorStop(.3, css(colours.light, .22 * seen)); halo.addColorStop(1, css(colours.light, 0));
  g.fillStyle = halo; g.fillRect(x - reach, y - reach, reach * 2, reach * 2);
  g.globalAlpha = seen;
  const face = g.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r);
  face.addColorStop(0, '#FFFFFF'); face.addColorStop(1, look === 'day' ? '#FFE79A' : '#D5DDF5');
  g.fillStyle = face; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  if (look === 'night') {
    g.fillStyle = 'rgba(150,164,205,.35)';
    for (const [dx, dy, s] of [[.3, -.2, .22], [-.25, .3, .28], [.35, .42, .14], [-.4, -.25, .13]]) { g.beginPath(); g.arc(x + dx * r, y + dy * r, s * r, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1;
}

/** Round puffs on a flat foot. @param {CanvasRenderingContext2D} g @param {typeof clouds[number]} cloud @param {number} x @param {number} foot @param {number} size @param {Colours} colours @param {number} gloom */
function drawCloud(g, cloud, x, foot, size, colours, gloom) {
  const shade = g.createLinearGradient(0, foot - size * .75, 0, foot);
  shade.addColorStop(0, css(colours.cloud, .95)); shade.addColorStop(1, css(mix(colours.cloud, colours.top, .3 + .2 * gloom), .8));
  g.fillStyle = shade;
  g.beginPath();
  for (const puff of cloud.puffs) {
    const at = x + puff.x * size, r = puff.r * size;
    // Each stands on the foot: the lower part of the circle is left out.
    g.moveTo(at + r, foot); g.arc(at, foot - r * .55, r, .58, Math.PI - .58, true); g.lineTo(at - r * .84, foot); g.lineTo(at + r * .84, foot);
  }
  g.fill();
}

/** @param {CanvasRenderingContext2D} g @param {typeof isles[number]} isle @param {number} x @param {number} horizon @param {number} w @param {Colours} colours */
function drawIsle(g, isle, x, horizon, w, colours) {
  const wide = isle.wide * w, high = wide * .22;
  g.fillStyle = css(mix(colours.isle, colours.low, .35));
  g.beginPath(); g.moveTo(x, horizon + 2);
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, rise = isle.humps.reduce((sum, { at, high: h }) => sum + h * Math.exp(-(((t - .15 - at * .7) / .13) ** 2)), 0);
    g.lineTo(x + t * wide, horizon + 2 - high * Math.sin(Math.PI * t) ** .7 * (.25 + rise));
  }
  g.closePath(); g.fill();
}
