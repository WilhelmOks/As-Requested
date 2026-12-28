// The card of the maps. That of a sector shows the AI's land and what stands on it, beside it what can be
// done with the field picked, and over it the lines between the fields, which are laid by pulling from
// field to field. Once a sector is the factory's as a whole there is also that of the world, on which
// the player goes from one sector to the next.

import { resistanceIcon } from '../../data/containment.js';
import { fieldById, fieldsOf, HOME, lineEnds, lineId, peopleNames, terrainNames } from '../../data/fields.js';
import { improvementById } from '../../data/improvements.js';
import { CONCRETE, STEEL } from '../../data/materials.js';
import { FIRST, landOf, sectorById, sectors } from '../../data/sectors.js';
import { text } from '../../data/text.js';
import { townIcon } from '../../data/towns.js';
import { cable, generator, longLineIcon, storeyFrame, workById } from '../../data/works.js';
import { mineable, yieldById } from '../../data/yields.js';
import { pressedFree } from '../../dev.js';
import { count, list, percent, signedDecimal, tenths } from '../../format.js';
import { layCable, takeCable } from '../../game/actions.js';
import { addedByBuilding, addedByTaking, fullResistance } from '../../game/containment.js';
import { isDark } from '../../game/circuit.js';
import { canBegin, canFill, fillingOf, fillingsOf, MACHINES } from '../../game/filling.js';
import { bringRate, frameUnder, materialById, powerFrom, powerNeed, rawIn, roomOn, stat, supplyById, thingById, worksFor } from '../../game/derived.js';
import { builtOn, cableCost, entryCost, fieldCost, isWhole, ownFields, ownIn, richness, sizeOn, townPower, worksOn } from '../../game/land.js';
import { fieldsInReach } from '../../game/reach.js';
import { tr } from '../../lang.js';
import { setAttr, setDisabled, setText } from '../dom.js';
import { iconSvg } from '../icon.js';
import { followClock } from './clock.js';
import { extents, FIELD, middle, WORLD } from './measure.js';
import { models } from './models.js';
import { drawLines, drawSigns, drawWorks } from './net.js';
import { border, canReadYields, defs, frame, land, pick, tile, veil } from './tiles.js';
import { View } from './viewport.js';
import { boxOf, drawNames, drawSectors, isOpen, nameScale, sectorAt } from './world.js';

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
/** How many pixels one unit of the map takes at the nearest: of that of a sector, and of that of the world. */
const NEAREST = 3.2, WORLD_NEAREST = 1.6;
/** From how few pixels for one unit of it on the map of the world names only the sectors there is a way to, as the names would lie over each other. */
const NAMES_ALL = .3;

/** What is shown of the stocks over the map, by id: all that is needed to build on the AI's fields as far as it knows how. @param {import('../../game/state.js').GameState} state */
const stocked = state => [...new Set([STEEL, CONCRETE, ...Object.keys(cable.cost),
  ...ownFields(state).flatMap(id => worksFor(state, id)).flatMap(work => Object.keys(work.cost)),
  ...(stat(state, 'storeys') > 1 ? Object.keys(storeyFrame.cost) : [])])];

/** How much of a raw supply or a material there is. @param {import('../../game/state.js').GameState} state @param {string} id */
const inStock = (state, id) => state[thingById(id).stock][id] ?? 0;

// What the player looks at, kept while the page is built again for another language.
/** The map shown: that of a sector, by its id, or that of the world. None before the first look. @type {string | null} */
let shown = null;
/** The field picked in every sector that was looked at. @type {Map<string, string>} */
const picks = new Map();
let laysLines = false;
/** The part of the map that is kept in sight as the land grows; none once the map was moved by hand. @type {'near' | 'whole' | null} */
let kept = 'near';

/** @param {Point} p @param {Point} q */
const apart = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/** The map to begin with: that of the sector land was taken in last, or that of the world where nothing is left to take there. @param {import('../../game/state.js').GameState} state */
function firstMap(state) {
  const last = state.fieldsTaken[state.fieldsTaken.length - 1], sector = last ? fieldById(last).sector : FIRST;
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
 * @property {HTMLElement} panel  what is known of the field picked, or of the lines, and what can be done there
 * @property {HTMLElement} lines  the button that says whether lines are laid
 * @property {HTMLElement[]} looks  the buttons for the parts of the map there are to look at, and for that of the world, by their `data-id`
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
  /** The map to be seen, and the one that was drawn. */
  let at = shown ??= firstMap(state), drawnMap = '';
  /** Whether the sector shown was the factory's as a whole at the last look. */
  let wasWhole = at === WORLD || isWhole(state, at);
  /** What is going on on the land; null while there is none. */
  let now = /** @type {Circuit | null} */ (null);
  /** What the panel and the stocks over the map were built for, and which fields the map was set to show. */
  let builtFor = '', stockFor = '', framed = '';
  /** What construction machines would build on all fields together, as the panel beside the map of the world was built for. */
  let fillings = /** @type {ReturnType<typeof fillingsOf>} */ (null);
  /** What is said about the last pull, in place of how the power stands, or about the last sector tapped. */
  let said = '';

  /** The field picked in the sector shown. */
  const picked = () => picks.get(at) ?? landOf(at).home;

  const view = new View(map, wholeOf(at), nearestOf(at), {
    tapped(place) {
      if (at === WORLD) return tapSector(place);
      if (laysLines) return takeAt(place);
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
    pulled: pull,
  }, signal);

  /** Goes over to another map: to that of a sector where the AI's land is, and to that of the world as from the sector left. @param {string} to */
  function turnTo(to) {
    const from = at;
    at = shown = to;
    laysLines = false;
    kept = to === WORLD ? 'whole' : 'near';
    said = framed = '';
    wasWhole = to === WORLD || isWhole(state, to);
    view.turnTo(wholeOf(to), nearestOf(to), to === WORLD ? boxOf(from) : partShown('near'));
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
      const field = fieldAt(at, place, MEANT);
      if (field && ownFields(state).includes(field)) way.push({ field, isLaid: false });
      return;
    }
    const strides = Math.ceil(apart(last, place) / STRIDE);
    for (let i = 1; i <= strides; i++) {
      const field = fieldAt(at, { x: last.x + (place.x - last.x) * i / strides, y: last.y + (place.y - last.y) * i / strides }, ARRIVED);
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
    const line = Object.keys(state.cables).filter(id => fieldById(lineEnds(id)[0]).sector === at).map(id => {
      const [p, q] = lineEnds(id).map(middle);
      return { id, off: apart({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, place) };
    }).sort((p, q) => p.off - q.off)[0];
    if (!line || line.off > Math.min(...(fieldsOf.get(at) ?? []).map(id => apart(middle(id), place)))) return;
    takeCable(state, line.id);
    say('');
  }

  function markButtons() {
    setAttr(lines, 'aria-pressed', String(laysLines));
    lines.hidden = at === WORLD;
    for (const button of looks) {
      const { id } = button.dataset;
      setAttr(button, 'aria-pressed', String(id === kept));
      button.hidden = id === WORLD ? at === WORLD || !sectors.some(sector => isWhole(state, sector.id)) : id === 'near' && at === WORLD;
    }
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
    map.classList.toggle('lays-lines', laysLines);
    view.pulls = laysLines;
    if (at === WORLD) {
      for (const name of ['pick', 'lines', 'works']) draw(name, '');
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
      showsYields: worksOn(state, id).length === 0,
    })).join('') + border(own));
    draw('pick', laysLines ? '' : pick(picked()));
    draw('lines', drawLines(state, now, at));
    draw('works', drawWorks(state, now, at));
    draw('signs', drawSigns(state, now, at));
  }

  /** Builds the panel where it is about something else than before, and fills in what goes on there. */
  function drawPanel() {
    if (!now) return;
    if (at === WORLD) return drawWorldPanel(now);
    const field = picked();
    const isOwn = ownFields(state).includes(field);
    const key = laysLines ? `lines, ${at}, ${stat(state, 'cableCarries')}`
      : [field, isOwn, fieldsInReach(state).includes(field), roomOn(state, field), state.townsOnNet.includes(field), state.townsRelying.includes(field), ...Object.entries(state.works[field] ?? {}).flat(), stat(state, 'worksPerField'), ...worksFor(state, field).map(({ id }) => id), stat(state, 'powerNeed'), canFill(state),
        ...(field === HOME ? now.deliveries.keys() : [])].join();
    if (key !== builtFor) {
      builtFor = key;
      panel.innerHTML = laysLines ? linesMarkup(state, at) : fieldMarkup(state, field, [...now.deliveries.keys()]);
      panel.scrollTop = 0;
    }
    if (laysLines) {
      const all = [...now.fields].filter(([id]) => fieldById(id).sector === at).map(([, used]) => used);
      const sum = (/** @type {'gets' | 'needs'} */ of) => all.reduce((total, field) => total + field[of], 0);
      setText(find(panel, '[data-power]'), tr(text.powerOf, { have: sum('gets'), most: sum('needs') }));
      const note = find(panel, '[data-note]');
      const { words, isFine } = said ? { words: said, isFine: false } : diagnosis(now, at);
      setText(note, words);
      note.classList.toggle('is-fine', isFine);
      return;
    }
    const madeOf = (/** @type {number} */ have, /** @type {{ gives?: number, burns?: string }} */ { gives = 0, burns }) =>
      tr(text.makesPower, { have, most: gives }) + (burns && now?.lacksFuel.includes(burns) ? ` · ${tr(text.lacksFuel, { fuel: tr(supplyById(burns).name) })}` : '');
    if (field === HOME) setText(find(panel, '[data-generator]'), madeOf(now.fromGenerator, generator));
    for (const sent of /** @type {NodeListOf<HTMLElement>} */ (panel.querySelectorAll('[data-sent-from]'))) {
      const { sent: have, wanted: most } = now.deliveries.get(/** @type {string} */ (sent.dataset.sentFrom)) ?? { sent: 0, wanted: 0 };
      setText(sent, tr(text.getsPower, { have, most }));
    }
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
    const { speed } = now, share = now.fields.get(field)?.share ?? 0, brings = now.works.get(field) ?? {};
    for (const { work, n } of worksOn(state, field)) {
      const amount = brings[work.id] ?? 0, { gives, computes, burns } = work, takes = n * powerNeed(state, work.takes ?? 0);
      setText(find(panel, `[data-work="${work.id}"]`), gives !== undefined ? madeOf(amount, { gives: n * powerFrom(state, work), burns })
        : computes !== undefined ? `${tr(text.computesNow, { n: amount })} · ${tr(text.getsPower, { have: takes * amount / (n * computes), most: takes })}`
        : `${work.breaksInto ? tr(text.breaksNow, { n: amount, names: materialNames(work.breaksInto) }) : tr(text.perSecond, { n: amount })} · ${tr(text.getsPower, { have: takes * speed * share, most: takes * speed })}`);
    }
  }

  /** The panel beside the map of the world: how to go on, and the sectors there is a map of to go to. @param {Circuit} circuit */
  function drawWorldPanel({ deliveries, towns }) {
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
      const { sent } = deliveries.get(id) ?? { sent: 0 };
      const line = panel.querySelector(`[data-sends="${id}"]`);
      if (line) setText(line, tr(text.sendsPower, { power: sent }));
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
        return `<span class="land-stocked" data-stock="${id}" title="${tr(name)}">${iconSvg(icon)}<strong data-have></strong> <span data-rate></span></span>`;
      }).join('');
    }
    for (const id of ids) {
      const row = find(stock, `[data-stock="${id}"]`), rate = now?.[thingById(id).stock][id];
      setText(find(row, '[data-have]'), count(inStock(state, id)));
      setText(find(row, '[data-rate]'), rate ? tr(text.perSecond, { n: rate }) : '');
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
    // With the last field of a sector the look goes from there to the world.
    if (!wasWhole && isWhole(state, at)) turnTo(WORLD);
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
    /** @param {string} part  the `data-id` of one of the buttons to look at a part of the map, or at another map */
    lookAt(part) {
      if (part !== 'near' && part !== 'whole') return turnTo(part);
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

/** A row for something that carries power out of one sector to the factory; the panel fills in how much. @param {string} name @param {string} sector */
const sentMarkup = (name, sector) => `<div class="land-work">${iconSvg(longLineIcon)}
        <span class="land-work-main"><strong>${name}</strong><span class="land-work-now" data-sent-from="${sector}"></span></span>
      </div>`;

/** @param {import('../../game/state.js').GameState} state @param {string} id @param {string[]} senders  the sectors that could send power to the factory */
function fieldMarkup(state, id, senders) {
  const { name, terrain, people, yields, sector } = fieldById(id), isGate = id !== HOME && landOf(sector).home === id;
  const ground = yields.length === 0 ? tr(text.fieldYieldsNothing)
    : `${tr(text.fieldYields)} ${yields.map(yieldById).map(found => `<span class="land-yield">${iconSvg(found.icon)}${tr(found.name)}</span>`).join(' ')}`;
  const about = `<h3 class="land-name">${tr(name)}</h3>
    <p>${tr(terrainNames[terrain])}, ${tr(peopleNames[people])}</p>
    <p>${ground}</p>
    ${people > 0 && yields.some(found => mineable.some(raw => raw.id === found)) ? `<p>${tr(text.fieldRich, { share: percent(richness(id)) })}</p>` : ''}
    ${isGate ? `<p>${tr(text.gateHow, { factory: tr(fieldById(HOME).name) })}</p>` : ''}`;
  if (!ownFields(state).includes(id)) {
    const price = costMarkup(fieldCost(state, id)) + addedMarkup(addedByTaking(id));
    return about + (fieldsInReach(state).includes(id)
      ? `<button type="button" class="buy land-buy" data-action="take-field" data-id="${id}"><span>${tr(text.takeField)}</span>${price}</button>`
      : `<p>${tr(text.fieldFar)}</p><p class="land-price">${price}</p>`);
  }
  const room = roomOn(state, id), next = builtOn(state, id) + 1, frame = frameUnder(state, id, next), isUp = Object.keys(frame).length > 0;
  return about
    // Nobody resists where the land was bought.
    + (id === HOME ? '' : `<p class="land-resists">${iconSvg(resistanceIcon)}${tr(text.resistance)} <strong data-resists></strong></p>`)
    + townMarkup(state, id)
    + (rawIn(state, id).length > 0 ? `<button type="button" class="buy land-dig" data-action="mine" data-id="${id}"><span>${tr(text.mine)}</span><small>${tr(text.mineYields, { names: list(rawIn(state, id).map(raw => tr(raw.name))) })}</small></button>` : '')
    // It was there before the land was, takes up no room and cannot be torn down.
    + (id === HOME ? `<div class="land-work">${iconSvg(generator.icon)}
        <span class="land-work-main"><strong>${tr(generator.name)}</strong><span class="land-work-now" data-generator></span></span>
      </div>${senders.map(from => sentMarkup(tr(text.longLineFrom, { name: tr(sectorById(from).name) }), from)).join('')}` : '')
    + (isGate ? sentMarkup(tr(text.longLine), sector) : '')
    + worksOn(state, id).map(({ work, n }) => {
      const raze = tr(n > 1 ? text.razeOne : text.razeWork);
      return `<div class="land-work">${iconSvg(work.icon)}
        <span class="land-work-main"><strong>${n > 1 ? `${count(n)} × ` : ''}${tr(work.name)}</strong><span class="land-work-now" data-work="${work.id}"></span></span>
        <button type="button" class="land-raze" data-action="raze-work" data-id="${work.id}" data-field="${id}" title="${raze}" aria-label="${raze}">×</button>
      </div>`;
    }).join('')
    + (room > 0 ? `<h4 class="land-room">${tr(text.buildHere, { room })}</h4>${isUp ? `<p class="land-why">${tr(text.groundFull)}</p>` : ''}${fillMarkup(state, id)}${worksFor(state, id).map(work =>
      `<button type="button" class="buy land-buy" data-action="build-work" data-id="${work.id}" data-field="${id}"><span>${iconSvg(work.icon)}${tr(work.name)}</span>${costMarkup({ ...work.cost, ...frame })}${addedMarkup(addedByBuilding(state, id, { [work.id]: 1 }))}</button>${whyMarkup(state, id, work)}`).join('')}` : '');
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
  const row = (id, about) => `<button type="button" class="land-sector${isWhole(state, id) ? ' is-whole' : ''}" data-action="map-part" data-id="${id}"><strong>${tr(sectorById(id).name)}</strong>${about}</button>`;
  return `<h3 class="land-name">${tr(text.worldTitle)}</h3>
    ${begun.map(id => row(id, `
      <span>${tr(text.sectorFields, { have: ownIn(state, id).length, all: (fieldsOf.get(id) ?? []).length })}</span>${id !== FIRST ? `<span data-sends="${id}"></span>` : ''}`)).join('')}
    ${fillings ? `<h4 class="land-room">${tr(text.fillRoom, { places: fillings.places, fields: fillings.adds.length })}</h4>
    <button type="button" class="buy land-buy" data-action="fill-fields" data-fills><span>${iconSvg(improvementById(MACHINES).icon)}${tr(text.fillFields)}</span>${costMarkup(fillings.cost)}<span class="land-added" data-adds-in-all hidden>${iconSvg(resistanceIcon)}<span></span></span></button>
    <p class="land-why">${tr(text.fillFieldsHow)}</p>` : ''}
    ${nexts.length > 0 ? `<h4 class="land-room">${tr(text.nextSector)}</h4>
    <p class="land-price">${costMarkup(entryCost(state))}</p>
    <p class="land-why">${tr(text.nextSectorHow)}</p>` : ''}
    ${nexts.map(id => row(id, `
      <span>${tr(/** @type {import('../../lang.js').Localized} */ (sectorById(id).brings))}</span>`)).join('')}
    <p class="land-how" data-note></p>`;
}

/** @param {import('../../game/state.js').GameState} state @param {string} sector */
function linesMarkup(state, sector) {
  const { home } = landOf(sector);
  return `<h3 class="land-name">${tr(text.layLines)}</h3>
    <p>${tr(text.linesHow)}</p>
    <p><strong>${tr(text.cable)}</strong> ${costMarkup(cableCost(home))}</p>
    <p>${tr(text.cableCarries, { carries: stat(state, 'cableCarries') * sizeOn(home), most: cable.most })}</p>
    <p><strong>${tr(text.power)}</strong> <span data-power></span></p>
    <p class="land-note" data-note></p>`;
}

/** How the power in a sector stands, the worst that is wrong first. @param {Circuit} now @param {string} sector */
function diagnosis({ fields: all, lacksFuel }, sector) {
  const used = new Map([...all].filter(([id]) => fieldById(id).sector === sector));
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
