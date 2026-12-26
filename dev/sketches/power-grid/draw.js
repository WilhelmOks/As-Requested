// The map as SVG. A line is drawn as one strand for each unit of power it can carry, and a strand is
// lit where one is carried, so what is still free can be seen without a number.

import { fields } from '../map/fields.js';
import { FIELD, middle } from '../map/measure.js';
import { defs, land, tile, veil } from '../map/tiles.js';
import { CABLE, PLANT } from './grid.js';

/** How far the strands of a cable lie apart, middle to middle. */
const PITCH = 5.5;
/** The same between two cables of one line. */
const CABLE_PITCH = 10;

const number = new Intl.NumberFormat('de', { maximumFractionDigits: 1 });
/** @param {number} amount */
export const power = amount => number.format(amount);

/** The land under the net. @param {Set<string>} open @param {import('../map/daylight.js').Look} look */
export const drawGround = (open, look) => defs + land(look) + veil(open)
  + [...fields.keys()].map(id => tile(id, { kind: open.has(id) ? '' : 'is-closed', showsYields: false })).join('');

/** @param {import('./board.js').Board} board @param {import('./grid.js').Balance} balance */
export function draw(board, balance) {
  const mines = new Map(board.mines.map(mine => [mine.field, mine]));
  const ends = new Set(board.net.flatMap(({ a, b }) => [a, b]));
  return [
    ...board.net.map((line, i) => drawLine(line, balance.loads[i], balance.tight.has(i))),
    ...[...ends].filter(id => !mines.has(id) && !board.plants.has(id)).map(joint),
    ...[...mines.keys()].map(label),
    ...[...mines.values()].map(mine => drawMine(mine, balance.served.get(mine.field) ?? 0)),
    ...[...board.plants].map(id => drawPlant(id, balance.made.get(id) ?? 0)),
  ].join('');
}

/** @param {string} id */
function label(id) {
  const { x, y } = middle(id);
  return `<text class="name" x="${x}" y="${y - 40}">${fields.get(id)?.name}</text>`;
}

/** @param {string} id */
function joint(id) {
  const { x, y } = middle(id);
  return `<circle class="joint" cx="${x}" cy="${y}" r="13"/>`;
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
  const share = served / needs;
  const isFull = share > 1 - 1e-6;
  return `<g class="mine${isFull ? ' is-full' : ''}"><circle class="mine-back" cx="${x}" cy="${y}" r="27"/>`
    + (share > 0.01 ? `<circle class="mine-share" cx="${x}" cy="${y}" r="27" pathLength="100" stroke-dasharray="${(share * 100).toFixed(1)} 100" transform="rotate(-90 ${x} ${y})"/>` : '')
    + `<text class="mine-needs" x="${x}" y="${y + 9}">${needs}</text><text class="mine-raw" x="${x}" y="${y + 48}">${raw}</text></g>`;
}

/** @param {string} id @param {number} made */
function drawPlant(id, made) {
  const { x, y } = middle(id);
  return `<g class="plant"><rect x="${x - 29}" y="${y - 29}" width="58" height="58" rx="12"/>`
    + `<path d="M${x + 4} ${y - 25}L${x - 11} ${y - 4}H${x - 1}L${x - 4} ${y + 9}L${x + 11} ${y - 12}H${x + 1}Z"/>`
    + `<text x="${x}" y="${y + 24}">${power(made)}/${PLANT}</text></g>`;
}
