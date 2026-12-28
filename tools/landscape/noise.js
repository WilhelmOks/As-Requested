// Smooth chance over the plane: always the same at the same place, so that a picture made in pieces
// fits together.

/** A number from zero up to one for a point of a grid. @param {number} i @param {number} j @param {number} [salt] */
export function hash(i, j, salt = 0) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(salt, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

const TURNS = 256;
const COS = Float32Array.from({ length: TURNS }, (_, i) => Math.cos(i / TURNS * 2 * Math.PI) * 1.5);
const SIN = Float32Array.from({ length: TURNS }, (_, i) => Math.sin(i / TURNS * 2 * Math.PI) * 1.5);

/** Rolling between minus one and one, about one hill to a unit. @param {number} x @param {number} y @param {number} [salt] */
export function noise(x, y, salt = 0) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const a = hash(i, j, salt) * TURNS | 0, b = hash(i + 1, j, salt) * TURNS | 0, c = hash(i, j + 1, salt) * TURNS | 0, d = hash(i + 1, j + 1, salt) * TURNS | 0;
  const su = u * u * u * (u * (u * 6 - 15) + 10), sv = v * v * v * (v * (v * 6 - 15) + 10);
  const top = (COS[a] * u + SIN[a] * v) * (1 - su) + (COS[b] * (u - 1) + SIN[b] * v) * su;
  const foot = (COS[c] * u + SIN[c] * (v - 1)) * (1 - su) + (COS[d] * (u - 1) + SIN[d] * (v - 1)) * su;
  return top * (1 - sv) + foot * sv;
}

/** Noise with finer noise on it. @param {number} x @param {number} y @param {number} layers @param {number} [salt] */
export function layered(x, y, layers, salt = 0) {
  let sum = 0, strength = 1, all = 0;
  for (let i = 0; i < layers; i++) {
    sum += noise(x, y, salt + i) * strength;
    all += strength;
    strength *= .5;
    x = x * 2.03 + 17.3;
    y = y * 2.03 - 9.1;
  }
  return sum / all;
}

/** Sharp crests with valleys between them, from zero up to one. @param {number} x @param {number} y @param {number} layers @param {number} [salt] */
export function ridged(x, y, layers, salt = 0) {
  let sum = 0, strength = 1, all = 0, before = 1;
  for (let i = 0; i < layers; i++) {
    const crest = 1 - Math.min(1, Math.abs(noise(x, y, salt + i)) * 1.6);
    const layer = crest * crest * before;
    sum += layer * strength;
    all += strength;
    // Finer crests sit on the higher ones, so that valleys stay smooth.
    before = Math.min(1, layer * 1.8);
    strength *= .5;
    x = x * 2.1 + 11.7;
    y = y * 2.1 + 5.3;
  }
  return sum / all;
}

/** @param {number} value @param {number} from @param {number} to */
export const smooth = (value, from, to) => {
  const part = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return part * part * (3 - 2 * part);
};
