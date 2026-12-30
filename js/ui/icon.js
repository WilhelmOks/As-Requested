// Puts the little picture that stands beside a thing's name on the page (see data/icons.js).

import { ICON_GRID } from '../data/icons.js';

/**
 * An icon, ready to stand before a name.
 * @param {string} drawing  what is on it, as SVG on the icon grid
 */
export function iconSvg(drawing) {
  if (!drawing) throw new Error('An icon was asked for a thing that has no drawing.');
  return `<svg class="icon" viewBox="0 0 ${ICON_GRID} ${ICON_GRID}" aria-hidden="true">${drawing}</svg>`;
}
