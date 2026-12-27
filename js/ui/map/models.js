// What stands on the AI's land, as small models: a pit with its headframe, a pump, a power plant, the
// factory, and the generator beside it. They are drawn the way the ducks are (see solid.js), at the slant of the land and in its light.
// +x is east, +y is north, and each stands round the middle of its field.

import { workById, works } from '../../data/works.js';
import { yieldById } from '../../data/yields.js';
import { add, cross, dir, scale } from '../../vec3.js';
import { camera, mix, render } from '../solid.js';
import { LIGHT } from './measure.js';

/** @typedef {import('../../vec3.js').Vec3} Vec3 */
/** @typedef {import('../solid.js').Solid} Solid */
/** @typedef {import('../solid.js').Material} Material */
/** @typedef {import('../daylight.js').Look} Look */

/** Turned a little, so that two sides of a building show. */
const VIEW = camera(-62, 42);
/** How far the levelled ground reaches round the middle of the field. */
const SITE = 17;
/** How much of the map a unit of the models takes. */
const SIZE = 1.18;
/** What the night does to a colour: how far it goes towards which. */
const NIGHT = '#1B2B5C', DIM = .3;

/** @param {Look} look */
function paintsOf(look) {
  /** @param {string} colour */
  const seen = colour => look === 'night' ? mix(colour, NIGHT, DIM) : colour;
  /** @param {string} base @returns {Material} */
  const mat = base => ({ base: seen(base), light: seen(mix(base, '#FFFFFF', .3)), dark: seen(mix(base, '#2B1B3A', .45)) });
  return {
    mat,
    ground: mat('#B4AFA6'), wall: mat('#F1E7D3'), roof: mat('#D9583F'), steel: mat('#5D7396'), dark: mat('#3C4250'),
    concrete: mat('#EDE8DE'), hall: mat('#FFC93C'), steam: mat('#FFFFFF'), sign: seen('#1E2025'),
    window: look === 'night' ? '#FFD76A' : '#4B6485',
  };
}
/** @typedef {ReturnType<typeof paintsOf>} Paints */

// ---------- Parts ----------

/** An upright block between two corners. @param {Vec3} from @param {Vec3} to @param {Material} mat @returns {Solid} */
const block = (from, to, mat) => ({
  type: 'box', c: scale(add(from, to), .5), mat,
  e: [[(to[0] - from[0]) / 2, 0, 0], [0, (to[1] - from[1]) / 2, 0], [0, 0, (to[2] - from[2]) / 2]],
});
/** A round bar from one point to another. @param {Vec3} from @param {Vec3} to @param {number} r @param {Material} mat @returns {Solid} */
const bar = (from, to, r, mat) => ({ type: 'cylinder', c: from, axis: add(to, scale(from, -1)), r, mat });
/** A lump of what is dug up, turned one way or another. @param {Vec3} c @param {number} r @param {number} yaw @param {Material} mat @returns {Solid} */
function lump(c, r, yaw, mat) {
  const [a, b] = [dir(yaw, 25), dir(yaw + 90, 0)];
  return { type: 'box', c, e: [scale(a, r), scale(b, r * .85), scale(cross(a, b), r * .75)], mat, bias: 9 };
}

/** A house with its ridge from west to east. @param {[number, number]} x @param {[number, number]} y @param {number} tall @param {number} ridge  how high above the walls @param {Paints} paints @returns {Solid[]} */
function house([west, east], [south, north], tall, ridge, { wall, roof, window }) {
  const mid = (south + north) / 2, over = .8, half = (north - south) / 2 + over;
  const drop = ridge * over / (half - over);
  const pane = (/** @type {number} */ x) => /** @type {Solid} */ ({
    type: 'panel', normal: [0, -1, 0], colour: window, bias: 8,
    points: [[x, south, tall * .35], [x + 1.5, south, tall * .35], [x + 1.5, south, tall * .78], [x, south, tall * .78]],
  });
  const panes = Math.floor((east - west - 1) / 2.6), left = (west + east - panes * 2.6 + 1.1) / 2;
  return [
    block([west, south, 0], [east, north, tall], wall),
    { type: 'panel', normal: [1, 0, 0], mat: wall, bias: 3, points: [[east, south, tall], [east, north, tall], [east, mid, tall + ridge]] },
    { type: 'panel', normal: [0, ridge, half], mat: roof, bias: 4, points: [[west - over, mid, tall + ridge], [east + over, mid, tall + ridge], [east + over, mid + half, tall - drop], [west - over, mid + half, tall - drop]] },
    { type: 'panel', normal: [0, -ridge, half], mat: roof, bias: 6, points: [[west - over, mid, tall + ridge], [east + over, mid, tall + ridge], [east + over, mid - half, tall - drop], [west - over, mid - half, tall - drop]] },
    ...Array.from({ length: panes }, (_, i) => pane(left + i * 2.6)),
  ];
}

/** The slices a wheel is drawn in, from the far side to the near one. */
const SLICES = 6;

/**
 * An upright wheel facing south, on an axle held by a post before and behind it.
 * Its rim is drawn in whole slices: a ring would come apart into a near and a far half, with the frame between them.
 * @param {Vec3} c @param {number} r @param {number} foot  how high the posts stand @param {Paints} paints @returns {Solid[]}
 */
function wheel([x, y, z], r, foot, { steel, dark }) {
  const rim = r * .26, half = r * .15, post = r * .13, gap = half + post * 1.6;
  const round = (/** @type {number} */ size, /** @type {number} */ at) => Array.from({ length: 48 }, (_, i) => {
    const angle = i * Math.PI / 24;
    return /** @type {Vec3} */ ([x + size * Math.cos(angle), at, z + size * Math.sin(angle)]);
  });
  const upright = (/** @type {number} */ at) => block([x - post, at - post * .6, foot], [x + post, at + post * .6, z + post], steel);
  return [
    upright(y + gap),
    ...Array.from({ length: SLICES }, (_, i) => {
      const at = y + half - 2 * half * i / (SLICES - 1);
      const face = i === SLICES - 1 ? { colour: dark.base, edge: dark.light, width: r * .05 } : { colour: dark.dark };
      return /** @type {Solid} */ ({ type: 'panel', ...face, points: round(r, at), holes: [round(r - rim, at)] });
    }),
    ...[0, 60, 120].map(deg => {
      const [across, up] = [Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180)].map(part => part * (r - rim / 2));
      return /** @type {Solid} */ ({ type: 'line', colour: dark.base, width: r * .13, points: [[x - across, y, z - up], [x + across, y, z + up]] });
    }),
    // It stands lower than the wheel it is in front of.
    { ...upright(y - gap), bias: r },
  ];
}

// ---------- Works ----------

/** A pit: the headframe with its wheel, the house it is wound from, and a heap of what comes up. @param {Paints} paints @param {string} heap @returns {Solid[]} */
function pit(paints, heap) {
  const { steel, mat } = paints, raw = mat(heap);
  const top = 21, at = /** @type {Vec3} */ ([-5, 2, top]);
  const feet = /** @type {Vec3[]} */ ([[-9.5, -2, 0], [-9.5, 6, 0], [-1, -2, 0], [-1, 6, 0]]);
  return [
    ...house([2, 14], [3, 11], 6, 3.4, paints),
    ...feet.map(foot => bar(foot, [at[0] + Math.sign(foot[0] - at[0]) * 1.3, at[1] + Math.sign(foot[1] - at[1]) * 1.6, top], .85, steel)),
    // The stay that takes up the pull of the rope, on the side of the house.
    bar([5, 2, 0], [at[0] + 1, at[1], top - 1], .85, steel),
    bar([-7.6, -.4, 9.5], [-2.6, -.4, 9.5], .6, steel),
    block([at[0] - 2.8, at[1] - 2.6, top - 1], [at[0] + 2.8, at[1] + 2.6, top], steel),
    ...wheel([at[0], at[1], top + 5.2], 4.8, top, paints),
    { type: 'cylinder', c: [6, -7, 0], axis: [0, 0, 6.6], r0: 8, r1: 1.2, mat: raw, bias: 4 },
    lump([6, -7, 6.4], 1.9, 20, raw), lump([3.6, -9.4, 4], 1.7, 65, raw), lump([8.4, -9.8, 3.4], 1.8, 40, raw),
    lump([1.4, -11.6, 1.2], 1.6, 10, raw), lump([6.4, -13.2, 1.3], 1.9, 75, raw), lump([12.2, -11.6, 1.2], 1.5, 50, raw),
  ];
}

/** A pump that nods over its well, and the tank it fills. @param {Paints} paints @param {string} heap @returns {Solid[]} */
function pump(paints, heap) {
  const { roof, steel, dark, mat } = paints;
  const pivot = /** @type {Vec3} */ ([-2, -3, 15]), head = /** @type {Vec3} */ ([-12, -3, 17.5]), tail = /** @type {Vec3} */ ([7, -3, 12.7]);
  return [
    // The tank, with a band in the colour of what is in it.
    { type: 'cylinder', c: [7, 8, .8], axis: [0, 0, 9], r: 6.2, mat: paints.concrete },
    { type: 'cylinder', c: [7, 8, 3.4], axis: [0, 0, 3], r: 6.3, mat: mat(heap), sleeve: true, bias: 2 },
    block([-6, -5, .8], [11, -1, 2.2], dark),
    ...[-6, 2].flatMap(x => [-4.6, -1.4].map(y => bar([x, y, 2], [pivot[0], pivot[1] + (y + 3) * .5, pivot[2]], .8, steel))),
    { type: 'box', c: scale(add(head, tail), .5), e: [scale(add(tail, scale(head, -1)), .5), [0, 1.2, 0], [.25, 0, 1.3]], mat: roof, bias: 8 },
    // The head the rod hangs from.
    { type: 'cylinder', c: [-11.6, -4.3, 15.6], axis: [0, 2.6, 0], r: 3.6, mat: roof, bias: 9 },
    { type: 'line', points: [[-14.6, -3, 15], [-14.6, -3, 1.5]], colour: dark.base, width: .8, bias: 6 },
    { type: 'cylinder', c: [-14.6, -3, .5], axis: [0, 0, 3], r: 1.5, mat: dark, bias: 6 },
    // The crank with its weight, and the rod between it and the tail of the beam.
    bar([7, -4.8, 5.5], tail, .6, steel),
    { type: 'cylinder', c: [7, -5.8, 5], axis: [0, 1.6, 0], r: 3.4, mat: dark, bias: 9 },
  ];
}

/** A power plant: the hall under the sign of power, a cooling tower and a chimney. @param {Paints} paints @returns {Solid[]} */
function plant(paints) {
  const { hall, concrete, roof, window, sign } = paints;
  /** The outline of the tower from the foot up: how high, and how wide there. */
  const profile = [[.8, 9], [4, 8], [8, 7], [12, 6.3], [16, 6], [19, 6.1], [22, 6.6]];
  const [south, east] = [-11, 5];
  /** @param {number[][]} points  on the front of the hall, east and up @param {string} colour @returns {Solid} */
  const onFront = (points, colour) => ({ type: 'panel', normal: [0, -1, 0], colour, bias: 12, points: points.map(([x, z]) => [x, south, z]) });
  return [
    ...profile.slice(1).map(([z, r1], i) => {
      const [foot, r0] = profile[i];
      return /** @type {Solid} */ ({ type: 'cylinder', c: [5, 6, foot], axis: [0, 0, z - foot], r0, r1, mat: concrete, hollow: i === profile.length - 2, bias: i * .01 });
    }),
    ...[0, 1, 2, 3, 4].map(i => /** @type {Solid} */ ({ type: 'cylinder', c: [-11, 5, .8 + i * 4.8], axis: [0, 0, 4.8], r0: 1.9 - i * .12, r1: 1.78 - i * .12, mat: i % 2 ? roof : concrete, bias: i * .01 })),
    block([-13, south, .8], [east, -2, 10], hall),
    block([-10, -9, 10], [-5, -5, 12], concrete),
    onFront([[-3.2, 9.4], [-7.4, 4.9], [-4.7, 4.9], [-5.9, 1.4], [-1.4, 6.1], [-4.1, 6.1]], sign),
    ...[-12, -9.6, 0, 2.4].map(x => onFront([[x, 4], [x + 1.5, 4], [x + 1.5, 7.4], [x, 7.4]], window)),
  ];
}

/** What rises from a power plant at work. @param {Paints} paints @returns {Solid[]} */
const steam = ({ steam: mat }) => [[5, 6, 24, 4.6], [8.5, 7, 28.5, 4], [6.4, 8, 32, 3], [10.5, 9, 34.5, 2.2]].map(([x, y, z, r], i) =>
  /** @type {Solid} */ ({ type: 'ellipsoid', c: [x, y, z], r: [r * 1.15, r, r * .85], mat, shine: 0, bias: i }));

/** The factory: a long hall under a roof of saw teeth, a chimney at its side, and the duck's yellow over the gate. @param {Paints} paints @returns {Solid[]} */
function factory(paints) {
  const { hall, wall, concrete, roof, steel, window, dark } = paints;
  const [west, east, south, north, tall] = [-17, 17, -8, 7, 10], teeth = 4, wide = (east - west) / teeth;
  return [
    ...[0, 1, 2, 3, 4].map(i => /** @type {Solid} */ ({ type: 'cylinder', c: [-12, 11, .8 + i * 5.4], axis: [0, 0, 5.4], r0: 2.3 - i * .13, r1: 2.17 - i * .13, mat: i % 2 ? roof : concrete, bias: i * .01 })),
    block([west, south, 0], [east, north, tall], wall),
    ...Array.from({ length: teeth }, (_, i) => {
      const x = west + i * wide;
      return /** @type {Solid[]} */ ([
        { type: 'panel', normal: [0, -1, 0], mat: wall, bias: 5 + i * .1, points: [[x, south, tall], [x + wide, south, tall], [x, south, tall + 5]] },
        { type: 'panel', normal: [5, 0, wide], mat: steel, bias: 5 + i * .1, points: [[x, south, tall + 5], [x, north, tall + 5], [x + wide, north, tall], [x + wide, south, tall]] },
      ]);
    }).flat(),
    { type: 'panel', normal: [0, -1, 0], colour: hall.base, bias: 9, points: [[west, south, 6.8], [east, south, 6.8], [east, south, 9], [west, south, 9]] },
    { type: 'panel', normal: [0, -1, 0], colour: dark.base, bias: 9, points: [[-3.4, south, 0], [3.4, south, 0], [3.4, south, 5.6], [-3.4, south, 5.6]] },
    ...[-14.4, -9.4, 6.6, 11.6].map(x => /** @type {Solid} */ ({ type: 'panel', normal: [0, -1, 0], colour: window, bias: 9, points: [[x, south, 2.4], [x + 2.8, south, 2.4], [x + 2.8, south, 5.2], [x, south, 5.2]] })),
  ];
}

/** The generator: a box on skids with slats to let the air in, an exhaust, and the sign of power. @param {Paints} paints @returns {Solid[]} */
function generator({ mat, steel, dark, sign }) {
  const [west, east, south, north, foot, top] = [-8, 8, -4, 4, 1.4, 9.5], housing = mat('#7FA383');
  /** @param {number[][]} points  on its front, east and up @param {string} colour @returns {Solid} */
  const onFront = (points, colour) => ({ type: 'panel', normal: [0, -1, 0], colour, bias: 9, points: points.map(([x, z]) => [x, south, z]) });
  return [
    ...[south + 1, north - 1].map(y => block([west - 1, y - .7, 0], [east + 1, y + .7, foot], dark)),
    block([west, south, foot], [east, north, top], housing),
    bar([-5, 1.5, top], [-5, 1.5, top + 5], 1.1, steel),
    ...[0, 1, 2].map(i => onFront([[-6.6, 3.2 + i * 1.9], [-1, 3.2 + i * 1.9], [-1, 4.2 + i * 1.9], [-6.6, 4.2 + i * 1.9]], dark.base)),
    onFront([[5, 9], [1.6, 5.4], [3.8, 5.4], [2.8, 2.2], [6.6, 6.2], [4.4, 6.2]], sign),
  ];
}

// ---------- Drawing ----------

const SHADOW = '#131A2C';

/** The shadow a solid throws on the ground, in the light of the land; of the panels only those with holes throw one. @param {Solid} solid @returns {Solid[]} */
function shadowOf(solid) {
  const pierced = solid.type === 'panel' && solid.holes;
  if (solid.type !== 'box' && solid.type !== 'cylinder' && !pierced) return [];
  const south = /** @type {Vec3} */ ([VIEW.toward[0], VIEW.toward[1], 0]);
  // On the page it falls as far as that of a house, so what the slant takes off its way south is made up for.
  const slant = -(south[0] * VIEW.up[0] + south[1] * VIEW.up[1]);
  const cast = add(scale(VIEW.right, -LIGHT[0] / LIGHT[2]), scale(south, -LIGHT[1] / LIGHT[2] / slant));
  /** @param {Vec3} p @returns {Vec3} */
  const fallen = p => add([p[0], p[1], 0], scale(cast, p[2]));
  // With an edge, so that the slices of a wheel lit from its side run together.
  if (pierced) return [{ type: 'panel', colour: SHADOW, edge: SHADOW, width: .5, points: solid.points.map(fallen), holes: pierced.map(hole => hole.map(fallen)) }];
  /** @type {Vec3[]} */
  let points;
  if (solid.type === 'box') {
    points = [-1, 1].flatMap(i => [-1, 1].flatMap(j => [-1, 1].map(k => add(solid.c, add(scale(solid.e[0], i), add(scale(solid.e[1], j), scale(solid.e[2], k)))))));
  } else {
    const ring = (/** @type {Vec3} */ c, /** @type {number} */ r) => Array.from({ length: 16 }, (_, i) => add(c, [r * Math.cos(i * Math.PI / 8), r * Math.sin(i * Math.PI / 8), 0]));
    points = [...ring(solid.c, solid.r0 ?? solid.r ?? 0), ...ring(add(solid.c, solid.axis), solid.r1 ?? solid.r ?? 0)];
  }
  return [{ type: 'panel', hull: true, colour: SHADOW, points: points.map(fallen) }];
}

/** @param {string} id @param {Solid[]} solids @returns {string} */
function symbol(id, solids) {
  const { defs, body } = render(solids, VIEW);
  return `${defs}<g id="${id}" transform="scale(${SIZE})"><g opacity=".34">${render(solids.flatMap(shadowOf), VIEW).body}</g>${body}</g>`;
}
/** The levelled ground works stand on, where the cables end. @param {Paints} paints */
function site({ ground }) {
  const { defs, body } = render([{ type: 'cylinder', c: [0, 0, -.8], axis: [0, 0, .8], r: SITE, mat: ground }], VIEW);
  return `${defs}<g id="model-site" transform="scale(${SIZE})">${body}</g>`;
}

const builds = { pit, pump };

/**
 * The models to be put on the map by the names they have here, once on the page: `model-` with the id of
 * each of the works, `model-site` under any of them, `model-steam` over a plant, `model-factory` and `model-generator`.
 * @param {Look} look
 */
export function models(look) {
  const paints = paintsOf(look);
  const drawn = works.map(({ id }) => {
    const { digs } = workById(id);
    if (!digs) return symbol(`model-${id}`, plant(paints));
    const { digging } = yieldById(digs);
    if (!digging) throw new Error(`"${digs}" is mined, but nothing says how it is got out of the ground.`);
    return symbol(`model-${id}`, builds[digging.by](paints, digging.colour));
  });
  return `<defs>${site(paints)}${symbol('model-steam', steam(paints))}${symbol('model-factory', factory(paints))}${symbol('model-generator', generator(paints))}${drawn.join('')}</defs>`;
}
