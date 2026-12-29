// What stands on the AI's land in a sector, as SVG over the map of that: its works and its factory, and
// the signs on the fields. Those of the power take the place of all others while the player looks at it.

import { resistanceIcon } from '../../data/containment.js';
import { fieldById, HOME } from '../../data/fields.js';
import { count, signedDecimal, tenths } from '../../format.js';
import { ownIn, worksOn } from '../../game/land.js';
import { FIELD, middle } from './measure.js';
import { outline } from './tiles.js';

/** @typedef {import('../../game/circuit.js').Circuit} Circuit */
/** @typedef {import('../../game/state.js').GameState} GameState */

/** How large works are drawn, of the size they are made in. */
const SMALL = .62;
/** Where the works on a field stand, from its middle: one place for each kind there can be, however many there are of it, which leaves the middle to the town. */
const SITES = [[-27, 3], [27, 3], [0, 21], [-25, 25], [25, 25], [-37, -16], [32, -16]];
/** Where the sign is that says how many there are of a kind, from where that stands. */
const COUNTS = [12, 2];
/** What stands on the field the factory is on besides any works, and where, from the middle of it. */
const AT_HOME = [{ name: 'factory', at: [23, -21] }, { name: 'generator', at: [-14, -22] }];
/** How far below the middle of a field the sign of its resistance is. */
const RESISTS = 42;
/** How large the sign of its power is, and how much of the field's width it may take up where it is drawn larger. */
const POWER_HIGH = 22, POWER_WIDEST = .96;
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
 * How many works there are of a kind wherever it is more than one, and how much resistance on every field of a sector that wakes some.
 * @param {GameState} state @param {Circuit} now @param {string} sector
 */
export function drawSigns(state, now, sector) {
  return ownIn(state, sector).flatMap(id => worksOn(state, id).map(({ n }, i) => {
    if (n < 2) return '';
    const { x, y } = middle(id), text = `×${count(n)}`, wide = 5 + text.length * 5.4;
    return `<g transform="translate(${x + SITES[i][0] + COUNTS[0]} ${y + SITES[i][1] + COUNTS[1]})"><g class="field-signs"><g class="field-sign is-count">`
      + `<rect x="${-wide / 2}" y="-5.5" width="${wide}" height="11" rx="3"/><text y="3.2">${text}</text></g></g></g>`;
  })).join('') + [...now.resisted].filter(([id, n]) => fieldById(id).sector === sector && tenth(n) > 0).map(([id, n]) => {
    const { x, y } = middle(id), text = tenths(n);
    const wide = 9 + SIGN_ICON + text.length * 6.4;
    return `<g transform="translate(${x} ${y + RESISTS})"><g class="field-signs"><g class="field-sign is-resistance"><rect x="${-wide / 2}" y="-7" width="${wide}" height="14" rx="7"/>`
      + `<g class="sign-icon" transform="translate(${-wide / 2 + 3.5} ${-SIGN_ICON / 2}) scale(${(SIGN_ICON / 24).toFixed(3)})">${resistanceIcon}</g>`
      + `<text x="${(SIGN_ICON - 1) / 2}" y="3.8">${text}</text></g></g></g>`;
  }).join('');
}

/** A bolt, which stands for power wherever there is no room for the word. */
const BOLT = '<path d="M13.6 1.8 L5 13.6 H11 L9.4 22.2 L19 9.4 H12.6 Z" fill="#FFC93C"/>';

/**
 * Every field of a sector that makes or uses power, in the colour of what it does more of, with how much that is.
 * @param {GameState} state @param {Circuit} now @param {string} sector
 */
export function drawPower(state, now, sector) {
  return ownIn(state, sector).map(id => {
    const { made, used } = now.fields.get(id) ?? { made: 0, used: 0 };
    if (made + used === 0) return '';
    const { x, y } = middle(id), more = tenth(made - used), text = signedDecimal(Math.abs(more) < WHOLE ? more : Math.round(more));
    const wide = 24 + text.length * 9.4, kind = more > 0 ? ' is-made' : more < 0 ? ' is-used' : '';
    return `<g class="field-power${kind}" transform="translate(${x} ${y})"><polygon class="power-plate" points="${outline(.95)}"/>`
      + `<g class="power-sign" style="--most:${(FIELD * POWER_WIDEST / wide).toFixed(2)}"><rect x="${-wide / 2}" y="${-POWER_HIGH / 2}" width="${wide}" height="${POWER_HIGH}" rx="${POWER_HIGH / 2}"/>`
      + `<g class="sign-icon" transform="translate(${-wide / 2 + 5} -8) scale(.667)">${BOLT}</g><text x="8" y="5.8">${text}</text></g></g>`;
  }).join('');
}
