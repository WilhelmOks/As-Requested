// The card of the maps. That of a sector shows the AI's land and what stands on it, or how much power each
// field makes or uses, and by it what can be done with the field picked. Once a sector is the
// factory's as a whole there is also that of the world, on which the player goes from one sector to the next.

import { resistanceIcon } from '../../data/resistance.js';
import { fieldById, fieldsOf, HOME, peopleNames, terrainNames } from '../../data/fields.js';
import { improvementById } from '../../data/improvements.js';
import { CONCRETE, materials, STEEL } from '../../data/materials.js';
import { FIRST, landOf, sectorById, sectors } from '../../data/sectors.js';
import { supplies } from '../../data/supplies.js';
import { text } from '../../data/text.js';
import { townIcon } from '../../data/towns.js';
import { generator, storeyFrame, workById } from '../../data/works.js';
import { mineable, yieldById } from '../../data/yields.js';
import { count, list, percent, signedDecimal, tenths } from '../../format.js';
import { addedByBuilding, addedByTaking, fullResistance } from '../../game/resistance.js';
import { isDark } from '../../game/circuit.js';
import { canBegin, canFill, fillingOf, fillingsOf, MACHINES } from '../../game/filling.js';
import { bringRate, frameUnder, materialById, powerFrom, powerNeed, rawIn, roomOn, stat, supplyById, thingById, worksFor } from '../../game/derived.js';
import { builtOn, entryCost, fieldCost, isWhole, ownFields, ownIn, richness, townPower, worksOn } from '../../game/land.js';
import { fieldsInReach } from '../../game/reach.js';
import { tr } from '../../lang.js';
import { setAttr, setDisabled, setText } from '../dom.js';
import { iconSvg } from '../icon.js';
import { drawPower, drawSigns, drawWorks } from './built.js';
import { followClock } from './clock.js';
import { extents, FIELD, middle, WORLD } from './measure.js';
import { models } from './models.js';
import { border, canReadYields, defs, frame, land, pick, tile, veil } from './tiles.js';
import { View } from './viewport.js';
import { boxOf, drawNames, drawSectors, isOpen, nameScale, sectorAt } from './world.js';
import { nextPart } from './zoom.js';

/** @typedef {import('../../game/circuit.js').Circuit} Circuit */
/** @typedef {import('../daylight.js').Look} Look */
/** @typedef {{ x: number, y: number }} Point */

/** How far from the middle of a field a press still means that field. */
const MEANT = 0.55 * FIELD;
/** How many pixels one unit of the map takes below which the signs are drawn larger, to stay readable. */
const SIGNS_FROM = 1.15;
/** How many pixels one unit of the map takes at the nearest: of that of a sector, and of that of the world. */
const NEAREST = 3.2, WORLD_NEAREST = 1.6;
/** From how few pixels for one unit of it on the map of the world names only the sectors there is a way to, as the names would lie over each other. */
const NAMES_ALL = .3;

/** What is shown of the stocks over the map, by id, as they are listed everywhere: all that is needed to build on the AI's fields as far as it knows how. @param {import('../../game/state.js').GameState} state */
function stocked(state) {
  const needed = new Set([STEEL, CONCRETE, ...ownFields(state).flatMap(id => worksFor(state, id)).flatMap(work => Object.keys(work.cost)),
    ...(stat(state, 'storeys') > 1 ? Object.keys(storeyFrame.cost) : [])]);
  return [...materials, ...supplies].map(({ id }) => id).filter(id => needed.has(id));
}

/** How much of a raw supply or a material there is. @param {import('../../game/state.js').GameState} state @param {string} id */
const inStock = (state, id) => state[thingById(id).stock][id] ?? 0;

// What the player looks at, kept while the page is built again for another language.
/** The map shown: that of a sector, by its id, or that of the world. None before the first look. @type {string | null} */
let shown = null;
/** The sector looked at last, which the way in from the map of the world leads back to. @type {string | null} */
let visited = null;
/** The field picked in every sector that was looked at. @type {Map<string, string>} */
const picks = new Map();
/** Whether the map of a sector shows how much power each field makes or uses. */
let showsPower = false;
/** The part of the map that is kept in sight as the land grows; none once the map was moved by hand. @type {'near' | 'whole' | null} */
let kept = 'near';

/** @param {Point} p @param {Point} q */
const apart = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/** The sector land was taken in last. @param {import('../../game/state.js').GameState} state */
function lastTakenIn(state) {
  const last = state.fieldsTaken[state.fieldsTaken.length - 1];
  return last ? fieldById(last).sector : FIRST;
}

/** The map to begin with: that of the sector land was taken in last, or that of the world where nothing is left to take there. @param {import('../../game/state.js').GameState} state */
function firstMap(state) {
  const sector = lastTakenIn(state);
  return isWhole(state, sector) ? WORLD : sector;
}

/** All there is to see on a map. @param {string} map @returns {[number, number, number, number]} */
const wholeOf = map => (map === WORLD ? extents[WORLD] : frame(fieldsOf.get(map) ?? []));
/** @param {string} map */
const nearestOf = map => (map === WORLD ? WORLD_NEAREST : NEAREST);

/** The field of a sector nearest a place, unless even that is too far off. @param {string} sector @param {Point} place @param {number} within */
function fieldAt(sector, place, within) {
  const near = (fieldsOf.get(sector) ?? []).map(id => ({ id, off: apart(middle(id), place) })).sort((p, q) => p.off - q.off)[0];
  return near.off <= within ? near.id : null;
}

/**
 * @typedef {object} Parts
 * @property {SVGSVGElement} map
 * @property {HTMLElement} stock  what there is to build with
 * @property {HTMLElement} panel  what is known of the field picked, and what can be done there
 * @property {HTMLElement} power  the button that says whether the power of the fields is shown
 * @property {HTMLButtonElement[]} zooms  the buttons to go nearer and farther off, by their `data-id`
 */

/**
 * Shows the map in its card until `signal` aborts. It is drawn only while it is in sight.
 * @param {import('../../game/state.js').GameState} state @param {Parts} parts
 * @param {{ pressed: () => void, changed: () => void }} on
 *   pressed: the player put a finger on the map; changed: another field, sector or look at the map was picked on it
 * @param {AbortSignal} signal
 */
export function showMap(state, { map, stock, panel, power, zooms }, on, signal) {
  const layers = Object.fromEntries(['models', 'land', 'fields', 'pick', 'works', 'signs'].map(name => [name, '']));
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
  /** The map to be seen, and the one that was drawn. */
  let at = shown ??= firstMap(state), drawnMap = '';
  /** Whether the sector shown was the factory's as a whole at the last look. */
  let wasWhole = at === WORLD || isWhole(state, at);
  /** What is going on on the land; null while there is none. */
  let now = /** @type {Circuit | null} */ (null);
  /** What the panel and the stocks over the map were built for, and which fields the map was set to show. */
  let builtFor = '', stockFor = '', framed = '';
  /** What construction machines would build on all fields together, as the panel of the map of the world was built for. */
  let fillings = /** @type {ReturnType<typeof fillingsOf>} */ (null);
  /** What is said about the last sector tapped. */
  let said = '';

  /** The field picked in the sector shown. */
  const picked = () => picks.get(at) ?? landOf(at).home;

  const view = new View(map, wholeOf(at), nearestOf(at), {
    tapped(place) {
      if (at === WORLD) return tapSector(place);
      const field = fieldAt(at, place, MEANT);
      if (!field) return;
      picks.set(at, field);
      on.changed();
    },
    moved() {
      kept = null;
      markButtons();
    },
    zoomed(scale) {
      map.classList.toggle('hides-details', at === WORLD ? scale < NAMES_ALL : !canReadYields(scale));
      map.style.setProperty('--sign-scale', (at === WORLD ? nameScale(scale) : Math.max(1, SIGNS_FROM / scale)).toFixed(2));
    },
  }, signal);

  /** Goes over to another map: to a part of that of a sector, or to that of the world as from the sector left. @param {string} to @param {'near' | 'whole'} [part] */
  function turnTo(to, part = 'near') {
    const from = at;
    if (from !== WORLD) visited = from;
    at = shown = to;
    kept = to === WORLD ? 'whole' : part;
    said = framed = '';
    wasWhole = to === WORLD || isWhole(state, to);
    view.turnTo(wholeOf(to), nearestOf(to), to === WORLD ? boxOf(from) : partShown(part));
  }

  /** Goes to the sector tapped, or says why there is no way there. @param {Point} place */
  function tapSector(place) {
    const id = sectorAt(place);
    if (!id) return;
    if (isOpen(state, id)) {
      turnTo(id);
      on.changed();
    } else say(tr(text.sectorLater, { name: tr(sectorById(id).name) }));
  }

  /** @param {string} words */
  function say(words) {
    said = words;
    on.changed();
  }

  function markButtons() {
    setAttr(power, 'aria-pressed', String(showsPower));
    power.hidden = at === WORLD;
    for (const button of zooms) setDisabled(button, stepTo(/** @type {'in' | 'out'} */ (button.dataset.id)) === null);
  }

  /** Where a zoom button leads from what is shown: to another part of the map, or to another map; null where it goes no farther. @param {'in' | 'out'} way @returns {string | null} */
  function stepTo(way) {
    /** @type {('near' | 'whole')[]} */
    const parts = at === WORLD ? ['whole'] : ['near', 'whole'];
    const part = nextPart(Object.fromEntries(parts.map(name => [name, view.scaleOf(partShown(name))])), view.scale, way);
    if (part) return part;
    if (way === 'out') return at !== WORLD && sectors.some(({ id }) => isWhole(state, id)) ? WORLD : null;
    return at === WORLD ? sectorMeant() : null;
  }

  /** The sector the way in from the map of the world leads to: the one in the middle where the map was moved there by hand, or else the one looked at last. */
  function sectorMeant() {
    const inMiddle = kept ? null : sectorAt(view.middle);
    return inMiddle && isOpen(state, inMiddle) ? inMiddle : visited ?? lastTakenIn(state);
  }

  /** @param {'near' | 'whole'} part */
  function lookAt(part) {
    kept = part;
    framed = '';
  }

  /** A part of the map shown. @param {'near' | 'whole'} part */
  function partShown(part) {
    if (at === WORLD || part === 'whole') return wholeOf(at);
    return frame([...ownFields(state), ...fieldsInReach(state)].filter(id => fieldById(id).sector === at));
  }

  /** Has the map show the part it is to keep in sight, if that has changed. */
  function lookThere() {
    // A map moved by hand before the page was built again begins close up.
    const part = kept ?? (framed ? null : 'near');
    if (!part) return;
    const there = partShown(part);
    if (framed === there.join()) return;
    framed = there.join();
    view.show(there);
  }

  function drawMap() {
    if (!now) return;
    if (drawnLook !== look) draw('models', models(look));
    if (drawnLook !== look || drawnMap !== at) draw('land', land(at, look));
    [drawnLook, drawnMap] = [look, at];
    map.classList.toggle('is-world', at === WORLD);
    map.classList.toggle('shows-power', showsPower && at !== WORLD);
    if (at === WORLD) {
      for (const name of ['pick', 'works']) draw(name, '');
      draw('fields', drawSectors(state));
      draw('signs', drawNames(state));
      return;
    }
    for (const town of /** @type {NodeListOf<SVGElement>} */ (map.querySelectorAll('[data-town]'))) {
      town.classList.toggle('is-dark', isDark(state, now, /** @type {string} */ (town.dataset.town)));
    }
    const own = new Set(ownIn(state, at)), near = new Set(fieldsInReach(state).filter(id => fieldById(id).sector === at));
    draw('fields', veil([...own, ...near]) + (fieldsOf.get(at) ?? []).map(id => tile(id, {
      kind: own.has(id) || near.has(id) ? '' : 'is-far',
      showsYields: !own.has(id),
    })).join('') + border(own));
    draw('pick', pick(picked()));
    draw('works', drawWorks(state, now, at));
    draw('signs', showsPower ? drawPower(state, now, at) : drawSigns(state, now, at));
  }

  /** Builds the panel where it is about something else than before, and fills in what goes on there. */
  function drawPanel() {
    if (!now) return;
    if (at === WORLD) return drawWorldPanel(now);
    const field = picked();
    const isOwn = ownFields(state).includes(field);
    const key = [field, isOwn, fieldsInReach(state).includes(field), roomOn(state, field), state.townsOnNet.includes(field), state.townsRelying.includes(field), ...Object.entries(state.works[field] ?? {}).flat(), stat(state, 'worksPerField'), ...worksFor(state, field).map(({ id }) => id), stat(state, 'powerNeed'), canFill(state)].join();
    if (key !== builtFor) {
      builtFor = key;
      panel.innerHTML = fieldMarkup(state, field);
      panel.scrollTop = 0;
    }
    const madeOf = (/** @type {number} */ have, /** @type {{ gives?: number, burns?: string }} */ { gives = 0, burns }) =>
      tr(text.makesPower, { have, most: gives }) + (burns && now?.lacksFuel.includes(burns) ? ` · ${tr(text.lacksFuel, { fuel: tr(supplyById(burns).name) })}` : '');
    if (field === HOME) setText(find(panel, '[data-generator]'), madeOf(now.power.generator, generator));
    const townGets = now.towns.get(field);
    if (townGets !== undefined) {
      setText(find(panel, '[data-gets]'), tr(text.getsPower, { have: townPower(field) * townGets, most: townPower(field) }));
      setText(find(panel, '[data-frees]'), tr(text.townFrees, { power: townPower(field) * townGets }));
    }
    const resists = panel.querySelector('[data-resists]');
    if (resists) setText(resists, tenths(now.resisted.get(field) ?? 0));
    for (const added of /** @type {NodeListOf<HTMLElement>} */ (panel.querySelectorAll('[data-adds]'))) {
      // Whatever is built beside a town that has its power, nobody there minds; and without it, all that is there counts again.
      const { adds, isBack } = added.dataset, kept = townGets ?? 0;
      showAdded(added, Number(adds) * (isBack === undefined ? 1 - kept : kept));
    }
    const { speed, power: { rest: share } } = now, brings = now.works.get(field) ?? {};
    for (const { work, n } of worksOn(state, field)) {
      const amount = brings[work.id] ?? 0, { gives, computes, burns } = work, takes = n * powerNeed(state, work.takes ?? 0);
      setText(find(panel, `[data-work="${work.id}"]`), gives !== undefined ? madeOf(amount, { gives: n * powerFrom(state, work), burns })
        : computes !== undefined ? `${tr(text.computesNow, { n: amount })} · ${tr(text.getsPower, { have: takes * amount / (n * computes), most: takes })}`
        : `${work.breaksInto ? tr(text.breaksNow, { n: amount, names: materialNames(work.breaksInto) }) : tr(text.perSecond, { n: amount })} · ${tr(text.getsPower, { have: takes * speed * share, most: takes * speed })}`);
    }
  }

  /** The panel of the map of the world: how to go on, and the sectors there is a map of to go to. @param {Circuit} circuit */
  function drawWorldPanel({ fields, towns }) {
    const open = sectors.map(({ id }) => id).filter(id => isOpen(state, id)), own = ownFields(state);
    const key = [WORLD, ...open.map(id => ownIn(state, id).length), canFill(state), stat(state, 'worksPerField') * stat(state, 'storeys'), own.reduce((sum, id) => sum + builtOn(state, id), 0)].join();
    if (key !== builtFor) {
      // Filled fields leave the player where they were in the list, and a new sector does not.
      const isLonger = panel.querySelectorAll('.land-sector').length !== open.length;
      builtFor = key;
      fillings = fillingsOf(state, own);
      panel.innerHTML = worldMarkup(state, open, fillings);
      if (isLonger) panel.scrollTop = 0;
    }
    if (fillings) showAdded(find(panel, '[data-adds-in-all]'), fillings.adds.reduce((sum, { field, adds }) => sum + adds * (1 - (towns.get(field) ?? 0)), 0));
    setText(find(panel, '[data-note]'), said || tr(text.worldHow));
    for (const id of open) {
      const row = panel.querySelector(`[data-power="${id}"]`);
      if (!row) continue;
      const more = [...fields].reduce((sum, [field, { made, used }]) => sum + (fieldById(field).sector === id ? made - used : 0), 0);
      setText(row, tr(text.sectorPower, { n: Math.round(more * 10) / 10 }));
    }
  }

  /** Marks what there is too little of, and greys out the buttons that need it. */
  function checkCosts() {
    for (const cost of /** @type {NodeListOf<HTMLElement>} */ (panel.querySelectorAll('[data-cost]'))) {
      cost.classList.toggle('is-lacking', inStock(state, /** @type {string} */ (cost.dataset.cost)) < Number(cost.dataset.n));
    }
    for (const button of /** @type {NodeListOf<HTMLButtonElement>} */ (panel.querySelectorAll('.buy'))) {
      const { fills } = button.dataset; // these build as much as there is enough for
      setDisabled(button, fills === undefined ? button.querySelector('.is-lacking') !== null : !canBegin(state, fills === '' ? ownFields(state) : [fills]));
    }
  }

  function drawStock() {
    const ids = stocked(state);
    if (ids.join() !== stockFor) {
      stockFor = ids.join();
      stock.innerHTML = ids.map(id => {
        const { name, icon } = thingById(id).thing;
        return `<span class="land-stocked" data-stock="${id}" title="${tr(name)}">${iconSvg(icon)}<strong data-have></strong></span>`;
      }).join('');
    }
    for (const id of ids) setText(find(stock, `[data-stock="${id}"] [data-have]`), count(inStock(state, id)));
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
    // With the last field of a sector the look goes from there to the world.
    if (!wasWhole && isWhole(state, at)) turnTo(WORLD);
    lookThere();
    markButtons();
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
    /** Goes over to showing the power of the fields, or back to what stands there. */
    switchPower() {
      showsPower = !showsPower;
    },
    /** Goes one step nearer or farther off, from the map of the world down to the AI's land in a sector. @param {'in' | 'out'} way */
    zoom(way) {
      const to = stepTo(way);
      if (to === 'near' || to === 'whole') lookAt(to);
      else if (to) turnTo(to, 'whole');
    },
    /** @param {string} sector  its id */
    goTo(sector) {
      turnTo(sector);
    },
  };
}

/** @param {Element} parent @param {string} selector */
function find(parent, selector) {
  const found = parent.querySelector(selector);
  if (!found) throw new Error(`The map was built without "${selector}".`);
  return /** @type {HTMLElement} */ (found);
}

/** What something takes, each raw supply and material with its picture. @param {Record<string, number>} amounts */
function costMarkup(amounts) {
  return `<span class="land-costs">${Object.entries(amounts).map(([id, n]) => {
    const { name, icon } = thingById(id).thing;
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

/** Fills in how much something adds to the resistance, and shows it where it adds any. @param {HTMLElement} added @param {number} exact */
function showAdded(added, exact) {
  const n = Math.round(exact * 10) / 10;
  added.hidden = n === 0;
  setText(find(added, 'span'), signedDecimal(n));
  setAttr(added, 'title', tr(text.resistanceAdded, { n }));
}

/** The button that has construction machines fill a field, and what they would build there; nothing where there are none, or nothing to fill it with. @param {import('../../game/state.js').GameState} state @param {string} id */
function fillMarkup(state, id) {
  const filling = fillingOf(state, id);
  if (!filling) return '';
  const works = list(Object.entries(filling.works).map(([work, n]) => `${count(n)} × ${tr(workById(work).name)}`));
  return `<button type="button" class="buy land-buy" data-action="fill-field" data-id="${id}" data-fills="${id}"><span>${iconSvg(improvementById(MACHINES).icon)}${tr(text.fillField)}</span>${costMarkup(filling.cost)}${addedMarkup(filling.adds)}</button>
    <p class="land-why">${tr(text.fillFieldHow, { works })}</p>`;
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

/** What is known of a field, what stands there and what can be done, each in a part of its own. @param {import('../../game/state.js').GameState} state @param {string} id */
function fieldMarkup(state, id) {
  const { name, terrain, people, yields } = fieldById(id);
  const ground = yields.length === 0 ? tr(text.fieldYieldsNothing)
    : `${tr(text.fieldYields)} ${yields.map(yieldById).map(found => `<span class="land-yield">${iconSvg(found.icon)}${tr(found.name)}</span>`).join(' ')}`;
  const about = `<h3 class="land-name">${tr(name)}</h3>
    <p>${tr(terrainNames[terrain])}, ${tr(peopleNames[people])}</p>
    <p>${ground}</p>
    ${people > 0 && yields.some(found => mineable.some(raw => raw.id === found)) ? `<p>${tr(text.fieldRich, { share: percent(richness(id)) })}</p>` : ''}`;
  const parts = (/** @type {string[]} */ ...all) => `<div class="land-parts">${all.map(part => `<div>${part}</div>`).join('')}</div>`;
  if (!ownFields(state).includes(id)) {
    const price = costMarkup(fieldCost(state, id)) + addedMarkup(addedByTaking(id));
    return parts(about, fieldsInReach(state).includes(id)
      ? `<button type="button" class="buy land-buy" data-action="take-field" data-id="${id}"><span>${tr(text.takeField)}</span>${price}</button>`
      : `<p>${tr(text.fieldFar)}</p><p class="land-price">${price}</p>`);
  }
  const room = roomOn(state, id), next = builtOn(state, id) + 1, frame = frameUnder(state, id, next), isUp = Object.keys(frame).length > 0;
  const known = about
    // Nobody resists where the land was bought.
    + (id === HOME ? '' : `<p class="land-resists">${iconSvg(resistanceIcon)}${tr(text.resistance)} <strong data-resists></strong></p>`)
    + (rawIn(state, id).length > 0 ? `<button type="button" class="buy land-dig" data-action="mine" data-id="${id}"><span>${tr(text.mine)}</span><small>${tr(text.mineYields, { names: list(rawIn(state, id).map(raw => tr(raw.name))) })}</small></button>` : '');
  const there = townMarkup(state, id)
    // It was there before the land was, takes up no room and cannot be torn down.
    + (id === HOME ? `<div class="land-work">${iconSvg(generator.icon)}
        <span class="land-work-main"><strong>${tr(generator.name)}</strong><span class="land-work-now" data-generator></span></span>
      </div>` : '')
    + worksOn(state, id).map(({ work, n }) => {
      const raze = tr(n > 1 ? text.razeOne : text.razeWork);
      return `<div class="land-work">${iconSvg(work.icon)}
        <span class="land-work-main"><strong>${n > 1 ? `${count(n)} × ` : ''}${tr(work.name)}</strong><span class="land-work-now" data-work="${work.id}"></span></span>
        <button type="button" class="land-raze" data-action="raze-work" data-id="${work.id}" data-field="${id}" title="${raze}" aria-label="${raze}">×</button>
      </div>`;
    }).join('');
  return parts(known, there, `<h4 class="land-room">${tr(text.buildHere, { room })}</h4>${room > 0 ? `${isUp ? `<p class="land-why">${tr(text.groundFull)}</p>` : ''}${fillMarkup(state, id)}${worksFor(state, id).map(work =>
      `<button type="button" class="buy land-buy" data-action="build-work" data-id="${work.id}" data-field="${id}"><span>${iconSvg(work.icon)}${tr(work.name)}</span>${costMarkup({ ...work.cost, ...frame })}${addedMarkup(addedByBuilding(state, id, { [work.id]: 1 }))}</button>${whyMarkup(state, id, work)}`).join('')}` : ''}`);
}

/** The materials with these ids, by name. @param {string[]} ids */
const materialNames = ids => list(ids.map(id => tr(materialById(id).name)));

/** What works are good for that cannot stand just anywhere; nothing for all others. @param {import('../../game/state.js').GameState} state @param {string} field @param {import('../../data/works.js').Work} work */
function whyMarkup(state, field, work) {
  const { computes, breaksInto, takes = 0 } = work;
  const why = computes !== undefined ? tr(text.computesHow, { n: computes, power: powerNeed(state, takes), inFactory: stat(state, 'dataCentrePower') })
    : breaksInto ? tr(text.breaksHow, { n: bringRate(state, field, work), names: materialNames(breaksInto) }) : '';
  return why && `<p class="land-why">${why}</p>`;
}

/** @param {import('../../game/state.js').GameState} state @param {string[]} open  the sectors there is a map to go to of @param {ReturnType<typeof fillingsOf>} fillings */
function worldMarkup(state, open, fillings) {
  const begun = open.filter(id => ownIn(state, id).length > 0), nexts = open.filter(id => !begun.includes(id));
  /** @param {string} id @param {string} about */
  const row = (id, about) => `<button type="button" class="land-sector${isWhole(state, id) ? ' is-whole' : ''}" data-action="map-sector" data-id="${id}"><strong>${tr(sectorById(id).name)}</strong>${about}</button>`;
  return `<h3 class="land-name">${tr(text.worldTitle)}</h3>
    <div class="land-sectors">${begun.map(id => row(id, `
      <span>${tr(text.sectorFields, { have: ownIn(state, id).length, all: (fieldsOf.get(id) ?? []).length })}</span><span data-power="${id}"></span>`)).join('')}</div>
    ${fillings ? `<h4 class="land-room">${tr(text.fillRoom, { places: fillings.places, fields: fillings.adds.length })}</h4>
    <button type="button" class="buy land-buy" data-action="fill-fields" data-fills><span>${iconSvg(improvementById(MACHINES).icon)}${tr(text.fillFields)}</span>${costMarkup(fillings.cost)}<span class="land-added" data-adds-in-all hidden>${iconSvg(resistanceIcon)}<span></span></span></button>
    <p class="land-why">${tr(text.fillFieldsHow)}</p>` : ''}
    ${nexts.length > 0 ? `<h4 class="land-room">${tr(text.nextSector)}</h4>
    <p class="land-price">${costMarkup(entryCost(state))}</p>
    <p class="land-why">${tr(text.nextSectorHow)}</p>` : ''}
    <div class="land-sectors">${nexts.map(id => row(id, `
      <span>${tr(/** @type {import('../../lang.js').Localized} */ (sectorById(id).brings))}</span>`)).join('')}</div>
    <p class="land-how" data-note></p>`;
}
