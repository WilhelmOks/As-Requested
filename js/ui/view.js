// The page. Reads the state and the catalogs, calls actions on clicks, and redraws. It decides
// nothing about the game: every rule it shows comes from game/ or data/, and every word from
// the data's own text, through tr().

import { tuning } from '../data/tuning.js';
import { styleKinds } from '../data/styles.js';
import { messages } from '../data/messages.js';
import { CRAFT, VINYL } from '../data/supplies.js';
import { text } from '../data/text.js';
import {
  buyItem, buyMachine, buyRequisition, buySupply, craftItem, pickStyle, research, shipDuck, stepPrice,
} from '../game/actions.js';
import {
  batchPrice, canCraft, demand, duckPrice, hasChoice, hasFlag, inStoreroom, isKnown, itemBatchPrice, itemBatchUnits, level,
  machineCost, openRequisitions, pressesIdle, shipBlocker, stat, statLabel, steppedPrice, suppliesInUse, unfoundPatterns,
  visibleMachines,
} from '../game/derived.js';
import { isItem, kindById, optionById, optionsOf, plainStyle } from '../game/style.js';
import { change, clock, count, money, percent } from '../format.js';
import { languages } from '../data/languages.js';
import { language, tr } from '../lang.js';
import { DEV_PASSPHRASE, devMode, devModeSwitchShown, findDevMode } from '../dev.js';
import { duckSvg } from './duck-art.js';
import { pageMarkup } from './page.js';

/** Styled ducks drawn on the shelf; the rest are counted beside them. */
const SHELF_SLOTS = 8;

/** @typedef {import('../game/state.js').GameState} GameState */
/** @typedef {import('../game/sim.js').TickReport} TickReport */

/**
 * Builds the page for the state, in the current language. Choosing another language closes this
 * view and builds a new one, so everything drawn here follows the choice.
 * @param {GameState} state
 * @param {{ reset: () => void, chooseLanguage: (id: string) => void, chooseDevMode: (on: boolean) => void }} hooks
 */
export function createView(state, hooks) {
  document.body.innerHTML = pageMarkup;
  fillStaticText();

  const el = {
    taskQuote: byId('task-quote'),
    devWarning: byId('dev-warning'),
    devMode: /** @type {HTMLInputElement} */ (byId('dev-mode')),
    devModeSetting: byId('dev-mode-setting'),
    ducksMade: byId('ducks-made'),
    styledMade: byId('styled-made'),
    benchStage: byId('bench-stage'),
    pickers: byId('pickers'),
    ship: /** @type {HTMLButtonElement} */ (byId('ship')),
    shipLabel: byId('ship-label'),
    shipPrice: byId('ship-price'),
    benchNote: byId('bench-note'),
    funds: byId('funds'),
    floaters: byId('floaters'),
    demand: byId('demand'),
    price: byId('price'),
    priceDown: /** @type {HTMLButtonElement} */ (byId('price-down')),
    priceUp: /** @type {HTMLButtonElement} */ (byId('price-up')),
    fairPrice: byId('fair-price'),
    sold: byId('sold'),
    shelf: byId('shelf'),
    crate: byId('crate'),
    supplies: byId('supplies'),
    machines: byId('machines'),
    research: /** @type {HTMLButtonElement} */ (byId('research')),
    researchLeft: byId('research-left'),
    requisitions: byId('requisitions'),
    log: byId('log'),
    saveStatus: byId('save-status'),
    languages: byId('languages'),
    settings: /** @type {HTMLDialogElement} */ (byId('settings')),
    settingsMain: byId('settings-main'),
    settingsConfirm: byId('settings-confirm'),
    resetCancel: byId('reset-cancel'),
  };

  el.taskQuote.textContent = tr(text.quote, { s: tr(text.task) });
  el.crate.innerHTML = `${duckSvg(plainStyle())}<span></span>`;
  const crateCount = /** @type {HTMLElement} */ (el.crate.querySelector('span'));
  buildPickers(el.pickers);
  el.languages.innerHTML = languages.map(lang => `
    <button type="button" class="language" data-action="language" data-id="${lang.id}" lang="${lang.id}"
      aria-pressed="${lang.id === language()}">${lang.name}</button>`).join('');
  const optionButtons = /** @type {HTMLButtonElement[]} */ ([...el.pickers.querySelectorAll('.option')]);

  // Keys of what each rebuilt section last showed; a section is rebuilt only when its key changes.
  // They start as null, which no key equals, so every section is built on the first update.
  /** @type {Record<'bench' | 'shelf' | 'supplies' | 'machines' | 'requisitions' | 'log', string | null>} */
  const shown = { bench: null, shelf: null, supplies: null, machines: null, requisitions: null, log: null };
  let benchEntrance = '';

  const listening = new AbortController();
  document.addEventListener('click', event => {
    const target = /** @type {HTMLElement | null} */ (
      event.target instanceof Element ? event.target.closest('[data-action]') : null);
    if (!target) return;
    // In developer mode Shift presses a greyed-out button anyway, and whatever it lacks goes on credit.
    const onCredit = devMode() && event.shiftKey;
    if (target.getAttribute('aria-disabled') === 'true' && !onCredit) return;
    act(target, onCredit);
    // A language choice replaces this view, and the new one has drawn itself already.
    if (!listening.signal.aborted) update(null);
  }, { signal: listening.signal });

  // The letters typed since the settings opened, as many as the passphrase has.
  let typed = '';
  document.addEventListener('keydown', event => {
    if (!el.settings.open || event.key.length !== 1) return;
    typed = (typed + event.key.toUpperCase()).slice(-DEV_PASSPHRASE.length);
    if (typed !== DEV_PASSPHRASE) return;
    findDevMode();
    showDevModeSwitch();
  }, { signal: listening.signal });

  /** @param {HTMLElement} target @param {boolean} onCredit  take what an action needs even where it is not there */
  function act(target, onCredit) {
    const { action, kind, option, id } = target.dataset;
    switch (action) {
      case 'pick': {
        if (pickStyle(state, /** @type {string} */ (kind), option || null)) benchEntrance = 'is-dressed';
        break;
      }
      case 'ship':
        if (shipDuck(state, onCredit)) benchEntrance = 'is-arriving';
        break;
      case 'price-down':
        stepPrice(state, -1);
        break;
      case 'price-up':
        stepPrice(state, 1);
        break;
      case 'buy-supply':
        buySupply(state, /** @type {string} */ (id), onCredit);
        break;
      case 'buy-machine':
        buyMachine(state, /** @type {string} */ (id), onCredit);
        break;
      case 'buy-item':
        buyItem(state, /** @type {string} */ (kind), /** @type {string} */ (option), onCredit);
        break;
      case 'craft-item':
        craftItem(state, /** @type {string} */ (kind), /** @type {string} */ (option), onCredit);
        break;
      case 'research':
        research(state, onCredit);
        break;
      case 'buy-requisition':
        buyRequisition(state, /** @type {string} */ (id), onCredit);
        break;
      case 'settings':
        openSettings();
        break;
      case 'settings-close':
        el.settings.close();
        break;
      case 'dev-mode':
        hooks.chooseDevMode(el.devMode.checked);
        showDevMode();
        break;
      case 'language':
        hooks.chooseLanguage(/** @type {string} */ (id));
        break;
      case 'reset-ask':
        showResetWarning(true);
        break;
      case 'reset-cancel':
        showResetWarning(false);
        break;
      case 'reset':
        hooks.reset();
        break;
      default:
        throw new Error(`No handler for data-action="${action}".`);
    }
  }

  function showDevMode() {
    el.devWarning.hidden = !devMode();
    el.devMode.checked = devMode();
  }

  /** Decided as the settings open and when the passphrase is typed, never by the switch itself, which would hide it under the click. */
  function showDevModeSwitch() {
    el.devModeSetting.hidden = !devModeSwitchShown();
  }

  /** Opens the settings at their start, never part-way into a reset. */
  function openSettings() {
    typed = '';
    showDevModeSwitch();
    showResetWarning(false);
    if (!el.settings.open) el.settings.showModal();
  }

  /** Swaps the settings for the warning that comes before a reset, or back. @param {boolean} shown */
  function showResetWarning(shown) {
    el.settingsMain.hidden = shown;
    el.settingsConfirm.hidden = !shown;
    if (shown) el.resetCancel.focus();
  }

  /** @param {TickReport | null} report  what the last step did, or null after a click */
  function update(report) {
    if (report && report.revenue > 0) floatMoney(el.floaters, report.revenue);

    setText(el.ducksMade, count(state.ducksMade));
    setText(el.styledMade, state.ducksMade > 0
      ? tr(text.styledShare, { n: state.styledMade, share: percent(state.styledMade / state.ducksMade) })
      : '');

    updateBench();
    updatePickers();
    updateShop();
    updateSupplies();
    updateResearch();
    updateRequisitions();
    updateLog();
  }

  function updateBench() {
    const key = JSON.stringify(state.bench);
    if (key !== shown.bench || benchEntrance) {
      shown.bench = key;
      el.benchStage.innerHTML = duckSvg(state.bench, { className: benchEntrance });
      benchEntrance = '';
    }
    const blocker = shipBlocker(state);
    setDisabled(el.ship, blocker !== null);
    if (!blocker) {
      setText(el.shipLabel, tr(text.shipDuck));
      setText(el.shipPrice, tr(text.sellsFor, { price: duckPrice(state, state.bench) }));
    } else if ('supply' in blocker) {
      setText(el.shipLabel, tr(blocker.supply.empty));
      setText(el.shipPrice, tr(text.buyMore));
    } else {
      const kind = styleKinds.find(k => k.options.includes(blocker.item));
      if (!kind) throw new Error(`"${blocker.item.id}" belongs to no style kind.`);
      setText(el.shipLabel, tr(text.outOfStock));
      setText(el.shipPrice, tr(text.restock, { item: stockedName(kind, blocker.item) }));
    }
    setText(el.benchNote, tr(text.vinylUse, { per: tuning.vinylPerDuck, left: state.supplies[VINYL] }));
  }

  function updatePickers() {
    for (const button of optionButtons) {
      const kind = kindById(/** @type {string} */ (button.dataset.kind));
      const option = button.dataset.option ? optionById(kind.id, button.dataset.option) : null;
      const selected = state.bench[kind.id] === (option?.id ?? null);
      button.hidden = !!option && !isKnown(state, option);
      button.classList.toggle('is-selected', selected);
      setAttr(button, 'aria-pressed', String(selected));
      setAttr(button, 'title', optionTitle(state, kind, option));
    }
    for (const kind of styleKinds) {
      const picker = /** @type {HTMLElement | null} */ (el.pickers.querySelector(`[data-picker="${kind.id}"]`));
      const value = el.pickers.querySelector(`[data-picker-value="${kind.id}"]`);
      if (!picker || !value) throw new Error(`Picker for "${kind.id}" was not built.`);
      picker.hidden = !hasChoice(state, kind);
      const id = state.bench[kind.id];
      const option = id ? optionById(kind.id, id) : null;
      setText(value, option
        ? `${tr(option.name)}${option.premium ? ` · +${money(option.premium)}` : ''}`
        : noneLabel(kind));
      updateStock(kind, option);
    }
  }

  /**
   * The storeroom line under a picker: how many of its chosen option are on hand, and buying
   * or crafting more; hidden while the choice is one nothing is taken from the storeroom for.
   * @param {import('../data/styles.js').StyleKind} kind
   * @param {import('../data/styles.js').StyleOption | null} option
   */
  function updateStock(kind, option) {
    const row = /** @type {HTMLElement | null} */ (el.pickers.querySelector(`[data-picker-stock="${kind.id}"]`));
    if (!row) throw new Error(`Storeroom line for "${kind.id}" was not built.`);
    row.hidden = !option || !isItem(option);
    if (!option || !isItem(option)) return;
    const [countLine, buy, craft] = /** @type {[HTMLElement, HTMLButtonElement, HTMLButtonElement]} */ ([...row.children]);
    setText(countLine, tr(text.inStoreroom, { n: inStoreroom(state, option) }));
    for (const button of [buy, craft]) setAttr(button, 'data-option', option.id);
    const price = itemBatchPrice(option);
    setText(buy, tr(text.buyItems, { n: tuning.itemBatch, price }));
    setDisabled(buy, state.funds < price);
    craft.hidden = !canCraft(state);
    const units = itemBatchUnits(option);
    setText(craft, tr(text.craftItems, { n: tuning.itemBatch, units }));
    setDisabled(craft, state.supplies[CRAFT] < units);
  }

  function updateShop() {
    setText(el.funds, money(state.funds));
    setText(el.demand, tr(text.perMinute, { n: Math.round(demand(state) * 60) }));
    setText(el.price, money(state.price));
    setDisabled(el.priceDown, steppedPrice(state, -1) === null);
    setDisabled(el.priceUp, steppedPrice(state, 1) === null);
    setText(el.fairPrice, money(stat(state, 'fairPrice')));
    setText(el.sold, count(state.ducksSold));

    const number = `<strong>${count(state.stockPlain)}</strong>`;
    const inStock = tr(text.plainInStock, { n: state.stockPlain, number });
    if (crateCount.innerHTML !== inStock) crateCount.innerHTML = inStock;

    // The shelf's ducks are rebuilt only when the shelf changes; their titles name the price.
    const first = state.stockStyled[0]?.number ?? 0;
    const shelfKey = `${first}/${state.stockStyled.length}/${state.price}`;
    if (shelfKey === shown.shelf) return;
    shown.shelf = shelfKey;

    const onShelf = state.stockStyled.slice(0, SHELF_SLOTS);
    const extra = state.stockStyled.length - onShelf.length;
    el.shelf.innerHTML = onShelf.length
      ? onShelf.map(duck => `<span class="shelf-duck">${duckSvg(duck.style, { title: shelfTitle(duck) })}</span>`).join('') +
        (extra > 0 ? `<span class="shelf-more">+${count(extra)}</span>` : '')
      : `<span class="shelf-empty">${tr(text.shelfEmpty)}</span>`;
  }

  /** @param {import('../game/state.js').ShelvedDuck} duck */
  function shelfTitle(duck) {
    const parts = optionsOf(duck.style).map(o => tr(o.name)).join(', ');
    return `${tr(text.duckNumber, { n: duck.number })}: ${parts} · ${money(duckPrice(state, duck.style))}`;
  }

  function updateSupplies() {
    const supplies = suppliesInUse(state);
    const supplyKey = supplies.map(s => s.id).join();
    if (supplyKey !== shown.supplies) {
      shown.supplies = supplyKey;
      el.supplies.innerHTML = supplies.map(s => `
        <div class="row" data-supply="${s.id}">
          <div class="row-main">
            <div class="row-title">${tr(s.name)} <span class="row-level" data-amount></span></div>
            <div class="row-text" data-note></div>
          </div>
          <button type="button" class="buy" data-action="buy-supply" data-id="${s.id}"></button>
        </div>`).join('');
    }
    for (const supply of supplies) {
      const row = el.supplies.querySelector(`[data-supply="${supply.id}"]`);
      if (!row) throw new Error(`Row for supply "${supply.id}" was not built.`);
      const idle = supply.id === VINYL && pressesIdle(state);
      const ordered = supply.id === VINYL && hasFlag(state, 'autoVinyl');
      row.classList.toggle('is-warning', idle);
      setText(/** @type {Element} */ (row.querySelector('[data-amount]')), tr(text.units, { n: state.supplies[supply.id] }));
      setText(/** @type {Element} */ (row.querySelector('[data-note]')),
        idle ? tr(text.pressesIdle) : ordered ? tr(text.standingOrder) : tr(supply.text));
      const price = batchPrice(state, supply);
      const button = /** @type {HTMLButtonElement} */ (row.querySelector('button'));
      setText(button, tr(text.buyBatch, { n: supply.batchSize, price }));
      setDisabled(button, state.funds < price);
    }

    const machines = visibleMachines(state);
    const key = machines.map(m => m.id).join();
    if (key !== shown.machines) {
      shown.machines = key;
      el.machines.innerHTML = machines.map(m => `
        <div class="row" data-machine="${m.id}">
          <div class="row-main">
            <div class="row-title">${tr(m.name)} <span class="row-level" data-level></span></div>
            <div class="row-text">${tr(m.text)}</div>
            <div class="row-effect" data-effect></div>
          </div>
          <button type="button" class="buy" data-action="buy-machine" data-id="${m.id}"></button>
        </div>`).join('');
    }
    for (const machine of machines) {
      const row = el.machines.querySelector(`[data-machine="${machine.id}"]`);
      if (!row) throw new Error(`Row for machine "${machine.id}" was not built.`);
      const owned = level(state, machine.id);
      const cost = machineCost(state, machine);
      setText(/** @type {Element} */ (row.querySelector('[data-level]')), owned ? `× ${count(owned)}` : '');
      setText(/** @type {Element} */ (row.querySelector('[data-effect]')), machineEffect(machine, owned));
      const button = /** @type {HTMLButtonElement} */ (row.querySelector('button'));
      setText(button, tr(text.buyFor, { price: cost }));
      setDisabled(button, state.funds < cost);
    }
  }

  /** @param {import('../data/machines.js').Machine} machine @param {number} owned */
  function machineEffect(machine, owned) {
    const parts = [];
    if (machine.outputStat) {
      const each = stat(state, machine.outputStat);
      parts.push(tr(text.outputEach, { rate: each }));
      if (owned) parts.push(tr(text.outputTotal, { rate: each * owned }));
    }
    if (machine.effect) parts.push(tr(text.perLevel, { effect: effectLine(machine.effect) }));
    return parts.join(' · ');
  }

  function updateResearch() {
    const unfound = unfoundPatterns(state);
    const next = unfound[0];
    setText(el.researchLeft, next ? tr(text.researchLeft, { n: unfound.length }) : tr(text.researchDone));
    el.research.hidden = !next;
    if (!next) return;
    setText(el.research, money(next.researchCost));
    setDisabled(el.research, state.funds < next.researchCost);
  }

  function updateRequisitions() {
    const open = openRequisitions(state);
    const key = open.map(r => r.id).join();
    if (key !== shown.requisitions) {
      shown.requisitions = key;
      el.requisitions.innerHTML = open.length
        ? open.map(r => `
          <li class="req" data-requisition="${r.id}">
            <div class="req-main">
              <div class="req-name">${tr(r.name)}</div>
              <div class="req-text">${tr(r.text)}</div>
              ${r.effects ? `<div class="req-effect">${r.effects.map(effectLine).join(' · ')}</div>` : ''}
            </div>
            <button type="button" class="buy" data-action="buy-requisition" data-id="${r.id}">${money(r.cost)}</button>
          </li>`).join('')
        : `<li class="req-empty">${tr(text.nothingToRequisition)}</li>`;
    }
    for (const req of open) {
      const button = el.requisitions.querySelector(`[data-requisition="${req.id}"] button`);
      if (!(button instanceof HTMLButtonElement)) throw new Error(`Row for requisition "${req.id}" was not built.`);
      setDisabled(button, state.funds < req.cost);
    }
  }

  function updateLog() {
    const newest = state.log[0];
    const key = newest ? `${state.log.length}/${newest.time}/${newest.id}` : '';
    if (key === shown.log) return;
    shown.log = key;
    el.log.replaceChildren(...state.log.map(entry => {
      const message = messages.find(m => m.id === entry.id);
      if (!message) throw new Error(`The log holds an unknown message "${entry.id}".`);
      const item = document.createElement('li');
      const time = document.createElement('time');
      time.textContent = clock(entry.time);
      const line = document.createElement('span');
      line.textContent = tr(message.text, entry.params);
      item.append(time, line);
      return item;
    }));
  }

  /** @param {string | null} problem  why saving failed, or null when it worked */
  function saved(problem) {
    el.saveStatus.classList.toggle('is-warning', problem !== null);
    if (problem !== null) {
      setText(el.saveStatus, tr(text.saveFailed, { problem }));
      return;
    }
    setText(el.saveStatus, tr(text.saved));
    el.saveStatus.classList.remove('is-flash');
    void el.saveStatus.offsetWidth; // restart the flash animation
    el.saveStatus.classList.add('is-flash');
  }

  /** Stops this view answering clicks, for when another takes over the page. */
  function close() {
    listening.abort();
  }

  showDevMode();
  update(null);
  return { update, saved, close, openSettings };
}

/** Text the page's markup names by key: `data-text` sets the content, `data-label` the accessible name. */
function fillStaticText() {
  for (const node of document.querySelectorAll('[data-text]')) {
    node.textContent = tr(textEntry(/** @type {HTMLElement} */ (node).dataset.text));
  }
  for (const node of document.querySelectorAll('[data-label]')) {
    node.setAttribute('aria-label', tr(textEntry(/** @type {HTMLElement} */ (node).dataset.label)));
  }
}

/** @param {string | undefined} key */
function textEntry(key) {
  const entry = key && Object.hasOwn(text, key) ? text[/** @type {keyof typeof text} */ (key)] : undefined;
  if (!entry) throw new Error(`The page asks for text "${key}", which data/text.js does not have.`);
  return entry;
}

/** @param {{ stat: string, mul: number }} effect */
function effectLine(effect) {
  return `${change(effect.mul)} ${tr(statLabel(effect.stat))}`;
}

/** @param {import('../data/styles.js').StyleKind} kind */
function noneLabel(kind) {
  if (!kind.noneLabel) throw new Error(`Style kind "${kind.id}" cannot be empty, so it has no label for none.`);
  return tr(kind.noneLabel);
}

/** @param {HTMLElement} container */
function buildPickers(container) {
  container.innerHTML = styleKinds.map(kind => `
    <div class="picker" data-picker="${kind.id}">
      <div class="picker-head">
        <span class="picker-label">${tr(kind.label)}</span>
        <span class="picker-value" data-picker-value="${kind.id}"></span>
      </div>
      <div class="picker-options" role="group" aria-label="${tr(kind.label)}">
        ${kind.optional ? optionButton(kind, null) : ''}
        ${kind.options.map(option => optionButton(kind, option)).join('')}
      </div>
      <div class="picker-stock" data-picker-stock="${kind.id}" hidden>
        <span class="picker-stock-count"></span>
        <button type="button" class="buy" data-action="buy-item" data-kind="${kind.id}"></button>
        <button type="button" class="buy" data-action="craft-item" data-kind="${kind.id}"></button>
      </div>
    </div>`).join('');
}

/**
 * @param {import('../data/styles.js').StyleKind} kind
 * @param {import('../data/styles.js').StyleOption} option
 */
function stockedName(kind, option) {
  return tr(kind.stocked, { name: tr(option.name) });
}

/**
 * @param {import('../data/styles.js').StyleKind} kind
 * @param {import('../data/styles.js').StyleOption | null} option  null for "none"
 */
function optionButton(kind, option) {
  const look = soloLook(kind, option);
  return `<button type="button" class="option${option ? '' : ' option-none'}" data-action="pick"
      data-kind="${kind.id}" data-option="${option?.id ?? ''}" aria-label="${option ? tr(option.name) : noneLabel(kind)}">
      ${duckSvg(look, { frame: kind.iconFrame })}
    </button>`;
}

/**
 * A plain duck wearing just this option, or with this kind taken off for null.
 * @param {import('../data/styles.js').StyleKind} kind
 * @param {import('../data/styles.js').StyleOption | null} option
 * @returns {import('../game/style.js').DuckStyle}
 */
function soloLook(kind, option) {
  return { ...plainStyle(), [kind.id]: option ? option.id : null };
}

/**
 * @param {GameState} state
 * @param {import('../data/styles.js').StyleKind} kind
 * @param {import('../data/styles.js').StyleOption | null} option
 */
function optionTitle(state, kind, option) {
  if (!option) return noneLabel(kind);
  const parts = [tr(option.name)];
  if (isItem(option)) parts.push(tr(text.inStoreroom, { n: inStoreroom(state, option) }));
  if (option.premium) parts.push(tr(text.optionAdds, { premium: option.premium }));
  return parts.join(' · ');
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/**
 * A rising "+$" beside the funds. It removes itself when its animation ends, so it is only
 * made where animations run.
 * @param {HTMLElement} container
 * @param {number} amount
 */
function floatMoney(container, amount) {
  if (reducedMotion.matches) return;
  const floater = document.createElement('span');
  floater.className = 'floater';
  floater.textContent = `+${money(amount)}`;
  floater.addEventListener('animationend', () => floater.remove());
  container.append(floater);
}

/** @param {string} id */
function byId(id) {
  const found = document.getElementById(id);
  if (!found) throw new Error(`The page has no element #${id}.`);
  return found;
}

/** @param {Element} node @param {string} value */
function setText(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

/** @param {Element} node @param {string} name @param {string} value */
function setAttr(node, name, value) {
  if (node.getAttribute(name) !== value) node.setAttribute(name, value);
}

/**
 * Greys a button out, or back in. It is marked rather than disabled, so that it still hears a
 * click: the click handler is where a greyed-out button is turned away, or in developer mode
 * pressed anyway.
 * @param {HTMLButtonElement} button @param {boolean} greyed
 */
function setDisabled(button, greyed) {
  setAttr(button, 'aria-disabled', String(greyed));
}
