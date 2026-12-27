// What stands in the sky: clouds and islands, drawn once onto strips the picture of the sea lays
// round the horizon. A strip joins up with itself, so it never ends.

import { chanceOf } from '../../game/chance.js';

/** A strip's size in pixels; both strips are as wide, and as tall as the sky. */
const WIDE = 2048, TALL = 512;

/** @param {(g: CanvasRenderingContext2D) => void} draw */
function strip(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDE; canvas.height = TALL;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('There is no canvas to draw the sky on.');
  // Once more on either side, for what reaches over the end.
  for (const shift of [-WIDE, 0, WIDE]) { g.setTransform(1, 0, 0, 1, shift, 0); draw(g); }
  return canvas;
}

/** Clouds: how much of one there is in the opacity, and how lit it is in the grey. */
export function cloudStrip() {
  const chance = chanceOf('clouds');
  const clouds = Array.from({ length: 9 }, (_, i) => {
    const puffs = 5 + Math.floor(chance() * 4);
    return { x: (i + chance() * .6) / 9 * WIDE, foot: TALL * (.2 + chance() * .52), size: 52 + chance() * 74, puffs: Array.from({ length: puffs }, (_, k) => {
      const out = (k + .5) / puffs * 2 - 1;
      return { x: out, r: .2 + .24 * (1 - out * out) + chance() * .09 };
    }) };
  });
  return strip(g => {
    for (const { x, foot, size, puffs } of clouds) {
      const shade = g.createLinearGradient(0, foot - size * .75, 0, foot);
      shade.addColorStop(0, 'rgba(255,255,255,.95)'); shade.addColorStop(1, 'rgba(90,90,90,.8)');
      g.fillStyle = shade; g.beginPath();
      for (const puff of puffs) {
        const at = x + puff.x * size, r = puff.r * size;
        // Each stands on the foot: the lower part of the circle is left out.
        g.moveTo(at + r, foot); g.arc(at, foot - r * .55, r, .58, Math.PI - .58, true); g.lineTo(at - r * .84, foot); g.lineTo(at + r * .84, foot);
      }
      g.fill();
    }
  });
}

/** Islands, standing on the lower edge. */
export function isleStrip() {
  const chance = chanceOf('isles');
  const isles = Array.from({ length: 5 }, (_, i) => ({ x: (i + chance() * .5) / 5 * WIDE, wide: 90 + chance() * 150, humps: Array.from({ length: 3 }, () => ({ at: chance(), high: .3 + chance() * .7 })) }));
  return strip(g => {
    for (const { x, wide, humps } of isles) {
      const shade = g.createLinearGradient(0, TALL - wide * .35, 0, TALL);
      shade.addColorStop(0, '#FFFFFF'); shade.addColorStop(1, '#A0A0A0');
      g.fillStyle = shade; g.beginPath(); g.moveTo(x, TALL);
      for (let i = 0; i <= 40; i++) {
        const t = i / 40, rise = humps.reduce((sum, { at, high }) => sum + high * Math.exp(-(((t - .15 - at * .7) / .13) ** 2)), 0);
        g.lineTo(x + t * wide, TALL - wide * .22 * Math.sin(Math.PI * t) ** .7 * (.25 + rise));
      }
      g.closePath(); g.fill();
    }
  });
}
