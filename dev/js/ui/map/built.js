// What stands on the AI's land in a sector, as SVG over the map of that: its works and its factory, and
// the signs on the fields. Those of what the fields yield, or of their power, take the place of all others
// while the player looks at that.

import { resistanceIcon } from '../../data/resistance.js';
import { fieldById, fieldsOf, HOME } from '../../data/fields.js';
import { yieldById } from '../../data/yields.js';
import { count, signedDecimal, tenths } from '../../format.js';
import { usersOn } from '../../game/derived.js';
import { ownIn, worksOn } from '../../game/land.js';
import { FIELD, middle } from './measure.js';
import { outline } from './tiles.js';

/** @typedef {import('../../game/circuit.js').Circuit} Circuit */
/** @typedef {import('../../game/state.js').GameState} GameState */

/** How large works are drawn, of the size they are made in. */
const SMALL = .62;
/**
 * Where the works on a field stand, from its middle: one place for each kind there can be, however many there are of it.
 * It leaves the middle to the town. Below that is the last to be taken, close to the sign of the resistance.
 */
const SITES = [[-27, 3], [27, 3], [-30, 25], [30, 25], [-37, -16], [32, -16], [0, 21]];
/** Where the sign is that says how many there are of a kind, from where that stands: on the side away from the middle. @param {number} x  of where it stands */
const countAt = x => ({ x: x < 0 ? -12 : 12, y: 2 });
/** What stands on the field the factory is on besides any works, and where, from the middle of it. */
const AT_HOME = [{ name: 'factory', at: [23, -21] }, { name: 'generator', at: [-14, -22] }];
/** How far below the middle of a field the sign of its resistance is. */
const RESISTS = 34;
/** How much of a field's width the signs of its power or of what it yields may take up where they are drawn larger. */
const WIDEST = .96;
/** How high the sign of its power is. */
const POWER_HIGH = 22;
/**
 * The signs of what it yields: how high each is, how big the icon on it, how wide a digit beside that, how far they are
 * apart, how many stand side by side, and how high all of them together may get where they are drawn larger.
 */
const YIELD_HIGH = 25, YIELD_ICON = 20, YIELD_DIGIT = 8.6, YIELD_GAP = 3, YIELD_ROW = 2, YIELDS_HIGHEST = .75 * FIELD;
/** How big the icon on a sign is. */
const SIGN_ICON = 11;

/** From what amount on the sign of the power shows only whole ones. */
const WHOLE = 10;

/** @param {number} amount */
const tenth = amount => Math.round(amount * 10) / 10;

/** The works on every field of a sector, and what else stands there, from the back to the front. @param {GameState} state @param {Circuit} now @param {string} sector */
export function drawWorks(state, now, sector) {
  const all = ownIn(state, sector).flatMap(id => {
    const { x, y } = middle(id);
    const built = worksOn(state, id).map(({ work }, i) => ({
      x: x + SITES[i][0], y: y + SITES[i][1],
      names: ['site', work.id, ...(work.burns && (now.works.get(id)?.[work.id] ?? 0) > 0 ? [`${work.id}-smoke`] : [])],
    }));
    return [...built, ...(id === HOME ? AT_HOME : []).map(({ at, name }) => ({ x: x + at[0], y: y + at[1], names: [name] }))];
  });
  return all.sort((p, q) => p.y - q.y).map(({ x, y, names }) =>
    `<g transform="translate(${x} ${y}) scale(${SMALL})"><ellipse class="lamplight" rx="40" ry="32"/>${names.map(name => `<use href="#model-${name}"/>`).join('')}</g>`).join('');
}

/**
 * How many works there are of a kind on the fields of a sector, wherever it is more than one, and how much resistance on every field that wakes some.
 * @param {GameState} state @param {Circuit} now @param {string} sector
 */
export function drawSigns(state, now, sector) {
  return ownIn(state, sector).flatMap(id => worksOn(state, id).map(({ n }, i) => {
    if (n < 2) return '';
    const { x, y } = middle(id), beside = countAt(SITES[i][0]), text = count(n), wide = 6 + text.length * 5.4;
    return `<g transform="translate(${x + SITES[i][0] + beside.x} ${y + SITES[i][1] + beside.y})"><g class="field-signs"><g class="field-sign is-count">`
      + `<rect x="${-wide / 2}" y="-5.5" width="${wide}" height="11" rx="3"/><text y="3.2">${text}</text></g></g></g>`;
  })).join('') + [...now.resisted].filter(([id, n]) => fieldById(id).sector === sector && tenth(n) > 0).map(([id, n]) => {
    const { x, y } = middle(id), text = tenths(n);
    const wide = 9 + SIGN_ICON + text.length * 6.4;
    return `<g transform="translate(${x} ${y + RESISTS})"><g class="field-signs"><g class="field-sign is-resistance"><rect x="${-wide / 2}" y="-7" width="${wide}" height="14" rx="7"/>`
      + `<g class="sign-icon" transform="translate(${-wide / 2 + 3.5} ${-SIGN_ICON / 2}) scale(${(SIGN_ICON / 24).toFixed(3)})">${resistanceIcon}</g>`
      + `<text x="${(SIGN_ICON - 1) / 2}" y="3.8">${text}</text></g></g></g>`;
  }).join('');
}

/**
 * All that every field of a sector yields, and by each how many works use it, if any do.
 * @param {GameState} state @param {string} sector @param {Set<string>} inReach  the fields the AI has or can take, as the others step back
 */
export function drawYields(state, sector, inReach) {
  return (fieldsOf.get(sector) ?? []).map(id => {
    const signs = fieldById(id).yields.map(found => {
      const n = usersOn(state, id, found), text = n > 0 ? count(n) : '';
      return { icon: yieldById(found).icon, text, wide: YIELD_HIGH + (text ? YIELD_GAP + text.length * YIELD_DIGIT : 0) };
    });
    if (signs.length === 0) return '';
    const rows = Array.from({ length: Math.ceil(signs.length / YIELD_ROW) }, (_, i) => signs.slice(i * YIELD_ROW, (i + 1) * YIELD_ROW));
    const wides = rows.map(row => row.reduce((sum, { wide }) => sum + wide + YIELD_GAP, -YIELD_GAP)), high = rows.length * (YIELD_HIGH + YIELD_GAP) - YIELD_GAP;
    // One alone gets no larger than two side by side, for the signs of all fields to look alike.
    const { x, y } = middle(id), most = Math.min(FIELD * WIDEST / Math.max(YIELD_ROW * (YIELD_HIGH + YIELD_GAP) - YIELD_GAP, ...wides), YIELDS_HIGHEST / high);
    return `<g class="${inReach.has(id) ? '' : 'is-far'}" transform="translate(${x} ${y})"><g class="field-yields" style="--most:${most.toFixed(2)}">${rows.map((row, r) => {
      const top = r * (YIELD_HIGH + YIELD_GAP) - high / 2;
      let left = -wides[r] / 2;
      return row.map(({ icon, text, wide }) => {
        const at = `translate(${left.toFixed(1)} ${top})`, margin = (YIELD_HIGH - YIELD_ICON) / 2;
        left += wide + YIELD_GAP;
        return `<g class="yield-sign" transform="${at}"><rect width="${wide.toFixed(1)}" height="${YIELD_HIGH}" rx="7"/>`
          + `<g class="yield" transform="translate(${margin} ${margin}) scale(${(YIELD_ICON / 24).toFixed(3)})">${icon}</g>${text ? `<text x="${YIELD_HIGH}" y="${YIELD_HIGH / 2 + 5.2}">${text}</text>` : ''}</g>`;
      }).join('');
    }).join('')}</g></g>`;
  }).join('');
}

/**
 * Every field of a sector that makes or uses power, in the colour of what it does more of, with how much that is.
 * @param {GameState} state @param {Circuit} now @param {string} sector
 */
export function drawPower(state, now, sector) {
  return ownIn(state, sector).map(id => {
    const { made, used } = now.fields.get(id) ?? { made: 0, used: 0 };
    if (made + used === 0) return '';
    const { x, y } = middle(id), more = tenth(made - used), text = signedDecimal(Math.abs(more) < WHOLE ? more : Math.round(more));
    const wide = 14 + text.length * 9.4, kind = more > 0 ? ' is-made' : more < 0 ? ' is-used' : '';
    return `<g class="field-power${kind}" transform="translate(${x} ${y})"><polygon class="power-plate" points="${outline(.95)}"/>`
      + `<g class="power-sign" style="--most:${(FIELD * WIDEST / wide).toFixed(2)}"><rect x="${-wide / 2}" y="${-POWER_HIGH / 2}" width="${wide}" height="${POWER_HIGH}" rx="${POWER_HIGH / 2}"/>`
      + `<text y="5.8">${text}</text></g></g>`;
  }).join('');
}
