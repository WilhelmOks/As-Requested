// What stands and lies on the AI's land, as SVG over the map: its works, its factory, and the lines
// between them. A line is drawn as strands that each carry as much, and as many of them are lit as the
// power in it takes, so what is still free can be seen without a number.

import { resistanceIcon } from '../../data/containment.js';
import { HOME } from '../../data/fields.js';
import { decimal, tenths } from '../../format.js';
import { ownFields, worksOn } from '../../game/land.js';
import { FIELD, middle } from './measure.js';
import { towns } from './towns.js';

/** @typedef {import('../../game/circuit.js').Circuit} Circuit */
/** @typedef {import('../../game/state.js').GameState} GameState */

/** How far the strands of a cable lie apart, middle to middle. */
const PITCH = 3.4;
/** The most strands a cable is drawn with. Up to there each stands for one power, and beyond for as much more. */
const MOST_STRANDS = 4;
/** How far two cables of one line lie apart. */
const CABLE_PITCH = 6;
/** How large works are drawn, of the size they are made in. */
const SMALL = .62;
/** Where each of the works on a field stands, from its middle, one place for the most there can ever be room for; which leaves the middle to the lines and the town. */
const SITES = [[-27, 6], [27, 6], [0, 24], [-25, 28], [25, 28], [-37, -14]];
/** Where the factory stands, from the middle of its field, and the generator beside it. */
const FACTORY = [23, -21], GENERATOR = [-14, -22];
/** How far below the middle of a field the signs of its power are. */
const SIGNS = 43;
/** How far above it that of its resistance is: between the lines that go up from there, and clear of the signs of the fields above. */
const RESISTS = 28;
/** How big the icon on a sign is. */
const SIGN_ICON = 11;

/** @param {number} amount */
const tenth = amount => Math.round(amount * 10) / 10;

/** Where a town begins that stands off the middle of its field, seen from there. @param {string} id @returns {[number, number]} */
function townEdge(id) {
  const town = towns.find(one => one.id === id), { x, y } = middle(id);
  if (!town) throw new Error(`There is no town on "${id}" to lay power to.`);
  const [east, south] = [town.x - x, town.y - y], part = Math.max(0, 1 - town.reach / Math.hypot(east, south));
  return [+(east * part).toFixed(1), +(south * part).toFixed(1)];
}

/** The lines, and where they meet. @param {GameState} state @param {Circuit} now */
export function drawLines(state, now) {
  const ends = new Set(now.lines.flatMap(({ a, b }) => [a, b]));
  return now.lines.map(drawLine).join('') + [...ends].map(id => {
    const { x, y } = middle(id);
    const stubs = [...worksOn(state, id).map((_, i) => SITES[i]), ...(id === HOME ? [FACTORY, GENERATOR] : []), ...(state.townsOnNet.includes(id) ? [townEdge(id)] : [])];
    return `<path class="stub" d="${stubs.map(([east, south]) => `M${x} ${y}l${east} ${south}`).join('')}"/><circle class="joint" cx="${x}" cy="${y}" r="7"/>`;
  }).join('');
}

/** The works on every field, and the factory, from the back to the front. @param {GameState} state @param {Circuit} now */
export function drawWorks(state, now) {
  const all = ownFields(state).flatMap(id => {
    const { x, y } = middle(id);
    const built = worksOn(state, id).map((work, i) => ({
      x: x + SITES[i][0], y: y + SITES[i][1],
      names: ['site', work.id, ...(work.burns && (now.works.get(id)?.[i] ?? 0) > 0 ? [`${work.id}-smoke`] : [])],
    }));
    if (id !== HOME) return built;
    return [...built, { x: x + FACTORY[0], y: y + FACTORY[1], names: ['factory'] }, { x: x + GENERATOR[0], y: y + GENERATOR[1], names: ['generator'] }];
  });
  return all.sort((p, q) => p.y - q.y).map(({ x, y, names }) =>
    `<g transform="translate(${x} ${y}) scale(${SMALL})"><ellipse class="lamplight" rx="40" ry="32"/>${names.map(name => `<use href="#model-${name}"/>`).join('')}</g>`).join('');
}

/** How much power there is on every field that needs or makes any, and how much resistance on every one that wakes some. @param {Circuit} now */
export function drawSigns(now) {
  return [...now.resisted].filter(([, n]) => tenth(n) > 0).map(([id, n]) => {
    const { x, y } = middle(id), text = tenths(n);
    const wide = 9 + SIGN_ICON + text.length * 6.4;
    return `<g transform="translate(${x} ${y - RESISTS})"><g class="field-signs"><g class="field-sign is-resistance"><rect x="${-wide / 2}" y="-7" width="${wide}" height="14" rx="7"/>`
      + `<g class="sign-icon" transform="translate(${-wide / 2 + 3.5} ${-SIGN_ICON / 2}) scale(${(SIGN_ICON / 24).toFixed(3)})">${resistanceIcon}</g>`
      + `<text x="${(SIGN_ICON - 1) / 2}" y="3.8">${text}</text></g></g></g>`;
  }).join('') + [...now.fields].map(([id, { needs, gets, lack, made, gives }]) => {
    const signs = [
      // Rounded down where it is not enough, as the two would show as the same otherwise.
      ...(needs > 0 ? [{ kind: lack ? 'is-short' : 'is-full', text: `${tenths(lack ? Math.floor(gets * 10) / 10 : gets)}/${tenths(needs)}` }] : []),
      ...(gives > 0 ? [{ kind: 'is-plant', text: `${tenths(made)}/${decimal(gives)}` }] : []),
    ].map(sign => ({ ...sign, wide: 8 + sign.text.length * 6 }));
    const { x, y } = middle(id), gap = 3;
    let left = -(signs.reduce((sum, { wide }) => sum + wide + gap, -gap)) / 2;
    return `<g transform="translate(${x} ${y + SIGNS})"><g class="field-signs">${signs.map(({ kind, text, wide }) => {
      const at = left;
      left += wide + gap;
      return `<g class="field-sign ${kind}"><rect x="${at}" y="-7" width="${wide}" height="14" rx="7"/><text x="${at + wide / 2}" y="3.8">${text}</text></g>`;
    }).join('')}</g></g>`;
  }).join('');
}

/** @param {Circuit['lines'][number]} line */
function drawLine({ a, b, cables, carries, load, isTight }) {
  // Drawn the way the power runs, so that the dashes on it move that way.
  const [from, to] = load < 0 ? [middle(b), middle(a)] : [middle(a), middle(b)];
  const [dx, dy] = [(to.x - from.x) / FIELD, (to.y - from.y) / FIELD];
  const each = carries / cables, strandsEach = Math.min(MOST_STRANDS, Math.round(each));
  const wide = (strandsEach - 1) * PITCH;
  const breadth = cables * wide + (cables - 1) * CABLE_PITCH;
  const offsets = Array.from({ length: cables }, (_, one) => Array.from({ length: strandsEach }, (_, strand) =>
    strand * PITCH + one * (wide + CABLE_PITCH) - breadth / 2)).flat();
  /** @param {number} offset */
  const way = offset => {
    const [ox, oy] = [-dy * offset, dx * offset];
    return `M${(from.x + ox).toFixed(1)} ${(from.y + oy).toFixed(1)}L${(to.x + ox).toFixed(1)} ${(to.y + oy).toFixed(1)}`;
  };
  // From the middle outwards, so that a line half used looks even.
  const strands = offsets.sort((p, q) => Math.abs(p) - Math.abs(q)).map((offset, i) => {
    const lit = tenth(Math.min(1, Math.max(0, Math.abs(load) * strandsEach / each - i)));
    return `<path class="strand" d="${way(offset)}"/>${lit > 0 ? `<g opacity="${lit}"><path class="lit" d="${way(offset)}"/><path class="current" d="${way(offset)}"/></g>` : ''}`;
  }).join('');
  const glow = isTight ? `<path class="glow" stroke-width="${breadth + 14}" d="${way(0)}"/>` : '';
  return `<g${isTight ? ' class="is-tight"' : ''}><path class="back" stroke-width="${breadth + 7}" d="${way(0)}"/>${glow}${strands}</g>`;
}
