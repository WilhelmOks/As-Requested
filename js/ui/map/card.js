// The card of the maps. That of a sector shows the AI's land and what stands on it, and over that what each field
// yields, how much power it makes or uses, or what room there is on it, and by it what can be done with the field
// picked. Once a sector is the factory's as a whole there is also that of the world, on which the player goes from
// one sector to the next; the one turns into the other (see crossing.js).

import { resistanceIcon } from '../../data/resistance.js';
import { fieldById, fieldsOf, HOME, peopleNames, terrainNames } from '../../data/fields.js';
import { FIRST, landOf, sectorById, sectors } from '../../data/sectors.js';
import { text } from '../../data/text.js';
import { townIcon } from '../../data/towns.js';
import { generator, workById } from '../../data/works.js';
import { mineable, yieldById } from '../../data/yields.js';
import { count, decimal, list, percent, signedDecimal, tenths } from '../../format.js';
import { addedByBuilding, addedByTaking, fullResistance } from '../../game/resistance.js';
import { takenOnLand, workCost, worksInAll } from '../../game/building.js';
import { canFill, fillingNow, placesToFill } from '../../game/filling.js';
import { bringRate, computingFrom, frameUnder, inStock, materialById, powerFrom, powerNeed, rawIn, roomOn, stat, supplyById, thingById, worksFor } from '../../game/derived.js';
import { builtOn, entryCost, fieldCost, isWhole, ownFields, ownIn, richness, richnessWith, townPower, worksOn } from '../../game/land.js';
import { fieldsInReach, isInReach } from '../../game/reach.js';
import { tr } from '../../lang.js';
import { costMarkup, dealMarkup, gainMarkup, markCosts, powerMarkup, sitesMarkup } from '../amounts.js';
import { setAttr, setDisabled, setMarkup, setText } from '../dom.js';
import { iconSvg } from '../icon.js';
import { drawWorks } from './built.js';
import { followClock } from './clock.js';
import { Crossing, meetingAt, placed, wholeOf } from './crossing.js';
import { FIELD, middle, WORLD } from './measure.js';
import { models } from './models.js';
import { drawEnds, drawPower, drawYields, signScales } from './signs.js';
import { border, defs, fetchLand, frame, land, pick, seaRim, softEdge, tile, veil } from './tiles.js';
import { drawTowns } from './towns.js';
import { View } from './viewport.js';
import { drawNames, drawSectors, nameScale, sectorAt } from './world.js';
import { isPast, nextPart } from './zoom.js';

/** @typedef {import('../../game/circuit.js').Circuit} Circuit */
/** @typedef {import('../daylight.js').Look} Look */
/** @typedef {{ x: number, y: number }} Point */

/** How far from the middle of a field a press still means that field. */
const MEANT = 0.55 * FIELD;
/** From how few pixels for one unit of it on the map of the world names only the sectors there is a way to, as the names would lie over each other. */
const NAMES_ALL = .3;

// What the player looks at, kept while the page is built again for another language.
/** The map shown: that of a sector, by its id, or that of the world. None before the first look. @type {string | null} */
let shown = null;
/** The sector looked at last, which the way in from the map of the world leads back to. @type {string | null} */
let visited = null;
/** The field picked in every sector that was looked at. @type {Map<string, string>} */
const picks = new Map();
/** What the map of a sector shows in the middle of its fields, over what stands there: what they yield, or their power. @type {import('./signs.js').Lens | null} */
let lens = null;
/** Whether it shows what room there is on them, and the resistance they wake. It does at first, as the button for it does not tell of the resistance. */
let showsRoom = true;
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

/** The field of a sector nearest a place, unless even that is too far off. @param {string} sector @param {Point} place @param {number} within */
function fieldAt(sector, place, within) {
  const near = (fieldsOf.get(sector) ?? []).map(id => ({ id, off: apart(middle(id), place) })).sort((p, q) => p.off - q.off)[0];
  return near.off <= within ? near.id : null;
}

/**
 * @typedef {object} Parts
 * @property {SVGSVGElement} map
 * @property {HTMLElement} title  the name of the card, which says what sector is shown
 * @property {HTMLElement} stock  what there is to build with
 * @property {HTMLElement} ask  the button to read what is special about the sector shown
 * @property {HTMLElement} told  where that is to be read
 * @property {HTMLElement} panel  what is known of the field picked, and what can be done there
 * @property {HTMLButtonElement[]} lenses  the buttons that say what is shown of the fields, by their `data-id`
 * @property {HTMLButtonElement[]} zooms  the buttons to go nearer and farther off, by their `data-id`
 */

/**
 * Shows the map in its card until `signal` aborts. It is drawn only while it is in sight.
 * @param {import('../../game/state.js').GameState} state @param {Parts} parts
 * @param {{ pressed: () => void, changed: () => void }} on
 *   pressed: the player put a finger on the map; changed: another field, sector or look at the map was picked on it
 * @param {AbortSignal} signal
 */
export function showMap(state, { map, title, stock, ask, told, panel, lenses, zooms }, on, signal) {
  // The map of a sector lies over that of the world, while the one turns into the other.
  const ofWorld = ['earth', 'cities', 'sectors', 'names'], ofSector = ['land', 'rim', 'towns', 'fields', 'pick', 'works', 'signs'];
  /** @type {Record<string, string>} */
  const layers = Object.fromEntries(['models', 'edge', ...ofWorld, ...ofSector].map(name => [name, '']));
  const places = (/** @type {string[]} */ names) => names.map(name => `<g data-layer="${name}"></g>`).join('');
  map.innerHTML = `${defs}${places(['models', 'edge'])}<g data-map="world">${places(ofWorld)}</g><g data-map="sector">${places(ofSector)}</g>`;
  /** Draws a layer of the map anew if it is not what is there already. @param {string} name @param {string} drawn */
  const draw = (name, drawn) => {
    if (layers[name] === drawn) return;
    layers[name] = drawn;
    find(map, `[data-layer="${name}"]`).innerHTML = drawn;
  };

  let inSight = false;
  /** The hour's look the map is to have. */
  let look = /** @type {Look} */ ('day');
  /** What was drawn last for good and all: the models, and the land of either map. */
  const drawnFor = { models: '', earth: '', land: '' };
  /** The map to be seen, which the card is about: while one turns into the other, the one to come. */
  let at = shown ??= firstMap(state);
  /** Whether the sector shown was the factory's as a whole at the last look. */
  let wasWhole = at === WORLD || isWhole(state, at);
  /** What is going on on the land; null while there is none. */
  let now = /** @type {Circuit | null} */ (null);
  /** What the panel and the stocks over the map were built for, and which fields the map was set to show. */
  let builtFor = '', stockFor = '', framed = '';
  /** The explanation that is open on the page, as view.js names it; null while none is. */
  let hint = /** @type {string | null} */ (null);
  /** What is said about the last sector tapped. */
  let said = '';

  /** The field picked in a sector. @param {string} sector */
  const pickedIn = sector => picks.get(sector) ?? landOf(sector).home;

  const crossing = new Crossing(at);
  /** Whether the picture of the sector's land is still to arrive, in place of which that of the world stays. */
  let isWaiting = false;
  const view = new View(map, crossing, { top: [stock, ask], foot: lenses, corner: zooms }, {
    tapped(place) {
      if (at === WORLD) return tapSector(place);
      const field = fieldAt(at, crossing.onSector(place), MEANT);
      if (!field) return;
      picks.set(at, field);
      on.changed();
    },
    moved() {
      kept = null;
      markButtons();
    },
    wished: goOn,
    zoomed(scale) {
      const { ends, centre } = signScales(scale * crossing.size);
      map.classList.toggle('hides-details', scale < NAMES_ALL);
      map.style.setProperty('--name-scale', nameScale(scale).toFixed(2));
      map.style.setProperty('--end-scale', ends.toFixed(3));
      map.style.setProperty('--centre-scale', centre.toFixed(3));
    },
  }, signal);

  /** Lays both maps where they are now that the one has turned so far into the other, and shows as much of each as there is to see by then. */
  function layMaps() {
    const { turned, seen, isUnderWay } = crossing;
    /** @param {string} name @param {number[] | null} lying  none where the map is not seen */
    const lay = (name, lying) => {
      const drawing = find(map, `[data-map="${name}"]`);
      setAttr(drawing, 'display', lying ? 'inline' : 'none');
      if (lying) setAttr(drawing, 'transform', `matrix(${lying.map(value => value.toFixed(5)).join(' ')})`);
    };
    lay('world', turned < 1 || isWaiting ? crossing.ofWorld : null);
    lay('sector', turned > 0 ? crossing.ofSector : null);
    const land = find(map, '[data-layer="land"]');
    setAttr(land, 'opacity', seen.sector.toFixed(3));
    setAttr(land, 'mask', isUnderWay ? 'url(#map-soft)' : 'none');
    setAttr(find(map, '[data-layer="earth"]'), 'opacity', isWaiting ? '1' : seen.world.toFixed(3));
    setAttr(find(map, '[data-layer="rim"]'), 'display', isUnderWay || isWaiting ? 'none' : 'inline');
    map.classList.toggle('is-crossing', isUnderWay);
  }
  layMaps();

  /** Has the card be about another map. @param {string} to */
  function makeAbout(to) {
    if (at !== WORLD) visited = at;
    at = shown = to;
    said = '';
    wasWhole = to === WORLD || isWhole(state, to);
    nameCard();
  }

  function nameCard() {
    setText(title, at === WORLD ? tr(text.mapTitle) : tr(text.mapOf, { name: tr(sectorById(at).name) }));
  }
  nameCard();

  /** @param {string} sector */
  function awaitLand(sector) {
    const picture = fetchLand(sector, look);
    isWaiting = !picture.complete;
    if (isWaiting) picture.addEventListener('load', () => {
      if (crossing.sector !== sector) return;
      isWaiting = false;
      layMaps();
    }, { once: true, signal });
  }

  /** Goes over to another map: to all of it, or else to a part of that of the world, where the player goes on by hand. @param {string} to @param {import('./viewport.js').Box} [part] */
  function crossTo(to, part) {
    // Whatever is still under way has to be there first, as the next way begins where that ends.
    view.rest();
    makeAbout(to);
    crossing.begin(to);
    if (to !== WORLD) awaitLand(to);
    kept = part ? null : 'whole';
    const there = part ?? partShown('whole');
    framed = there.join();
    view.cross(there, way => {
      crossing.turn(way);
      layMaps();
    });
  }

  /** Goes over to the other map where the player wants to go on past what the one shown has, and says whether that is so. @param {Point} place @param {number} from @param {number} to  both as a scale */
  function goOn(place, from, to) {
    if (at !== WORLD) {
      if (to > from || !hasWorld() || !isPast(from, to, view.scaleOf(wholeOf(at)))) return false;
      crossTo(WORLD, meetingAt(at));
    } else {
      // Out at sea the nearest land is meant.
      const near = to > from ? sectorAt(place, Infinity) : null;
      if (!near || !isInReach(state, near)) return false;
      fetchLand(near, look);
      if (!isPast(from, to, view.scaleOf(meetingAt(near)))) return false;
      crossTo(near);
    }
    on.changed();
    return true;
  }

  /** Goes to the sector tapped, or says why there is no way there. @param {Point} place */
  function tapSector(place) {
    const id = sectorAt(place);
    if (!id) return;
    if (isInReach(state, id)) {
      crossTo(id);
      on.changed();
    } else say(tr(text.sectorLater, { name: tr(sectorById(id).name) }));
  }

  /** @param {string} words */
  function say(words) {
    said = words;
    on.changed();
  }

  function markButtons() {
    for (const button of lenses) {
      setAttr(button, 'aria-pressed', String(button.dataset.id === 'room' ? showsRoom : button.dataset.id === lens));
      button.hidden = at === WORLD;
    }
    for (const button of zooms) setDisabled(button, stepTo(/** @type {'in' | 'out'} */ (button.dataset.id)) === null);
  }

  /** Where a zoom button leads from what is shown: to another part of the map, or to another map; null where it goes no farther. @param {'in' | 'out'} way @returns {string | null} */
  function stepTo(way) {
    /** @type {('near' | 'whole')[]} */
    const parts = at === WORLD ? ['whole'] : ['near', 'whole'];
    const part = nextPart(Object.fromEntries(parts.map(name => [name, view.scaleOf(partShown(name))])), view.scale, way);
    if (part) return part;
    if (way === 'out') return at !== WORLD && hasWorld() ? WORLD : null;
    return at === WORLD ? sectorMeant() : null;
  }

  /** Whether there is a map of the world to go to yet: once a sector is the factory's as a whole. */
  function hasWorld() {
    return sectors.some(({ id }) => isWhole(state, id));
  }

  /** The sector the way in from the map of the world leads to: the one in the middle where the player went nearer to a part of that, or else the one looked at last. */
  function sectorMeant() {
    const isAllSeen = nextPart({ whole: view.scaleOf(wholeOf(WORLD)) }, view.scale, 'out') === null;
    const inMiddle = isAllSeen ? null : sectorAt(view.middle);
    return inMiddle && isInReach(state, inMiddle) ? inMiddle : visited ?? lastTakenIn(state);
  }

  /** @param {'near' | 'whole'} part */
  function lookAt(part) {
    kept = part;
    framed = '';
  }

  /** A part of the map shown, in the measure of the world. @param {'near' | 'whole'} part */
  function partShown(part) {
    if (at === WORLD || part === 'whole') return wholeOf(at);
    return placed(at, frame([...ownFields(state), ...fieldsInReach(state)].filter(id => fieldById(id).sector === at)));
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
    const { sector } = crossing;
    if (drawnFor.models !== look) draw('models', models(look));
    drawnFor.models = look;
    map.classList.toggle('has-lens', lens !== null);
    if (at === WORLD || crossing.turned < 1) {
      if (drawnFor.earth !== look) {
        draw('earth', land(WORLD, look));
        draw('cities', drawTowns(WORLD));
      }
      drawnFor.earth = look;
      draw('sectors', drawSectors(state));
      draw('names', drawNames(state));
    } else if (hasWorld()) fetchLand(WORLD, look);
    if (sector) drawSector(now, sector);
  }

  /** @param {Circuit} now @param {string} sector */
  function drawSector(now, sector) {
    if (drawnFor.land !== `${sector} ${look}`) {
      draw('edge', softEdge(sector));
      draw('land', land(sector, look));
      draw('rim', seaRim(sector));
      draw('towns', drawTowns(sector));
      drawnFor.land = `${sector} ${look}`;
    }
    const own = new Set(ownIn(state, sector)), inReach = new Set([...own, ...fieldsInReach(state).filter(id => fieldById(id).sector === sector)]);
    draw('fields', veil(inReach) + (fieldsOf.get(sector) ?? []).map(id => tile(id, !inReach.has(id))).join('') + border(own));
    draw('pick', pick(pickedIn(sector)));
    draw('works', drawWorks(state, now, sector));
    draw('signs', (lens === 'yields' ? drawYields(state, sector) : lens === 'power' ? drawPower(state, now, sector) : '') + (showsRoom ? drawEnds(state, now, sector, lens) : ''));
  }

  /** Builds the panel where it is about something else than before, and fills in what goes on there. */
  function drawPanel() {
    if (!now) return;
    if (at === WORLD) return drawWorldPanel(now);
    const field = pickedIn(at);
    const isOwn = ownFields(state).includes(field);
    const key = [field, isOwn, fieldsInReach(state).includes(field), roomOn(state, field), state.fieldsTaken.length, state.townsOnNet.includes(field), ...Object.entries(state.works[field] ?? {}).flat(), stat(state, 'worksPerField'), ...worksFor(state, field).map(({ id }) => id), ...Object.values(worksInAll(state)), stat(state, 'powerNeed'), stat(state, 'powerYield'), stat(state, 'fitfulPower'), stat(state, 'resistanceWoken'), stat(state, 'computingYield'), canFill(state)].join();
    if (key !== builtFor) {
      builtFor = key;
      panel.innerHTML = fieldMarkup(state, field);
      panel.scrollTop = 0;
    }
    const madeOf = (/** @type {number} */ have, /** @type {{ gives?: number, burns?: string }} */ { gives = 0, burns }) =>
      powerMade(have, gives) + (burns && now?.lacksFuel.includes(burns) ? ` · ${tr(text.lacksFuel, { fuel: tr(supplyById(burns).name) })}` : '');
    if (field === HOME) setMarkup(find(panel, '[data-generator]'), madeOf(now.power.generator, generator));
    const townGets = now.towns.get(field);
    if (townGets !== undefined) {
      setMarkup(find(panel, '[data-gets]'), powerUsed(townPower(field) * townGets, townPower(field)));
      const frees = find(panel, '[data-frees]'), power = townPower(field) * townGets, said = tr(text.townFrees, { power });
      setText(find(frees, 'span'), signedDecimal(power));
      for (const name of ['title', 'aria-label']) setAttr(frees, name, said);
    }
    const richHelp = /** @type {HTMLElement | null} */ (panel.querySelector('[data-rich-help]'));
    if (richHelp) {
      const explained = hint === `rich-hint:${field}`;
      richHelp.hidden = !explained;
      setAttr(find(panel, '[data-action="rich-hint"]'), 'aria-expanded', String(explained));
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
      setMarkup(find(panel, `[data-work="${work.id}"]`), gives !== undefined ? madeOf(amount, { gives: n * powerFrom(state, work), burns })
        : computes !== undefined ? powerUsed(takes * amount / (n * computingFrom(state, computes)), takes) : powerUsed(takes * speed * share, takes * speed));
      if (gives === undefined) setText(find(panel, `[data-brings="${work.id}"]`), computes !== undefined ? tr(text.computesNow, { n: amount })
        : work.breaksInto ? tr(text.breaksNow, { n: amount, names: materialNames(work.breaksInto) }) : tr(text.perSecond, { n: amount }));
    }
  }

  /** The panel of the map of the world: how to go on, and the sectors there is a map of to go to. @param {Circuit} circuit */
  function drawWorldPanel({ fields }) {
    const open = sectors.map(({ id }) => id).filter(id => isInReach(state, id)), own = ownFields(state);
    const key = [WORLD, ...open.map(id => ownIn(state, id).length), canFill(state), stat(state, 'worksPerField') * stat(state, 'storeys'), own.reduce((sum, id) => sum + builtOn(state, id), 0)].join();
    if (key !== builtFor) {
      // Filled fields leave the player where they were in the list, and a new sector does not.
      const isLonger = panel.querySelectorAll('.land-sector').length !== open.length;
      builtFor = key;
      panel.innerHTML = worldMarkup(state, open);
      if (isLonger) panel.scrollTop = 0;
    }
    setText(find(panel, '[data-note]'), said || tr(text.worldHow));
    for (const id of open) {
      const row = panel.querySelector(`[data-power="${id}"]`);
      if (!row) continue;
      const more = [...fields].reduce((sum, [field, { made, used }]) => sum + (fieldById(field).sector === id ? made - used : 0), 0);
      setText(row, tr(text.sectorPower, { n: Math.round(more * 10) / 10 }));
    }
  }

  /** What is special about the sector shown, for as long as the player reads it. */
  function tellOfSector() {
    const isRead = at !== WORLD && hint === 'sector-hint:map';
    ask.hidden = at === WORLD;
    told.hidden = !isRead;
    setAttr(ask, 'aria-expanded', String(isRead));
    if (isRead) setMarkup(told, `<strong>${tr(sectorById(at).name)}</strong>${at === FIRST ? `<span>${tr(text.sectorFirst)}</span>` : specialsMarkup(at)}`);
  }

  /** Marks what there is too little of, and greys out the buttons that need it. */
  function checkCosts() {
    const fill = /** @type {HTMLElement | null} */ (panel.querySelector('.land-fill')), id = fill?.dataset.id;
    const filling = fill && fillingNow(state, id ? [id] : ownFields(state));
    if (fill && filling) {
      showCost(find(fill, '[data-takes]'), filling.cost);
      showAdded(find(fill, '.land-added'), filling.adds.reduce((sum, { field, adds }) => sum + adds * (1 - (now?.towns.get(field) ?? 0)), 0));
      const how = panel.querySelector('[data-builds]');
      if (how) setText(how, tr(text.fillFieldHow, { works: list(Object.entries(filling.works).map(([work, n]) => `${count(n)}\u00a0× ${tr(workById(work).name)}`)) }));
    }
    markCosts(state, panel);
    for (const button of /** @type {NodeListOf<HTMLButtonElement>} */ (panel.querySelectorAll('.buy'))) {
      setDisabled(button, button.querySelector('.is-lacking') !== null);
    }
  }

  function drawStock() {
    const ids = takenOnLand(state);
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
    if (!wasWhole && isWhole(state, at)) crossTo(WORLD);
    lookThere();
    markButtons();
    drawMap();
    drawPanel();
    tellOfSector();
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
    /** @param {Circuit | null} circuit  what is going on on the land; null while there is none @param {string | null} explained  the explanation that is open on the page, if one is */
    update(circuit, explained) {
      now = circuit;
      hint = explained;
      redraw();
    },
    /** Shows what the fields yield, or their power in place of that, or beside either what room there is; or leaves that out again. @param {import('./signs.js').Lens | 'room'} to */
    switchLens(to) {
      if (to === 'room') showsRoom = !showsRoom;
      else lens = lens === to ? null : to;
    },
    /** Goes one step nearer or farther off, from the map of the world down to the AI's land in a sector. @param {'in' | 'out'} way */
    zoom(way) {
      const to = stepTo(way);
      if (to === 'near' || to === 'whole') lookAt(to);
      else if (to) crossTo(to);
    },
    /** @param {string} sector  its id */
    goTo(sector) {
      crossTo(sector);
    },
  };
}

/** @param {Element} parent @param {string} selector */
function find(parent, selector) {
  const found = parent.querySelector(selector);
  if (!found) throw new Error(`The map was built without "${selector}".`);
  return /** @type {HTMLElement} */ (found);
}

/**
 * The resistance something wakes without power for the town there, before it is done; the panel fills in what is left of it.
 * @param {number} n @param {boolean} [isBack]  it is what that power holds back
 */
function addedMarkup(n, isBack = false) {
  return `<span class="land-added" data-adds="${n}"${isBack ? ' data-is-back' : ''} hidden>${iconSvg(resistanceIcon)}<span></span></span>`;
}

/** Fills in what something takes, where that is something else than before. @param {HTMLElement} place @param {Record<string, number>} amounts */
function showCost(place, amounts) {
  const key = JSON.stringify(amounts);
  if (place.dataset.takes === key) return;
  place.dataset.takes = key;
  place.innerHTML = costMarkup(amounts);
}

/** Fills in how much something adds to the resistance, and shows it where it adds any. @param {HTMLElement} added @param {number} exact */
function showAdded(added, exact) {
  const n = Math.round(exact * 10) / 10;
  added.hidden = n === 0;
  setText(find(added, 'span'), signedDecimal(n));
  setAttr(added, 'title', tr(text.resistanceAdded, { n }));
}

/** The power plants make now, and the most they could where that reads as more: nobody needs the rest. @param {number} have @param {number} most */
const powerMade = (have, most) => `<span class="power-made">${powerMarkup(tr(text.makesPower, { have, most }), signedDecimal(have))}</span>`
  + (decimal(have) === decimal(most) ? '' : ` · ${tr(text.powerMost, { most })}`);

/** The power something uses up now, and what it lacks of all it takes. @param {number} have @param {number} most */
const powerUsed = (have, most) => `<span class="power-used">${powerMarkup(tr(text.getsPower, { have, most }), signedDecimal(-have))}</span>`
  + (decimal(most - have) === decimal(0) ? '' : ` · <span class="power-lacking">${tr(text.powerLacking, { n: most - have })}</span>`);

/** The button that has construction machines fill a field, or all of them; what it takes and adds is filled in as it changes with what there is. @param {import('../../lang.js').Localized} name @param {string} [id]  of the field */
const fillButton = (name, id) => `<button type="button" class="buy land-buy land-fill" ${id === undefined ? 'data-action="fill-fields"' : `data-action="fill-field" data-id="${id}"`}>${dealMarkup(tr(name), `<span data-takes></span><span class="land-added" hidden>${iconSvg(resistanceIcon)}<span></span></span>`)}</button>`;

/** The same with what they would build there; nothing where there are no such machines, or nothing to fill it with. @param {import('../../game/state.js').GameState} state @param {string} id */
const fillMarkup = (state, id) => (placesToFill(state, [id]) ? `${fillButton(text.fillField, id)}<p class="land-why" data-builds></p>` : '');

/** The town on a field of the AI's: what it gets of its power, and how to put it on the net or take it off. @param {import('../../game/state.js').GameState} state @param {string} id */
function townMarkup(state, id) {
  const power = townPower(id);
  if (power === 0) return '';
  const isOn = state.townsOnNet.includes(id);
  const there = isOn ? `<div class="land-work">${iconSvg(townIcon)}
        <span class="land-work-main"><strong>${tr(text.townOnNet)}</strong><span class="land-work-now" data-gets></span></span>
      </div>` : '';
  const button = isOn
    ? `<button type="button" class="buy land-buy" data-action="cut-town" data-id="${id}">${dealMarkup(tr(text.cutTown), powerMarkup('', '', ' data-frees') + addedMarkup(fullResistance(state, id), true))}</button>`
    : `<button type="button" class="buy land-buy" data-action="join-town" data-id="${id}">${dealMarkup(tr(text.joinTown), powerMarkup(tr(text.townTakes, { power }), signedDecimal(-power)) + addedMarkup(-fullResistance(state, id)))}</button>`;
  return there + button + (isOn ? '' : `<p class="land-why">${tr(text.joinTownWhy)}</p>`);
}

/** How much more mines and pumps bring up on a field, and why: as a tooltip, or on a touch screen in a bubble a tap on the ? opens. @param {string} id */
function richMarkup(id) {
  const steps = Object.entries(peopleNames).filter(([people]) => richnessWith(Number(people)) > 0)
    .map(([people, name]) => `${tr(name)} +${percent(richnessWith(Number(people)))}`).join(', ');
  const why = [tr(text.fieldRichWhy), tr(text.fieldRichSteps, { steps }), tr(text.fieldRichBut)];
  return `<p class="land-rich"><span title="${why.join('\n')}">${tr(text.fieldRich, { share: percent(richness(id)) })}</span>
    <button type="button" class="hint-button" data-action="rich-hint" data-id="${id}" aria-label="${tr(text.fieldRichAsk)}" aria-expanded="false">?</button>
    <span class="hint-bubble" role="tooltip" data-rich-help hidden>${why.map(line => `<span>${line}</span>`).join('')}</span></p>`;
}

/** What is known of a field, what stands there and what can be done, each in a part of its own. @param {import('../../game/state.js').GameState} state @param {string} id */
function fieldMarkup(state, id) {
  const { name, terrain, people, yields } = fieldById(id);
  const ground = yields.length === 0 ? tr(text.fieldYieldsNothing)
    : `${tr(text.fieldYields)} ${yields.map(yieldById).map(found => `<span class="land-yield">${iconSvg(found.icon)}${tr(found.name)}</span>`).join(' ')}`;
  const about = `<h3 class="land-name">${tr(name)}</h3>
    <p>${tr(terrainNames[terrain])}, ${tr(peopleNames[people])}</p>
    <p>${ground}</p>
    ${people > 0 && yields.some(found => mineable.some(raw => raw.id === found)) ? richMarkup(id) : ''}`;
  const parts = (/** @type {string[]} */ ...all) => `<div class="land-parts">${all.map(part => `<div>${part}</div>`).join('')}</div>`;
  if (!ownFields(state).includes(id)) {
    const price = costMarkup(fieldCost(state, id)) + addedMarkup(addedByTaking(state, id));
    return parts(about, fieldsInReach(state).includes(id)
      ? `<button type="button" class="buy land-buy" data-action="take-field" data-id="${id}">${dealMarkup(tr(text.takeField), price)}</button>`
      : `<p>${tr(text.fieldFar)}</p><p class="land-price">${price}</p>`);
  }
  const room = roomOn(state, id), inAll = worksInAll(state), frame = frameUnder(state, builtOn(state, id) + 1), isUp = Object.keys(frame).length > 0;
  const known = about
    // Nobody resists where the land was bought.
    + (id === HOME ? '' : `<p class="land-resists">${iconSvg(resistanceIcon)}${tr(text.resistance)} <strong data-resists></strong></p>`)
    + (rawIn(state, id).length > 0 ? `<button type="button" class="buy land-buy" data-action="mine" data-id="${id}">${dealMarkup(tr(text.mine), gainMarkup(Object.fromEntries(rawIn(state, id).map(raw => [raw.id, 1]))))}</button>` : '');
  const there = townMarkup(state, id)
    // It was there before the land was, takes up no room and cannot be torn down.
    + (id === HOME ? `<div class="land-work">${iconSvg(generator.icon)}
        <span class="land-work-main"><strong>${tr(generator.name)}</strong><span class="land-work-now" data-generator></span></span>
      </div>` : '')
    + worksOn(state, id).map(({ work, n }) => {
      const raze = tr(n > 1 ? text.razeOne : text.razeWork);
      return `<div class="land-work">${iconSvg(work.icon)}
        <span class="land-work-main"><strong>${n > 1 ? `${count(n)} × ` : ''}${tr(work.name)}</strong>${work.gives === undefined ? ` <span class="land-work-brings" data-brings="${work.id}"></span>` : ''}<span class="land-work-now" data-work="${work.id}"></span></span>
        <button type="button" class="land-raze" data-action="raze-work" data-id="${work.id}" data-field="${id}" title="${raze}" aria-label="${raze}">×</button>
      </div>`;
    }).join('');
  return parts(known, there, `<h4 class="land-room">${tr(text.buildHere)} · ${sitesMarkup(tr(text.sitesFree, { room }), count(room))}</h4>${room > 0 ? `${isUp ? `<p class="land-why">${tr(text.groundFull)}</p>` : ''}${fillMarkup(state, id)}${worksFor(state, id).map(work =>
      `<button type="button" class="buy land-buy" data-action="build-work" data-id="${work.id}" data-field="${id}">${dealMarkup(iconSvg(work.icon) + tr(work.name) + givesMarkup(state, work), costMarkup({ ...workCost(state, work.id, 1, inAll), ...frame }) + addedMarkup(addedByBuilding(state, id, { [work.id]: 1 })))}</button>${whyMarkup(state, id, work)}`).join('')}` : ''}`);
}

/** The power one more plant can make, after its name; nothing for works that make none. @param {import('../../game/state.js').GameState} state @param {import('../../data/works.js').Work} work */
function givesMarkup(state, work) {
  const gives = powerFrom(state, work);
  return work.gives === undefined ? '' : ` ${powerMade(gives, gives)}`;
}

/** The materials with these ids, by name. @param {string[]} ids */
const materialNames = ids => list(ids.map(id => tr(materialById(id).name)));

/** What works are good for that cannot stand just anywhere; nothing for all others. @param {import('../../game/state.js').GameState} state @param {string} field @param {import('../../data/works.js').Work} work */
function whyMarkup(state, field, work) {
  const { computes, breaksInto, takes = 0 } = work;
  const why = computes !== undefined ? tr(text.computesHow, { n: computingFrom(state, computes), power: powerNeed(state, takes), inFactory: computingFrom(state, stat(state, 'dataCentrePower')) })
    : breaksInto ? tr(text.breaksHow, { n: bringRate(state, field, work), names: materialNames(breaksInto) }) : '';
  return why && `<p class="land-why">${why}</p>`;
}

/** What there is in a sector and in no other, and what that is good for. @param {string} id  of any but the first */
const specialsMarkup = id => Object.entries(sectorById(id).brings ?? {}).map(([found, says]) => `<span class="land-special">${iconSvg(yieldById(found).icon)}<span>${tr(says)}</span></span>`).join('');

/** @param {import('../../game/state.js').GameState} state @param {string[]} open  the sectors there is a map to go to of */
function worldMarkup(state, open) {
  const toFill = placesToFill(state, ownFields(state));
  const begun = open.filter(id => ownIn(state, id).length > 0), nexts = open.filter(id => !begun.includes(id));
  /** @param {string} id @param {string} about */
  const row = (id, about) => `<button type="button" class="land-sector${isWhole(state, id) ? ' is-whole' : ''}" data-action="map-sector" data-id="${id}"><strong>${tr(sectorById(id).name)}</strong>${about}</button>`;
  return `<h3 class="land-name">${tr(text.worldTitle)}</h3>
    <div class="land-sectors">${begun.map(id => row(id, `
      <span>${tr(text.sectorFields, { have: ownIn(state, id).length, all: (fieldsOf.get(id) ?? []).length })}</span><span data-power="${id}"></span>`)).join('')}</div>
    ${toFill ? `<h4 class="land-room">${tr(text.fillRoom, toFill)}</h4>
    ${fillButton(text.fillFields)}
    <p class="land-why">${tr(text.fillFieldsHow)}</p>` : ''}
    ${nexts.length > 0 ? `<h4 class="land-room">${tr(text.nextSector)}</h4>
    <p class="land-price">${costMarkup(entryCost(state))}</p>
    <p class="land-why">${tr(text.nextSectorHow)}</p>` : ''}
    <div class="land-sectors">${nexts.map(id => row(id, specialsMarkup(id))).join('')}</div>
    <p class="land-how" data-note></p>`;
}
