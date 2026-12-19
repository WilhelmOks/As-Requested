// Draws a smooth surface, given by its distance function, into a picture seen through an
// orthographic View (see solid.js). Each pixel's ray is marched up to the surface, which is
// then lit softly by the view's light and the sky, given a glossy highlight, and darkened in
// its creases. Colour comes last and separately, so one tracing serves every colour.

/** @typedef {import('../vec3.js').Vec3} Vec3 */
/** @typedef {import('./solid.js').View} View */
/** @typedef {import('./solid.js').Bounds} Bounds */

/**
 * @typedef {object} Surface
 * @property {(x: number, y: number, z: number) => number} distance  how far a point is from the surface; negative inside
 * @property {(p: Vec3) => Vec3} normalAt  the outward direction at a point on the surface
 * @property {number} paints  how many paints lie on it
 * @property {(x: number, y: number, z: number, soft: number, out: Float32Array) => void} paint
 *   how much of each paint covers a point of the surface, its edges softened over `soft` units
 * @property {{ centre: Vec3, radius: number }[]} reach  spheres that together hold all of it
 */

/**
 * @typedef {object} Trace
 * @property {Bounds} frame  the part of the page the picture covers, in the view's units
 * @property {number} width @property {number} height  in pixels
 * @property {number} paints
 * @property {Float32Array} cover  how much of each pixel the surface covers
 * @property {Float32Array} light  how lit the surface is there, from shadow (0) up
 * @property {Float32Array} gloss  how much highlight shows there, up to white (1)
 * @property {Float32Array} depth  how near the viewer the surface is there, as solid.js measures depth
 * @property {Float32Array} paint  each pixel's paint weights, `paints` to a pixel
 */

/** How far round onto the unlit side the lamp still reaches, as a share of a right angle. */
const WRAP = 0.3;
/** How much light comes from the sky above, and how much from the lamp. */
const SKY = 0.24, LAMP = 0.62;
/** The highlight: a tight bright spot and a wide faint sheen, each as [sharpness, strength]. */
const SPOT = [90, 0.9], SHEEN = [16, 0.08];
/** Brightening where the surface turns away from the viewer, as glossy plastic does. */
const RIM = 0.06;
/** How far out from the surface creases are looked for, nearest first. */
const CREASE_REACH = [1.5, 4.5, 9, 15];
/** How strongly a crease darkens. */
const CREASE = 0.5;
/** How close to the surface, in pixels, a ray counts as having reached it. */
const HIT = 0.25;
/**
 * The most steps a ray takes before it gives up and counts as a miss. Too few, and one that creeps
 * along the surface before it meets it is lost, which leaves a gap where two parts join; few rays
 * take many, so more cost next to nothing.
 */
const MAX_STEPS = 256;
/** How many rays a side an edge pixel is sampled with, for how much of it the surface covers. */
const EDGE_SAMPLES = 4;

/**
 * Traces the surface wherever its reach spheres cover the page, then crops the picture to what
 * the surface actually covers.
 * @param {Surface} surface
 * @param {View} view
 * @param {number} pxPerUnit
 * @returns {Trace}
 */
export function trace(surface, view, pxPerUnit) {
  const { toward, right, up, light, half } = view;
  const px = 1 / pxPerUnit;
  const frame = surface.reach.map(({ centre, radius }) => {
    const x = centre[0] * right[0] + centre[1] * right[1] + centre[2] * right[2];
    const y = -(centre[0] * up[0] + centre[1] * up[1] + centre[2] * up[2]);
    return [x - radius, y - radius, x + radius, y + radius];
  }).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
  const width = Math.ceil((frame[2] - frame[0]) * pxPerUnit), height = Math.ceil((frame[3] - frame[1]) * pxPerUnit);
  const [x0, y0] = frame;
  const n = surface.paints;
  const out = {
    frame: /** @type {Bounds} */ ([x0, y0, x0 + width * px, y0 + height * px]),
    width, height, paints: n,
    cover: new Float32Array(width * height),
    light: new Float32Array(width * height),
    gloss: new Float32Array(width * height),
    depth: new Float32Array(width * height),
    paint: new Float32Array(width * height * n),
  };
  const paint = new Float32Array(n);

  /**
   * How far along the ray through page point (u, v) it first meets the surface, as depth;
   * NaN if it misses. Marched only where the ray passes through the reach spheres.
   * @param {number} u @param {number} v
   */
  const march = (u, v) => {
    const bx = u * right[0] - v * up[0], by = u * right[1] - v * up[1], bz = u * right[2] - v * up[2];
    let s = -Infinity, end = Infinity;
    for (const { centre, radius } of surface.reach) {
      const cx = centre[0] - bx, cy = centre[1] - by, cz = centre[2] - bz;
      const along = cx * toward[0] + cy * toward[1] + cz * toward[2];
      const apart = cx * cx + cy * cy + cz * cz - along * along;
      if (apart > radius * radius) continue;
      const depth = Math.sqrt(radius * radius - apart);
      s = Math.max(s, along + depth);
      end = Math.min(end, along - depth);
    }
    for (let step = 0; step < MAX_STEPS && s > end; step++) {
      const d = surface.distance(bx + toward[0] * s, by + toward[1] * s, bz + toward[2] * s);
      if (d < px * HIT) return s;
      s -= d * 0.95;
    }
    return NaN;
  };
  /** The point at depth `s` on the ray through page point (u, v). @returns {Vec3} */
  const pointAt = (/** @type {number} */ u, /** @type {number} */ v, /** @type {number} */ s) => [
    u * right[0] - v * up[0] + toward[0] * s, u * right[1] - v * up[1] + toward[1] * s, u * right[2] - v * up[2] + toward[2] * s,
  ];

  // Every pixel's centre first.
  const centreHit = new Float32Array(width * height);
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) centreHit[j * width + i] = march(x0 + (i + 0.5) * px, y0 + (j + 0.5) * px);
  }
  // A pixel the edge may cross, which has both hits and misses round it, is sampled finely for
  // how much of it is covered; one whose centre missed is shaded where a finer ray hit.
  /** @type {Map<number, Vec3>} */
  const shadeAt = new Map();
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const at = j * width + i;
      const hit = !Number.isNaN(centreHit[at]);
      let edge = false;
      for (let dj = -1; dj <= 1 && !edge; dj++) {
        for (let di = -1; di <= 1 && !edge; di++) {
          const ni = i + di, nj = j + dj;
          const other = ni >= 0 && nj >= 0 && ni < width && nj < height && !Number.isNaN(centreHit[nj * width + ni]);
          edge = other !== hit;
        }
      }
      if (!edge) {
        if (hit) { out.cover[at] = 1; shadeAt.set(at, pointAt(x0 + (i + 0.5) * px, y0 + (j + 0.5) * px, centreHit[at])); }
        continue;
      }
      let hits = 0;
      /** @type {Vec3 | null} */
      let first = hit ? pointAt(x0 + (i + 0.5) * px, y0 + (j + 0.5) * px, centreHit[at]) : null;
      for (let b = 0; b < EDGE_SAMPLES; b++) {
        for (let a = 0; a < EDGE_SAMPLES; a++) {
          const u = x0 + (i + (a + 0.5) / EDGE_SAMPLES) * px, v = y0 + (j + (b + 0.5) / EDGE_SAMPLES) * px;
          const s = march(u, v);
          if (Number.isNaN(s)) continue;
          hits++;
          first ??= pointAt(u, v, s);
        }
      }
      out.cover[at] = hits / (EDGE_SAMPLES * EDGE_SAMPLES);
      if (first) shadeAt.set(at, first);
    }
  }

  for (const [at, p] of shadeAt) {
    out.depth[at] = p[0] * toward[0] + p[1] * toward[1] + p[2] * toward[2];
    const [gx, gy, gz] = surface.normalAt(p);
    let crease = 0, weight = 1;
    for (const h of CREASE_REACH) {
      crease += (h - surface.distance(p[0] + gx * h, p[1] + gy * h, p[2] + gz * h)) / h * weight;
      weight *= 0.7;
    }
    const open = Math.max(0, Math.min(1, 1 - crease * CREASE / CREASE_REACH.length));
    const lamp = Math.max(0, (gx * light[0] + gy * light[1] + gz * light[2] + WRAP) / (1 + WRAP));
    const sky = 0.5 + 0.5 * gz;
    out.light[at] = SKY * sky * (0.3 + 0.7 * open) + LAMP * lamp * (0.5 + 0.5 * open);
    const facing = Math.max(0, gx * half[0] + gy * half[1] + gz * half[2]);
    const edge = 1 - Math.max(0, gx * toward[0] + gy * toward[1] + gz * toward[2]);
    out.gloss[at] = Math.min(1, facing ** SPOT[0] * SPOT[1] + facing ** SHEEN[0] * SHEEN[1] + edge ** 3 * RIM * open);
    surface.paint(p[0], p[1], p[2], px, paint);
    out.paint.set(paint, at * n);
  }
  return cropped(out, px);
}

/** A trace cut down to the pixels the surface covers. @param {Trace} tr @param {number} px  a pixel's size in the view's units */
function cropped(tr, px) {
  let i0 = tr.width, j0 = tr.height, i1 = -1, j1 = -1;
  for (let j = 0; j < tr.height; j++) {
    for (let i = 0; i < tr.width; i++) {
      if (tr.cover[j * tr.width + i] === 0) continue;
      i0 = Math.min(i0, i); i1 = Math.max(i1, i);
      j0 = Math.min(j0, j); j1 = Math.max(j1, j);
    }
  }
  if (i1 < 0) throw new Error('The traced surface covers nothing: its reach spheres miss it.');
  const width = i1 - i0 + 1, height = j1 - j0 + 1, n = tr.paints;
  /** @param {Float32Array} from @param {number} per */
  const cut = (from, per) => {
    const to = new Float32Array(width * height * per);
    for (let j = 0; j < height; j++) to.set(from.subarray(((j0 + j) * tr.width + i0) * per, ((j0 + j) * tr.width + i1 + 1) * per), j * width * per);
    return to;
  };
  return {
    frame: [tr.frame[0] + i0 * px, tr.frame[1] + j0 * px, tr.frame[0] + (i1 + 1) * px, tr.frame[1] + (j1 + 1) * px],
    width, height, paints: n,
    cover: cut(tr.cover, 1), light: cut(tr.light, 1), gloss: cut(tr.gloss, 1), depth: cut(tr.depth, 1), paint: cut(tr.paint, n),
  };
}


/** @typedef {{ dark: string, base: string, light: string }} Ramp  a colour in shadow, square-on to the light, and at its brightest */

/** The brightness at which a surface shows its base colour; below it shades towards dark. */
const BASE_AT = 0.62;
/** How much brighter than BASE_AT a surface must be lit to show its light colour. */
const LIGHT_SPAN = 0.5;

/**
 * Colours a trace: the surface in the first ramp, each paint in the ramps after it.
 * @param {Trace} tr @param {Ramp[]} ramps
 * @returns {Uint8ClampedArray} RGBA, a row after another
 */
export function paintPicture(tr, ramps) {
  if (ramps.length !== tr.paints + 1) throw new Error(`A picture with ${tr.paints} paints needs ${tr.paints + 1} colours, not ${ramps.length}.`);
  const rgb = ramps.map(r => [r.dark, r.base, r.light].map(channels));
  const rgba = new Uint8ClampedArray(tr.width * tr.height * 4);
  const colour = [0, 0, 0];
  for (let at = 0; at < tr.width * tr.height; at++) {
    const cover = tr.cover[at];
    if (cover === 0) continue;
    const b = tr.light[at];
    for (let layer = 0; layer < rgb.length; layer++) {
      const amount = layer === 0 ? 1 : tr.paint[at * tr.paints + layer - 1];
      if (amount === 0) continue;
      const [dark, base, light] = rgb[layer];
      for (let k = 0; k < 3; k++) {
        const tone = b <= BASE_AT
          ? dark[k] + (base[k] - dark[k]) * Math.max(0, b) / BASE_AT
          : base[k] + (light[k] - base[k]) * Math.min(1, (b - BASE_AT) / LIGHT_SPAN);
        colour[k] += (tone - colour[k]) * amount;
      }
    }
    const g = tr.gloss[at];
    for (let k = 0; k < 3; k++) rgba[at * 4 + k] = colour[k] + (255 - colour[k]) * g;
    rgba[at * 4 + 3] = cover * 255;
  }
  return rgba;
}

/** @param {string} hex  #rrggbb */
const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
