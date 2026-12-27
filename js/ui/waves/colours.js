// The colours of the sea and the sky, by day and by night, and how a storm darkens them.

/** @typedef {[number, number, number]} Rgb */
/** @typedef {import('../map/daylight.js').Look} Look */

/** @param {string} hex @returns {Rgb} */
const rgb = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));

/** @param {Rgb} a @param {Rgb} b @param {number} t @returns {Rgb} */
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** @param {Rgb} colour @param {number} [alpha] */
export const css = ([r, g, b], alpha = 1) => `rgba(${r | 0},${g | 0},${b | 0},${alpha})`;

/** `deep` to `lit` is water by how much light falls on it, `glow` water with the light behind it. */
const palettes = {
  day: {
    top: rgb('#3F9BDC'), low: rgb('#CDEBF3'), light: rgb('#FFF6D8'), cloud: rgb('#FFFFFF'), isle: rgb('#8FB9C6'),
    deep: rgb('#0A5688'), water: rgb('#1787B4'), lit: rgb('#5CC8D8'), glow: rgb('#7FE6D0'), foam: rgb('#FFFFFF'), ground: rgb('#063A66'),
  },
  night: {
    top: rgb('#0B1230'), low: rgb('#33497C'), light: rgb('#E9EEFF'), cloud: rgb('#5A6A98'), isle: rgb('#1E2C54'),
    deep: rgb('#0A1C40'), water: rgb('#17406E'), lit: rgb('#4C83B4'), glow: rgb('#4FA5B8'), foam: rgb('#DCE8FF'), ground: rgb('#060F28'),
  },
};
/** What a storm turns the sky, the clouds and the water towards, and how far. */
const STORM = { day: rgb('#4A5B6C'), night: rgb('#0A0F1E') }, SKY = .72, WATER = .38;

/** @param {Look} look @param {number} gloom @returns {typeof palettes.day} */
export function coloursOf(look, gloom) {
  const own = palettes[look], storm = STORM[look];
  return {
    ...own,
    top: mix(own.top, storm, gloom * SKY), low: mix(own.low, storm, gloom * SKY * .6), cloud: mix(own.cloud, storm, gloom * SKY), isle: mix(own.isle, storm, gloom * SKY),
    deep: mix(own.deep, storm, gloom * WATER), water: mix(own.water, storm, gloom * WATER), lit: mix(own.lit, storm, gloom * WATER), glow: mix(own.glow, storm, gloom * WATER),
  };
}
/** @typedef {ReturnType<typeof coloursOf>} Colours */
