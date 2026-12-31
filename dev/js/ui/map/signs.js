// The signs on the fields of a sector, as SVG over the map of that. In the middle of a field is what it yields,
// or its power, whichever the player looks at; above that is what room there is on it to build, and below it how
// much resistance it wakes. All are drawn larger the farther off the map is, to stay readable. Where that makes a
// field too small for all of them, those above and below give way to the one in the middle.

import { resistanceIcon } from '../../data/resistance.js';
import { fieldById, fieldsOf } from '../../data/fields.js';
import { ICON_GRID } from '../../data/icons.js';
import { siteIcon } from '../../data/works.js';
import { yieldById } from '../../data/yields.js';
import { count, nearest, signedDecimal } from '../../format.js';
import { powerLeft } from '../../game/circuit.js';
import { roomOn, usersOn } from '../../game/derived.js';
import { ownIn } from '../../game/land.js';
import { CORNER, FIELD, middle } from './measure.js';
import { outline } from './tiles.js';

/** @typedef {import('../../game/circuit.js').Circuit} Circuit */
/** @typedef {import('../../game/state.js').GameState} GameState */
/** What the player can look at in the middle of the fields. @typedef {'yields' | 'power'} Lens */
/** The sign in the middle of a field: how high it is, and how much larger it may be drawn at the most. @typedef {{ high: number, most: number }} Centre */
/**
 * A sign above or below the middle.
 * @typedef {object} EndSign
 * @property {string} kind  the class it is styled by
 * @property {-1 | 1} way  to which end of the field it is: the upper or the lower one
 * @property {number} at  how far from the middle it is at the most
 * @property {string} icon
 * @property {string} text
 * @property {number} wide
 * @property {number} off  how far from the tip of the field it has to stay for its corners not to stick out, for each time larger it is drawn
 */

/** How many pixels one unit of the map takes below which signs are drawn larger: those above and below the middle, and the one there, which is larger to begin with. */
const ENDS_FROM = 1, CENTRE_FROM = .83;
/** How much of a field's width a sign may take up where it is drawn larger. */
const WIDEST = .96;
/** How far apart two signs are at the least. */
const GAP = .5;
/** Where the middle is for a sign, which is above that of the field: the resistance takes up more room than the sites. */
const CENTRE = -2.5;

/** How high the signs above and below the middle are, how big their icon is, and how wide a digit. */
const END_HIGH = 14, END_ICON = 11, END_DIGIT = 6.4;
/** How far from the middle they are, and how near the tip of the field they may get. */
const SITES_AT = 42, RESISTS_AT = 34, TIP = CORNER - 2;

/** How high the sign of its power is. */
const POWER_HIGH = 22;
/** From what amount on it shows only whole ones. */
const WHOLE = 10;
/** The signs of what it yields: how high each is, how round its corners, how big the icon on it, how wide a digit beside that, how far they are apart, and how many stand side by side. */
const YIELD_HIGH = 25, YIELD_ROUND = 7, YIELD_ICON = 20, YIELD_DIGIT = 8.6, YIELD_GAP = 3, YIELD_ROW = 2;

/** @param {number} amount */
const tenth = amount => Math.round(amount * 10) / 10;

/** How many times larger than made the signs are drawn, those at the ends of a field and the one in its middle. @param {number} scale  how many pixels one unit of the map takes */
export const signScales = scale => ({ ends: Math.max(1, ENDS_FROM / scale), centre: Math.max(1, CENTRE_FROM / scale) });

/** The signs of all that a field yields, in rows, and by each how many works use it, if any do; how high they are together, and how much larger they may be drawn at the most; null where it yields nothing. @param {GameState} state @param {string} id */
function yieldSigns(state, id) {
  const signs = fieldById(id).yields.map(found => {
    const n = usersOn(state, id, found), text = n > 0 ? count(n) : '';
    return { icon: yieldById(found).icon, text, wide: YIELD_HIGH + (text ? YIELD_GAP + text.length * YIELD_DIGIT : 0) };
  });
  if (signs.length === 0) return null;
  const rows = Array.from({ length: Math.ceil(signs.length / YIELD_ROW) }, (_, i) => signs.slice(i * YIELD_ROW, (i + 1) * YIELD_ROW))
    .map(row => ({ row, wide: row.reduce((sum, { wide }) => sum + wide + YIELD_GAP, -YIELD_GAP) }));
  const high = rows.length * (YIELD_HIGH + YIELD_GAP) - YIELD_GAP, widest = Math.max(...rows.map(({ wide }) => wide));
  // The corners may not stick out where the field narrows towards its tips, and being round they reach less far.
  const cut = YIELD_ROUND * (1 - Math.SQRT1_2), steep = FIELD / CORNER;
  return { rows, high, most: Math.min(FIELD * WIDEST / widest, steep * (CORNER + CENTRE) / (widest / 2 - cut + steep * (high / 2 - cut))) };
}

/** The signs of what the fields of a sector yield, by field: everywhere as large as fits where there is the least room for them, for none to look as if it mattered more. @param {GameState} state @param {string} sector */
function allYieldSigns(state, sector) {
  const found = (fieldsOf.get(sector) ?? []).flatMap(id => { const signs = yieldSigns(state, id); return signs ? [{ id, signs }] : []; });
  const most = Math.min(...found.map(({ signs }) => signs.most));
  return new Map(found.map(({ id, signs }) => [id, { ...signs, most }]));
}

/** The sign of how much more power a field could make than it needs, or the other way round; null where there is neither. @param {Circuit} now @param {string} id */
function powerSign(now, id) {
  const on = now.fields.get(id);
  if (!on || on.most + on.needs === 0) return null;
  const more = tenth(powerLeft(now, [id])), text = signedDecimal(Math.abs(more) < WHOLE ? more : Math.round(more)), wide = 14 + text.length * 9.4;
  return { kind: more > 0 ? ' is-made' : more < 0 ? ' is-used' : '', text, wide, high: POWER_HIGH, most: FIELD * WIDEST / wide };
}

/**
 * All that every field of a sector yields.
 * @param {GameState} state @param {string} sector
 */
export function drawYields(state, sector) {
  return [...allYieldSigns(state, sector)].map(([id, signs]) => {
    const { x, y } = middle(id), margin = (YIELD_HIGH - YIELD_ICON) / 2;
    return `<g transform="translate(${x} ${y + CENTRE})"><g class="field-yields" style="--most:${signs.most.toFixed(2)}">${signs.rows.map(({ row, wide: all }, r) => {
      const top = r * (YIELD_HIGH + YIELD_GAP) - signs.high / 2;
      let left = -all / 2;
      return row.map(({ icon, text, wide }) => {
        const at = `translate(${left.toFixed(1)} ${top})`;
        left += wide + YIELD_GAP;
        return `<g class="yield-sign" transform="${at}"><rect width="${wide.toFixed(1)}" height="${YIELD_HIGH}" rx="${YIELD_ROUND}"/>`
          + `<g transform="translate(${margin} ${margin}) scale(${(YIELD_ICON / ICON_GRID).toFixed(3)})">${icon}</g>${text ? `<text x="${YIELD_HIGH}" y="${YIELD_HIGH / 2 + 5.2}">${text}</text>` : ''}</g>`;
      }).join('');
    }).join('')}</g></g>`;
  }).join('');
}

/**
 * Every field of a sector that can make power or needs it, in the colour of what it does more of, with how much that is.
 * @param {GameState} state @param {Circuit} now @param {string} sector
 */
export function drawPower(state, now, sector) {
  return ownIn(state, sector).map(id => {
    const sign = powerSign(now, id);
    if (!sign) return '';
    const { x, y } = middle(id), { kind, text, wide, most } = sign;
    return `<g class="field-power${kind}" transform="translate(${x} ${y})"><polygon class="power-plate" points="${outline(.95)}"/>`
      + `<g transform="translate(0 ${CENTRE})"><g class="power-sign" style="--most:${most.toFixed(2)}"><rect x="${-wide / 2}" y="${-POWER_HIGH / 2}" width="${wide}" height="${POWER_HIGH}" rx="${POWER_HIGH / 2}"/>`
      + `<text y="5.8">${text}</text></g></g></g>`;
  }).join('');
}

/** What room there is on a field to build, and how much resistance it wakes, where there is any. @param {GameState} state @param {Circuit} now @param {string} id @returns {EndSign[]} */
function endSigns(state, now, id) {
  const room = roomOn(state, id), resists = nearest(now.resisted.get(id) ?? 0);
  /** @type {Pick<EndSign, 'kind' | 'way' | 'at' | 'icon' | 'text'>[]} */
  const signs = [];
  if (room > 0) signs.push({ kind: 'is-room', way: -1, at: SITES_AT, icon: siteIcon, text: count(room) });
  if (resists > 0) signs.push({ kind: 'is-resistance', way: 1, at: RESISTS_AT, icon: resistanceIcon, text: count(resists) });
  return signs.map(sign => {
    const wide = 9 + END_ICON + sign.text.length * END_DIGIT;
    // Towards its tips a field gets narrower, from its whole width half as far out as they are.
    return { ...sign, wide, off: wide / FIELD * CORNER / 2 + END_HIGH / 2 };
  });
}

/**
 * How many times larger than made signs can be drawn and still have room, each on its own side of the one in the middle.
 * They fit together or not at all, for a field not to look as if there was nothing to say on one side.
 * @param {EndSign[]} signs @param {Centre | null} centre
 */
export function fitUpTo(signs, centre) {
  const inWidth = Math.min(...signs.map(({ wide }) => FIELD * WIDEST / wide));
  if (!centre) return Math.min(inWidth, (2 * TIP - GAP) / signs.reduce((sum, { off }) => sum + off + END_HIGH / 2, 0));
  return Math.min(inWidth, ...signs.flatMap(({ way, at, off }) => [[at, END_HIGH / 2], [TIP, off + END_HIGH / 2]]
    .map(([from, each]) => meetsAt(from - way * CENTRE - GAP, each, centre))));
}

/** How many times larger a sign can be that takes up some of the room beside the middle each time, until it meets the sign there, which only gets larger later and up to its most. @param {number} room @param {number} each @param {Centre} centre */
function meetsAt(room, each, { high, most }) {
  const later = CENTRE_FROM / ENDS_FROM, early = (room - high / 2) / each;
  if (early * later <= 1) return early;
  const both = room / (each + high / 2 * later);
  return both * later <= most ? both : (room - high / 2 * most) / each;
}

/**
 * What room there is to build on every field of the AI's in a sector, and how much resistance it wakes: as long as there is
 * room for that beside what the player looks at in the middle.
 * @param {GameState} state @param {Circuit} now @param {string} sector @param {Lens | null} lens
 */
export function drawEnds(state, now, sector, lens) {
  const yielded = lens === 'yields' ? allYieldSigns(state, sector) : null;
  return ownIn(state, sector).map(id => {
    const signs = endSigns(state, now, id);
    if (signs.length === 0) return '';
    const { x, y } = middle(id), fits = fitUpTo(signs, yielded?.get(id) ?? (lens === 'power' ? powerSign(now, id) : null));
    return signs.map(({ kind, way, at, icon, text, wide, off }) =>
      `<g transform="translate(${x} ${y})"><g class="end-sign ${kind}" style="--way:${way};--at:${at};--tip:${TIP.toFixed(2)};--off:${off.toFixed(2)};--fits:${fits.toFixed(3)}">`
      + `<rect x="${-wide / 2}" y="${-END_HIGH / 2}" width="${wide}" height="${END_HIGH}" rx="${END_HIGH / 2}"/>`
      + `<g class="sign-icon" transform="translate(${-wide / 2 + 3.5} ${-END_ICON / 2}) scale(${(END_ICON / ICON_GRID).toFixed(3)})">${icon}</g>`
      + `<text x="${(END_ICON + 1) / 2}" y="3.8">${text}</text></g></g>`).join('');
  }).join('');
}
