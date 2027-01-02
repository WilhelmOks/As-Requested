// The signs on the fields of a sector, as SVG over the map of that. What is on them is what the player looks at: what
// is dug up there, the power plants and what those could live on, the data centres with either of them, or the resistance
// the field wakes, with the power its town gets against that. By the first two stands what room there is on it to build. All are drawn larger the farther off the map is, to stay readable, but
// only as far as there is room for them on every field, so that none looks as if it mattered more.

import { resistanceIcon } from '../../data/resistance.js';
import { fieldById, fieldsOf } from '../../data/fields.js';
import { ICON_GRID } from '../../data/icons.js';
import { centreLivingOn, plantLivingOn, powerIcon, siteIcon } from '../../data/works.js';
import { yieldById } from '../../data/yields.js';
import { count, nearest, signedDecimal } from '../../format.js';
import { roomOn, usersOn } from '../../game/derived.js';
import { ownIn, townPower, worksOn } from '../../game/land.js';
import { CORNER, FIELD, middle } from './measure.js';
import { outline } from './tiles.js';

/** @typedef {import('../../game/circuit.js').Circuit} Circuit */
/** @typedef {import('../../game/state.js').GameState} GameState */
/** What the player can look at on the fields. @typedef {'yields' | 'power' | 'resistance'} Lens */
/** A sign with a picture, and what stands beside that, if anything: how many there are of it, or the power used up. @typedef {{ icon: string, text: string, isUsed?: boolean }} Sign */
/**
 * The signs of a field, in rows: how high they are together, how far below the middle of the field that of them is, and
 * how much larger they may be drawn at the most.
 * @typedef {{ rows: { signs: (Sign & { wide: number })[], wide: number }[], high: number, down: number, most: number }} Block
 */

/** How many pixels one unit of the map takes below which signs are drawn larger: that of the sites, and the others, which are larger to begin with. */
const SITES_FROM = 1, SIGNS_FROM = .83;
/** How much of a field's width signs may take up where they are drawn larger. */
const WIDEST = .96;
/** How much narrower a field gets towards its tips, for each unit nearer to them. */
const STEEP = FIELD / CORNER;

/** How high a sign is, how round its corners, how big the icon on it, how wide a digit beside that, how much wider a minus is, and how far two signs are apart. */
const HIGH = 25, ROUND = 7, ICON = 20, DIGIT = 8.6, MINUS = 3, GAP = 3;
/** How many stand side by side, and how many do where there are more of them than fit in two such rows. */
const ROW = 2, LONG_ROW = 3;
/** How much farther down they are for every row after the first, to leave room for the sign of the sites above them. */
const DOWN = 8;

/** The sign of the sites: how high it is, how big its icon, how wide a digit, and how far it is from those below it at the least. */
const SITES_HIGH = 14, SITES_ICON = 11, SITES_DIGIT = 6.4, SITES_GAP = .5;
/** How far above the middle of the field it is, and how near the tip of that it may get. */
const SITES_AT = 38, TIP = CORNER - 2;

/** Resistance tints whole fields, and goes with no other look. @type {Lens} */
const ALONE = 'resistance';

/** What is looked at once one look has been switched on or off. @param {Lens[]} lenses @param {Lens} to @returns {Lens[]} */
export const switched = (lenses, to) => (lenses.includes(to) ? lenses.filter(lens => lens !== to) : [...lenses.filter(lens => lens !== ALONE && to !== ALONE), to]);

/** How many times larger than made the sign of the sites and the others are to be drawn. @param {number} scale  how many pixels one unit of the map takes */
export const signScales = scale => ({ sites: Math.max(1, SITES_FROM / scale), signs: Math.max(1, SIGNS_FROM / scale) });

/** How many there are of something, as it stands on a sign: nothing where there are none. @param {number} n */
const counted = n => (n > 0 ? count(n) : '');

/** The resistance a field wakes, as it is shown. @param {Circuit} now @param {string} id */
const resistanceOn = (now, id) => nearest(now.resisted.get(id) ?? 0);

/**
 * Works of some kind on a field. What one of them lives on has the picture of that one, for one sign to say where there are
 * some and where there could be; the others only have one where there are some.
 * @param {GameState} state @param {string} id @param {Map<string, import('../../data/works.js').Work>} livingOn  those that live on something, by the id of that
 * @param {(work: import('../../data/works.js').Work) => boolean} isOther  whether it is one of the others
 * @returns {Sign[]}
 */
function worksSeen(state, id, livingOn, isOther) {
  const standing = worksOn(state, id), living = fieldById(id).yields.flatMap(found => livingOn.get(found) ?? []);
  return [
    ...living.map(({ id: kind, icon }) => ({ icon, text: counted(standing.find(({ work }) => work.id === kind)?.n ?? 0) })),
    ...standing.filter(({ work }) => isOther(work)).map(({ work, n }) => ({ icon: work.icon, text: counted(n) })),
  ];
}

/** The data centres of a field, neither a resource nor a plant, but in the way of both: they are seen by either, and once by the two together. @param {GameState} state @param {string} id */
const centresSeen = (state, id) => worksSeen(state, id, centreLivingOn, ({ computes, standsBy }) => computes !== undefined && !standsBy);

/** What there is to see on a field, for each look at it. @type {Record<Lens, (state: GameState, now: Circuit, id: string) => Sign[]>} */
const seenOn = {
  yields: (state, _, id) => fieldById(id).yields.filter(found => !plantLivingOn.has(found) && !centreLivingOn.has(found)).map(found => ({ icon: yieldById(found).icon, text: counted(usersOn(state, id, found)) })),
  power: (state, _, id) => worksSeen(state, id, plantLivingOn, ({ burns }) => burns !== undefined),
  /** A town that gets all its power wakes none, so that both stand there only where it is short of some. */
  resistance: (_, now, id) => {
    const n = resistanceOn(now, id), share = now.towns.get(id);
    return [
      ...(n > 0 ? [{ icon: resistanceIcon, text: count(n) }] : []),
      ...(share === undefined ? [] : [{ icon: powerIcon, text: signedDecimal(-townPower(id) * share), isUsed: true }]),
    ];
  },
};

/** Puts the signs of a field in rows. @param {Sign[]} signs @returns {Block} */
function arranged(signs) {
  const long = signs.length > 2 * ROW ? LONG_ROW : ROW;
  const each = signs.map(sign => ({ ...sign, wide: HIGH + (sign.text ? GAP + sign.text.length * DIGIT : 0) + (sign.isUsed ? MINUS : 0) }));
  const rows = Array.from({ length: Math.ceil(each.length / long) }, (_, i) => each.slice(i * long, (i + 1) * long))
    .map(row => ({ signs: row, wide: row.reduce((sum, { wide }) => sum + wide + GAP, -GAP) }));
  const high = rows.length * (HIGH + GAP) - GAP, widest = Math.max(...rows.map(({ wide }) => wide)), down = (rows.length - 1) * DOWN;
  // The corners may not stick out where the field narrows towards its tip, and being round they reach less far.
  const cut = ROUND * (1 - Math.SQRT1_2);
  return { rows, high, down, most: Math.min(FIELD * WIDEST / widest, STEEP * (CORNER - down) / (widest / 2 - cut + STEEP * (high / 2 - cut))) };
}

/** The signs of a field, all of them as much larger as is set for the map, up to some size. @param {string} id @param {Block} block @param {number} most */
function drawBlock(id, { rows, high, down }, most) {
  const { x, y } = middle(id), margin = (HIGH - ICON) / 2;
  return `<g transform="translate(${x} ${y + down})"><g class="field-signs" style="--most:${most.toFixed(3)}">${rows.map(({ signs, wide: all }, r) => {
    const top = r * (HIGH + GAP) - high / 2;
    let left = -all / 2;
    return signs.map(({ icon, text, isUsed, wide }) => {
      const at = `translate(${left.toFixed(1)} ${top})`;
      left += wide + GAP;
      return `<g class="field-sign" transform="${at}"><rect width="${wide.toFixed(1)}" height="${HIGH}" rx="${ROUND}"/>`
        + `<g transform="translate(${margin} ${margin}) scale(${(ICON / ICON_GRID).toFixed(3)})">${icon}</g>${text ? `<text${isUsed ? ' class="is-used"' : ''} x="${HIGH}" y="${HIGH / 2 + 5.2}">${text}</text>` : ''}</g>`;
    }).join('');
  }).join('')}</g></g>`;
}

/** What room there is to build on every field of the AI's in a sector, above the signs that stand there. @param {GameState} state @param {string} sector @param {Map<string, Block>} blocks @param {number} most */
function drawSites(state, sector, blocks, most) {
  const signs = ownIn(state, sector).filter(id => roomOn(state, id) > 0).map(id => {
    const text = count(roomOn(state, id)), wide = 9 + SITES_ICON + text.length * SITES_DIGIT, block = blocks.get(id);
    // It has to stay away from the tip for its corners not to stick out, the farther the larger it is drawn.
    const off = wide / 2 / STEEP + SITES_HIGH / 2;
    // Those below it reach up this far once they are as large as they get, and it takes up so much of what is left each time.
    const fits = block ? [[SITES_AT, SITES_HIGH / 2], [TIP, off + SITES_HIGH / 2]].map(([from, each]) => (from - SITES_GAP - (block.high / 2 * most - block.down)) / each) : [];
    return { id, text, wide, off, fits: Math.min(FIELD * WIDEST / wide, ...fits) };
  });
  const fits = Math.min(...signs.map(({ fits }) => fits));
  return signs.map(({ id, text, wide, off }) => {
    const { x, y } = middle(id);
    return `<g transform="translate(${x} ${y})"><g class="sites-sign" style="--at:${SITES_AT};--tip:${TIP.toFixed(2)};--off:${off.toFixed(2)};--most:${fits.toFixed(3)}">`
      + `<rect x="${-wide / 2}" y="${-SITES_HIGH / 2}" width="${wide}" height="${SITES_HIGH}" rx="4"/>`
      + `<g class="sites-icon" transform="translate(${-wide / 2 + 3.5} ${-SITES_ICON / 2}) scale(${(SITES_ICON / ICON_GRID).toFixed(3)})">${siteIcon}</g>`
      + `<text x="${(SITES_ICON + 1) / 2}" y="3.8">${text}</text></g></g>`;
  }).join('');
}

/** Tints the fields of a sector that wake resistance, the more the more of it they do; as much as can be is where there is most on all the land. @param {Circuit} now @param {string[]} ids */
function drawTints(now, ids) {
  const most = Math.max(...now.resisted.values());
  return ids.filter(id => resistanceOn(now, id) > 0).map(id => {
    const { x, y } = middle(id);
    return `<polygon class="resisted" style="--share:${((now.resisted.get(id) ?? 0) / most).toFixed(3)}" transform="translate(${x} ${y})" points="${outline(.95)}"/>`;
  }).join('');
}

/**
 * All there is to see on the fields of a sector in the looks that are on; nothing where none is.
 * @param {GameState} state @param {Circuit} now @param {string} sector @param {Lens[]} lenses
 */
export function drawSigns(state, now, sector, lenses) {
  if (lenses.length === 0) return '';
  /** @type {Map<string, Block>} */
  const blocks = new Map(), isResistance = lenses.includes(ALONE);
  for (const id of fieldsOf.get(sector) ?? []) {
    const signs = /** @type {Lens[]} */ (['yields', 'power', 'resistance']).filter(lens => lenses.includes(lens)).flatMap(lens => seenOn[lens](state, now, id));
    if (!isResistance) signs.push(...centresSeen(state, id));
    if (signs.length > 0) blocks.set(id, arranged(signs));
  }
  const most = Math.min(...[...blocks.values()].map(block => block.most));
  return (isResistance ? drawTints(now, [...blocks.keys()]) : '') + [...blocks].map(([id, block]) => drawBlock(id, block, most)).join('')
    + (isResistance ? '' : drawSites(state, sector, blocks, most));
}
