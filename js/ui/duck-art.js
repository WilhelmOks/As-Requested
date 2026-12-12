// Draws a duck as SVG from its style: a vinyl toy built from rounded solids, seen from above at
// an angle. The duck's own shape lives here; everything that varies between ducks (colours,
// hats, accessories) comes from the style catalog.
//
// The duck stands on the ground facing +x, the way the catalog's models expect (see
// data/styles.js); they are placed against the head anchor below.

import { styleKinds } from '../data/styles.js';
import { optionById } from '../game/style.js';
import { add, dir, scale } from '../vec3.js';
import { camera, mix, render } from './solid.js';

/** @typedef {import('../game/style.js').DuckStyle} DuckStyle */
/** @typedef {import('./solid.js').Solid} Solid */
/** @typedef {import('./solid.js').Bounds} Bounds */

/** The look of every duck: round from the beak towards the duck's right, and down from above. */
const VIEW = camera(-58, 32);
/** Room left round a picture's contents, in the model's units. */
const MARGIN = 3;

/** @type {import('../vec3.js').Vec3} */
const HEAD_CENTRE = [24, 0, 70];
const HEAD_RADIUS = 25;

/** @type {import('../data/styles.js').HeadAnchor} */
const head = {
  centre: HEAD_CENTRE,
  radius: HEAD_RADIUS,
  point: (yaw, pitch, out = 0) => add(HEAD_CENTRE, scale(dir(yaw, pitch), HEAD_RADIUS + out)),
};

/** The parts the head picture frames, besides the extras. */
const HEAD_TAG = 'head';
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
    : squareAround(frame === 'duck' ? drawn.bounds : union(drawn.tagged[HEAD_TAG], drawn.tagged[EXTRA_TAG]));
  const label = title ? `<title>${title}</title>` : '';
  const a11y = title ? 'role="img"' : 'aria-hidden="true"';
  const viewBox = [box[0], box[1], box[2] - box[0], box[3] - box[1]].map(x => Math.round(x * 10) / 10).join(' ');
  return `<svg class="duck ${className}" viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg" ${a11y}>${label}<defs>${drawn.defs}</defs>${drawn.body}</svg>`;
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
  const solids = bodyOf(optionById('colour', /** @type {string} */ (style.colour)));
  for (const kind of styleKinds) {
    const id = style[kind.id];
    const model = id ? optionById(kind.id, id).model : undefined;
    if (model) solids.push(...model(head).map(solid => ({ ...solid, tag: EXTRA_TAG })));
  }
  return solids;
}

/**
 * The duck itself, in a colour.
 * @param {import('../data/styles.js').StyleOption} colour
 * @returns {Solid[]}
 */
function bodyOf(colour) {
  const body = /** @type {string} */ (colour.body), shade = /** @type {string} */ (colour.shade);
  const skin = { base: body, dark: mix(shade, '#000000', 0.12) };
  const wing = { base: mix(body, shade, 0.55), dark: mix(shade, '#000000', 0.22) };
  const beak = { base: '#FF8A1F', dark: '#C8530A' };
  /** @type {Solid[]} */
  const solids = [
    { type: 'decal', c: [4, 0, 0.5], normal: [0, 0, 1], r: 36, colour: '#000000', opacity: 0.09, bias: -1e6 },
    { type: 'ellipsoid', c: [-43, 0, 46], r: [21, 10, 8], tilt: 42, mat: skin },
    { type: 'ellipsoid', c: [-2, 0, 29], r: [50, 33, 27], tilt: 5, mat: skin, shine: 0.16 },
    { type: 'ellipsoid', c: [-10, -29.5, 36], r: [23, 5, 11], tilt: 22, turn: -8, mat: wing, shine: 0.12 },
    { type: 'ellipsoid', c: [-10, 29.5, 36], r: [23, 5, 11], tilt: 22, turn: 8, mat: wing, shine: 0.12 },
    { type: 'ellipsoid', c: HEAD_CENTRE, r: [HEAD_RADIUS, HEAD_RADIUS, HEAD_RADIUS], mat: skin, tag: HEAD_TAG },
    { type: 'ellipsoid', c: [49, 0, 64.5], r: [14, 11.5, 5], tilt: -6, mat: beak, shine: 0.14, tag: HEAD_TAG },
  ];
  for (const side of [-1, 1]) {
    solids.push(
      { type: 'decal', c: head.point(side * 40, 10), normal: dir(side * 40, 10), r: 5.6, colour: '#FFFFFF', bias: 0.5, tag: HEAD_TAG },
      { type: 'decal', c: head.point(side * 37, 10, 0.4), normal: dir(side * 37, 10), r: 3.6, colour: '#1D1D21', bias: 0.6, tag: HEAD_TAG },
      { type: 'decal', c: head.point(side * 34, 15, 0.8), normal: dir(side * 34, 15), r: 1.3, colour: '#FFFFFF', bias: 0.7, tag: HEAD_TAG },
      { type: 'decal', c: head.point(side * 56, -8), normal: dir(side * 56, -8), r: 4.6, colour: '#FF6F86', opacity: 0.35, bias: 0.4, tag: HEAD_TAG },
    );
  }
  return solids;
}

/** @type {Bounds | null} */
let shared = null;

/** The frame that holds the plain duck wearing any one extra, worked out once. */
function sharedFrame() {
  if (!shared) {
    const plain = Object.fromEntries(styleKinds.map(kind => [kind.id, kind.optional ? null : kind.options[0].id]));
    const looks = [plain];
    for (const kind of styleKinds) {
      if (kind.optional) for (const option of kind.options) looks.push({ ...plain, [kind.id]: option.id });
    }
    const box = looks.map(look => drawnDuck(look).bounds).reduce(union);
    shared = [box[0] - MARGIN, box[1] - MARGIN, box[2] + MARGIN, box[3] + MARGIN];
  }
  return shared;
}

/** @param {Bounds | undefined} a @param {Bounds | undefined} b @returns {Bounds} */
function union(a, b) {
  if (!a || !b) {
    const either = a ?? b;
    if (!either) throw new Error('Nothing to frame: the duck has no head.');
    return either;
  }
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
}

/** @param {Bounds} box @returns {Bounds} */
function squareAround(box) {
  const size = Math.max(box[2] - box[0], box[3] - box[1]) / 2 + MARGIN;
  const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
  return [cx - size, cy - size, cx + size, cy + size];
}
