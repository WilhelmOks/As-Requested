// The sea in the round: its surface from the duck's lane back to the horizon, and in front of the
// lane a cut through the water, whose edge shows the wave the duck rides.

import { css, mix } from './colours.js';
import { LAMP } from './sky.js';

/** @typedef {import('./camera.js').Camera} Camera */
/** @typedef {import('./colours.js').Colours} Colours */
/** @typedef {import('./sea.js').Sea} Sea */

/** The depth of the cut, just before the duck's lane. */
export const CUT = -.55;
/** Rows the surface is drawn in, nearest first, each further from the last by this much more. */
const ROWS = 27, SPREAD = 1.21;
const depths = Array.from({ length: ROWS }, (_, i) => CUT + .5 * (SPREAD ** i - 1) / (SPREAD - 1));
/** How many times across the stage the colour of a row is worked out, and how many pixels lie between the points of its line. */
const TONES = 44, POINTS = 9;
/** How far a wave leans along with its depth. */
const LEANS = .42;
/** Between these depths the waves the duck rides give way to a swell of the open sea. */
const RIDDEN = 3, OPEN = 24;
/** How far off the haze has taken half of the water's colour. */
const HAZE = 46;
/** Where the light comes from: the right, above, and behind the sea. */
const LIGHT = [.46, .68, .57];

/** @param {number} t */
const smooth = t => { const s = Math.min(1, Math.max(0, t)); return s * s * (3 - 2 * s); };

/** @param {Sea} sea @param {number} x @param {number} z @param {number} time @param {number} gloom */
function heightAt(sea, x, z, time, gloom) {
  const open = smooth((z - RIDDEN) / (OPEN - RIDDEN));
  const swell = open === 0 ? 0 : (1 + gloom) * (.9 * Math.sin(x * .24 + z * .13 + time * .7) + .6 * Math.sin(x * .11 - z * .23 + time * .5));
  return open === 1 ? swell : sea.height(x + (z - CUT) * LEANS) * (1 - open) + swell * open;
}

/** The surface behind the cut. @param {CanvasRenderingContext2D} g @param {Camera} camera @param {Sea} sea @param {Colours} colours @param {number} gloom @param {number} time */
export function drawSurface(g, camera, sea, colours, gloom, time) {
  const w = camera.width;
  g.fillStyle = css(mix(colours.water, colours.low, .7));
  g.fillRect(0, camera.horizon, w, camera.height - camera.horizon);
  drawGlitter(g, camera, colours, gloom, time);
  /** Heights of the row behind, where the colours of this one are worked out. @type {number[]} */
  let behind = [];
  for (let row = ROWS - 1; row >= 0; row--) {
    const z = depths[row], size = camera.size(z), far = 1 - Math.exp(-(z - CUT) / HAZE);
    const heights = Array.from({ length: TONES + 1 }, (_, i) => heightAt(sea, camera.at(w * i / TONES, z), z, time, gloom));
    const paint = g.createLinearGradient(0, 0, w, 0), across = w / TONES / (camera.scale * size), deep = row < ROWS - 1 ? depths[row + 1] - z : 1;
    for (let i = 0; i <= TONES; i++) {
      const x = camera.at(w * i / TONES, z), h = heights[i];
      const rises = (heights[Math.min(TONES, i + 1)] - heights[Math.max(0, i - 1)]) / (across * (i === 0 || i === TONES ? 1 : 2))
        + .13 * Math.sin(x * .8 + z * 2.3 + time * 1.2) * (1 - far);
      const back = behind.length ? (behind[i] - h) / deep : 0;
      const facing = Math.max(0, (-rises * LIGHT[0] + LIGHT[1] - back * LIGHT[2] * .5) / Math.hypot(rises, 1, back * .5));
      let colour = facing < .6 ? mix(colours.deep, colours.water, facing / .6) : mix(colours.water, colours.lit, (facing - .6) / .4);
      colour = mix(colour, colours.glow, .42 * smooth((h - 1) / 7) * (1 - far));
      paint.addColorStop(i / TONES, css(mix(colour, colours.low, far * .8)));
    }
    behind = heights;
    g.fillStyle = paint;
    trace(g, camera, sea, z, time, gloom);
    g.lineTo(w + 2, camera.height); g.lineTo(-2, camera.height); g.closePath(); g.fill();
  }
}

/** The line where a row of the surface is seen, going `beyond` the stage on either side. @param {CanvasRenderingContext2D} g @param {Camera} camera @param {Sea} sea @param {number} z @param {number} time @param {number} gloom @param {number} [under] @param {number} [beyond]  in pixels */
function trace(g, camera, sea, z, time, gloom, under = 0, beyond = POINTS) {
  g.beginPath();
  for (let left = -beyond; left <= camera.width + beyond; left += POINTS) g.lineTo(left, camera.top(heightAt(sea, camera.at(left, z), z, time, gloom) - under, z));
}

/** The light of the sun or moon on the far water. @param {CanvasRenderingContext2D} g @param {Camera} camera @param {Colours} colours @param {number} gloom @param {number} time */
function drawGlitter(g, camera, colours, gloom, time) {
  const at = camera.width * LAMP[0], wide = Math.min(camera.width, 900);
  const glow = g.createRadialGradient(at, camera.horizon, 0, at, camera.horizon, wide * .3);
  glow.addColorStop(0, css(colours.light, .7 * (1 - gloom * .8))); glow.addColorStop(1, css(colours.light, 0));
  g.fillStyle = glow; g.fillRect(at - wide * .3, camera.horizon, wide * .6, wide * .3);
}

/** Sparks where the light meets the surface. @param {CanvasRenderingContext2D} g @param {Camera} camera @param {Colours} colours @param {number} gloom @param {number} time */
export function drawSparks(g, camera, colours, gloom, time) {
  const at = camera.width * LAMP[0], deep = camera.height * .8 - camera.horizon;
  g.fillStyle = css(colours.light);
  for (let i = 0; i < 70; i++) {
    const down = (i * .618 % 1) ** 1.6, beat = Math.sin(time * (1.6 + i % 5 * .5) + i * 2.4);
    if (beat < .2) continue;
    const wide = (3 + 20 * down) * (.6 + .4 * beat);
    g.globalAlpha = (beat - .2) * .75 * (1 - gloom * .8) * (1 - down * .75);
    g.beginPath(); g.ellipse(at + Math.sin(i * 7.3) * (16 + camera.width * .13 * down), camera.horizon + 3 + deep * .62 * down, wide, .8 + 1.5 * down, 0, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}

/** The cut through the water. @param {CanvasRenderingContext2D} g @param {Camera} camera @param {Sea} sea @param {Colours} colours @param {number} gloom @param {number} time */
export function drawCut(g, camera, sea, colours, gloom, time) {
  const { width: w, height: tall, scale } = camera, unit = scale * camera.size(CUT);
  const beyond = Math.ceil(5 * unit / POINTS) * POINTS, line = (under = 0) => trace(g, camera, sea, CUT, time, gloom, under, beyond);
  g.save();
  line(); g.lineTo(w + beyond, tall + 5); g.lineTo(-beyond, tall + 5); g.closePath();
  const water = g.createLinearGradient(0, camera.top(7, CUT), 0, tall);
  water.addColorStop(0, css(colours.glow, .93)); water.addColorStop(.35, css(colours.water, .95)); water.addColorStop(.72, css(colours.deep, .98)); water.addColorStop(1, css(colours.floor));
  g.fillStyle = water; g.fill();
  g.clip();
  // Under the edge the light shines through; deeper down only faint bands of it are left.
  g.lineJoin = 'round';
  for (const [wide, alpha] of [[3.6, .03], [3.1, .035], [2.6, .04], [2.15, .045], [1.75, .05], [1.4, .055], [1.05, .065], [.75, .08], [.5, .1], [.28, .14]]) { line(); g.strokeStyle = css(colours.glow, alpha); g.lineWidth = wide * 2 * unit; g.stroke(); }
  for (const [under, alpha] of [[1.7, .16], [3.1, .11], [4.9, .08]]) {
    line(under + .16 * Math.sin(time * .8 + under)); g.strokeStyle = css(colours.lit, alpha); g.lineWidth = .16 * unit;
    g.setLineDash([2.6 * unit, 1.9 * unit]); g.lineDashOffset = (camera.at(0, CUT) * 1 + time * 1.5 + under * 3) * unit; g.stroke();
  }
  g.setLineDash([]);
  g.restore();
  line(); g.strokeStyle = css(colours.foam, .92); g.lineWidth = Math.max(2, .11 * unit); g.stroke();
  drawFoam(g, camera, sea, colours, unit);
}

/** White water on the crests of high waves. @param {CanvasRenderingContext2D} g @param {Camera} camera @param {Sea} sea @param {Colours} colours @param {number} unit */
function drawFoam(g, camera, sea, colours, unit) {
  const step = .32, to = camera.at(camera.width, CUT) + 1;
  g.fillStyle = css(colours.foam, .94);
  g.beginPath();
  for (let i = Math.floor(camera.at(0, CUT) / step) - 2; i * step < to; i++) {
    const x = i * step, h = sea.height(x), much = smooth((h - 3.6) / 3.4) * smooth(1.25 - Math.abs(sea.slope(x)) * 1.7);
    if (much < .05) continue;
    const odd = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, r = unit * much * (.14 + .26 * odd);
    const left = camera.left(x, CUT), top = camera.top(h - .1 - .22 * odd * much, CUT);
    g.moveTo(left + r, top); g.arc(left, top, r, 0, 7);
  }
  g.fill();
}
