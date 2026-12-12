// Draws a duck as SVG markup from its style. The duck's shape lives here; everything that
// varies between ducks (colours, hats, accessories) comes from the style catalog's own art.
//
// Coordinates: the duck faces right, its head a circle centred at (80, 38) with radius 23,
// the eye at (88, 31). Hats and accessories in the catalog are drawn against these.

import { optionById } from '../game/style.js';

/** Frames the whole duck, hat room included. */
export const FULL_VIEW = '4 -20 122 134';

const BODY = 'M12 46 C20 54 28 58 38 60 C52 62 62 60 70 58 C90 54 108 64 108 80 ' +
  'C108 98 90 106 62 106 C34 106 16 96 14 78 C13 66 10 56 12 46 Z';
const WING = 'M38 76 C50 64 72 66 80 78 C72 90 50 92 38 82 Z';
const BEAK = 'M100 40 C110 35 123 38 121 45 C119 51 107 52 100 49 Z';

/**
 * @param {import('../game/style.js').DuckStyle} style
 * @param {{ viewBox?: string, className?: string, title?: string }} [options]
 */
export function duckSvg(style, { viewBox = FULL_VIEW, className = '', title } = {}) {
  const colour = optionById('colour', /** @type {string} */ (style.colour));
  const hat = style.hat ? optionById('hat', style.hat).art : '';
  const accessory = style.accessory ? optionById('accessory', style.accessory).art : '';
  const label = title ? `<title>${title}</title>` : '';
  const a11y = title ? 'role="img"' : 'aria-hidden="true"';
  return `<svg class="duck ${className}" viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg" ${a11y}>${label}
    <ellipse cx="60" cy="108" rx="44" ry="4.5" fill="#000" opacity=".10"/>
    <path d="${BODY}" fill="${colour.body}"/>
    <ellipse cx="78" cy="56" rx="18" ry="12" fill="${colour.body}"/>
    <path d="${WING}" fill="${colour.shade}"/>
    <ellipse cx="40" cy="69" rx="11" ry="4.5" fill="#fff" opacity=".32" transform="rotate(-14 40 69)"/>
    <circle cx="80" cy="38" r="23" fill="${colour.body}"/>
    <ellipse cx="70" cy="26" rx="7.5" ry="4" fill="#fff" opacity=".42" transform="rotate(-28 70 26)"/>
    <path d="${BEAK}" fill="#FF8A1F"/>
    <path d="M103 45.5 C109 46.5 115 46.5 120.5 45" stroke="#D96A0B" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    <ellipse cx="90" cy="44" rx="4.5" ry="2.6" fill="#FF6F86" opacity=".32"/>
    <circle cx="88" cy="31" r="5.2" fill="#fff"/>
    <circle cx="89.2" cy="31.3" r="3.4" fill="#1D1D21"/>
    <circle cx="90.4" cy="29.9" r="1.2" fill="#fff"/>
    ${accessory}
    ${hat}
  </svg>`;
}
