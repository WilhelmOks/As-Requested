// The page round the map: what the finger or the mouse does on it, and what is said below it.

import { Board } from './board.js';
import { followClock } from '../map/daylight.js';
import { fields } from '../map/fields.js';
import { FIELD, middle } from '../map/measure.js';
import { frame } from '../map/tiles.js';
import { yieldOf } from '../map/yields.js';
import { draw, drawGround, power } from './draw.js';
import { CABLE, PLANT } from './grid.js';
import { steps } from './steps.js';

/** How near the middle of a field a pull has to come to have got there. */
const ARRIVED = 0.38 * FIELD;
/** How far apart a pull is looked at, so that a quick one misses no field on its way. */
const STRIDE = 0.15 * FIELD;
/** How far a press may stray and still be a tap. */
const TAP = 0.12 * FIELD;

/** @param {string} id */
const get = id => {
  const found = document.getElementById(id);
  if (!found) throw new Error(`The page has no element #${id}.`);
  return found;
};
const el = {
  map: /** @type {SVGSVGElement} */ (/** @type {unknown} */ (get('map'))), ground: get('ground'), net: get('net'),
  step: get('step'), task: get('task'), cables: get('cables'), plants: get('plants'), served: get('served'), note: get('note'),
  next: /** @type {HTMLButtonElement} */ (get('next')), clear: get('clear'), restart: get('restart'),
};

let board = new Board();
/** @type {import('../map/daylight.js').Look} */
let look;

/** @typedef {{ x: number, y: number }} Point */

/** @param {string} id */
const nameOf = id => fields.get(id)?.name ?? '';
/** @param {Point} p @param {Point} q */
const apart = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/** Draws everything anew. @param {string} [said]  what to say below the map in place of how the net is doing */
function update(said) {
  const balance = board.balance();
  const { mine } = steps[board.step];
  const needed = board.mines.reduce((sum, m) => sum + m.needs, 0);
  const served = [...balance.served.values()].reduce((sum, amount) => sum + amount, 0);
  const isDone = balance.short.size === 0;
  el.net.innerHTML = draw(board, balance);
  el.step.textContent = `Schritt ${board.step + 1} von ${steps.length}`;
  el.task.textContent = `Neue Mine: ${yieldOf(mine.raw).name} in ${mine.field}, braucht ${mine.needs} Strom.`;
  el.cables.textContent = String(board.cablesLeft);
  el.plants.textContent = String(board.plantsLeft);
  el.served.textContent = `${power(served)} von ${needed}`;
  el.note.textContent = said ?? diagnosis(balance);
  el.note.classList.toggle('is-done', !said && isDone);
  el.next.hidden = board.isLastStep;
  el.next.textContent = isDone ? 'Nächster Schritt' : 'Überspringen';
  el.next.classList.toggle('is-ready', isDone);
}

/** Draws the land anew, which only a new step or the hour changes. */
function showLand() {
  el.map.setAttribute('viewBox', frame(board.fields).map(Math.round).join(' '));
  el.ground.innerHTML = drawGround(board.fields, look);
}

/** @param {import('./grid.js').Balance} balance */
function diagnosis({ short }) {
  /** @param {'line' | 'plants' | 'apart'} reason */
  const names = reason => board.mines.filter(mine => short.get(mine.field) === reason).map(mine => `${yieldOf(mine.raw).name} in ${nameOf(mine.field)}`).join(', ');
  if (names('apart')) return `Nicht mit einem Kraftwerk verbunden: ${names('apart')}.`;
  if (names('line')) return `Die rote Leitung ist voll. Zu wenig Strom für: ${names('line')}.`;
  if (names('plants')) return `Die angeschlossenen Kraftwerke schaffen nicht mehr. Zu wenig Strom für: ${names('plants')}.`;
  return board.isLastStep ? 'Alles versorgt. Das war der letzte Schritt.' : 'Alles versorgt.';
}

/** Where on the map an event happened. @param {PointerEvent} event */
function pointOf(event) {
  const matrix = el.map.getScreenCTM();
  if (!matrix) throw new Error('The map is not on the page.');
  const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  return { x, y };
}

/** The open field nearest a point, unless even that is too far off. @param {Point} point @param {number} within */
function fieldAt(point, within) {
  const near = [...board.fields].map(id => ({ id, off: apart(middle(id), point) })).sort((p, q) => p.off - q.off)[0];
  return near.off <= within ? near.id : null;
}

/** The pull under way: the fields it went over, and whether a cable was laid on the way to each. */
let pull = /** @type {{ pointer: number, start: Point, last: Point, way: { field: string, isLaid: boolean }[], isTap: boolean } | null} */ (null);

el.map.addEventListener('pointerdown', event => {
  if (pull || event.button !== 0) return;
  const point = pointOf(event);
  const field = fieldAt(point, FIELD * 0.55);
  if (!field) return;
  el.map.setPointerCapture(event.pointerId);
  pull = { pointer: event.pointerId, start: point, last: point, way: [{ field, isLaid: false }], isTap: true };
});

el.map.addEventListener('pointermove', event => {
  if (pull?.pointer !== event.pointerId) return;
  const point = pointOf(event);
  if (apart(point, pull.start) > TAP) pull.isTap = false;
  const { last } = pull;
  const strides = Math.ceil(apart(last, point) / STRIDE);
  for (let i = 1; i <= strides; i++) {
    const field = fieldAt({ x: last.x + (point.x - last.x) * i / strides, y: last.y + (point.y - last.y) * i / strides }, ARRIVED);
    if (field) arrive(pull.way, field);
  }
  pull.last = point;
});

/** Takes a pull on to a field: a cable is laid there, or the last one taken back where it turns round. @param {{ field: string, isLaid: boolean }[]} way @param {string} field */
function arrive(way, field) {
  const here = way[way.length - 1];
  if (field === here.field) return;
  const before = way[way.length - 2];
  if (field === before?.field) {
    if (here.isLaid) board.take([before.field, here.field].sort().join('|'));
    way.pop();
    update();
    return;
  }
  if (!fields.get(here.field)?.neighbours.includes(field)) return;
  const outcome = board.lay(here.field, field);
  if (outcome === 'no-cable') return update('Kein Kabel mehr übrig. Tippe auf eine Leitung, um eines zurückzuholen.');
  way.push({ field, isLaid: outcome === 'laid' });
  update(outcome === 'full' ? 'Hier liegen schon zwei Kabel, mehr passen nicht.' : undefined);
}

el.map.addEventListener('pointerup', event => {
  if (pull?.pointer !== event.pointerId) return;
  const { start, isTap } = pull;
  pull = null;
  if (isTap) tap(start);
});
el.map.addEventListener('pointercancel', event => {
  if (pull?.pointer === event.pointerId) pull = null;
});

/** Whatever has its middle nearest is meant: a line or a field. @param {Point} point */
function tap(point) {
  const line = board.net.map(({ id, a, b }) => {
    const [p, q] = [middle(a), middle(b)];
    return { id, off: apart({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, point) };
  }).sort((p, q) => p.off - q.off)[0];
  const field = fieldAt(point, FIELD);
  if (!field) return;
  if (line && line.off < apart(middle(field), point)) {
    board.take(line.id);
    return update();
  }
  const outcome = board.togglePlant(field);
  if (outcome === 'mine') return update(`${nameOf(field)}: Hier steht eine Mine. Ein Kraftwerk braucht ein freies Feld.`);
  if (outcome === 'no-plant') return update('Kein Kraftwerk mehr übrig. Tippe auf eines, um es zu versetzen.');
  update();
}

el.next.addEventListener('click', () => {
  const name = steps[board.step + 1].mine.field;
  const madeWay = board.next();
  showLand();
  update(madeWay ? `Dein Kraftwerk in ${name} musste der neuen Mine weichen und liegt wieder bereit.` : undefined);
});
el.clear.addEventListener('click', () => {
  board.clear();
  update();
});
el.restart.addEventListener('click', () => {
  board = new Board();
  showLand();
  update();
});

get('carries').textContent = String(CABLE);
get('makes').textContent = String(PLANT);
followClock(el.map, now => {
  look = now;
  showLand();
});
update();
