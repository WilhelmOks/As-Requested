// Pieces more than one icon is drawn with (see each def's `icon`, and js/ui/icon.js for the grid).

import { styleKinds } from './styles.js';

/**
 * The colour a duck of one colour option has, for an icon to show it in.
 * @param {string} optionId
 */
export function duckColour(optionId) {
  const option = styleKinds.find(kind => kind.id === 'colour')?.options.find(o => o.id === optionId);
  if (!option?.body) throw new Error(`An icon asked for the colour of "${optionId}", which is no colour option.`);
  return option.body;
}

/**
 * A plain duck in profile, facing right.
 * @param {number} x  the middle of its body across
 * @param {number} y  the middle of its body down
 * @param {number} [size]  how much bigger than the duck a single icon holds
 */
export function duckShape(x, y, size = 1) {
  const at = (/** @type {number} */ d) => +(d * size).toFixed(2);
  const px = (/** @type {number} */ dx) => +(x + dx * size).toFixed(2);
  const py = (/** @type {number} */ dy) => +(y + dy * size).toFixed(2);
  const yellow = duckColour('yellow');
  return `<path d="M${px(-4.5)} ${py(-1.6)} Q${px(-4.2)} ${py(2.4)} ${px(0.2)} ${py(2.4)} Q${px(4.4)} ${py(2.4)} ${px(4.4)} ${py(-0.2)}`
    + ` Q${px(4.4)} ${py(-0.9)} ${px(3.2)} ${py(-0.9)} L${px(0)} ${py(-0.9)} Q${px(-2)} ${py(-0.9)} ${px(-4.5)} ${py(-1.6)} Z"`
    + ` fill="${yellow}" stroke-width="1"/>`
    + `<circle cx="${px(2.4)}" cy="${py(-2.9)}" r="${at(2.1)}" fill="${yellow}" stroke-width="1"/>`
    + `<path d="M${px(4.2)} ${py(-3.3)} L${px(6)} ${py(-2.6)} L${px(4.2)} ${py(-1.9)} Z" fill="#F28C28" stroke-width="1"/>`
    + `<circle cx="${px(2.9)}" cy="${py(-3.4)}" r="${at(0.45)}" fill="currentColor" stroke="none"/>`;
}

/**
 * A four-pointed glint, for something that shines.
 * @param {number} x  its middle across
 * @param {number} y  its middle down
 */
export function sparkle(x, y) {
  const points = [[0, -3.2], [0.8, -0.8], [3.2, 0], [0.8, 0.8], [0, 3.2], [-0.8, 0.8], [-3.2, 0], [-0.8, -0.8]];
  return `<path d="M${points.map(([dx, dy]) => `${+(x + dx).toFixed(2)} ${+(y + dy).toFixed(2)}`).join(' L')} Z"`
    + ' fill="#FFF3B0" stroke-width="1"/>';
}

/**
 * A line drawn as a coloured band with an ink edge either side, for wire, ribbon and the like.
 * @param {string} d  the line, as SVG path data
 * @param {string} colour
 * @param {number} width  how wide the coloured band is
 */
export function tube(d, colour, width) {
  return `<path d="${d}" stroke-width="${width + 1.8}"/><path d="${d}" stroke="${colour}" stroke-width="${width}"/>`;
}
