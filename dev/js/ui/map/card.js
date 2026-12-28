// The card of the map: the AI's land and what stands on it, beside it what can be done with the field
// picked, and over it the lines between the fields, which are laid by pulling from field to field.

import { resistanceIcon } from '../../data/containment.js';
import { fieldById, fields, HOME, lineEnds, lineId, peopleNames, terrainNames } from '../../data/fields.js';
import { CONCRETE, STEEL } from '../../data/materials.js';
import { text } from '../../data/text.js';
import { townIcon } from '../../data/towns.js';
import { cable, generator } from '../../data/works.js';
import { mineable, yieldById } from '../../data/yields.js';
import { pressedFree } from '../../dev.js';
import { count, list, percent, signedDecimal, tenths } from '../../format.js';
import { layCable, takeCable } from '../../game/actions.js';
import { addedByBuilding, addedByTaking, fullResistance } from '../../game/containment.js';
import { isDark } from '../../game/circuit.js';
import { materialById, onHand, rawIn, roomOn, stat, supplyById, worksFor } from '../../game/derived.js';
import { fieldCost, fieldsInReach, ownFields, richness, townPower, worksOn } from '../../game/land.js';
import { tr } from '../../lang.js';
import { setAttr, setDisabled, setText } from '../dom.js';
import { iconSvg } from '../icon.js';
import { followClock } from './clock.js';
import { FIELD, middle } from './measure.js';
import { models } from './models.js';
import { drawLines, drawSigns, drawWorks } from './net.js';
import { border, canReadYields, defs, frame, land, pick, tile, veil } from './tiles.js';
import { View } from './viewport.js';

/** @typedef {import('../../game/circuit.js').Circuit} Circuit */
/** @typedef {import('../daylight.js').Look} Look */
/** @typedef {{ x: number, y: number }} Point */

/** How near the middle of a field a pull has to come to have got there. */
const ARRIVED = 0.38 * FIELD;
/** How far from the middle of a field a press still means that field. */
const MEANT = 0.55 * FIELD;
/** How far apart a pull is looked at, so that a quick one misses no field on its way. */
const STRIDE = 0.15 * FIELD;
/** How many pixels one unit of the map takes below which the signs are drawn larger, to stay readable. */
const SIGNS_FROM = 1.15;

/** The materials whose stock is shown over the map: all that is needed to build on the AI's fields as far as it knows how. @param {import('../../game/state.js').GameState} state */
const stocked = state => [...new Set([STEEL, CONCRETE, ...Object.keys(cable.cost),
  ...ownFields(state).flatMap(id => worksFor(state, id)).flatMap(work => Object.keys(work.cost))])];

// What the player looks at, kept while the page is built again for another language.
let picked = HOME;
let laysLines = false;
/** The part of the map that is kept in sight as the land grows; none once the map was moved by hand. @type {'near' | 'whole' | null} */
let kept = 'near';

/** @param {Point} p @param {Point} q */
const apart = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/** The field nearest a place, unless even that is too far off. @param {Point} place @param {number} within */
function fieldAt(place, within) {
  const near = [...fields.keys()].map(id => ({ id, off: apart(middle(id), place) })).sort((p, q) => p.off - q.off)[0];
  return near.off <= within ? near.id : null;
}

/**
 * @typedef {object} Parts
 * @property {SVGSVGElement} map
 * @property {HTMLElement} stock  what there is to build with
 * @property {HTMLElement} panel  what is known of the field picked, or of the lines, and what can be done there
 * @property {HTMLElement} lines  the button that says whether lines are laid
 * @property {HTMLElement[]} looks  the buttons for the parts of the map there are to look at, by their `data-id`
 */

/**
 * Shows the map in its card until `signal` aborts. It is drawn only while it is in sight.
 * @param {import('../../game/state.js').GameState} state @param {Parts} parts
 * @param {{ pressed: () => void, changed: () => void }} on
 *   pressed: the player put a finger on the map; changed: something was laid or taken up on it
 * @param {AbortSignal} signal
 */
export function showMap(state, { map, stock, panel, lines, looks }, on, signal) {
  const layers = Object.fromEntries(['models', 'land', 'fields', 'pick', 'lines', 'works', 'signs'].map(name => [name, '']));
  map.innerHTML = defs + Object.keys(layers).map(name => `<g data-layer="${name}"></g>`).join('');
  /** Draws a layer of the map anew if it is not what is there already. @param {string} name @param {string} drawn */
  const draw = (name, drawn) => {
    if (layers[name] === drawn) return;
    layers[name] = drawn;
    find(map, `[data-layer="${name}"]`).innerHTML = drawn;
  };

  let inSight = false;
  /** The hour's look the map is to have, and the one it was drawn in. */
  let look = /** @type {Look} */ ('day'), drawnLook = /** @type {Look | null} */ (null);
  /** What is going on on the land; null while there is none. */
  let now = /** @type {Circuit | null} */ (null);
  /** What the panel and the stocks over the map were built for, and which fields the map was set to show. */
  let builtFor = '', stockFor = '', framed = '';
  /** What is said about the last pull, in place of how the power stands. */
  let said = '';

  const view = new View(map, frame(fields.keys()), {
    tapped(place) {
      if (laysLines) return takeAt(place);
      const field = fieldAt(place, MEANT);
      if (!field) return;
      picked = field;
      on.changed();
    },
    moved() {
      kept = null;
      markButtons();
    },
    zoomed(scale) {
      map.classList.toggle('hides-details', !canReadYields(scale));
      map.style.setProperty('--sign-scale', Math.max(1, SIGNS_FROM / scale).toFixed(2));
    },
    pulled: pull,
  }, signal);

  /** The fields one pull went over, and whether a cable was laid on the way to each. */
  let way = /** @type {{ field: string, isLaid: boolean }[]} */ ([]);
  let last = /** @type {Point | null} */ (null);

  /** @param {Point | null} place */
  function pull(place) {
    if (!place) {
      last = null;
      return;
    }
    if (!last) {
      last = place;
      way = [];
      said = '';
      const field = fieldAt(place, MEANT);
      if (field && ownFields(state).includes(field)) way.push({ field, isLaid: false });
      return;
    }
    const strides = Math.ceil(apart(last, place) / STRIDE);
    for (let i = 1; i <= strides; i++) {
      const field = fieldAt({ x: last.x + (place.x - last.x) * i / strides, y: last.y + (place.y - last.y) * i / strides }, ARRIVED);
      if (field) arrive(field);
    }
    last = place;
  }

  /** Takes a pull on to a field: a cable is laid there, or the last one taken up again where it turns back. @param {string} field */
  function arrive(field) {
    const here = way[way.length - 1], before = way[way.length - 2];
    if (field === here?.field) return;
    if (!ownFields(state).includes(field)) return say(here ? tr(text.cableOwnOnly) : '');
    if (!here) {
      way.push({ field, isLaid: false });
      return;
    }
    if (field === before?.field) {
      if (here.isLaid) takeCable(state, lineId(before.field, here.field));
      way.pop();
      return say('');
    }
    if (!fieldById(here.field).neighbours.includes(field)) return;
    const isFull = (state.cables[lineId(here.field, field)] ?? 0) >= cable.most;
    const isLaid = !isFull && (layCable(state, here.field, field)
      || (pressedFree({ shift: false, greyed: true }) && layCable(state, here.field, field, true)));
    // One there is no material for ends the pull there; over a full line it goes on.
    if (!isLaid && !isFull) return say(tr(text.cableTooDear));
    way.push({ field, isLaid });
    say(isFull ? tr(text.cableNoRoom) : '');
  }

  /** @param {string} words */
  function say(words) {
    said = words;
    on.changed();
  }

  /** Takes up a cable of the line tapped: whichever has its middle nearest is meant, a line or a field. @param {Point} place */
  function takeAt(place) {
    const line = Object.keys(state.cables).map(id => {
      const [p, q] = lineEnds(id).map(middle);
      return { id, off: apart({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, place) };
    }).sort((p, q) => p.off - q.off)[0];
    if (!line || line.off > Math.min(...[...fields.keys()].map(id => apart(middle(id), place)))) return;
    takeCable(state, line.id);
    say('');
  }

  function markButtons() {
    setAttr(lines, 'aria-pressed', String(laysLines));
    for (const button of looks) setAttr(button, 'aria-pressed', String(button.dataset.id === kept));
  }

  /** Has the map show the part it is to keep in sight, if that has changed. */
  function lookThere() {
    // A map moved by hand before the page was built again begins close up.
    const part = kept ?? (framed ? null : 'near');
    if (!part) return;
    const there = part === 'whole' ? [...fields.keys()] : [...ownFields(state), ...fieldsInReach(state)];
    if (framed === there.join()) return;
    framed = there.join();
    view.show(frame(there));
  }

  function drawMap() {
    if (!now) return;
    if (drawnLook !== look) {
      drawnLook = look;
      draw('models', models(look));
      draw('land', land(look));
    }
    for (const town of /** @type {NodeListOf<SVGElement>} */ (map.querySelectorAll('[data-town]'))) {
      town.classList.toggle('is-dark', isDark(state, now, /** @type {string} */ (town.dataset.town)));
    }
    const own = new Set(ownFields(state)), near = new Set(fieldsInReach(state));
    draw('fields', veil([...own, ...near]) + [...fields.keys()].map(id => tile(id, {
      kind: own.has(id) || near.has(id) ? '' : 'is-far',
      showsYields: worksOn(state, id).length === 0,
    })).join('') + border(own));
    draw('pick', laysLines ? '' : pick(picked));
    draw('lines', drawLines(state, now));
    draw('works', drawWorks(state, now));
    draw('signs', drawSigns(now));
    map.classList.toggle('lays-lines', laysLines);
    view.pulls = laysLines;
  }

  /** Builds the panel where it is about something else than before, and fills in what goes on there. */
  function drawPanel() {
    if (!now) return;
    const isOwn = ownFields(state).includes(picked);
    const key = laysLines ? `lines, ${stat(state, 'cableCarries')}`
      : [picked, isOwn, fieldsInReach(state).includes(picked), roomOn(state, picked), state.townsOnNet.includes(picked), state.townsRelying.includes(picked), ...state.works[picked] ?? [], ...worksFor(state, picked).map(({ id }) => id)].join();
    if (key !== builtFor) {
      builtFor = key;
      panel.innerHTML = laysLines ? linesMarkup(state) : fieldMarkup(state, picked);
      panel.scrollTop = 0;
    }
    if (laysLines) {
      const all = [...now.fields.values()];
      const sum = (/** @type {'gets' | 'needs'} */ of) => all.reduce((total, field) => total + field[of], 0);
      setText(find(panel, '[data-power]'), tr(text.powerOf, { have: sum('gets'), most: sum('needs') }));
      const note = find(panel, '[data-note]');
      const { words, isFine } = said ? { words: said, isFine: false } : diagnosis(now);
      setText(note, words);
      note.classList.toggle('is-fine', isFine);
      return;
    }
    const madeOf = (/** @type {number} */ have, /** @type {{ gives?: number, burns?: string }} */ { gives = 0, burns }) =>
      tr(text.makesPower, { have, most: gives }) + (burns && now?.lacksFuel.includes(burns) ? ` · ${tr(text.lacksFuel, { fuel: tr(supplyById(burns).name) })}` : '');
    if (picked === HOME) setText(find(panel, '[data-generator]'), madeOf(now.fromGenerator, generator));
    const townGets = now.towns.get(picked);
    if (townGets !== undefined) {
      setText(find(panel, '[data-gets]'), tr(text.getsPower, { have: townPower(picked) * townGets, most: townPower(picked) }));
      setText(find(panel, '[data-frees]'), tr(text.townFrees, { power: townPower(picked) * townGets }));
    }
    const resists = panel.querySelector('[data-resists]');
    if (resists) setText(resists, tenths(now.resisted.get(picked) ?? 0));
    for (const added of /** @type {NodeListOf<HTMLElement>} */ (panel.querySelectorAll('[data-adds]'))) {
      // Whatever is built beside a town that has its power, nobody there minds; and without it, all that is there counts again.
      const { adds, isBack } = added.dataset, kept = townGets ?? 0;
      const n = Math.round(Number(adds) * (isBack === undefined ? 1 - kept : kept) * 10) / 10;
      added.hidden = n === 0;
      setText(find(added, 'span'), signedDecimal(n));
      setAttr(added, 'title', tr(text.resistanceAdded, { n }));
    }
    const { speed } = now, share = now.fields.get(picked)?.share ?? 0, brings = now.works.get(picked) ?? [];
    worksOn(state, picked).forEach((work, place) => {
      const amount = brings[place] ?? 0, { takes = 0, gives } = work;
      setText(find(panel, `[data-work="${place}"]`), gives !== undefined
        ? madeOf(amount, work)
        : `${tr(text.perSecond, { n: amount })} · ${tr(text.getsPower, { have: takes * speed * share, most: takes * speed })}`);
    });
  }

  /** Marks what there is too little of, and greys out the buttons that need it. */
  function checkCosts() {
    for (const cost of /** @type {NodeListOf<HTMLElement>} */ (panel.querySelectorAll('[data-cost]'))) {
      cost.classList.toggle('is-lacking', onHand(state, materialById(/** @type {string} */ (cost.dataset.cost))) < Number(cost.dataset.n));
    }
    for (const button of /** @type {NodeListOf<HTMLButtonElement>} */ (panel.querySelectorAll('.buy'))) {
      setDisabled(button, button.querySelector('.is-lacking') !== null);
    }
  }

  function drawStock() {
    const ids = stocked(state);
    if (ids.join() !== stockFor) {
      stockFor = ids.join();
      stock.innerHTML = ids.map(id => {
        const { name, icon } = materialById(id);
        return `<span class="land-stocked" data-stock="${id}" title="${tr(name)}">${iconSvg(icon)}<strong data-have></strong> <span data-rate></span></span>`;
      }).join('');
    }
    for (const id of ids) {
      const row = find(stock, `[data-stock="${id}"]`);
      setText(find(row, '[data-have]'), count(onHand(state, materialById(id))));
      setText(find(row, '[data-rate]'), now?.materials[id] ? tr(text.perSecond, { n: now.materials[id] }) : '');
    }
  }

  /** Shows what there is to build with now, and what that is enough for. */
  function restock() {
    if (!inSight || !now) return;
    drawStock();
    checkCosts();
  }

  /** Brings all of the card up to date. */
  function redraw() {
    if (!inSight || !now) return;
    markButtons();
    lookThere();
    drawMap();
    drawPanel();
    restock();
  }

  followClock(map, to => {
    look = to;
    if (inSight) drawMap();
  }, signal);
  const sight = new IntersectionObserver(entries => {
    inSight = entries[entries.length - 1].isIntersecting;
    redraw();
  });
  sight.observe(map);
  signal.addEventListener('abort', () => sight.disconnect());
  map.addEventListener('pointerdown', on.pressed, { signal });
  map.addEventListener('contextmenu', event => event.preventDefault(), { signal });
  // As with the waves: iOS marks text at a finger held down unless the touch is taken from it.
  map.addEventListener('touchstart', event => event.preventDefault(), { signal, passive: false });

  return {
    restock,
    /** @param {Circuit | null} circuit  what is going on on the land; null while there is none */
    update(circuit) {
      now = circuit;
      redraw();
    },
    /** Goes over to laying lines, or back to picking fields. */
    switchLines() {
      laysLines = !laysLines;
      said = '';
    },
    /** @param {string} part  the `data-id` of one of the buttons to look at a part of the map */
    lookAt(part) {
      if (part !== 'near' && part !== 'whole') throw new Error(`The map has no part "${part}".`);
      kept = part;
      framed = '';
    },
  };
}

/** @param {Element} parent @param {string} selector */
function find(parent, selector) {
  const found = parent.querySelector(selector);
  if (!found) throw new Error(`The map was built without "${selector}".`);
  return /** @type {HTMLElement} */ (found);
}

/** What something takes, each material with its picture. @param {Record<string, number>} amounts */
function costMarkup(amounts) {
  return `<span class="land-costs">${Object.entries(amounts).map(([id, n]) => {
    const { name, icon } = materialById(id);
    return `<span class="land-cost" data-cost="${id}" data-n="${n}" title="${tr(text.amount, { n, name: tr(name) })}">${iconSvg(icon)}${count(n)}</span>`;
  }).join('')}</span>`;
}

/**
 * The resistance something wakes without power for the town there, before it is done; the panel fills in what is left of it.
 * @param {number} n @param {boolean} [isBack]  it is what that power holds back
 */
function addedMarkup(n, isBack = false) {
  return `<span class="land-added" data-adds="${n}"${isBack ? ' data-is-back' : ''} hidden>${iconSvg(resistanceIcon)}<span></span></span>`;
}

/** The town on a field of the AI's: what it gets of its power, and how to put it on the net or take it off. @param {import('../../game/state.js').GameState} state @param {string} id */
function townMarkup(state, id) {
  const power = townPower(id);
  if (power === 0) return '';
  const isOn = state.townsOnNet.includes(id), relies = state.townsRelying.includes(id);
  const there = isOn || relies ? `<div class="land-work">${iconSvg(townIcon)}
        <span class="land-work-main"><strong>${tr(isOn ? text.townOnNet : text.townDark)}</strong>${isOn ? '<span class="land-work-now" data-gets></span>' : ''}</span>
      </div>` : '';
  const button = isOn
    ? `<button type="button" class="buy land-buy" data-action="cut-town" data-id="${id}"><span>${tr(text.cutTown)}</span><strong data-frees></strong>${addedMarkup(fullResistance(state, id), true)}</button>`
    : `<button type="button" class="buy land-buy" data-action="join-town" data-id="${id}"><span>${relies ? '' : iconSvg(townIcon)}${tr(relies ? text.rejoinTown : text.joinTown)}</span><strong>${tr(text.townTakes, { power })}</strong>${addedMarkup(-fullResistance(state, id))}</button>`;
  const why = relies ? text.townRelies : isOn ? null : text.joinTownWhy;
  return there + button + (why ? `<p class="land-why">${tr(why)}</p>` : '');
}

/** @param {import('../../game/state.js').GameState} state @param {string} id */
function fieldMarkup(state, id) {
  const { name, terrain, people, yields } = fieldById(id);
  const ground = yields.length === 0 ? tr(text.fieldYieldsNothing)
    : `${tr(text.fieldYields)} ${yields.map(yieldById).map(found => `<span class="land-yield">${iconSvg(found.icon)}${tr(found.name)}</span>`).join(' ')}`;
  const about = `<h3 class="land-name">${tr(name)}</h3>
    <p>${tr(terrainNames[terrain])}, ${tr(peopleNames[people])}</p>
    <p>${ground}</p>
    ${people > 0 && yields.some(found => mineable.some(raw => raw.id === found)) ? `<p>${tr(text.fieldRich, { share: percent(richness(id)) })}</p>` : ''}`;
  if (!ownFields(state).includes(id)) {
    const price = costMarkup(fieldCost(id)) + addedMarkup(addedByTaking(id));
    return about + (fieldsInReach(state).includes(id)
      ? `<button type="button" class="buy land-buy" data-action="take-field" data-id="${id}"><span>${tr(text.takeField)}</span>${price}</button>`
      : `<p>${tr(text.fieldFar)}</p><p class="land-price">${price}</p>`);
  }
  const there = worksOn(state, id), room = roomOn(state, id);
  return about
    // Nobody resists where the land was bought.
    + (id === HOME ? '' : `<p class="land-resists">${iconSvg(resistanceIcon)}${tr(text.resistance)} <strong data-resists></strong></p>`)
    + townMarkup(state, id)
    + (rawIn(state, id).length > 0 ? `<button type="button" class="buy land-dig" data-action="mine" data-id="${id}"><span>${tr(text.mine)}</span><small>${tr(text.mineYields, { names: list(rawIn(state, id).map(raw => tr(raw.name))) })}</small></button>` : '')
    // It was there before the land was, takes up no room and cannot be torn down.
    + (id === HOME ? `<div class="land-work">${iconSvg(generator.icon)}
        <span class="land-work-main"><strong>${tr(generator.name)}</strong><span class="land-work-now" data-generator></span></span>
      </div>` : '')
    + there.map((work, place) => `<div class="land-work">${iconSvg(work.icon)}
        <span class="land-work-main"><strong>${tr(work.name)}</strong><span class="land-work-now" data-work="${place}"></span></span>
        <button type="button" class="land-raze" data-action="raze-work" data-id="${id}" data-place="${place}" title="${tr(text.razeWork)}" aria-label="${tr(text.razeWork)}">×</button>
      </div>`).join('')
    + (room > 0 ? `<h4 class="land-room">${tr(text.buildHere, { room })}</h4>${worksFor(state, id).map(work =>
      `<button type="button" class="buy land-buy" data-action="build-work" data-id="${work.id}" data-field="${id}"><span>${iconSvg(work.icon)}${tr(work.name)}</span>${costMarkup(work.cost)}${addedMarkup(addedByBuilding(state, id, work.id))}</button>`).join('')}` : '');
}

/** @param {import('../../game/state.js').GameState} state */
function linesMarkup(state) {
  return `<h3 class="land-name">${tr(text.layLines)}</h3>
    <p>${tr(text.linesHow)}</p>
    <p><strong>${tr(text.cable)}</strong> ${costMarkup(cable.cost)}</p>
    <p>${tr(text.cableCarries, { carries: stat(state, 'cableCarries'), most: cable.most })}</p>
    <p><strong>${tr(text.power)}</strong> <span data-power></span></p>
    <p class="land-note" data-note></p>`;
}

/** How the power on the land stands, the worst that is wrong first. @param {Circuit} now */
function diagnosis({ fields: used, lacksFuel }) {
  /** @param {import('../../game/grid.js').Lack} why */
  const lacking = why => [...used].filter(([, { lack }]) => lack === why).map(([id]) => tr(fieldById(id).name)).join(', ');
  const [cut, tight, short] = [lacking('apart'), lacking('line'), lacking('power')];
  const words = cut ? tr(text.powerApart, { names: cut })
    : tight ? tr(text.powerLine, { names: tight })
      : short ? (lacksFuel.length > 0 ? tr(text.powerFuel, { names: short, fuel: list(lacksFuel.map(id => tr(supplyById(id).name))) }) : tr(text.powerShort, { names: short }))
        : null;
  if (words) return { words, isFine: false };
  return { words: tr([...used.values()].some(({ needs }) => needs > 0) ? text.powerFine : text.powerUnused), isFine: true };
}
