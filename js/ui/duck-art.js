// Draws a duck as SVG from its style. The bare duck (one smooth moulded surface, see
// duck-shape.js) is traced into a picture once and coloured once per body colour; the extras
// from the style catalog are drawn over it as solids, so they stay crisp at any size.
//
// The duck stands on the ground facing +x, the way the catalog's models expect (see
// data/styles.js); they are placed against the anchor below.

import { styleKinds } from '../data/styles.js';
import { optionById, plainStyle } from '../game/style.js';
import { add, dir, dot, scale } from '../vec3.js';
import { HEAD, NECK, PAINTS, PARTS, REACH, distance, loopAround, normalAt, paint, restOn } from './duck-shape.js';
import { encodePng } from './png.js';
import { hiddenBy, paintPicture, trace } from './raymarch.js';
import { camera, mix, render } from './solid.js';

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
/** How far behind the duck's surface a loop round it may dip and still be drawn, in the model's units. */
const LEEWAY = 1.5;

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
  const solids = [
    { type: 'decal', c: [0, 0, 0.3], normal: [0, 0, 1], r: 38, colour: '#000000', opacity: 0.09, bias: -1e6 },
    // The extras were placed in depth against the head, so the body takes the head's place.
    { type: 'picture', c: HEAD.centre, href: bodyPicture(colour), frame: bodyTrace().frame, hides: bodyHides() },
  ];
  for (const kind of styleKinds) {
    const id = style[kind.id];
    const model = id ? optionById(kind.id, id).model : undefined;
    if (model) solids.push(...model(anchor).map(solid => ({ ...solid, tag: EXTRA_TAG })));
  }
  return solids;
}

/** @type {import('./raymarch.js').Trace | null} */
let traced = null;

/** The bare duck, traced once. */
function bodyTrace() {
  traced ??= trace(surface, VIEW, DETAIL);
  return traced;
}

/** @type {((p: import('../vec3.js').Vec3) => boolean) | null} */
let hides = null;

/** Whether the bare duck lies in front of a point. */
function bodyHides() {
  hides ??= hiddenBy(bodyTrace(), VIEW, LEEWAY);
  return hides;
}

/** The bare duck in each body colour, as an image the page holds in memory. */
const pictures = new Map();

/** @param {StyleOption} colour */
function bodyPicture(colour) {
  let href = pictures.get(colour.id);
  if (!href) {
    const tr = bodyTrace();
    const png = encodePng(paintPicture(tr, rampsOf(colour)), tr.width, tr.height);
    href = URL.createObjectURL(new Blob([png], { type: 'image/png' }));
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
