// What the icons are made of (see `Stuff` in draw.js): the stuffs more than one of them is made of, and the
// patterns that are put on them.

import { ramp } from './draw.js';
import { layered, noise, outline, smooth } from './shapes.js';

/** @typedef {import('./draw.js').Stuff} Stuff */
/** @typedef {import('./shapes.js').Vec2} Vec2 */

/** Bare metal. @param {string} base @param {string} [light] @param {string} [dark] @returns {Stuff} */
export const metal = (base, light, dark) => ({ ramp: ramp(base, light, dark), metal: .8, gloss: .3 });
export const STEEL = metal('#8292AE', '#F2F6FF', '#262D42');
export const IRON = metal('#565D70', '#C3CBE0', '#1A1D2C');
export const GOLD = metal('#E2A92F', '#FFF4C6', '#7A4710');
export const COPPER = metal('#CC7440', '#FFE4CA', '#64260F');

/** Metal or wood under a coat of paint. @param {string} base @param {string} [light] @param {string} [dark] @returns {Stuff} */
export const painted = (base, light, dark) => ({ ramp: ramp(base, light, dark), gloss: .3 });
/** Something shaped of plastic, as the ducks are. @param {string} base @param {string} [light] @param {string} [dark] @returns {Stuff} */
export const plastic = (base, light, dark) => ({ ramp: ramp(base, light, dark), gloss: 1 });
/** Something that takes the light without any shine. @param {string} base @param {string} [light] @param {string} [dark] @returns {Stuff} */
export const matte = (base, light, dark) => ({ ramp: ramp(base, light, dark) });
/** Something that shines by itself, in one colour all over. @param {string} colour @returns {Stuff} */
export const glowing = colour => ({ ramp: ramp(colour), glow: () => colour });

export const DARK = painted('#343A4E', '#98A2C4', '#141624');
export const WHITE = painted('#E9E6E2', '#FFFFFF', '#7F7790');
export const RED = painted('#D2402F', '#FF9A83', '#6E1229');
export const YELLOW = painted('#F2B62C', '#FFE79A', '#9A5512');
export const BLUE = painted('#3D79D8', '#B9D6FF', '#1B3175');
export const GREEN = painted('#5FA845', '#CBEBA0', '#275238');
export const RUBBER = matte('#2B2D3A', '#7D84A0', '#0D0D16');

/** Concrete with streaks where the rain runs down. @type {Stuff} */
export const CONCRETE = {
  ramp: ramp('#CDC6BC', '#F7F2E9', '#71667C'), rough: [6, .12],
  tint: ([x, y, z]) => [['#A8A09C', .4 * smooth(layered(x / 7, y / 7, z / 40, 2), .52, .75)]],
};
/** Wood with its grain along the x axis. @type {Stuff} */
export const WOOD = {
  ramp: ramp('#B9793F', '#EFC58E', '#5A2C22'), rough: [3, .1],
  tint: ([x, y, z]) => [['#8E5429', .55 * smooth(noise(x / 26, y / 2.6, z / 2.6), .55, .8)]],
};
/** @type {Stuff} */
export const CARD = {
  ramp: ramp('#D2A268', '#F6DBB0', '#7A4A35'), rough: [2.4, .08],
  tint: ([x, y, z]) => [['#BD8A50', .35 * smooth(noise(x / 1.7, y / 1.7, z / 1.7), .55, .85)]],
};
/** Bricks laid round about, their joints along the ground and up. @type {Stuff} */
export const BRICK = {
  ramp: ramp('#B4573F', '#E8A184', '#5B2130'), rough: [2.6, .14],
  tint: ([x, y, z], n) => {
    const row = Math.floor(z / 7), across = (Math.abs(n[0]) > Math.abs(n[1]) ? y : x) / 14 + (row % 2) * .5;
    const joint = Math.max(smooth(Math.abs(z / 7 - row - .5), .39, .45), smooth(Math.abs(across - Math.floor(across) - .5), .44, .47));
    return [['#8F3F33', .5 * noise(Math.floor(across) * 7.3, row * 3.1, 1)], ['#DDB9A2', joint * (Math.abs(n[2]) < .8 ? .8 : 0)]];
  },
};
/** Stone, more or less uneven. @param {string} base @param {string} light @param {string} dark @param {string} vein @returns {Stuff} */
export const rock = (base, light, dark, vein) => ({
  ramp: ramp(base, light, dark), rough: [5.5, .45],
  tint: ([x, y, z]) => [[vein, .55 * smooth(layered(x / 24, y / 24 + 5, z / 8), .52, .66)]],
});

/** @type {Stuff} */
export const STEAM = { ramp: ramp('#E2EAF9', '#FFFFFF', '#8997C6'), soft: .2 };
/** @type {Stuff} */
export const SMOKE = { ramp: ramp('#8D909F', '#D3D6E2', '#454558'), soft: .15 };
/** What is so hot that it shines, paler where it is seen straight on. @type {Stuff} */
export const MOLTEN = { ramp: ramp('#FF9A1F'), glow: facing => (facing > .75 ? '#FFD65A' : facing > .45 ? '#FFB02E' : '#FF7F1A') };

// ---------- Patterns ----------

/** The sign of power, right and up, about twenty units high. @type {Vec2[]} */
export const BOLT = [[2, 10], [-6, -1.5], [-.5, -1.5], [-2.5, -10], [6, 2.2], [.6, 2.2]];

/** How much of an outline covers a point of a plane, from zero to one. @param {Vec2[]} points @param {number} x @param {number} y @param {number} [size] */
export const covers = (points, x, y, size = 1) => smooth(-outline(points, x / size, y / size) * size, -.4, .4);

/** How much a stripe `wide` (half) round zero covers. @param {number} v @param {number} wide */
export const stripe = (v, wide) => smooth(wide - Math.abs(v), -.3, .3);

/** How far `v` is from the nearest of lines `apart`, one of which goes through zero. @param {number} v @param {number} apart */
export const between = (v, apart) => v - Math.round(v / apart) * apart;

/** The sign that warns of radiation, about a middle. @param {number} x @param {number} y @param {number} r @returns {import('./draw.js').Tints} */
export function radiation(x, y, r) {
  const d = Math.hypot(x, y), t = ((Math.atan2(y, x) - Math.PI / 2) / (2 * Math.PI / 3) % 1 + 1) % 1;
  const blade = smooth((.25 - Math.abs(t - .5)) * 2 * Math.PI / 3 * d, -.35, .35);
  return [['#FFC928', smooth(r - d, -.5, .5)], ['#1D1B2A', smooth(r * .83 - d, -.4, .4) * Math.max(smooth(r * .18 - d, -.4, .4), blade * smooth(d - r * .3, -.4, .4))]];
}
