// The page round the map: picking a field, taking it over, and the two ways to look at it all.

import { fieldNamed, fields } from './fields.js';
import { border, defs, FIELD, frame, middle, pick, surroundings, tile } from './tiles.js';
import { yieldOf } from './yields.js';

/** Where the player begins. */
const HOME = 'Utah';
/** How long the map takes to move to another part, in milliseconds. */
const GLIDE = 450;

/** @type {Record<import('./fields.js').Terrain, string>} */
const terrains = { mountains: 'Gebirge', desert: 'Wüste', plains: 'Grasland', farmland: 'Ackerland', forest: 'Wald' };
/** @type {Record<import('./fields.js').People, string>} */
const crowds = { 0: 'fast keine Menschen', 1: 'wenige Menschen', 2: 'einige Menschen', 3: 'viele Menschen', 4: 'sehr viele Menschen' };

/** @param {string} id */
const get = id => {
  const found = document.getElementById(id);
  if (!found) throw new Error(`The page has no element #${id}.`);
  return found;
};
const el = {
  map: /** @type {SVGSVGElement} */ (/** @type {unknown} */ (get('map'))), ground: get('ground'), marks: get('marks'),
  name: get('name'), land: get('land'), yields: get('yields'), state: get('state'),
  take: /** @type {HTMLButtonElement} */ (get('take')), restart: get('restart'),
};

let own = new Set([fieldNamed(HOME).id]);
let picked = fieldNamed(HOME).id;
let showsAll = false;

/** The fields that can be taken over: those that touch one of the player's. */
const inReach = () => new Set([...own].flatMap(id => fields.get(id)?.neighbours ?? []).filter(id => !own.has(id)));

function drawGround() {
  const near = inReach();
  el.ground.innerHTML = defs + surroundings()
    + [...fields.keys()].map(id => tile(id, { kind: own.has(id) || near.has(id) ? '' : 'is-far' })).join('') + border(own);
}

function showPicked() {
  const field = fields.get(picked);
  if (!field) throw new Error(`The map has no field ${picked}.`);
  const canTake = inReach().has(picked);
  el.marks.innerHTML = pick(picked);
  el.name.textContent = field.name;
  el.land.textContent = `${terrains[field.terrain]}, ${crowds[field.people]}`;
  el.yields.innerHTML = field.yields.map(id => {
    const { name, icon } = yieldOf(id);
    return `<li><svg class="yield" viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>${name}</li>`;
  }).join('') || '<li>nichts zu holen</li>';
  el.take.disabled = !canTake;
  el.state.textContent = own.has(picked) ? 'Gehört dir.' : canTake ? '' : 'Zu weit weg. Übernehmen kannst du nur, was an deine Felder grenzt.';
}

/** @type {[number, number, number, number] | null} */
let shown = null;
let glide = 0;

/** Moves the map to the part that matters now. */
function lookThere() {
  const goal = frame(showsAll ? fields.keys() : [...own, ...inReach()]);
  cancelAnimationFrame(glide);
  const from = shown;
  if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return look(goal);
  const start = performance.now();
  /** @param {number} now */
  const step = now => {
    const part = Math.min(1, Math.max(0, (now - start) / GLIDE));
    const eased = 1 - (1 - part) ** 3;
    look(/** @type {[number, number, number, number]} */ (goal.map((to, i) => from[i] + (to - from[i]) * eased)));
    if (part < 1) glide = requestAnimationFrame(step);
  };
  glide = requestAnimationFrame(step);
}

/** @param {[number, number, number, number]} box */
function look(box) {
  shown = box;
  el.map.setAttribute('viewBox', box.map(value => value.toFixed(1)).join(' '));
}

el.map.addEventListener('click', event => {
  const matrix = el.map.getScreenCTM();
  if (!matrix) throw new Error('The map is not on the page.');
  const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  const near = [...fields.keys()].map(id => ({ id, off: Math.hypot(middle(id).x - x, middle(id).y - y) })).sort((p, q) => p.off - q.off)[0];
  if (near.off > FIELD * .55) return;
  picked = near.id;
  showPicked();
});

el.take.addEventListener('click', () => {
  own.add(picked);
  drawGround();
  showPicked();
  lookThere();
});

el.restart.addEventListener('click', () => {
  own = new Set([fieldNamed(HOME).id]);
  picked = fieldNamed(HOME).id;
  drawGround();
  showPicked();
  lookThere();
});

/**
 * A pair of buttons of which one is pressed.
 * @param {string} first @param {string} second @param {(isSecond: boolean) => void} choose
 */
function either(first, second, choose) {
  const both = [get(first), get(second)];
  both.forEach((button, i) => button.addEventListener('click', () => {
    both.forEach((other, j) => other.setAttribute('aria-pressed', String(i === j)));
    choose(i === 1);
  }));
}
either('night', 'day', isDay => {
  el.map.classList.toggle('is-day', isDay);
  el.map.classList.toggle('is-night', !isDay);
});
either('part', 'all', isAll => {
  showsAll = isAll;
  lookThere();
});

drawGround();
showPicked();
lookThere();
