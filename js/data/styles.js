// Everything a duck can be styled with. Each option carries its own look (`model`, or `body`
// and `shade` for colours) so the renderer only composes parts and never knows an option by name.
//
// premium      — added to the duck's sale price. Within a kind each pattern adds a good deal more
//                than the one before it, so that every find is felt as a big step up.
// researchCost — what research pays to find the pattern; zero means known from the start.
//                Research finds patterns cheapest first. The costs climb faster than the
//                premiums do, so that finds stay as far apart as income grows; climbing as slowly,
//                each find would pay for the next ever sooner.
// recipe       — hats and accessories: the materials (see materials.js) crafting it takes, and
//                how many one go makes. A duck wearing one takes one of it from the storeroom.
// paint        — colours: the paint (see materials.js) a duck of it is coated with, one coat a
//                duck, straight from the paint on hand. The plain options have neither, and take
//                nothing.
//
// A model is built from solids (see ui/solid.js) in the duck's own space: +x where the beak
// points, +y the duck's left, +z up. Everything is placed against the duck, which the renderer
// hands over as an anchor (its head, its neck, its surface), so a model never depends on where
// the duck's parts happen to be.

import { add, cross, dir, dot, length, scale, sub, turn, unit } from '../vec3.js';

/** @typedef {import('../vec3.js').Vec3} Vec3 */
/** @typedef {import('../ui/solid.js').Solid} Solid */
/** @typedef {import('../ui/solid.js').Material} Material */

/**
 * The duck as the models see it: where its head is, and how to sit on its surface.
 * @typedef {object} DuckAnchor
 * @property {{ centre: Vec3, radius: number }} head  the head, a sphere
 * @property {(yaw: number, pitch: number, out?: number) => Vec3} onHead
 *   the point on the head `yaw` degrees round from the beak towards the duck's left and `pitch`
 *   degrees up from level, or `out` beyond it
 * @property {{ at: Vec3, normal: Vec3 }} neck  a plane across the neck, where a collar sits
 * @property {(at: Vec3, normal: Vec3, out?: number) => Vec3[]} around
 *   the loop where the plane through `at` (inside the duck), facing `normal`, cuts its surface; `out` outside it
 * @property {(p: Vec3, out?: number) => { at: Vec3, normal: Vec3 }} rest
 *   the point of the surface nearest `p`, `out` outside it, and which way the surface faces there
 */

/**
 * @typedef {object} StyleOption
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {number} premium
 * @property {number} researchCost
 * @property {import('./materials.js').Recipe | null} recipe  null for what is not crafted
 * @property {string} [paint]  colour options: the material a duck of it is coated with
 * @property {string} [body]   colour options: the vinyl's colour
 * @property {string} [shade]  colour options: its deeper tone, for the side in shadow
 * @property {(duck: DuckAnchor) => Solid[]} [model]  hats and accessories: their solids
 */

/**
 * @typedef {object} StyleKind
 * @property {string} id         key of this kind in a duck's style
 * @property {import('../lang.js').Localized} label
 * @property {boolean} optional  whether a duck may have none of this kind
 * @property {import('../lang.js').Localized | null} noneLabel  name of "none", for optional kinds
 * @property {import('../lang.js').Localized | null} stocked  what one of a crafted option is called in the storeroom, from its `name`; null for a kind nothing of is crafted
 * @property {'duck' | 'head'} iconFrame  what a picker button shows: the whole duck, or its head and the option
 * @property {StyleOption[]} options  the first option of a non-optional kind is the plain default
 */

/** Paints a solid over a band worn round the neck, whose near half sorts forward by the band's own size. */
const OVER_BAND = 50;

/** @type {Material} */
const GOLD = { base: '#F5B800', light: '#FFE9A3', dark: '#A06A00' };
/** @type {Material} */
const BLACK = { base: '#2C2D33', light: '#6A6C78', dark: '#111114' };
/** @type {Material} */
const WHITE = { base: '#FFFFFF', light: '#FFFFFF', dark: '#B4B8C6' };

/** @type {StyleOption[]} */
const colours = [
  { id: 'yellow', name: { en: 'Classic yellow', de: 'Klassisch gelb' }, premium: 0, researchCost: 0, recipe: null, body: '#FFD23F', shade: '#F2B705' },
  { id: 'red', name: { en: 'Cherry red', de: 'Kirschrot' }, premium: 1.5, researchCost: 20, recipe: null, paint: 'red-paint', body: '#FF6B6B', shade: '#E04848' },
  { id: 'blue', name: { en: 'Sky blue', de: 'Himmelblau' }, premium: 3.5, researchCost: 70, recipe: null, paint: 'blue-paint', body: '#5DB8FF', shade: '#2F93E6' },
  { id: 'mint', name: { en: 'Mint', de: 'Mintgrün' }, premium: 8, researchCost: 100, recipe: null, paint: 'mint-paint', body: '#62D9A6', shade: '#2FB67F' },
  { id: 'lavender', name: { en: 'Lavender', de: 'Lavendel' }, premium: 18, researchCost: 750, recipe: null, paint: 'lavender-paint', body: '#B9A0FF', shade: '#9275F2' },
  { id: 'midnight', name: { en: 'Midnight', de: 'Mitternachtsblau' }, premium: 42, researchCost: 2600, recipe: null, paint: 'midnight-paint', body: '#41466A', shade: '#2B2F4D' },
  { id: 'gold', name: { en: 'Solid gold', de: 'Massives Gold' }, premium: 96, researchCost: 13000, recipe: null, paint: 'gold-paint', body: '#E6B23C', shade: '#B5821F' },
];

/** @type {StyleOption[]} */
const hats = [
  {
    id: 'party', name: { en: 'Party hat', de: 'Partyhut' }, premium: 2.5, researchCost: 30, recipe: { uses: { card: 1 }, makes: 2 },
    model: duck => {
      const base = add(duck.head.centre, [-3, 0, 19]);
      /** @type {Vec3} */
      const axis = [-7, 0, 33];
      const up = unit(axis);
      const back = unit(cross([0, 1, 0], up));
      const radius = 14;
      /** @type {Solid[]} */
      const solids = [
        { type: 'cylinder', c: base, axis, r0: radius, r1: 0, mat: { base: '#7B5CFF' } },
        { type: 'ring', c: add(base, scale(up, 0.8)), normal: up, r: radius + 0.2, colour: '#5A3FE0', width: 3.2 },
        { type: 'ellipsoid', c: add(add(base, axis), scale(up, 3)), r: [4.8, 4.8, 4.8], mat: { base: '#FF5C8A' } },
      ];
      // Sprinkles on the cone: how far up it, round which way, and their colour.
      /** @type {[number, number, string][]} */
      const sprinkles = [[0.25, 200, '#FFD23F'], [0.45, 250, '#FF5C8A'], [0.62, 300, '#62D9A6'], [0.3, 320, '#5DB8FF'],
        [0.5, 150, '#FFD23F'], [0.2, 100, '#62D9A6'], [0.4, 40, '#5DB8FF']];
      for (const [height, deg, colour] of sprinkles) {
        const t = deg * Math.PI / 180;
        const out = add(scale(back, Math.cos(t)), scale([0, 1, 0], Math.sin(t)));
        const at = add(add(base, scale(axis, height)), scale(out, radius * (1 - height)));
        solids.push({ type: 'ellipsoid', c: at, r: [2.2, 2.2, 2.2], mat: { base: colour }, shine: 0.3 });
      }
      return solids;
    },
  },
  {
    id: 'beanie', name: { en: 'Beanie', de: 'Strickmütze' }, premium: 5, researchCost: 150, recipe: { uses: { yarn: 1 }, makes: 1 },
    model: duck => [
      { type: 'ellipsoid', c: add(duck.head.centre, [-1, 0, 14]), r: [24, 24, 16], mat: { base: '#2E86DE' } },
      { type: 'cylinder', c: add(duck.head.centre, [-1, 0, 10]), axis: [0, 0, 6], r: 24.6, mat: { base: '#1F6FBF' }, sleeve: true, bias: 30 },
      { type: 'ellipsoid', c: add(duck.head.centre, [-1, 0, 32]), r: [6.5, 6.5, 6.5], mat: WHITE },
    ],
  },
  {
    id: 'chef', name: { en: 'Chef’s toque', de: 'Kochmütze' }, premium: 10, researchCost: 500, recipe: { uses: { fabric: 1 }, makes: 1 },
    model: duck => [
      { type: 'cylinder', c: add(duck.head.centre, [-1, 0, 15]), axis: [0, 0, 12], r: 16.5, mat: WHITE },
      ...[30, 150, 270].map(yaw => /** @type {Solid} */ ({
        type: 'ellipsoid', c: add(add(duck.head.centre, [-1, 0, 31]), scale(dir(yaw, 0), 8.5)), r: [11, 11, 10], mat: WHITE,
      })),
      { type: 'ellipsoid', c: add(duck.head.centre, [-1, 0, 35]), r: [11.5, 11.5, 10], mat: WHITE },
    ],
  },
  {
    id: 'tophat', name: { en: 'Top hat', de: 'Zylinder' }, premium: 20, researchCost: 1700, recipe: { uses: { felt: 2 }, makes: 1 },
    model: duck => {
      const base = add(duck.head.centre, [0, 0, 18]);
      return [
        { type: 'cylinder', c: base, axis: [0, 0, 2.2], r: 21, mat: BLACK },
        { type: 'cylinder', c: add(base, [0, 0, 2.2]), axis: [0, 0, 28], r0: 13.5, r1: 14.5, mat: BLACK },
        // The band sits on the crown's lower edge, so it is painted after the crown above it.
        { type: 'cylinder', c: add(base, [0, 0, 2.2]), axis: [0, 0, 6], r0: 13.8, r1: 14, mat: { base: '#D7263D' }, sleeve: true, bias: 40 },
      ];
    },
  },
  {
    id: 'mortarboard', name: { en: 'Mortarboard', de: 'Doktorhut' }, premium: 40, researchCost: 5800, recipe: { uses: { card: 1, fabric: 1 }, makes: 1 },
    model: duck => {
      const top = add(duck.head.centre, [-1, 0, 24]);
      const half = 18;
      /** @type {[Vec3, Vec3, Vec3]} */
      const edges = [turn([half, 0, 0], 45), turn([0, half, 0], 45), [0, 0, 1.3]];
      // The tassel hangs from the corner nearest the duck's right side.
      const corner = add(top, scale(add(edges[0], edges[1]), -0.95));
      return [
        { type: 'cylinder', c: add(duck.head.centre, [-1, 0, 14]), axis: [0, 0, 9], r: 17, mat: BLACK },
        { type: 'box', c: top, e: edges, mat: { base: '#383A42', light: '#6E717E', dark: '#18191D' } },
        { type: 'ellipsoid', c: add(top, [0, 0, 1.8]), r: [2.2, 2.2, 1.4], mat: GOLD },
        { type: 'line', points: [add(top, [0, 0, 1.8]), add(corner, [0, 0, 1.4]), add(corner, [0, 0, -8])], colour: '#E0A800', width: 1.4, bias: 2 },
        { type: 'ellipsoid', c: add(corner, [0, 0, -10]), r: [1.8, 1.8, 3.6], mat: GOLD, bias: 2 },
      ];
    },
  },
  {
    id: 'crown', name: { en: 'Crown', de: 'Krone' }, premium: 80, researchCost: 20000, recipe: { uses: { 'gold-leaf': 2 }, makes: 1 },
    model: duck => {
      const base = add(duck.head.centre, [-1, 0, 15]);
      const height = 10, radius = 17;
      const rim = add(base, [0, 0, height]);
      // The middle jewel faces the viewer, a rod stands between each two jewels, and the rods reach
      // this far over the rim.
      const facing = -58, spacing = 45, reach = 11;
      /** @type {Solid[]} */
      const solids = [
        { type: 'cylinder', c: base, axis: [0, 0, height], r: radius, mat: GOLD },
        { type: 'ellipsoid', c: add(rim, [0, 0, -0.5]), r: [radius - 1.6, radius - 1.6, 5.5], mat: { base: '#B01E33' }, shine: 0 },
        { type: 'ellipsoid', c: add(rim, [0, 0, 5.6]), r: [2.2, 2.2, 2.2], mat: GOLD, shine: 0.3 },
      ];
      // Each rod runs up the band's side from its foot, so it is drawn over the band where it
      // stands before it and hidden by the band where it stands behind it.
      for (let yaw = facing + spacing / 2; yaw < facing + 360; yaw += spacing) {
        const foot = add(base, scale(dir(yaw, 0), radius));
        solids.push(
          { type: 'cylinder', c: foot, axis: [0, 0, height + reach], r: 1.2, mat: GOLD },
          { type: 'ellipsoid', c: add(foot, [0, 0, height + reach + 1]), r: [2.1, 2.1, 2.1], mat: GOLD, shine: 0.3 },
        );
      }
      for (const [step, colour] of /** @type {[number, string][]} */ ([[-1, '#2FB67F'], [0, '#D7263D'], [1, '#2E86DE']])) {
        const at = add(add(base, [0, 0, height / 2]), scale(dir(facing + step * spacing, 0), radius + 0.4));
        solids.push({ type: 'ellipsoid', c: at, r: [2.4, 2.4, 2.4], mat: { base: colour }, shine: 0.35, bias: 1 });
      }
      return solids;
    },
  },
];

/** @type {StyleOption[]} */
const accessories = [
  {
    id: 'bowtie', name: { en: 'Bow tie', de: 'Fliege' }, premium: 2, researchCost: 45, recipe: { uses: { ribbon: 1 }, makes: 2 },
    model: duck => {
      // A band round the neck, tied at the throat in a stiff bow that stands upright off it.
      const band = duck.around(duck.neck.at, duck.neck.normal, 1.2);
      const throat = duck.rest(frontmost(band, [1, 0, 0]));
      const facing = unit([throat.normal[0], throat.normal[1], 0]);
      const across = unit(cross([0, 0, 1], facing));
      const upward = cross(facing, across);
      const knot = add(throat.at, scale(facing, 3.6));
      const red = { base: '#D7263D' };
      /** @param {number} side @returns {Solid} */
      const wing = side => {
        // Swept back a little, following the neck round.
        const out = unit(add(scale(across, side), scale(facing, -0.27)));
        return { type: 'ellipsoid', c: add(knot, scale(out, 6.5)), axes: [cross(out, upward), out, upward], r: [2.6, 7, 6], mat: red, bias: OVER_BAND + 1 };
      };
      return [
        shadowRound(duck, duck.neck.at, duck.neck.normal, 3.6),
        { type: 'loop', points: band, colour: '#B01E33', width: 2.6, flat: true },
        wing(1), wing(-1),
        { type: 'ellipsoid', c: add(knot, scale(facing, 0.8)), axes: [facing, across, upward], r: [3.2, 3.2, 3.8], mat: { base: '#A81C2F' }, bias: OVER_BAND + 2 },
      ];
    },
  },
  {
    id: 'scarf', name: { en: 'Scarf', de: 'Schal' }, premium: 4, researchCost: 230, recipe: { uses: { yarn: 1 }, makes: 1 },
    model: duck => {
      // A soft striped band wound round the neck: its lower edge shows under it as the wool's thickness.
      const wrap = duck.around(duck.neck.at, duck.neck.normal, 3.2);
      const under = wrap.map(p => add(p, [0, 0, -1.6]));
      const knit = { base: '#14A8A3' };
      const soft = { bias: OVER_BAND + 1, shine: 0.04 };
      // Knotted at the front, a little to the duck's right, its two ends hanging down the chest.
      const knot = duck.rest(frontmost(wrap, unit([0.75, -0.65, 0])), 3.4);
      /** @param {Vec3} offset @param {number} length */
      const end = (offset, length) => lying(duck.rest(add(knot.at, offset), 1.6), [0, 0, -1], [1.4, length, 4.4], knit, soft);
      return [
        shadowRound(duck, duck.neck.at, duck.neck.normal, 9.5),
        { type: 'loop', points: under, colour: '#0A6F6C', width: 8, flat: true },
        { type: 'loop', points: wrap, colour: '#14A8A3', width: 8, flat: true },
        { type: 'loop', points: wrap, colour: '#D9F7F3', width: 8, dash: '2.2 3.4', flat: true },
        end([2.5, -1.5, -10], 9), end([-1, 2.5, -12], 8),
        lying(knot, [0, 0, -1], [2.6, 5, 5.4], knit, { ...soft, bias: OVER_BAND + 2 }),
      ];
    },
  },
  {
    id: 'sunglasses', name: { en: 'Sunglasses', de: 'Sonnenbrille' }, premium: 8, researchCost: 1100, recipe: { uses: { wire: 1, glass: 2 }, makes: 1 },
    model: duck => {
      const lens = (/** @type {number} */ yaw) => {
        const facing = dir(yaw, 14);
        const across = unit(cross([0, 0, 1], facing));
        return /** @type {Solid} */ ({
          type: 'ellipsoid', c: duck.onHead(yaw, 14, 1.4), axes: [facing, across, cross(facing, across)],
          r: [1.6, 9, 8.5], mat: { base: '#1C1C1F', light: '#55565E', dark: '#08080A' }, shine: 0.35, bias: 2,
        });
      };
      const from = duck.onHead(-16, 17, 2.4), to = duck.onHead(16, 17, 2.4);
      return [
        lens(-32), lens(32),
        { type: 'cylinder', c: from, axis: sub(to, from), r: 1.1, mat: BLACK, bias: 2 },
      ];
    },
  },
  {
    id: 'monocle', name: { en: 'Monocle', de: 'Monokel' }, premium: 16, researchCost: 3900, recipe: { uses: { glass: 1, 'gold-leaf': 1 }, makes: 1 },
    model: duck => {
      const yaw = -32, pitch = 14;
      const rim = duck.onHead(yaw, pitch, 1.8);
      // Its chain runs down the cheek to the chest on the same side.
      const end = duck.rest(add(duck.neck.at, [10, -16, -8]), 0.8).at;
      return [
        { type: 'decal', c: rim, normal: dir(yaw, pitch), r: 8.4, colour: '#FFFFFF', opacity: 0.22, bias: 3 },
        { type: 'ring', c: rim, normal: dir(yaw, pitch), r: 8.6, colour: '#C9A227', width: 1.8, bias: 3 },
        { type: 'line', points: [duck.onHead(yaw, pitch - 20, 2), duck.onHead(-38, -30, 2.4), end], colour: '#C9A227', width: 1 },
      ];
    },
  },
  {
    id: 'pearls', name: { en: 'Pearl necklace', de: 'Perlenkette' }, premium: 32, researchCost: 8800, recipe: { uses: { glass: 5, wire: 1 }, makes: 1 },
    model: duck => {
      // Worn as low as the gold chain, the pearls strung round it from the one at the front, which is the largest.
      const at = add(duck.neck.at, [-2, 0, -5]);
      const facing = unit(add(duck.neck.normal, [0.3, 0, 0]));
      const radius = 2.3;
      const strand = duck.around(at, facing, radius * 0.8);
      const pearl = { base: '#F6F1E7', light: '#FFFFFF', dark: '#A9A193' };
      return [
        shadowRound(duck, at, facing, 4.2),
        ...spacedAlong(strand, frontmost(strand, [1, 0, 0]), radius * 2.1).map((c, i) => /** @type {Solid} */ ({
          type: 'ellipsoid', c, r: Array(3).fill(i === 0 ? radius * 1.35 : radius), mat: pearl, shine: 0.55, bias: OVER_BAND + 1,
        })),
      ];
    },
  },
  {
    id: 'goldchain', name: { en: 'Gold chain', de: 'Goldkette' }, premium: 64, researchCost: 16000, recipe: { uses: { 'gold-leaf': 2, wire: 1 }, makes: 1 },
    model: duck => {
      // Worn lower than a collar, so it drapes forward onto the chest.
      const at = add(duck.neck.at, [-2, 0, -5]);
      const facing = unit(add(duck.neck.normal, [0.3, 0, 0]));
      const chain = duck.around(at, facing, 1.4);
      const front = frontmost(chain, [1, 0, 0]);
      const coin = duck.rest(add(front, [0, 0, -5]), 0.9);
      return [
        shadowRound(duck, at, facing, 3.8),
        { type: 'loop', points: chain, colour: '#E0A800', width: 2.8, dash: '2.6 1' },
        { type: 'line', points: [front, coin.at], colour: '#C99400', width: 1.3, bias: OVER_BAND + 1 },
        { type: 'cylinder', c: coin.at, axis: scale(coin.normal, 1.4), r: 4.6, mat: GOLD, bias: OVER_BAND + 2 },
      ];
    },
  },
];

/**
 * Points round a loop, `spacing` apart as measured along it and evened out to close it, the first
 * at `start`, one of the loop's own points.
 * @param {Vec3[]} loop @param {Vec3} start @param {number} spacing @returns {Vec3[]}
 */
function spacedAlong(loop, start, spacing) {
  const from = loop.indexOf(start);
  if (from < 0) throw new Error('A loop is walked from one of its own points.');
  const ring = [...loop.slice(from), ...loop.slice(0, from)];
  const lengths = ring.map((p, i) => length(sub(ring[(i + 1) % ring.length], p)));
  const total = lengths.reduce((sum, l) => sum + l, 0);
  const count = Math.max(1, Math.round(total / spacing));
  const step = total / count;
  /** @type {Vec3[]} */
  const points = [];
  let walked = 0;
  for (let i = 0; i < ring.length && points.length < count; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    while (points.length < count && points.length * step <= walked + lengths[i]) {
      points.push(add(a, scale(sub(b, a), (points.length * step - walked) / lengths[i])));
    }
    walked += lengths[i];
  }
  return points;
}

/** The point of a loop furthest in a direction. @param {Vec3[]} loop @param {Vec3} way */
function frontmost(loop, way) {
  return loop.reduce((best, p) => (dot(p, way) > dot(best, way) ? p : best));
}

/**
 * An ellipsoid lying on the duck where `rest` found its surface, its length running `along`
 * as nearly as the surface allows. Radii are its thickness, length and width.
 * @param {{ at: Vec3, normal: Vec3 }} rest @param {Vec3} along @param {Vec3} r @param {Material} mat
 * @param {{ bias?: number, shine?: number }} [placement]
 * @returns {Solid}
 */
function lying(rest, along, r, mat, placement = {}) {
  const n = rest.normal;
  const length = unit(sub(along, scale(n, dot(along, n))));
  return { type: 'ellipsoid', c: rest.at, axes: [n, length, cross(n, length)], r, mat, ...placement };
}

/**
 * The soft shadow a band worn round the duck casts on it, just below the band: `width` as wide,
 * round the loop that `at` and `facing` give `duck.around`.
 * @param {DuckAnchor} duck @param {Vec3} at @param {Vec3} facing @param {number} width @returns {Solid}
 */
function shadowRound(duck, at, facing, width) {
  const points = duck.around(at, facing, 0.3).map(p => add(p, [0, 0, -1.4]));
  return { type: 'loop', points, colour: '#000000', width, opacity: 0.18, flat: true, bias: -1 };
}

/** @type {StyleKind[]} */
export const styleKinds = [
  {
    id: 'colour', label: { en: 'Colour', de: 'Farbe' }, optional: false, noneLabel: null,
    stocked: null,
    iconFrame: 'duck', options: colours,
  },
  {
    id: 'hat', label: { en: 'Hat', de: 'Hut' }, optional: true, noneLabel: { en: 'No hat', de: 'Kein Hut' },
    stocked: { en: ({ name }) => name, de: ({ name }) => name },
    iconFrame: 'head', options: hats,
  },
  {
    id: 'accessory', label: { en: 'Accessory', de: 'Accessoire' }, optional: true, noneLabel: { en: 'Nothing', de: 'Nichts' },
    stocked: { en: ({ name }) => name, de: ({ name }) => name },
    iconFrame: 'head', options: accessories,
  },
];
