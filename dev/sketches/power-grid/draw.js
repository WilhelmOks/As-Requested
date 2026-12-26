// The map as SVG. A line is drawn as one strand for each unit of power it can carry, and a strand is
// lit where one is carried, so what is still free can be seen without a number.

import { fields } from '../map/fields.js';
import { FIELD, middle } from '../map/measure.js';
import { defs, land, tile, veil } from '../map/tiles.js';
import { yieldOf } from '../map/yields.js';
import { CABLE, PLANT } from './grid.js';
import { works } from './works.js';

/** How far the strands of a cable lie apart, middle to middle. */
const PITCH = 4.4;
/** The same between two cables of one line. */
const CABLE_PITCH = 8;

const number = new Intl.NumberFormat('de', { maximumFractionDigits: 1 });
/** @param {number} amount */
export const power = amount => number.format(amount);

/** The land under the net, and the drawings of what is built on it. @param {Set<string>} open @param {import('../map/daylight.js').Look} look */
export const drawGround = (open, look) => defs + works(look) + land(look) + veil(open)
  + [...fields.keys()].map(id => tile(id, { kind: open.has(id) ? '' : 'is-closed', showsYields: false })).join('');

/** @param {import('./board.js').Board} board @param {import('./grid.js').Balance} balance */
export function draw(board, balance) {
  const mines = new Map(board.mines.map(mine => [mine.field, mine]));
  const ends = new Set(board.net.flatMap(({ a, b }) => [a, b]));
  const south = (/** @type {string} */ p, /** @type {string} */ q) => middle(p).y - middle(q).y;
  return [
    ...board.net.map((line, i) => drawLine(line, balance.loads[i], balance.tight.has(i))),
    ...[...ends].filter(id => !mines.has(id) && !board.plants.has(id)).map(joint),
    ...[...mines.keys(), ...board.plants].sort(south).map(id => {
      const mine = mines.get(id);
      return mine ? drawMine(mine, balance.served.get(id) ?? 0) : drawPlant(id, balance.made.get(id) ?? 0);
    }),
  ].join('');
}

/** @param {string} id */
function joint(id) {
  const { x, y } = middle(id);
  return `<circle class="joint" cx="${x}" cy="${y}" r="9"/>`;
}

/** Works on their ground, by the names they have in works.js. @param {string} id  the field @param {string[]} names */
function put(id, ...names) {
  const { x, y } = middle(id);
  return `<ellipse class="lamplight" cx="${x}" cy="${y}" rx="40" ry="32"/>` + ['site', ...names].map(name => `<use href="#${name}" x="${x}" y="${y}"/>`).join('');
}

/** How much power there is of how much there could be, on a small sign at the foot of works. @param {string} id @param {string} kind @param {number} amount @param {number} most */
function sign(id, kind, amount, most) {
  const { x, y } = middle(id), text = `${power(amount)}/${most}`;
  const wide = 9 + text.length * 7;
  return `<g class="sign ${kind}"><rect x="${x - wide / 2}" y="${y + 14}" width="${wide}" height="16" rx="8"/><text x="${x}" y="${y + 26.4}">${text}</text></g>`;
}

/** @param {{ a: string, b: string, cables: number }} line @param {number} load @param {boolean} isTight */
function drawLine({ a, b, cables }, load, isTight) {
  // Drawn the way the power runs, so that the dashes on it move that way.
  const [from, to] = load < 0 ? [middle(b), middle(a)] : [middle(a), middle(b)];
  const [dx, dy] = [(to.x - from.x) / FIELD, (to.y - from.y) / FIELD];
  const wide = (CABLE - 1) * PITCH;
  const breadth = cables * wide + (cables - 1) * CABLE_PITCH;
  const offsets = Array.from({ length: cables }, (_, cable) => Array.from({ length: CABLE }, (_, strand) =>
    strand * PITCH + cable * (wide + CABLE_PITCH) - breadth / 2)).flat();
  /** @param {number} offset */
  const way = offset => {
    const [ox, oy] = [-dy * offset, dx * offset];
    return `M${(from.x + ox).toFixed(1)} ${(from.y + oy).toFixed(1)}L${(to.x + ox).toFixed(1)} ${(to.y + oy).toFixed(1)}`;
  };
  // From the middle outwards, so that a line half used looks even.
  const strands = offsets.sort((p, q) => Math.abs(p) - Math.abs(q)).map((offset, i) => {
    const lit = Math.min(1, Math.max(0, Math.abs(load) - i));
    return `<path class="strand" d="${way(offset)}"/>${lit > 0.01 ? `<g opacity="${lit.toFixed(2)}"><path class="lit" d="${way(offset)}"/><path class="flow" d="${way(offset)}"/></g>` : ''}`;
  }).join('');
  const glow = isTight ? `<path class="glow" stroke-width="${breadth + 18}" d="${way(0)}"/>` : '';
  return `<g${isTight ? ' class="is-tight"' : ''}><path class="back" stroke-width="${breadth + 9}" d="${way(0)}"/>${glow}${strands}</g>`;
}

/** @param {{ field: string, raw: string, needs: number }} mine @param {number} served */
function drawMine({ field, raw, needs }, served) {
  const { x, y } = middle(field);
  return put(field, `mine-${raw}`) + sign(field, served > needs - 1e-6 ? 'is-full' : 'is-short', served, needs)
    + `<text class="name" x="${x}" y="${y - 40}">${fields.get(field)?.name}</text><text class="raw" x="${x}" y="${y + 41}">${yieldOf(raw).name}</text>`;
}

/** @param {string} id @param {number} made */
const drawPlant = (id, made) => put(id, 'plant', ...(made > 0 ? ['steam'] : [])) + sign(id, 'is-plant', made, PLANT);
