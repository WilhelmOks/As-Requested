// Draws a duck as SVG from its style. The bare duck (one smooth moulded surface, see
// duck-shape.js) is traced into a picture once and coloured once per body colour; the extras
// from the style catalog are drawn over it as solids, so they stay crisp at any size. Where the
// duck lies in front of an extra (a head over a collar, a beak over a bow), those pixels of the
// duck are drawn again on top, so each pixel shows whichever is nearer.
//
// The duck stands on the ground facing +x, the way the catalog's models expect (see
// data/styles.js); they are placed against the anchor below.

import { styleKinds } from '../data/styles.js';
import { optionById, plainStyle } from '../game/style.js';
import { add, dir, dot, scale } from '../vec3.js';
import { HEAD, NECK, PAINTS, PARTS, REACH, distance, loopAround, normalAt, paint, restOn } from './duck-shape.js';
import { encodePng } from './png.js';
import { paintPicture, trace } from './raymarch.js';
import { camera, depthMap, mix, render } from './solid.js';

/** @typedef {import('../game/style.js').DuckStyle} DuckStyle */
/** @typedef {import('../data/styles.js').StyleOption} StyleOption */
/** @typedef {import('./solid.js').Solid} Solid */
/** @typedef {import('./solid.js').Bounds} Bounds */
/** @typedef {import('./raymarch.js').Ramp} Ramp */

/** The look of every duck: round from the beak towards the duck's right, and down from above. */
const VIEW = camera(-58, 32);
/** Room left round a picture's contents, in the model's units. */
const MARGIN = 3;
/**
 * How finely the bare duck is traced, in pixels to a unit of the model: sharp on the bench on a
 * high-density screen. Every smaller picture of a duck is scaled down from the same tracing.
 */
const DETAIL = 3;
/** How finely the browser tab's icon is traced. */
const ICON_DETAIL = 0.5;
/** How far an extra may sink into the duck's surface and still show over it, for things lying on it. */
const LEEWAY = 1.5;
/** Over how much depth the duck comes through an extra behind it, so the line where they cross is soft. */
const SOFT_DEPTH = 1;
/** Lifts a layer of the drawing clear of the depths the extras sort by: below them all, or above. */
const LAYER = 1e6;

/** What is painted on every duck, whatever its colour, by the paint names of duck-shape.js. @type {Record<string, Ramp>} */
const PAINT_COLOURS = {
  beak: { dark: '#C25A06', base: '#FF9416', light: '#FFC46B' },
  eyeWhite: { dark: '#B9BCC8', base: '#FFFFFF', light: '#FFFFFF' },
  pupil: { dark: '#050507', base: '#1D1D21', light: '#3A3A44' },
  glint: { dark: '#FFFFFF', base: '#FFFFFF', light: '#FFFFFF' },
};

/** @type {import('./raymarch.js').Surface} */
const surface = { distance, normalAt, paints: PAINTS.length, paint, reach: REACH };

/** What the catalog's models are placed against. @type {import('../data/styles.js').DuckAnchor} */
const anchor = {
  head: HEAD,
  neck: NECK,
  onHead: (yaw, pitch, out = 0) => add(HEAD.centre, scale(dir(yaw, pitch), HEAD.radius + out)),
  rest: restOn,
  around: loopAround,
};

const EXTRA_TAG = 'extra';

/**
 * @param {DuckStyle} style
 * @param {{ frame?: 'shared' | 'duck' | 'head', className?: string, title?: string }} [options]
 *   `shared` frames every duck the same way, hat room included, so ducks line up; `duck`
 *   frames just this one and `head` its head and extras, both squared, for a picker button.
 */
export function duckSvg(style, { frame = 'shared', className = '', title } = {}) {
  const drawn = drawnDuck(style);
  const box = frame === 'shared' ? sharedFrame()
    : squareAround(frame === 'duck' ? drawn.bounds : union(headExtent(), drawn.tagged[EXTRA_TAG]));
  const label = title ? `<title>${title}</title>` : '';
  const a11y = title ? 'role="img"' : 'aria-hidden="true"';
  const viewBox = [box[0], box[1], box[2] - box[0], box[3] - box[1]].map(x => Math.round(x * 10) / 10).join(' ');
  return `<svg class="duck ${className}" viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg" ${a11y}>${label}<defs>${drawn.defs}</defs>${drawn.body}</svg>`;
}

/** The plain duck as a small picture of its own, for the browser tab, as a data URL. */
export function duckIconHref() {
  const tr = trace(surface, VIEW, ICON_DETAIL);
  const png = encodePng(paintPicture(tr, rampsOf(optionById('colour', /** @type {string} */ (plainStyle().colour)))), tr.width, tr.height);
  let binary = '';
  for (let i = 0; i < png.length; i += 0x8000) binary += String.fromCharCode(...png.subarray(i, i + 0x8000));
  return `data:image/png;base64,${btoa(binary)}`;
}

/** Each style drawn once; there are only as many as the catalog's combinations. */
const drawings = new Map();

/** @param {DuckStyle} style @returns {ReturnType<typeof render>} */
function drawnDuck(style) {
  const key = JSON.stringify(style);
  let drawn = drawings.get(key);
  if (!drawn) {
    drawn = render(solidsOf(style), VIEW);
    drawings.set(key, drawn);
  }
  return drawn;
}

/** @param {DuckStyle} style @returns {Solid[]} */
function solidsOf(style) {
  const colour = optionById('colour', /** @type {string} */ (style.colour));
  /** @type {Solid[]} */
  const extras = [];
  for (const kind of styleKinds) {
    const id = style[kind.id];
    const model = id ? optionById(kind.id, id).model : undefined;
    if (model) extras.push(...model(anchor).map(solid => ({ ...solid, tag: EXTRA_TAG })));
  }
  /** @type {Solid[]} */
  const solids = [
    { type: 'decal', c: [0, 0, 0.3], normal: [0, 0, 1], r: 38, colour: '#000000', opacity: 0.09, bias: -2 * LAYER },
    { type: 'picture', c: HEAD.centre, href: bodyPicture(colour), frame: bodyTrace().frame, bias: -LAYER },
    ...extras,
  ];
  const front = inFront(colour, extras);
  if (front) solids.push({ type: 'picture', c: HEAD.centre, ...front, bias: LAYER });
  return solids;
}

/**
 * The pixels of the duck that lie in front of the extras, as a picture of its own to lay over
 * them; null where the duck hides none of them.
 * @param {StyleOption} colour @param {Solid[]} extras
 * @returns {{ href: string, frame: Bounds } | null}
 */
function inFront(colour, extras) {
  const tr = bodyTrace();
  const { width, height } = tr;
  const ahead = nearestAround(depthMap(extras, VIEW, tr), width, height);
  const rgba = bodyPixels(colour);
  const alpha = new Float32Array(width * height);
  let i0 = width, j0 = height, i1 = -1, j1 = -1;
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const at = j * width + i;
      if (tr.cover[at] === 0 || ahead[at] === -Infinity) continue;
      alpha[at] = Math.max(0, Math.min(1, (tr.depth[at] - ahead[at] - LEEWAY) / SOFT_DEPTH));
      if (alpha[at] === 0) continue;
      i0 = Math.min(i0, i); i1 = Math.max(i1, i);
      j0 = Math.min(j0, j); j1 = Math.max(j1, j);
    }
  }
  if (i1 < 0) return null;
  const w = i1 - i0 + 1, h = j1 - j0 + 1;
  const part = new Uint8ClampedArray(w * h * 4);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const from = (j0 + j) * width + i0 + i, to = (j * w + i) * 4;
      part.set(rgba.subarray(from * 4, from * 4 + 3), to);
      part[to + 3] = rgba[from * 4 + 3] * alpha[from];
    }
  }
  const px = (tr.frame[2] - tr.frame[0]) / width;
  return {
    href: URL.createObjectURL(new Blob([encodePng(part, w, h)], { type: 'image/png' })),
    frame: [tr.frame[0] + i0 * px, tr.frame[1] + j0 * px, tr.frame[0] + (i1 + 1) * px, tr.frame[1] + (j1 + 1) * px],
  };
}

/**
 * Each pixel's nearest depth among itself and its neighbours, so what is laid over an extra
 * also covers the soft rim the extra is drawn with.
 * @param {Float32Array} depth @param {number} width @param {number} height
 */
function nearestAround(depth, width, height) {
  const out = new Float32Array(depth.length).fill(-Infinity);
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const d = depth[j * width + i];
      if (d === -Infinity) continue;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const ni = i + di, nj = j + dj;
          if (ni < 0 || nj < 0 || ni >= width || nj >= height) continue;
          if (d > out[nj * width + ni]) out[nj * width + ni] = d;
        }
      }
    }
  }
  return out;
}

/** @type {import('./raymarch.js').Trace | null} */
let traced = null;

/** The bare duck, traced once. */
function bodyTrace() {
  traced ??= trace(surface, VIEW, DETAIL);
  return traced;
}

/** The bare duck's pixels in each body colour. @type {Map<string, Uint8ClampedArray>} */
const pixels = new Map();

/** @param {StyleOption} colour */
function bodyPixels(colour) {
  let rgba = pixels.get(colour.id);
  if (!rgba) {
    rgba = paintPicture(bodyTrace(), rampsOf(colour));
    pixels.set(colour.id, rgba);
  }
  return rgba;
}

/** The bare duck in each body colour, as an image the page holds in memory. @type {Map<string, string>} */
const pictures = new Map();

/** @param {StyleOption} colour */
function bodyPicture(colour) {
  let href = pictures.get(colour.id);
  if (!href) {
    const tr = bodyTrace();
    href = URL.createObjectURL(new Blob([encodePng(bodyPixels(colour), tr.width, tr.height)], { type: 'image/png' }));
    pictures.set(colour.id, href);
  }
  return href;
}

/** The body colour's ramp, then the fixed paints'. @param {StyleOption} colour @returns {Ramp[]} */
function rampsOf(colour) {
  const body = /** @type {string} */ (colour.body), shade = /** @type {string} */ (colour.shade);
  return [
    { dark: mix(shade, '#000000', 0.18), base: body, light: mix(body, '#FFFFFF', 0.45) },
    ...PAINTS.map(name => {
      const ramp = PAINT_COLOURS[name];
      if (!ramp) throw new Error(`The duck has a paint "${name}" with no colour.`);
      return ramp;
    }),
  ];
}

/** Where the head and beak lie on the page. */
function headExtent() {
  return [...PARTS.head, ...PARTS.beak].map(p => {
    const x = dot(p.c, VIEW.right), y = -dot(p.c, VIEW.up);
    const w = Math.hypot(...p.axes.map((axis, i) => p.r[i] * dot(axis, VIEW.right)));
    const h = Math.hypot(...p.axes.map((axis, i) => p.r[i] * dot(axis, VIEW.up)));
    return /** @type {Bounds} */ ([x - w, y - h, x + w, y + h]);
  }).reduce(union);
}

/** @type {Bounds | null} */
let shared = null;

/** The frame that holds the plain duck wearing any one extra, worked out once. */
function sharedFrame() {
  if (!shared) {
    const plain = plainStyle();
    const looks = [plain];
    for (const kind of styleKinds) {
      if (kind.optional) for (const option of kind.options) looks.push({ ...plain, [kind.id]: option.id });
    }
    const box = looks.map(look => drawnDuck(look).bounds).reduce(union);
    shared = [box[0] - MARGIN, box[1] - MARGIN, box[2] + MARGIN, box[3] + MARGIN];
  }
  return shared;
}

/** @param {Bounds} a @param {Bounds | undefined} b @returns {Bounds} */
function union(a, b) {
  if (!b) return a;
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
}

/** @param {Bounds} box @returns {Bounds} */
function squareAround(box) {
  const size = Math.max(box[2] - box[0], box[3] - box[1]) / 2 + MARGIN;
  const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
  return [cx - size, cy - size, cx + size, cy + size];
}
