// The card of the maps. That of a sector shows the AI's land and what stands on it, over that what the player looks at
// on its fields (see signs.js), and by it what can be done with the field picked. Once a sector is the factory's as a whole there is also that of the world, on which the player goes from
// one sector to the next; the one turns into the other (see crossing.js).

import { improvementById, improvements, rawFor } from '../../data/improvements.js';
import { resistanceIcon } from '../../data/resistance.js';
import { fieldById, fieldIcon, fieldsOf, HOME, peopleNames, terrainNames } from '../../data/fields.js';
import { FIRST, landOf, sectorById, sectors } from '../../data/sectors.js';
import { text } from '../../data/text.js';
import { townIcon } from '../../data/towns.js';
import { generator, workById } from '../../data/works.js';
import { mineable, yieldById } from '../../data/yields.js';
import { change, count, decimal, list, nearest, percent, signedDecimal } from '../../format.js';
import { addedByBuilding, addedByTaking, fullResistance, isResisted } from '../../game/resistance.js';
import { takenOnLand, workCost, worksInAll } from '../../game/building.js';
import { powerLeft } from '../../game/circuit.js';
import { bringRate, computingFrom, inStock, materialById, powerFrom, rawIn, roomIn, roomOn, spedByFields, stat, supplyById, worksFor } from '../../game/derived.js';
import { entryCost, fieldCost, isWhole, ownFields, ownIn, richness, richnessWith, townPower, worksOn } from '../../game/land.js';
import { fieldsInReach, isInReach, sectorsInReach } from '../../game/reach.js';
import { tr } from '../../lang.js';
import { addedMarkup, costMarkup, dealMarkup, fieldsMarkup, gainMarkup, markCosts, powerMade, powerMarkup, powerNeeded, powerOfWork, ratesMarkup, showAdded, sitesMarkup, sitesOfWork, stockedMarkup } from '../amounts.js';
import { setAttr, setDisabled, setMarkup, setText } from '../dom.js';
import { iconSvg } from '../icon.js';
import { drawWorks } from './built.js';
import { followClock } from './clock.js';
import { Crossing, meetingAt, placed, wholeOf } from './crossing.js';
import { FIELD, middle, WORLD } from './measure.js';
import { models } from './models.js';
import { drawSigns, signScales, switched } from './signs.js';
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
 * @param {import('../looks.js').MapLooks} looks  what the player looks at, which the caller keeps; every change is noted in it
 * @param {{ pressed: () => void, changed: () => void }} on
 *   pressed: the player put a finger on the map; changed: another field, sector or look at the map was picked on it
 * @param {AbortSignal} signal
 */
export function showMap(state, { map, title, stock, ask, told, panel, lenses, zooms }, looks, on, signal) {
  // The map of a sector lies over that of the world, while the one turns into the other.
  const ofWorld = ['earth', 'cities', 'sectors', 'names'], ofSector = ['land', 'rim', 'towns', 'fields', 'works', 'pick', 'signs'];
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
  let at = looks.shown ??= firstMap(state);
  /** Whether the sector shown was the factory's as a whole at the last look. */
  let wasWhole = at === WORLD || isWhole(state, at);
  /** What is going on on the land; null while there is none. */
  let now = /** @type {Circuit | null} */ (null);
  /** What the panel and the stocks over the map were built for, and which fields the map was set to show. */
  let builtFor = '', stockFor = '', framed = '';
  /** The explanation that is open on the page, as view.js names it; null while none is. */
  let hint = /** @type {string | null} */ (null);

  /** The field picked in a sector. @param {string} sector */
  const pickedIn = sector => looks.picks[sector] ?? landOf(sector).home;

  const crossing = new Crossing(at);
  /** Whether the picture of the sector's land is still to arrive, in place of which that of the world stays. */
  let isWaiting = false;
  const view = new View(map, crossing, { top: [stock, ask], foot: lenses, corner: zooms }, {
    tapped(place, isSecond) {
      if (at === WORLD) return tapSector(place);
      const field = fieldAt(at, crossing.onSector(place), MEANT);
      if (!field) return;
      // Twice on the same field is as good as once on it and then on the button that takes it over, where there is one.
      if (isSecond && field === pickedIn(at)) return /** @type {HTMLElement | null} */ (panel.querySelector('[data-action="take-field"]'))?.click();
      looks.picks[at] = field;
      on.changed();
    },
    moved() {
      looks.kept = null;
      markButtons();
    },
    wished: goOn,
    zoomed(scale) {
      const { sites, signs } = signScales(scale * crossing.size);
      map.classList.toggle('hides-details', scale < NAMES_ALL);
      map.style.setProperty('--name-scale', nameScale(scale).toFixed(2));
      map.style.setProperty('--sites-scale', sites.toFixed(3));
      map.style.setProperty('--signs-scale', signs.toFixed(3));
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
    if (at !== WORLD) looks.visited = at;
    at = looks.shown = to;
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
    looks.kept = part ? null : 'whole';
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

  /** Goes to the sector tapped. @param {Point} place */
  function tapSector(place) {
    const id = sectorAt(place);
    if (!id || !isInReach(state, id)) return;
    crossTo(id);
    on.changed();
  }

  /** Whether the fields can be looked at in a way yet. In a game put in place of another, one that is on may still be to come. @param {import('./signs.js').Lens} lens */
  const isOpen = lens => lens !== 'resistance' || isResisted(state);

  function markButtons() {
    for (const button of lenses) {
      const lens = /** @type {import('./signs.js').Lens} */ (button.dataset.id);
      setAttr(button, 'aria-pressed', String(looks.lenses.includes(lens)));
      button.hidden = at === WORLD || !isOpen(lens);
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
    return inMiddle && isInReach(state, inMiddle) ? inMiddle : looks.visited ?? lastTakenIn(state);
  }

  /** @param {'near' | 'whole'} part */
  function lookAt(part) {
    looks.kept = part;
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
    const part = looks.kept ?? (framed ? null : 'near');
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
    map.classList.toggle('has-lens', looks.lenses.some(isOpen));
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
    draw('signs', drawSigns(state, now, sector, looks.lenses.filter(isOpen)));
  }

  /** Builds the panel where it is about something else than before, and fills in what goes on there. */
  function drawPanel() {
    if (!now) return;
    if (at === WORLD) return drawWorldPanel(now);
    const field = pickedIn(at);
    const isOwn = ownFields(state).includes(field);
    const key = [field, isOwn, fieldsInReach(state).includes(field), roomOn(state, field), state.fieldsTaken.length, state.townsOnNet.includes(field), ...Object.entries(state.works[field] ?? {}).flat(), stat(state, 'worksPerField'), ...worksFor(state, field).map(({ id }) => id), ...Object.values(worksInAll(state)), stat(state, 'miningYield'), stat(state, 'powerYield'), stat(state, 'fitfulPower'), stat(state, 'resistanceWoken'), stat(state, 'computingYield')].join();
    if (key !== builtFor) {
      // What is built on a field leaves the player where they were in its lists; another field is shown from the top.
      const scrolling = () => [panel, ...panel.querySelectorAll('.land-parts > *')];
      const tops = builtFor.split(',')[0] === field ? scrolling().map(part => part.scrollTop) : [];
      builtFor = key;
      panel.innerHTML = fieldMarkup(state, field);
      scrolling().forEach((part, i) => { part.scrollTop = tops[i] ?? 0; });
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
    if (resists) setText(resists, count(nearest(now.resisted.get(field) ?? 0)));
    for (const added of /** @type {NodeListOf<HTMLElement>} */ (panel.querySelectorAll('[data-adds]'))) {
      // Whatever is built beside a town that has its power, nobody there minds; and without it, all that is there counts again.
      const { adds, isBack } = added.dataset, kept = townGets ?? 0;
      showAdded(added, Number(adds) * (isBack === undefined ? 1 - kept : kept));
    }
    const { power: { rest: share } } = now, brings = now.works.get(field) ?? {};
    for (const { work, n } of worksOn(state, field)) {
      const amount = brings[work.id] ?? 0, { gives, computes, burns } = work, takes = n * (work.takes ?? 0);
      setMarkup(find(panel, `[data-work="${work.id}"]`), gives !== undefined ? madeOf(amount, { gives: n * powerFrom(state, work), burns })
        : computes !== undefined ? powerUsed(takes * amount / (n * computingFrom(state, computes)), takes) : powerUsed(takes * share, takes));
      if (gives === undefined) setMarkup(find(panel, `[data-brings="${work.id}"]`), computes !== undefined ? tr(text.computesNow, { n: amount })
        : work.breaksInto ? ratesMarkup(ofEach(work.breaksInto, amount)) : tr(text.perSecond, { n: amount }));
    }
  }

  /** The panel of the map of the world: what the way into another sector takes, and all of them to go to. @param {Circuit} circuit */
  function drawWorldPanel(circuit) {
    const key = [WORLD, ...sectors.flatMap(({ id }) => [ownIn(state, id).length, roomIn(state, id)])].join();
    if (key !== builtFor) {
      // Another field leaves the player where they were in the list.
      const wasThere = panel.querySelector('.land-sector') !== null;
      builtFor = key;
      panel.innerHTML = worldMarkup(state);
      if (!wasThere) panel.scrollTop = 0;
    }
    for (const row of /** @type {NodeListOf<HTMLElement>} */ (panel.querySelectorAll('[data-power]'))) {
      const n = Math.round(powerLeft(circuit, ownIn(state, /** @type {string} */ (row.dataset.power))) * 10) / 10;
      setMarkup(row, `<span class="${n > 0 ? 'power-made' : n < 0 ? 'power-used' : ''}">${powerMarkup(tr(text.sectorPower, { n }), signedDecimal(n))}</span>`);
    }
    setMarkup(find(panel, '[data-by-fields]'), byFieldsMarkup(state, circuit));
  }

  /** What is special about the sector shown, and how much that does by now, for as long as the player reads it. */
  function tellOfSector() {
    const isRead = at !== WORLD && hint === 'sector-hint:map';
    ask.hidden = at === WORLD;
    told.hidden = !isRead;
    setAttr(ask, 'aria-expanded', String(isRead));
    if (isRead) setMarkup(told, `<strong>${tr(sectorById(at).name)}</strong>${at === FIRST ? `<span>${tr(text.sectorFirst)}</span>` : specialsMarkup(at) + (now ? byFieldsMarkup(state, now, Object.keys(sectorById(at).brings ?? {})) : '')}`);
  }

  /** Marks what there is too little of, sites among it, and greys out the buttons that need it. */
  function checkCosts() {
    markCosts(state, panel);
    for (const sites of /** @type {NodeListOf<HTMLElement>} */ (panel.querySelectorAll('[data-sites]'))) {
      sites.classList.toggle('is-lacking', roomOn(state, pickedIn(at)) < Number(sites.dataset.sites));
    }
    for (const button of /** @type {NodeListOf<HTMLButtonElement>} */ (panel.querySelectorAll('.buy'))) {
      setDisabled(button, button.querySelector('.is-lacking') !== null);
    }
  }

  function drawStock() {
    const ids = takenOnLand(state);
    if (ids.join() !== stockFor) {
      stockFor = ids.join();
      stock.innerHTML = ids.map(id => stockedMarkup(id)).join('');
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
    /** Looks at one more thing on the fields, or at that no longer. @param {import('./signs.js').Lens} to */
    switchLens(to) {
      looks.lenses = switched(looks.lenses, to);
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

/** The power something uses up now, and what it lacks of all it takes. @param {number} have @param {number} most */
const powerUsed = (have, most) => `<span class="power-used">${powerMarkup(tr(text.getsPower, { have, most }), signedDecimal(-have))}</span>`
  + (decimal(most - have) === decimal(0) ? '' : ` · <span class="power-lacking">${tr(text.powerLacking, { n: most - have })}</span>`);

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
    : `<button type="button" class="buy land-buy" data-action="join-town" data-id="${id}">${dealMarkup(tr(text.joinTown), powerNeeded(power) + addedMarkup(-fullResistance(state, id)))}</button>`;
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

/** What there is on a field only for an improvement to be had: nothing is built for it, which the player would look for in vain. @param {string[]} yields */
const opensMarkup = yields => improvements.filter(improvement => improvement.yields && yields.includes(improvement.yields) && !mineable.some(({ id }) => id === improvement.yields))
  .map(improvement => {
    const { name, icon } = yieldById(/** @type {string} */ (improvement.yields));
    return `<p class="land-special">${iconSvg(icon)}<span>${tr(text.fieldOpens, { found: tr(name), name: tr(improvement.name) })}</span></p>`;
  }).join('');

/** What is known of a field, what stands there and what can be done, each in a part of its own. @param {import('../../game/state.js').GameState} state @param {string} id */
export function fieldMarkup(state, id) {
  const { name, terrain, people, yields } = fieldById(id);
  const ground = yields.length === 0 ? tr(text.fieldYieldsNothing)
    : `${tr(text.fieldYields)} ${yields.map(yieldById).map(found => `<span class="land-yield">${iconSvg(found.icon)}${tr(found.name)}</span>`).join(' ')}`;
  const about = `<h3 class="land-name">${tr(name)}</h3>
    <p>${tr(terrainNames[terrain])}, ${tr(peopleNames[people])}</p>
    <p>${ground}</p>${opensMarkup(yields)}
    ${people > 0 && yields.some(found => mineable.some(raw => raw.id === found)) ? richMarkup(id) : ''}`;
  const parts = (/** @type {string[]} */ ...all) => `<div class="land-parts">${all.map(part => `<div>${part}</div>`).join('')}</div>`;
  if (!ownFields(state).includes(id)) {
    const price = costMarkup(fieldCost(state, id)) + addedMarkup(addedByTaking(state, id));
    return parts(about, fieldsInReach(state).includes(id)
      ? `<button type="button" class="buy land-buy" data-action="take-field" data-id="${id}">${dealMarkup(tr(text.takeField), price)}</button><p class="land-why by-mouse">${tr(text.takeByClicks)}</p><p class="land-why by-touch">${tr(text.takeByTaps)}</p>`
      : `<p>${tr(text.fieldFar)}</p><p class="land-price">${price}</p>`);
  }
  const room = roomOn(state, id), inAll = worksInAll(state);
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
  return parts(known, there, `<h4 class="land-room">${tr(text.buildHere)} · ${sitesMarkup(tr(text.sitesFree, { room }), count(room))}</h4>${room > 0 ? worksFor(state, id).map(work =>
      `<button type="button" class="buy land-buy" data-action="build-work" data-id="${work.id}" data-field="${id}">${dealMarkup(iconSvg(work.icon) + tr(work.name) + powerOfWork(state, work), sitesOfWork(work) + costMarkup(workCost(state, work.id, 1, inAll)) + addedMarkup(addedByBuilding(state, id, { [work.id]: 1 })))}</button>${whyMarkup(state, id, work)}`).join('') : ''}`);
}

/** As much of every one of these. @param {string[]} ids @param {number} n */
const ofEach = (ids, n) => Object.fromEntries(ids.map(id => [id, n]));

/** What works are good for that are neither mines nor plants; nothing for those. @param {import('../../game/state.js').GameState} state @param {string} field @param {import('../../data/works.js').Work} work */
function whyMarkup(state, field, work) {
  const { computes, inPlaceOf, breaksInto } = work;
  const computing = (/** @type {number | undefined} */ n = 0) => computingFrom(state, n);
  const why = computes !== undefined ? inPlaceOf ? tr(text.computesMore, { n: computing(computes), elsewhere: computing(workById(inPlaceOf).computes) }) : tr(text.computesHow, { n: computing(computes) })
    : breaksInto ? tr(text.breaksHow, { icon: iconSvg(fieldIcon), fields: ownFields(state).length, amounts: list(breaksInto.map(id => tr(text.amount, { n: decimal(bringRate(state, field, work)), name: tr(materialById(id).name) }))) }) : '';
  return why && `<p class="land-why">${why}</p>`;
}

/** What there is in a sector and in no other, and what that is good for or only its name. @param {string} id @param {boolean} [isBrief] */
const specialsMarkup = (id, isBrief = false) => Object.entries(sectorById(id).brings ?? {}).map(([found, says]) => {
  const { name, icon } = yieldById(found);
  return `<span class="land-special">${iconSvg(icon)}<span>${tr(isBrief ? name : says)}</span></span>`;
}).join('');

/** What brings the more, the more fields there are. */
const planes = improvementById('cargo-planes'), yard = workById('breaking-yard');

/**
 * How many fields there are, and what all of them together do by way of the planes and the yards, as far as there are any.
 * @param {import('../../game/state.js').GameState} state @param {Circuit} circuit
 * @param {string[]} [found]  only by way of what takes one of these yields, by id
 */
export function byFieldsMarkup(state, circuit, found) {
  const each = stat(state, 'speedPerField');
  const isAsked = (/** @type {(string | undefined)[]} */ ...takes) => !found || takes.some(id => id !== undefined && found.includes(id));
  const line = (/** @type {string} */ icon, /** @type {string} */ says) => `<p>${iconSvg(icon)}<span>${says}</span></p>`;
  const broken = [...circuit.works.values()].reduce((sum, brings) => sum + (brings[yard.id] ?? 0), 0);
  const lines = (each > 0 && isAsked(...rawFor(planes)) ? line(planes.icon, `${tr(planes.name)}: ${tr(text.machinesSpeed)} <strong>${change(spedByFields(state, each))}</strong>`) : '')
    + ((worksInAll(state)[yard.id] ?? 0) > 0 && isAsked(yard.standsBy) ? line(yard.icon, `${tr(text.breakingYards)}: <strong>${ratesMarkup(ofEach(yard.breaksInto ?? [], broken))}</strong>`) : '');
  return lines && `<div class="land-by-fields"><strong>${tr(text.fieldsBring, { icon: iconSvg(fieldIcon), n: ownFields(state).length })}</strong><div>${lines}</div></div>`;
}

/** All sectors, laid out as on the map where there is room for that; what is special about one is only named, and told on its map. @param {import('../../game/state.js').GameState} state */
export function worldMarkup(state) {
  return `${sectorsInReach(state).length > 0 ? `<p class="land-price"><strong>${tr(text.nextSector)}</strong>${costMarkup(entryCost(state))}</p>` : ''}<div data-by-fields></div>
    <div class="land-sectors">${sectors.map(({ id, name, column }) => {
      const have = ownIn(state, id).length, room = roomIn(state, id);
      return `<button type="button" class="land-sector${have > 0 ? ' is-begun' : ''}${isWhole(state, id) ? ' is-whole' : ''}" data-action="map-sector" data-id="${id}" style="--column:${column}">
        <span class="land-sector-head"><strong>${tr(name)}</strong>${have > 0 ? sitesMarkup(tr(text.sitesFree, { room }), count(room)) : ''}${fieldsMarkup(have, (fieldsOf.get(id) ?? []).length)}</span>
        <span class="land-sector-more">${have > 0 ? `<span data-power="${id}"></span>` : ''}${specialsMarkup(id, true)}</span>
      </button>`;
    }).join('')}</div>`;
}
