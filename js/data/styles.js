// Everything a duck can be styled with. Each option carries its own look (`model`, or `body`
// and `shade` for colours) so the renderer only composes parts and never knows an option by name.
//
// premium — added to the duck's sale price, before research makes it worth more. Within a kind each pattern adds a good deal more than
//           the one before it, so that every find is felt as a big step up.
// uses    — hats and accessories: the materials (see materials.js) one of it is crafted from,
//           amounts by id. It is crafted onto the duck that wears it, and never kept.
// paint   — colours: the raw supplies (see supplies.js) the paint for one duck is mixed from,
//           amounts by id, the way real pigments are made: reds and yellows from iron, blues and
//           greens from copper, white from lime. It is mixed for the duck it goes on, and never
//           kept. The plain options have neither, and take nothing.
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
 * @property {number} premium  dollars it adds to a duck's price to begin with, always whole ones
 * @property {Record<string, number>} [uses]  hats and accessories: the materials one is crafted from, amounts by id
 * @property {Record<string, number>} [paint]  colour options: the raw supplies the paint for one duck is mixed from, amounts by id
 * @property {string} [body]   colour options: the vinyl's colour
 * @property {string} [shade]  colour options: its deeper tone, for the side in shadow
 * @property {(duck: DuckAnchor) => Solid[]} [model]  hats and accessories: their solids
 */

/**
 * @typedef {object} StyleKind
 * @property {string} id         key of this kind in a duck's style
 * @property {import('../lang.js').Localized} label
 * @property {boolean} optional  whether a duck may have none of this kind
 * @property {import('../lang.js').Localized | null} noneLabel  name of "none", read after the kind's own, for optional kinds
 * @property {'duck' | 'head'} iconFrame  what a picker button shows: the whole duck, or its head and the option
 * @property {StyleOption[]} options  in the order research finds them; the first option of a
 *   non-optional kind is the plain default, known from the start
 */

/** Paints a solid over a band worn round the neck, whose near half sorts forward by the band's own size. */
const OVER_BAND = 50;

/** @type {Material} */
const GOLD = { base: '#F5B800', light: '#FFE9A3', dark: '#A06A00' };
/** @type {Material} */
const BLACK = { base: '#2C2D33', light: '#6A6C78', dark: '#111114' };
/** @type {Material} */
const WHITE = { base: '#FFFFFF', light: '#FFFFFF', dark: '#B4B8C6' };

/** White cloth, its folds darker than those of a smooth white thing, or they would not show. @type {Material} */
const LINEN = { base: '#EEEDF4', light: '#FFFFFF', dark: '#83879F' };

/** @type {StyleOption[]} */
const colours = [
  { id: 'yellow', name: { en: 'Classic yellow', de: 'Klassisch gelb' }, premium: 0, body: '#FFD23F', shade: '#F2B705' },
  { id: 'red', name: { en: 'Cherry red', de: 'Kirschrot' }, premium: 2, paint: { metal: 1 }, body: '#FF6B6B', shade: '#E04848' },
  { id: 'blue', name: { en: 'Sky blue', de: 'Himmelblau' }, premium: 6, paint: { sand: 1, limestone: 1, copper: 1 }, body: '#5DB8FF', shade: '#2F93E6' },
  { id: 'mint', name: { en: 'Mint', de: 'Mintgrün' }, premium: 13, paint: { limestone: 3, copper: 1 }, body: '#62D9A6', shade: '#2FB67F' },
  { id: 'lavender', name: { en: 'Lavender', de: 'Lavendel' }, premium: 31, paint: { limestone: 3, copper: 1, metal: 1 }, body: '#B9A0FF', shade: '#9275F2' },
  { id: 'midnight', name: { en: 'Midnight', de: 'Mitternachtsblau' }, premium: 73, paint: { copper: 2, metal: 3 }, body: '#41466A', shade: '#2B2F4D' },
  { id: 'gold', name: { en: 'Solid gold', de: 'Massives Gold' }, premium: 180, paint: { copper: 6, metal: 2 }, body: '#E6B23C', shade: '#B5821F' },
];

/** @type {StyleOption[]} */
const hats = [
  {
    id: 'party', name: { en: 'Party hat', de: 'Partyhut' }, premium: 4, uses: { card: 1 },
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
    id: 'beanie', name: { en: 'Beanie', de: 'Strickmütze' }, premium: 6, uses: { yarn: 1 },
    model: duck => [
      { type: 'ellipsoid', c: add(duck.head.centre, [-1, 0, 14]), r: [24, 24, 16], mat: { base: '#2E86DE' } },
      { type: 'cylinder', c: add(duck.head.centre, [-1, 0, 10]), axis: [0, 0, 6], r: 24.6, mat: { base: '#1F6FBF' }, sleeve: true, bias: 30 },
      { type: 'ellipsoid', c: add(duck.head.centre, [-1, 0, 32]), r: [6.5, 6.5, 6.5], mat: WHITE },
    ],
  },
  {
    id: 'chef', name: { en: 'Chef’s toque', de: 'Kochmütze' }, premium: 14, uses: { fabric: 1, card: 1 },
    model: duck => [
      { type: 'cylinder', c: add(duck.head.centre, [-1, 0, 15]), axis: [0, 0, 12], r: 16.5, mat: WHITE },
      ...[30, 150, 270].map(yaw => /** @type {Solid} */ ({
        type: 'ellipsoid', c: add(add(duck.head.centre, [-1, 0, 31]), scale(dir(yaw, 0), 8.5)), r: [11, 11, 10], mat: WHITE,
      })),
      { type: 'ellipsoid', c: add(duck.head.centre, [-1, 0, 35]), r: [11.5, 11.5, 10], mat: WHITE },
    ],
  },
  {
    id: 'tophat', name: { en: 'Top hat', de: 'Zylinder' }, premium: 31, uses: { felt: 2, ribbon: 1, card: 1 },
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
    id: 'mortarboard', name: { en: 'Mortarboard', de: 'Doktorhut' }, premium: 66, uses: { yarn: 1, fabric: 2, card: 2 },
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
    id: 'crown', name: { en: 'Crown', de: 'Krone' }, premium: 144, uses: { felt: 1, wire: 3, 'gold-leaf': 2 },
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
    id: 'bowtie', name: { en: 'Bow tie', de: 'Fliege' }, premium: 4, uses: { ribbon: 1 },
    model: duck => {
      // A band round the neck, tied at the throat in a bow of cloth that stands upright off it.
      const band = duck.around(duck.neck.at, duck.neck.normal, 1.2);
      const throat = duck.rest(frontmost(band, [1, 0, 0]));
      // Right under the beak, but turned a little to the duck's right, or the beak would hide one wing.
      const facing = turn(unit([throat.normal[0], throat.normal[1], 0]), -8);
      const across = unit(cross([0, 0, 1], facing));
      const upward = cross(facing, across);
      // Its back rests on the neck, low enough to be clear of the head, which bulges out above it. Any
      // closer, or swept back further, and the wings sink in so far that the duck shows through them.
      const knot = add(throat.at, [2.5, 0, -5.5]);
      const round = 60;
      /**
       * A piece of cloth as a flattened tube running `out` from the knot: `at` says how far out, how
       * far forward and how far up each point lies, for how far along it is and which way round.
       * @param {Vec3} out @param {number} rows @param {(along: number, fore: number, up: number) => Vec3} at
       * @param {number} bias @returns {Solid}
       */
      const tube = (out, rows, at, bias) => {
        const fore = unit(cross(out, upward));
        const rings = Array.from({ length: rows + 1 }, (_, row) => Array.from({ length: round }, (_, i) => {
          const turned = -2 * Math.PI * i / round;
          const [o, f, u] = at(row / rows, Math.cos(turned), Math.sin(turned));
          return add(knot, add(scale(out, o), add(scale(fore, f), scale(upward, u))));
        }));
        return { type: 'shell', rings, mat: LINEN, bias };
      };
      // Gathered flat at the knot, with pleats that fan out from there, puffed up on the way and
      // flat again at the end, which is cut in a little. Swept back, following the neck round.
      /** @param {number} side @returns {Solid} */
      const wing = side => tube(unit(add(scale(across, side), scale(facing, -0.1))), 24, (along, fore, up) => {
        const wide = 2.4 + 5.6 * Math.sin(along * Math.PI / 2) ** 1.4;
        const thick = 2.6 * Math.sin(Math.PI * Math.min(1, along * 0.9 + 0.1)) ** 0.7;
        const pleat = 0.75 * Math.cos(up * Math.PI * 3) * (1 - along * 0.75) * Math.min(1, (1 - along) * 8);
        return [14 * along * (1 - 0.16 * along * (1 - up * up)), fore * (thick + pleat), up * wide];
      }, OVER_BAND + 1);
      // What holds it together: a strip of the same cloth wrapped round the middle.
      const strip = tube(across, 12, (along, fore, up) => {
        const x = 2 * along - 1, full = Math.sqrt(1 - x ** 6) * (1 + 0.07 * Math.cos(x * Math.PI * 3));
        return [2.7 * x, fore * 3.3 * full, up * 3.9 * full];
      }, OVER_BAND + 2);
      return [
        shadowRound(duck, duck.neck.at, duck.neck.normal, 3.6),
        { type: 'loop', points: band.map(p => add(p, [0, 0, -0.6])), colour: LINEN.dark, width: 2.8, flat: true },
        { type: 'loop', points: band, colour: LINEN.base, width: 2.4, flat: true },
        wing(1), wing(-1), strip,
      ];
    },
  },
  {
    id: 'cape', name: { en: 'Cape', de: 'Cape' }, premium: 6, uses: { fabric: 1 },
    model: duck => {
      // A band round the neck, knotted at the throat, with a cloth hanging from it at the sides and
      // the back: the cloth widens towards its hem, falls in folds, lies on whatever is under it and
      // lifts off behind.
      const band = duck.around(duck.neck.at, duck.neck.normal, 1.4);
      const front = band.indexOf(frontmost(band, [1, 0, 0])), bare = 14;
      const seam = [...band.slice(front), ...band.slice(0, front)].slice(bare, -bare);
      const red = { base: '#C2182F', light: '#DE3A4C', dark: '#6E0A1C' }, lining = { base: '#8E1228', light: '#A82A3C', dark: '#4E0714' };
      const rows = 20, mix = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t;
      const ease = (/** @type {number} */ t) => { const s = Math.max(0, Math.min(1, t)); return s * s * (3 - 2 * s); };
      /** The cloth `down` from its seam, at nought, to its hem, at one. @param {Vec3} sewn @param {number} i @param {number} down @returns {Vec3} */
      const at = (sewn, i, down) => {
        const side = 1 - 2 * i / (seam.length - 1), bow = side * 1.45, wide = ease(down);
        const fold = 2 * Math.sin(side * 13 + 0.6) * ease(down * 1.3);
        /** @type {Vec3} */
        const flying = [
          mix(14, -44, down) + down * (5 * Math.cos(bow) - 4 * Math.abs(side)),
          (mix(29, 32, wide) + fold) * Math.sin(bow),
          51 + 7 * ease((down - 0.35) / 0.65) - 5 * ease((down - 0.8) / 0.2) - mix(14, 25, wide) * (1 - Math.cos(bow)) + fold * Math.cos(bow),
        ];
        const loose = ease(down / 0.22);
        const p = add(scale(sewn, 1 - loose), scale(flying, loose));
        const under = duck.rest(p), clear = 1.8;
        return dot(sub(p, under.at), under.normal) < clear ? add(under.at, scale(under.normal, clear)) : p;
      };
      const rings = Array.from({ length: rows + 1 }, (_, row) => seam.map((sewn, i) => at(sewn, i, 1 - row / rows)));
      const throat = duck.rest(band[front]);
      return [
        { type: 'shell', rings, mat: red, inside: lining, open: true, bias: -20 },
        { type: 'loop', points: band.map(p => add(p, [0, 0, -0.7])), colour: red.dark, width: 3.6, flat: true },
        { type: 'loop', points: band, colour: red.base, width: 3.2, flat: true },
        { type: 'ellipsoid', c: add(throat.at, scale(throat.normal, 2)), r: [3, 3.8, 3.8], mat: red, bias: OVER_BAND + 1, shine: 0 },
      ];
    },
  },
  {
    id: 'sunglasses', name: { en: 'Sunglasses', de: 'Sonnenbrille' }, premium: 11, uses: { glass: 2, wire: 1 },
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
    id: 'monocle', name: { en: 'Monocle', de: 'Monokel' }, premium: 24, uses: { glass: 1, wire: 1, 'gold-leaf': 1 },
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
    id: 'pearls', name: { en: 'Pearl necklace', de: 'Perlenkette' }, premium: 53, uses: { yarn: 1, glass: 5, wire: 1 },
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
    id: 'goldchain', name: { en: 'Gold chain', de: 'Goldkette' }, premium: 115, uses: { wire: 3, 'gold-leaf': 2 },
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
    iconFrame: 'duck', options: colours,
  },
  {
    id: 'hat', label: { en: 'Hat', de: 'Hut' }, optional: true, noneLabel: { en: 'None', de: 'Keiner' },
    iconFrame: 'head', options: hats,
  },
  {
    id: 'accessory', label: { en: 'Accessory', de: 'Accessoire' }, optional: true, noneLabel: { en: 'Nothing', de: 'Nichts' },
    iconFrame: 'head', options: accessories,
  },
];

/** The patterns research has to find for a kind, in order: every option but the plain default. @param {StyleKind} kind */
export function patternsOf(kind) {
  return kind.optional ? kind.options : kind.options.slice(1);
}

/** Every pattern there is to find, kind by kind. */
export const patterns = styleKinds.flatMap(patternsOf);
