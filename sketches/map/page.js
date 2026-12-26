// The page round the map: picking a field, taking it over, and the two ways to look at it all.

import { fieldNamed, fields } from './fields.js';
import { FIELD, middle } from './measure.js';
import { border, canReadYields, defs, frame, land, pick, tile, veil } from './tiles.js';
import { View } from './view.js';
import { yieldOf } from './yields.js';

/** Where the player begins. */
const HOME = 'Utah';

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
  map: /** @type {SVGSVGElement} */ (/** @type {unknown} */ (get('map'))), land: get('land'), fields: get('fields'), marks: get('marks'),
  name: get('name'), nature: get('nature'), yields: get('yields'), state: get('state'),
  take: /** @type {HTMLButtonElement} */ (get('take')), restart: get('restart'),
};

let own = new Set([fieldNamed(HOME).id]);
let picked = fieldNamed(HOME).id;

/** The fields that can be taken over: those that touch one of the player's. */
const inReach = () => new Set([...own].flatMap(id => fields.get(id)?.neighbours ?? []).filter(id => !own.has(id)));

const territory = () => [...own, ...inReach()];
const everything = () => [...fields.keys()];
/** The fields the map keeps in sight as they become more; none once it was moved by hand. @type {(() => string[]) | null} */
let kept = territory;

/** @param {'day' | 'night'} look */
function drawLand(look) {
  el.land.innerHTML = land(look);
}

function drawFields() {
  const near = inReach();
  el.fields.innerHTML = veil([...own, ...near]) + [...fields.keys()].map(id => tile(id, { kind: own.has(id) || near.has(id) ? '' : 'is-far' })).join('') + border(own);
}

function showPicked() {
  const field = fields.get(picked);
  if (!field) throw new Error(`The map has no field ${picked}.`);
  const canTake = inReach().has(picked);
  el.marks.innerHTML = pick(picked);
  el.name.textContent = field.name;
  el.nature.textContent = `${terrains[field.terrain]}, ${crowds[field.people]}`;
  el.yields.innerHTML = field.yields.map(id => {
    const { name, icon } = yieldOf(id);
    return `<li><svg class="yield" viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>${name}</li>`;
  }).join('') || '<li>nichts zu holen</li>';
  el.take.disabled = !canTake;
  el.state.textContent = own.has(picked) ? 'Gehört dir.' : canTake ? '' : 'Zu weit weg. Übernehmen kannst du nur, was an deine Felder grenzt.';
}

const view = new View(el.map, frame(everything()), {
  tapped({ x, y }) {
    const near = everything().map(id => ({ id, off: Math.hypot(middle(id).x - x, middle(id).y - y) })).sort((p, q) => p.off - q.off)[0];
    if (near.off > FIELD * .55) return;
    picked = near.id;
    showPicked();
  },
  moved() {
    kept = null;
    pressPart(null);
  },
  zoomed: scale => el.map.classList.toggle('hides-yields', !canReadYields(scale)),
});

function lookThere() {
  if (kept) view.show(frame(kept()));
}

el.take.addEventListener('click', () => {
  own.add(picked);
  drawFields();
  showPicked();
  lookThere();
});

el.restart.addEventListener('click', () => {
  own = new Set([fieldNamed(HOME).id]);
  picked = fieldNamed(HOME).id;
  kept = territory;
  pressPart(0);
  drawFields();
  showPicked();
  lookThere();
});

/**
 * A pair of buttons of which one is pressed, or neither.
 * @param {string} first @param {string} second @param {(isSecond: boolean) => void} choose
 * @returns {(which: number | null) => void}  shows one as pressed without choosing it
 */
function either(first, second, choose) {
  const both = [get(first), get(second)];
  /** @param {number | null} which */
  const press = which => both.forEach((button, i) => button.setAttribute('aria-pressed', String(i === which)));
  both.forEach((button, i) => button.addEventListener('click', () => {
    press(i);
    choose(i === 1);
  }));
  return press;
}
either('night', 'day', isDay => {
  el.map.classList.toggle('is-day', isDay);
  el.map.classList.toggle('is-night', !isDay);
  drawLand(isDay ? 'day' : 'night');
});
const pressPart = either('part', 'all', isAll => {
  kept = isAll ? everything : territory;
  lookThere();
});

get('defs').innerHTML = defs;
drawLand('night');
drawFields();
showPicked();
lookThere();
