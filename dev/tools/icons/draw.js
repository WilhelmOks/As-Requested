// Draws an icon from its parts: the shapes are traced and lit exactly as the ducks are (see ui/raymarch.js), and
// every part then gets the surface of what it is made of.

import { dot, scale, sub, unit } from '../../js/vec3.js';
import { trace } from '../../js/ui/raymarch.js';
import { camera, mix } from '../../js/ui/solid.js';
import { blend, layered, smooth } from './shapes.js';

/** @typedef {import('../../js/vec3.js').Vec3} Vec3 */
/** @typedef {import('./shapes.js').Shape} Shape */
/** @typedef {import('../../js/ui/raymarch.js').Ramp} Ramp */
/** @typedef {[colour: string, much: number][]} Tints  colours laid over each other, each with how much of it there is, from zero to one */

/**
 * @typedef {object} Stuff  what something is made of
 * @property {Ramp} ramp      its colour in shadow, lit, and at its brightest
 * @property {number} [gloss] how much of the ducks' highlight it has; none if left out
 * @property {number} [metal] how much of its light is a mirror of sky and ground
 * @property {number} [soft]  how much of the light goes right through it, which leaves it with little shadow
 * @property {[size: number, much: number]} [rough]  bumps too small to be shapes
 * @property {(p: Vec3, n: Vec3) => Tints} [tint]    colours of single places, by where they are and which way they face
 * @property {(facing: number, p: Vec3, n: Vec3, toward: Vec3) => string} [glow]  its colour where it needs no light; `facing` is one where it looks straight at the viewer
 * @property {(p: Vec3, facing: number, n: Vec3) => number} [clear]  how much of it is seen; all if left out
 */
/** @typedef {{ shape: Shape, stuff: Stuff, joint?: number }} Part  `joint` is how wide it melts into the parts it touches */
/**
 * @typedef {object} Icon
 * @property {Part[]} parts
 * @property {number} [turn]  how far round to the right of its front the viewer stands, in degrees
 * @property {number} [rise]  from how high it is seen, in degrees
 * @property {number} [step]  how much of the distance to the surface may be trusted; less for one that is very uneven
 */

/** Where an icon is seen from unless it says otherwise: as the ducks are. */
const TURN = 32, RISE = 32;
/** How wide parts melt into each other unless one says otherwise. */
const JOINT = .8;
/** How finely an icon is traced to find out how large it is, in pixels to a unit. */
const PROBE = .5;
/** A ball about where every icon is, for that first tracing. */
const ROOM = { centre: /** @type {Vec3} */ ([0, 0, 40]), radius: 125 };

/** @param {string} hex */
const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

/** A colour with its shadow and its brightest. @param {string} base @param {string} [light] @param {string} [dark] @returns {Ramp} */
export const ramp = (base, light = mix(base, '#FFFFFF', .42), dark = mix(base, '#2B1B3A', .5)) => ({ base, light, dark });

/** The brightness at which a surface shows its base colour, and how much brighter it is at its lightest. */
const BASE_AT = .62, LIGHT_SPAN = .5;

/** @param {number[][]} tones  dark, base and light @param {number} b */
const toned = ([dark, base, light], b) => dark.map((d, k) => (b <= BASE_AT
  ? d + (base[k] - d) * Math.max(0, b) / BASE_AT
  : base[k] + (light[k] - base[k]) * Math.min(1, (b - BASE_AT) / LIGHT_SPAN)));

/** What a mirror shows that way: the sky above, a dark line where the ground begins, and a pale floor. @param {number} up */
const seenThere = up => (up > 0 ? .62 + .5 * smooth(up, 0, .75) : .2 + .3 * smooth(-up, 0, .8) - .12 * smooth(up, -.18, 0));

/** The colour a tint has in shadow and in full light. @param {number[]} colour */
const tonesOf = colour => [colour.map((c, k) => c * .5 + [43, 27, 58][k] * .5), colour, colour.map(c => c * .6 + 255 * .4)];

/** The same surface as seen from a view, given as one distance with the parts told apart. @param {Icon} icon @param {Vec3} toward */
function surfaceOf({ parts, step = 1 }, toward) {
  const n = parts.length, apart = new Float64Array(n);
  const distance = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => {
    let d = Infinity;
    for (let i = 0; i < n; i++) {
      apart[i] = parts[i].shape(x, y, z);
      d = d === Infinity ? apart[i] : blend(d, apart[i], parts[i].joint ?? JOINT);
    }
    return d * step;
  };
  /** @param {(x: number, y: number, z: number) => number} f @param {Vec3} p @param {number} e @returns {Vec3} */
  const slope = (f, [x, y, z], e) => {
    const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
    return [(a - b - c + d) / (4 * e), (-a - b + c + d) / (4 * e), (-a + b - c + d) / (4 * e)];
  };
  const nearest = () => apart.reduce((best, d, i) => (d < apart[best] ? i : best), 0);
  /** @type {Vec3} */
  let faces = toward;
  return {
    distance,
    // Kept for `paint`, which is asked about the same place next.
    normalAt(/** @type {Vec3} */ p) {
      faces = unit(slope(distance, p, .08));
      distance(...p);
      const { rough } = parts[nearest()].stuff;
      if (rough) {
        const [size, much] = rough, bump = scale(slope((x, y, z) => layered(x / size, y / size, z / size), p, size * .15), size * much);
        faces = unit(sub(faces, sub(bump, scale(faces, dot(bump, faces)))));
      }
      return faces;
    },
    // How much of each part is there, then which way the surface faces and where it is.
    paints: n + 6,
    paint(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, /** @type {number} */ soft, /** @type {Float32Array} */ out) {
      out.fill(0);
      distance(x, y, z);
      const best = nearest();
      let next = -1;
      for (let i = 0; i < n; i++) if (i !== best && (next < 0 || apart[i] < apart[next])) next = i;
      const share = next < 0 ? 1 : Math.max(0, Math.min(1, .5 + (apart[next] - apart[best]) / (2 * soft)));
      out[best] = share;
      if (next >= 0) out[next] = 1 - share;
      out.set([...faces, x, y, z], n);
    },
  };
}

/**
 * An icon as a picture of its own size.
 * @param {Icon} icon @param {number} side  how many pixels its longer side is to have
 * @returns {{ width: number, height: number, rgba: Uint8ClampedArray }}
 */
export function draw(icon, side) {
  const view = camera((icon.turn ?? TURN) - 90, icon.rise ?? RISE), { toward, right, up } = view, surface = surfaceOf(icon, toward);
  const probe = trace({ ...surface, reach: [ROOM] }, view, PROBE), [x0, y0, x1, y1] = probe.frame;
  // A ball that just holds all that was seen.
  const depths = probe.depth.filter((_, at) => probe.cover[at] > 0), near = Math.max(...depths), far = Math.min(...depths);
  const middle = [(x0 + x1) / 2, -(y0 + y1) / 2, (near + far) / 2];
  const centre = /** @type {Vec3} */ ([0, 1, 2].map(k => right[k] * middle[0] + up[k] * middle[1] + toward[k] * middle[2]));
  const radius = Math.hypot(x1 - x0, y1 - y0, near - far) / 2 + 1 / PROBE;
  const tr = trace({ ...surface, reach: [{ centre, radius }] }, view, side / Math.max(x1 - x0, y1 - y0));

  const { parts } = icon, n = parts.length, ramps = parts.map(({ stuff: { ramp: { dark, base, light } } }) => [dark, base, light].map(channels));
  const rgba = new Uint8ClampedArray(tr.width * tr.height * 4);
  for (let at = 0; at < tr.width * tr.height; at++) {
    if (tr.cover[at] === 0) continue;
    const known = tr.paint.subarray(at * tr.paints, (at + 1) * tr.paints);
    const faces = /** @type {Vec3} */ ([known[n], known[n + 1], known[n + 2]]), p = /** @type {Vec3} */ ([known[n + 3], known[n + 4], known[n + 5]]);
    const facing = Math.max(0, dot(faces, toward)), back = scale(faces, 2 * dot(faces, toward))[2] - toward[2];
    const sum = [0, 0, 0];
    let seen = 0;
    parts.forEach(({ stuff }, i) => {
      if (known[i] === 0) return;
      let colour;
      if (stuff.glow) colour = channels(stuff.glow(facing, p, faces, toward));
      else {
        const { gloss = 0, metal = 0, soft = 0 } = stuff;
        let b = tr.light[at];
        b += (.72 - b) * soft;
        b += (seenThere(back) * .8 + b * .28 - b) * metal;
        let tones = ramps[i];
        for (const [hex, much] of stuff.tint?.(p, faces) ?? []) {
          if (much <= 0) continue;
          const over = tonesOf(channels(hex));
          tones = tones.map((tone, k) => tone.map((v, c) => v + (over[k][c] - v) * Math.min(1, much)));
        }
        const shine = Math.min(1, tr.gloss[at] * gloss);
        colour = toned(tones, b).map(v => v + (255 - v) * shine);
      }
      const clear = known[i] * (stuff.clear?.(p, facing, faces) ?? 1);
      colour.forEach((v, k) => { sum[k] += v * clear; });
      seen += clear;
    });
    if (seen > 0) sum.forEach((v, k) => { rgba[at * 4 + k] = v / seen; });
    rgba[at * 4 + 3] = tr.cover[at] * seen * 255;
  }
  return { width: tr.width, height: tr.height, rgba };
}
