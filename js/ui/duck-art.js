// Draws a duck as SVG from its style. The bare duck (one smooth moulded surface, see
// duck-shape.js) is traced into a picture once and coloured once per body colour; the extras
// from the style catalog are drawn over it as solids, so they stay crisp at any size. Where the
// duck lies in front of an extra (a head over a collar, a beak over a bow), the extra is masked
// away, so each pixel shows whichever is nearer.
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

/** The look of every duck, and of what it is packed in: round from the beak towards the duck's right, and down from above. */
export const VIEW = camera(-58, 32);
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
/**
 * How far past an extra's edge its answer, hidden or not, still holds. Where a duck is drawn smallest
 * this has to be wider than a pixel and what it is blended with, or the edges of what the duck hides
 * shine through as thin lines.
 */
const HIDE_REACH = 6;
/** Sorts the duck's shadow under the duck, whatever their depths. */
const UNDER = 1e6;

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

/**
 * The plain duck as a picture of its own, cropped to the duck.
 * @param {number} pxPerUnit  how finely it is traced, in pixels to a unit of the model
 */
export function plainDuckPicture(pxPerUnit) {
  const tr = trace(surface, VIEW, pxPerUnit);
  const rgba = paintPicture(tr, rampsOf(optionById('colour', /** @type {string} */ (plainStyle().colour))));
  return { rgba, width: tr.width, height: tr.height };
}

/** The plain duck as a small picture of its own, for the browser tab, as a data URL. */
export function duckIconHref() {
  const { rgba, width, height } = plainDuckPicture(ICON_DETAIL);
  const png = encodePng(rgba, width, height);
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
    // Each drawing names its mask apart, for the page that holds several.
    drawn = drawDuck(style, `hidden${drawings.size}`);
    drawings.set(key, drawn);
  }
  return drawn;
}

/** @param {DuckStyle} style @param {string} maskId @returns {ReturnType<typeof render>} */
function drawDuck(style, maskId) {
  const colour = optionById('colour', /** @type {string} */ (style.colour));
  const bare = render([
    { type: 'decal', c: [0, 0, 0.3], normal: [0, 0, 1], r: 38, colour: '#000000', opacity: 0.09, bias: -UNDER },
    { type: 'picture', c: HEAD.centre, href: bodyPicture(colour), frame: bodyTrace().frame },
  ], VIEW);
  /** @type {Solid[]} */
  const extras = [];
  for (const kind of styleKinds) {
    const id = style[kind.id];
    const model = id ? optionById(kind.id, id).model : undefined;
    if (model) extras.push(...model(anchor).map(solid => ({ ...solid, tag: EXTRA_TAG })));
  }
  const worn = render(extras.map(clothAsPicture), VIEW);
  const bounds = union(bare.bounds, worn.bounds);
  const hidden = hiddenPart(extras);
  if (!hidden) return { defs: bare.defs + worn.defs, body: bare.body + worn.body, bounds, tagged: worn.tagged };
  // Clear everywhere the extras could reach, and as dark as the duck hides them in its picture.
  const w = bounds[2] - bounds[0], h = bounds[3] - bounds[1];
  const region = [bounds[0] - w, bounds[1] - h, 3 * w, 3 * h].map(r2);
  const [x0, y0, x1, y1] = hidden.frame;
  const mask = `<mask id="${maskId}" maskUnits="userSpaceOnUse" x="${region[0]}" y="${region[1]}" width="${region[2]}" height="${region[3]}">`
    + `<rect x="${region[0]}" y="${region[1]}" width="${region[2]}" height="${region[3]}" fill="#FFFFFF"/>`
    + `<image href="${hidden.href}" x="${r2(x0)}" y="${r2(y0)}" width="${r2(x1 - x0)}" height="${r2(y1 - y0)}" preserveAspectRatio="none"/></mask>`;
  return { defs: bare.defs + worn.defs + mask, body: `${bare.body}<g mask="url(#${maskId})">${worn.body}</g>`, bounds, tagged: worn.tagged };
}

/** Each cloth drawn so far, as a picture of it, by its shape and colours. @type {Map<string, Solid>} */
const cloths = new Map();

/**
 * A shell of cloth as a picture of it; any other solid as it is. Cloth is made of hundreds of little
 * faces, so each is drawn once, as an image that every duck wearing it shares.
 * @param {Solid} solid @returns {Solid}
 */
function clothAsPicture(solid) {
  if (solid.type !== 'shell') return solid;
  if (solid.behind) throw new Error('A shell with room between its two halves cannot be drawn as one picture.');
  const key = JSON.stringify(solid);
  let cloth = cloths.get(key);
  if (!cloth) {
    const drawing = render([solid], VIEW);
    const [x0, y0, x1, y1] = drawing.bounds;
    // With room for the faces' own outlines.
    const frame = /** @type {Bounds} */ ([x0 - 1, y0 - 1, x1 + 1, y1 + 1]);
    const points = solid.rings.flat();
    cloth = { type: 'picture', c: scale(points.reduce(add), 1 / points.length), href: drawingHref(drawing, frame), frame, bias: solid.bias, tag: solid.tag };
    cloths.set(key, cloth);
  }
  return cloth;
}

/**
 * A drawing as an image the page holds in memory, which stays crisp at any size.
 * @param {ReturnType<typeof render>} drawing @param {Bounds} box  the part of it the image shows
 */
export function drawingHref({ defs, body }, [x0, y0, x1, y1]) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[x0, y0, x1 - x0, y1 - y0].map(x => x.toFixed(1)).join(' ')}"><defs>${defs}</defs>${body}</svg>`;
  return URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
}

/**
 * How much of the extras the duck hides, as a picture to mask them with: opaque where the duck
 * lies in front of them, clear elsewhere; null where it hides none of them.
 * @param {Solid[]} extras
 * @returns {{ href: string, frame: Bounds } | null}
 */
function hiddenPart(extras) {
  const tr = bodyTrace();
  const { width, height, cover } = tr;
  const ahead = depthMap(extras, VIEW, tr);
  const px = (tr.frame[2] - tr.frame[0]) / width;
  const nearest = nearestWithin(HIDE_REACH / px, width, height, at => ahead[at] > -Infinity);
  const hide = new Float32Array(width * height);
  for (let at = 0; at < hide.length; at++) {
    // Beside an extra, as at its edge there.
    const on = nearest[at];
    if (on < 0 || cover[at] === 0 || cover[on] === 0) continue;
    hide[at] = cover[at] * Math.max(0, Math.min(1, (tr.depth[on] - ahead[on] - LEEWAY) / SOFT_DEPTH));
  }
  let i0 = width, j0 = height, i1 = -1, j1 = -1;
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      if (hide[j * width + i] === 0) continue;
      i0 = Math.min(i0, i); i1 = Math.max(i1, i);
      j0 = Math.min(j0, j); j1 = Math.max(j1, j);
    }
  }
  if (i1 < 0) return null;
  const w = i1 - i0 + 1, h = j1 - j0 + 1;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) rgba[(j * w + i) * 4 + 3] = Math.round(255 * hide[(j0 + j) * width + i0 + i]);
  }
  return {
    href: URL.createObjectURL(new Blob([encodePng(rgba, w, h)], { type: 'image/png' })),
    frame: [tr.frame[0] + i0 * px, tr.frame[1] + j0 * px, tr.frame[0] + (i1 + 1) * px, tr.frame[1] + (j1 + 1) * px],
  };
}

/**
 * For each pixel of a picture the nearest one `marked`, itself where it is, or -1 with none in `reach`.
 * Found in two sweeps, each pixel asking the neighbours already passed which theirs is.
 * @param {number} reach  in pixels @param {number} width @param {number} height
 * @param {(at: number) => boolean} marked
 */
function nearestWithin(reach, width, height, marked) {
  const nearest = Int32Array.from({ length: width * height }, (_, at) => (marked(at) ? at : -1));
  for (const way of [1, -1]) {
    for (let n = 0; n < nearest.length; n++) {
      const at = way > 0 ? n : nearest.length - 1 - n;
      const i = at % width, j = (at - i) / width;
      let best = nearest[at] < 0 ? Infinity : Math.hypot(nearest[at] % width - i, Math.floor(nearest[at] / width) - j);
      for (const [di, dj] of [[-1, 0], [-1, -1], [0, -1], [1, -1]]) {
        const ni = i + di * way, nj = j + dj * way;
        if (ni < 0 || nj < 0 || ni >= width || nj >= height) continue;
        const theirs = nearest[nj * width + ni];
        if (theirs < 0) continue;
        const away = Math.hypot(theirs % width - i, Math.floor(theirs / width) - j);
        if (away < best && away <= reach) [best, nearest[at]] = [away, theirs];
      }
    }
  }
  return nearest;
}

/** @param {number} x */
const r2 = x => Math.round(x * 100) / 100;

/** @type {import('./raymarch.js').Trace | null} */
let traced = null;

/** The bare duck, traced once. */
function bodyTrace() {
  traced ??= trace(surface, VIEW, DETAIL);
  return traced;
}

/** The bare duck in each body colour, as an image the page holds in memory. @type {Map<string, string>} */
const pictures = new Map();

/** @param {StyleOption} colour */
function bodyPicture(colour) {
  let href = pictures.get(colour.id);
  if (!href) {
    const tr = bodyTrace();
    href = URL.createObjectURL(new Blob([encodePng(paintPicture(tr, rampsOf(colour)), tr.width, tr.height)], { type: 'image/png' }));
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

/** The square that holds what is drawn, with a little room round it. @param {Bounds} box @returns {Bounds} */
export function squareAround(box) {
  const size = Math.max(box[2] - box[0], box[3] - box[1]) / 2 + MARGIN;
  const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
  return [cx - size, cy - size, cx + size, cy + size];
}
