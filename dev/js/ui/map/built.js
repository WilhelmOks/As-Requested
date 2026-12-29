// What stands on the AI's land in a sector, as SVG over the map of that: its works and its factory.

import { HOME } from '../../data/fields.js';
import { ownIn, worksOn } from '../../game/land.js';
import { middle } from './measure.js';

/** @typedef {import('../../game/circuit.js').Circuit} Circuit */
/** @typedef {import('../../game/state.js').GameState} GameState */

/** How large works are drawn, of the size they are made in. */
const SMALL = .62;
/**
 * Where the works on a field stand, from its middle: one place for each kind there can be, however many there are of it.
 * It leaves the middle to the town. Below that is the last to be taken, close to the sign of the resistance.
 */
const SITES = [[-27, 3], [27, 3], [-30, 25], [30, 25], [-37, -16], [32, -16], [0, 21]];
/** What stands on the field the factory is on besides any works, and where, from the middle of it. */
const AT_HOME = [{ name: 'factory', at: [23, -21] }, { name: 'generator', at: [-14, -22] }];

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
