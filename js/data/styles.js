// Everything a duck can be styled with. Each option carries its own look (`model`, or `body`
// and `shade` for colours) so the renderer only composes parts and never knows an option by name.
//
// premium    — added to the duck's sale price
// unlockCost — price of the pattern; zero means available from the start
// material   — what one is made of, in units of craft supplies: what the workshop uses to make
//              it, and what its ready-made price is reckoned from. Colours are moulded into the
//              vinyl and take none.
//
// A model is built from solids (see ui/solid.js) in the duck's own space: +x where the beak
// points, +y the duck's left, +z up. Everything is placed against the head, which the renderer
// hands over as an anchor, so a model never depends on where the head happens to be.

import { add, cross, dir, scale, sub, turn, unit } from '../vec3.js';

/** @typedef {import('../vec3.js').Vec3} Vec3 */
/** @typedef {import('../ui/solid.js').Solid} Solid */
/** @typedef {import('../ui/solid.js').Material} Material */

/**
 * The duck's head, a sphere, as the models see it.
 * @typedef {object} HeadAnchor
 * @property {Vec3} centre
 * @property {number} radius
 * @property {(yaw: number, pitch: number, out?: number) => Vec3} point
 *   the point on the head's surface `yaw` degrees round from the beak towards the duck's left
 *   and `pitch` degrees up from level, or `out` beyond the surface
 */

/**
 * @typedef {object} StyleOption
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {number} premium
 * @property {number} unlockCost
 * @property {number} material
 * @property {string} [body]   colour options: the vinyl's colour
 * @property {string} [shade]  colour options: its deeper tone, for wings and shadow
 * @property {(head: HeadAnchor) => Solid[]} [model]  hats and accessories: their solids
 */

/**
 * @typedef {object} StyleKind
 * @property {string} id         key of this kind in a duck's style
 * @property {import('../lang.js').Localized} label
 * @property {boolean} optional  whether a duck may have none of this kind
 * @property {import('../lang.js').Localized | null} noneLabel  name of "none", for optional kinds
 * @property {'duck' | 'head'} iconFrame  what a picker button shows: the whole duck, or its head and the option
 * @property {StyleOption[]} options  the first option of a non-optional kind is the plain default
 */

/** Paints a solid over the head, for things worn under the chin that the head would otherwise hide. */
const OVER_HEAD = 100;

/** @type {Material} */
const GOLD = { base: '#F5B800', light: '#FFE9A3', dark: '#A06A00' };
/** @type {Material} */
const BLACK = { base: '#2C2D33', light: '#6A6C78', dark: '#111114' };
/** @type {Material} */
const WHITE = { base: '#FFFFFF', light: '#FFFFFF', dark: '#B4B8C6' };

/** @type {StyleOption[]} */
const colours = [
  { id: 'yellow', name: { en: 'Classic yellow', de: 'Klassisch gelb' }, premium: 0, unlockCost: 0, material: 0, body: '#FFD23F', shade: '#F2B705' },
  { id: 'red', name: { en: 'Cherry red', de: 'Kirschrot' }, premium: 0.3, unlockCost: 0, material: 0, body: '#FF6B6B', shade: '#E04848' },
  { id: 'blue', name: { en: 'Sky blue', de: 'Himmelblau' }, premium: 0.3, unlockCost: 0, material: 0, body: '#5DB8FF', shade: '#2F93E6' },
  { id: 'mint', name: { en: 'Mint', de: 'Mintgrün' }, premium: 0.4, unlockCost: 12, material: 0, body: '#62D9A6', shade: '#2FB67F' },
  { id: 'pink', name: { en: 'Bubblegum', de: 'Kaugummirosa' }, premium: 0.5, unlockCost: 25, material: 0, body: '#FF94C8', shade: '#EC69A8' },
  { id: 'lavender', name: { en: 'Lavender', de: 'Lavendel' }, premium: 0.6, unlockCost: 50, material: 0, body: '#B9A0FF', shade: '#9275F2' },
  { id: 'midnight', name: { en: 'Midnight', de: 'Mitternachtsblau' }, premium: 0.9, unlockCost: 120, material: 0, body: '#41466A', shade: '#2B2F4D' },
  { id: 'gold', name: { en: 'Solid gold', de: 'Massives Gold' }, premium: 1.8, unlockCost: 400, material: 0, body: '#E6B23C', shade: '#B5821F' },
];

/** @type {StyleOption[]} */
const hats = [
  {
    id: 'party', name: { en: 'Party hat', de: 'Partyhut' }, premium: 0.5, unlockCost: 0, material: 2,
    model: head => {
      const base = add(head.centre, [-3, 0, 19]);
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
    id: 'beanie', name: { en: 'Beanie', de: 'Strickmütze' }, premium: 0.6, unlockCost: 15, material: 2,
    model: head => [
      { type: 'ellipsoid', c: add(head.centre, [-1, 0, 14]), r: [24, 24, 16], mat: { base: '#2E86DE' } },
      { type: 'cylinder', c: add(head.centre, [-1, 0, 10]), axis: [0, 0, 6], r: 24.6, mat: { base: '#1F6FBF' }, sleeve: true, bias: 30 },
      { type: 'ellipsoid', c: add(head.centre, [-1, 0, 32]), r: [6.5, 6.5, 6.5], mat: WHITE },
    ],
  },
  {
    id: 'chef', name: { en: 'Chef’s toque', de: 'Kochmütze' }, premium: 0.8, unlockCost: 40, material: 3,
    model: head => [
      { type: 'cylinder', c: add(head.centre, [-1, 0, 15]), axis: [0, 0, 12], r: 16.5, mat: WHITE },
      ...[30, 150, 270].map(yaw => /** @type {Solid} */ ({
        type: 'ellipsoid', c: add(add(head.centre, [-1, 0, 31]), scale(dir(yaw, 0), 8.5)), r: [11, 11, 10], mat: WHITE,
      })),
      { type: 'ellipsoid', c: add(head.centre, [-1, 0, 35]), r: [11.5, 11.5, 10], mat: WHITE },
    ],
  },
  {
    id: 'tophat', name: { en: 'Top hat', de: 'Zylinder' }, premium: 1.1, unlockCost: 80, material: 4,
    model: head => {
      const base = add(head.centre, [0, 0, 18]);
      return [
        { type: 'cylinder', c: base, axis: [0, 0, 2.2], r: 21, mat: BLACK },
        { type: 'cylinder', c: add(base, [0, 0, 2.2]), axis: [0, 0, 28], r0: 13.5, r1: 14.5, mat: BLACK },
        // The band sits on the crown's lower edge, so it is painted after the crown above it.
        { type: 'cylinder', c: add(base, [0, 0, 2.2]), axis: [0, 0, 6], r0: 13.8, r1: 14, mat: { base: '#D7263D' }, sleeve: true, bias: 40 },
      ];
    },
  },
  {
    id: 'mortarboard', name: { en: 'Mortarboard', de: 'Doktorhut' }, premium: 1.4, unlockCost: 160, material: 5,
    model: head => {
      const top = add(head.centre, [-1, 0, 24]);
      const half = 18;
      /** @type {[Vec3, Vec3, Vec3]} */
      const edges = [turn([half, 0, 0], 45), turn([0, half, 0], 45), [0, 0, 1.3]];
      // The tassel hangs from the corner nearest the duck's right side.
      const corner = add(top, scale(add(edges[0], edges[1]), -0.95));
      return [
        { type: 'cylinder', c: add(head.centre, [-1, 0, 14]), axis: [0, 0, 9], r: 17, mat: BLACK },
        { type: 'box', c: top, e: edges, mat: { base: '#383A42', light: '#6E717E', dark: '#18191D' } },
        { type: 'ellipsoid', c: add(top, [0, 0, 1.8]), r: [2.2, 2.2, 1.4], mat: GOLD },
        { type: 'line', points: [add(top, [0, 0, 1.8]), add(corner, [0, 0, 1.4]), add(corner, [0, 0, -8])], colour: '#E0A800', width: 1.4, bias: 2 },
        { type: 'ellipsoid', c: add(corner, [0, 0, -10]), r: [1.8, 1.8, 3.6], mat: GOLD, bias: 2 },
      ];
    },
  },
  {
    id: 'crown', name: { en: 'Crown', de: 'Krone' }, premium: 2.5, unlockCost: 500, material: 8,
    model: head => {
      const base = add(head.centre, [-1, 0, 16]);
      const height = 9, radius = 15.5;
      /** @type {Solid[]} */
      const solids = [{ type: 'cylinder', c: base, axis: [0, 0, height], r: radius, mat: GOLD, hollow: true }];
      for (let yaw = 0; yaw < 360; yaw += 72) {
        const foot = add(add(base, [0, 0, height]), scale(dir(yaw, 0), radius - 1.6));
        solids.push(
          { type: 'cylinder', c: foot, axis: [0, 0, 9], r0: 4.2, r1: 0, mat: GOLD },
          { type: 'ellipsoid', c: add(foot, [0, 0, 10]), r: [2, 2, 2], mat: GOLD, shine: 0.3 },
        );
      }
      // Jewels round the side that faces the viewer.
      for (const [yaw, colour] of /** @type {[number, string][]} */ ([[-95, '#2FB67F'], [-58, '#D7263D'], [-21, '#2E86DE']])) {
        solids.push({ type: 'ellipsoid', c: add(add(base, [0, 0, height / 2]), scale(dir(yaw, 0), radius + 0.4)), r: [2.4, 2.4, 2.4], mat: { base: colour }, shine: 0.35, bias: 1 });
      }
      return solids;
    },
  },
];

/** @type {StyleOption[]} */
const accessories = [
  {
    id: 'bowtie', name: { en: 'Bow tie', de: 'Fliege' }, premium: 0.4, unlockCost: 0, material: 1,
    model: head => {
      // On the chest, just under the chin.
      const knot = add(head.centre, [19, 0, -25]);
      const red = { base: '#D7263D' };
      return [
        { type: 'ellipsoid', c: add(knot, [-1, -8, 0]), r: [3, 9, 7], turn: 18, mat: red, bias: OVER_HEAD },
        { type: 'ellipsoid', c: add(knot, [-1, 8, 0]), r: [3, 9, 7], turn: -18, mat: red, bias: OVER_HEAD },
        { type: 'ellipsoid', c: add(knot, [1.5, 0, 0]), r: [3.6, 3.6, 3.6], mat: { base: '#A81C2F' }, bias: OVER_HEAD + 1 },
      ];
    },
  },
  {
    id: 'scarf', name: { en: 'Scarf', de: 'Schal' }, premium: 0.5, unlockCost: 20, material: 2,
    model: head => {
      const neck = add(head.centre, [-2, 0, -19]);
      /** @type {Vec3} */
      const around = [0.12, 0, 1];
      return [
        { type: 'ring', c: neck, normal: around, r: 19, colour: '#0E8A86', width: 9, bias: OVER_HEAD },
        { type: 'ring', c: add(neck, [0, 0, 1.4]), normal: around, r: 19, colour: '#2CC4BE', width: 4, bias: OVER_HEAD + 1 },
        { type: 'ellipsoid', c: add(head.centre, [9, -15, -34]), r: [3, 6.5, 11], tilt: 10, turn: -30, mat: { base: '#14A8A3' }, bias: OVER_HEAD + 2 },
      ];
    },
  },
  {
    id: 'sunglasses', name: { en: 'Sunglasses', de: 'Sonnenbrille' }, premium: 0.9, unlockCost: 60, material: 3,
    model: head => {
      const lens = (/** @type {number} */ yaw) => {
        const facing = dir(yaw, 10);
        const across = unit(cross([0, 0, 1], facing));
        return /** @type {Solid} */ ({
          type: 'ellipsoid', c: head.point(yaw, 10, 1.2), axes: [facing, across, cross(facing, across)],
          r: [1.6, 9, 7], mat: { base: '#1C1C1F', light: '#55565E', dark: '#08080A' }, shine: 0.35, bias: 2,
        });
      };
      const from = head.point(-14, 13, 2.2), to = head.point(14, 13, 2.2);
      return [
        lens(-38), lens(38),
        { type: 'cylinder', c: from, axis: sub(to, from), r: 1.1, mat: BLACK, bias: 2 },
      ];
    },
  },
  {
    id: 'monocle', name: { en: 'Monocle', de: 'Monokel' }, premium: 1.2, unlockCost: 140, material: 4,
    model: head => {
      const yaw = -40, pitch = 10;
      const rim = head.point(yaw, pitch, 1.8);
      return [
        { type: 'decal', c: rim, normal: dir(yaw, pitch), r: 7, colour: '#FFFFFF', opacity: 0.22, bias: 3 },
        { type: 'ring', c: rim, normal: dir(yaw, pitch), r: 7.2, colour: '#C9A227', width: 1.8, bias: 3 },
        { type: 'line', points: [head.point(yaw, pitch - 16, 2), head.point(-24, -42, 2.5), head.point(6, -62, 3)], colour: '#C9A227', width: 1, bias: 3 },
      ];
    },
  },
  {
    id: 'goldchain', name: { en: 'Gold chain', de: 'Goldkette' }, premium: 2, unlockCost: 350, material: 7,
    model: head => {
      const centre = add(head.centre, [-1, 0, -22]);
      const around = unit([0.35, 0, 1]);
      const radius = 21;
      // The pendant hangs at the front of the loop, facing forward.
      const front = unit(sub([1, 0, 0], scale(around, around[0])));
      /** @type {Vec3} */
      const side = [0, 1, 0];
      return [
        { type: 'ring', c: centre, normal: around, r: radius, colour: '#B98200', width: 3, dash: '3 1.4', bias: OVER_HEAD },
        { type: 'ellipsoid', c: add(add(centre, scale(front, radius)), [0, 0, -3]), axes: [front, side, cross(front, side)], r: [1.4, 5, 5], mat: GOLD, shine: 0.3, bias: OVER_HEAD + 1 },
      ];
    },
  },
];

/** @type {StyleKind[]} */
export const styleKinds = [
  { id: 'colour', label: { en: 'Colour', de: 'Farbe' }, optional: false, noneLabel: null, iconFrame: 'duck', options: colours },
  { id: 'hat', label: { en: 'Hat', de: 'Hut' }, optional: true, noneLabel: { en: 'No hat', de: 'Kein Hut' }, iconFrame: 'head', options: hats },
  { id: 'accessory', label: { en: 'Accessory', de: 'Accessoire' }, optional: true, noneLabel: { en: 'Nothing', de: 'Nichts' }, iconFrame: 'head', options: accessories },
];
