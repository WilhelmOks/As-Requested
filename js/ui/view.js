// The page. Reads the state and the catalogs, calls actions on clicks, and redraws. It decides
// nothing about the game: every rule it shows comes from game/ or data/.

import { tuning } from '../data/tuning.js';
import { styleKinds } from '../data/styles.js';
import {
  buyMachine, buyRequisition, buyVinyl, pickStyle, shipDuck, stepPrice, unlockPattern,
} from '../game/actions.js';
import {
  demand, duckPrice, hasFlag, isUnlocked, level, machineCost, openRequisitions, pressesIdle,
  stat, statLabel, steppedPrice, vinylBatchPrice, visibleMachines,
} from '../game/derived.js';
import { kindById, optionById, optionsOf, plainStyle } from '../game/style.js';
import { change, clock, count, decimal, money } from '../format.js';
import { duckSvg } from './duck-art.js';

/** Styled ducks drawn on the shelf; the rest are counted beside them. */
const SHELF_SLOTS = 8;
/** How long the reset button waits for its confirming second click. */
const RESET_CONFIRM_MS = 3000;

/** @typedef {import('../game/state.js').GameState} GameState */
/** @typedef {import('../game/sim.js').TickReport} TickReport */

/**
 * @param {GameState} state
 * @param {{ reset: () => void }} hooks
 */
export function createView(state, hooks) {
  const el = {
    ducksMade: byId('ducks-made'),
    styledMade: byId('styled-made'),
    benchNumber: byId('bench-number'),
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
    vinylRow: byId('vinyl-row'),
    vinylAmount: byId('vinyl-amount'),
    vinylNote: byId('vinyl-note'),
    vinylBuy: /** @type {HTMLButtonElement} */ (byId('vinyl-buy')),
    machines: byId('machines'),
    requisitions: byId('requisitions'),
    log: byId('log'),
    saveStatus: byId('save-status'),
    reset: /** @type {HTMLButtonElement} */ (byId('reset')),
  };

  buildPickers(el.pickers);
  const optionButtons = /** @type {HTMLButtonElement[]} */ ([...el.pickers.querySelectorAll('.option')]);

  // Keys of what each rebuilt section last showed; a section is rebuilt only when its key changes.
  // They start as null, which no key equals, so every section is built on the first update.
  /** @type {Record<'bench' | 'shelf' | 'machines' | 'requisitions' | 'log', string | null>} */
  const shown = { bench: null, shelf: null, machines: null, requisitions: null, log: null };
  let benchEntrance = '';

  document.addEventListener('click', event => {
    const target = /** @type {HTMLElement | null} */ (
      event.target instanceof Element ? event.target.closest('[data-action]') : null);
    if (!target || (target instanceof HTMLButtonElement && target.disabled)) return;
    act(target);
    update(null);
  });

  /** @param {HTMLElement} target */
  function act(target) {
    const { action, kind, option, id } = target.dataset;
    switch (action) {
      case 'pick': {
        const kindId = /** @type {string} */ (kind);
        if (!option) { pickStyle(state, kindId, null); break; }
        if (isUnlocked(state, optionById(kindId, option))) pickStyle(state, kindId, option);
        else unlockPattern(state, kindId, option);
        benchEntrance = 'is-dressed';
        break;
      }
      case 'ship':
        if (shipDuck(state)) benchEntrance = 'is-arriving';
        break;
      case 'price-down':
        stepPrice(state, -1);
        break;
      case 'price-up':
        stepPrice(state, 1);
        break;
      case 'buy-vinyl':
        buyVinyl(state);
        break;
      case 'buy-machine':
        buyMachine(state, /** @type {string} */ (id));
        break;
      case 'buy-requisition':
        buyRequisition(state, /** @type {string} */ (id));
        break;
      case 'reset':
        confirmReset();
        break;
      default:
        throw new Error(`No handler for data-action="${action}".`);
    }
  }

  function confirmReset() {
    if (el.reset.classList.contains('is-armed')) {
      hooks.reset();
      return;
    }
    el.reset.classList.add('is-armed');
    el.reset.textContent = 'Click again to erase all progress';
    window.setTimeout(() => {
      el.reset.classList.remove('is-armed');
      el.reset.textContent = 'Reset test';
    }, RESET_CONFIRM_MS);
  }

  /** @param {TickReport | null} report  what the last step did, or null after a click */
  function update(report) {
    if (report && report.revenue > 0) floatMoney(el.floaters, report.revenue);

    setText(el.ducksMade, count(state.ducksMade));
    setText(el.styledMade, state.ducksMade > 0
      ? `${count(state.styledMade)} styled by hand (${Math.round(100 * state.styledMade / state.ducksMade)}%)`
      : '');

    updateBench();
    updatePickers();
    updateShop();
    updateSupplies();
    updateRequisitions();
    updateLog();
  }

  function updateBench() {
    setText(el.benchNumber, `Duck #${count(state.ducksMade + 1)}`);
    const key = JSON.stringify(state.bench);
    if (key !== shown.bench || benchEntrance) {
      shown.bench = key;
      el.benchStage.innerHTML = duckSvg(state.bench, { className: benchEntrance });
      benchEntrance = '';
    }
    const hasVinyl = state.vinyl >= tuning.vinylPerDuck;
    el.ship.disabled = !hasVinyl;
    setText(el.shipLabel, hasVinyl ? 'Ship duck' : 'Out of vinyl');
    setText(el.shipPrice, hasVinyl ? `sells for ${money(duckPrice(state, state.bench))}` : 'buy more under Supplies');
    setText(el.benchNote, `Each duck uses ${count(tuning.vinylPerDuck)} vinyl · ${count(state.vinyl)} left`);
  }

  function updatePickers() {
    for (const button of optionButtons) {
      const kind = kindById(/** @type {string} */ (button.dataset.kind));
      const option = button.dataset.option ? optionById(kind.id, button.dataset.option) : null;
      const unlocked = !option || isUnlocked(state, option);
      const selected = state.bench[kind.id] === (option?.id ?? null);
      button.classList.toggle('is-selected', selected);
      button.classList.toggle('is-locked', !unlocked);
      button.disabled = !unlocked && state.funds < /** @type {typeof option & {}} */ (option).unlockCost;
      setAttr(button, 'aria-pressed', String(selected));
      setAttr(button, 'title', optionTitle(kind, option, unlocked));
    }
    for (const kind of styleKinds) {
      const id = state.bench[kind.id];
      const value = el.pickers.querySelector(`[data-picker-value="${kind.id}"]`);
      if (!value) throw new Error(`Picker for "${kind.id}" was not built.`);
      const option = id ? optionById(kind.id, id) : null;
      setText(value, option ? `${option.name}${option.premium ? ` · +${money(option.premium)}` : ''}` : kind.noneLabel);
    }
  }

  function updateShop() {
    setText(el.funds, money(state.funds));
    setText(el.demand, `${count(Math.round(demand(state) * 60))} / min`);
    setText(el.price, money(state.price));
    el.priceDown.disabled = steppedPrice(state, -1) === null;
    el.priceUp.disabled = steppedPrice(state, 1) === null;
    setText(el.fairPrice, money(stat(state, 'fairPrice')));
    setText(el.sold, count(state.ducksSold));

    const first = state.stockStyled[0]?.number ?? 0;
    const shelfKey = `${first}/${state.stockStyled.length}/${state.stockPlain}`;
    if (shelfKey === shown.shelf) return;
    shown.shelf = shelfKey;

    const onShelf = state.stockStyled.slice(0, SHELF_SLOTS);
    const extra = state.stockStyled.length - onShelf.length;
    el.shelf.innerHTML = onShelf.length
      ? onShelf.map(duck => `<span class="shelf-duck">${duckSvg(duck.style, { title: shelfTitle(duck) })}</span>`).join('') +
        (extra > 0 ? `<span class="shelf-more">+${count(extra)}</span>` : '')
      : '<span class="shelf-empty">No styled ducks waiting</span>';
    el.crate.innerHTML = `${duckSvg(plainStyle())}
      <span><strong>${count(state.stockPlain)}</strong> plain ${state.stockPlain === 1 ? 'duck' : 'ducks'} in stock</span>`;
  }

  /** @param {import('../game/state.js').ShelvedDuck} duck */
  function shelfTitle(duck) {
    const parts = optionsOf(duck.style).map(o => o.name).join(', ');
    return `Duck #${count(duck.number)}: ${parts} · ${money(duckPrice(state, duck.style))}`;
  }

  function updateSupplies() {
    setText(el.vinylAmount, `${count(state.vinyl)} units`);
    const price = vinylBatchPrice(state);
    setText(el.vinylBuy, `Buy ${count(tuning.vinylBatchSize)} · ${money(price)}`);
    el.vinylBuy.disabled = state.funds < price;
    const idle = pressesIdle(state);
    el.vinylRow.classList.toggle('is-warning', idle);
    setText(el.vinylNote, idle
      ? 'Presses idle: no vinyl to mould.'
      : hasFlag(state, 'autoVinyl') ? 'Standing order: reordered automatically when the presses run short.'
        : 'Raw material for every duck.');

    const machines = visibleMachines(state);
    const key = machines.map(m => m.id).join();
    if (key !== shown.machines) {
      shown.machines = key;
      el.machines.innerHTML = machines.map(m => `
        <div class="row" data-machine="${m.id}">
          <div class="row-main">
            <div class="row-title">${m.name} <span class="row-level" data-level></span></div>
            <div class="row-text">${m.text}</div>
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
      setText(button, `Buy · ${money(cost)}`);
      button.disabled = state.funds < cost;
    }
  }

  /** @param {import('../data/machines.js').Machine} machine @param {number} owned */
  function machineEffect(machine, owned) {
    const parts = [];
    if (machine.outputStat) {
      const each = stat(state, machine.outputStat);
      parts.push(`${decimal(each)} ducks/s each${owned ? ` · ${decimal(each * owned)} ducks/s in all` : ''}`);
    }
    if (machine.effect) parts.push(`${change(machine.effect.mul)} ${statLabel(machine.effect.stat)} per level`);
    return parts.join(' · ');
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
              <div class="req-name">${r.name}</div>
              <div class="req-text">${r.text}</div>
              ${r.effects ? `<div class="req-effect">${r.effects.map(e => `${change(e.mul)} ${statLabel(e.stat)}`).join(' · ')}</div>` : ''}
            </div>
            <button type="button" class="buy" data-action="buy-requisition" data-id="${r.id}">${money(r.cost)}</button>
          </li>`).join('')
        : '<li class="req-empty">Nothing to requisition yet. Keep producing.</li>';
    }
    for (const req of open) {
      const button = el.requisitions.querySelector(`[data-requisition="${req.id}"] button`);
      if (!(button instanceof HTMLButtonElement)) throw new Error(`Row for requisition "${req.id}" was not built.`);
      button.disabled = state.funds < req.cost;
    }
  }

  function updateLog() {
    const newest = state.log[0];
    const key = newest ? `${state.log.length}/${newest.time}/${newest.text}` : '';
    if (key === shown.log) return;
    shown.log = key;
    el.log.replaceChildren(...state.log.map(entry => {
      const item = document.createElement('li');
      const time = document.createElement('time');
      time.textContent = clock(entry.time);
      const text = document.createElement('span');
      text.textContent = entry.text;
      item.append(time, text);
      return item;
    }));
  }

  /** @param {string | null} problem  why saving failed, or null when it worked */
  function saved(problem) {
    el.saveStatus.classList.toggle('is-warning', problem !== null);
    if (problem !== null) {
      setText(el.saveStatus, `Progress could not be saved: ${problem}`);
      return;
    }
    setText(el.saveStatus, 'Progress saved in this browser.');
    el.saveStatus.classList.remove('is-flash');
    void el.saveStatus.offsetWidth; // restart the flash animation
    el.saveStatus.classList.add('is-flash');
  }

  update(null);
  return { update, saved };
}

/** @param {HTMLElement} container */
function buildPickers(container) {
  container.innerHTML = styleKinds.map(kind => `
    <div class="picker">
      <div class="picker-head">
        <span class="picker-label">${kind.label}</span>
        <span class="picker-value" data-picker-value="${kind.id}"></span>
      </div>
      <div class="picker-options" role="group" aria-label="${kind.label}">
        ${kind.optional ? optionButton(kind, null) : ''}
        ${kind.options.map(option => optionButton(kind, option)).join('')}
      </div>
    </div>`).join('');
}

/**
 * @param {import('../data/styles.js').StyleKind} kind
 * @param {import('../data/styles.js').StyleOption | null} option  null for "none"
 */
function optionButton(kind, option) {
  const look = { ...plainStyle(), [kind.id]: option ? option.id : null };
  const lock = option && option.unlockCost > 0 ? `<span class="option-lock">${money(option.unlockCost)}</span>` : '';
  return `<button type="button" class="option${option ? '' : ' option-none'}" data-action="pick"
      data-kind="${kind.id}" data-option="${option?.id ?? ''}" aria-label="${option?.name ?? kind.noneLabel}">
      ${duckSvg(look, { viewBox: kind.iconView })}${lock}
    </button>`;
}

/**
 * @param {import('../data/styles.js').StyleKind} kind
 * @param {import('../data/styles.js').StyleOption | null} option
 * @param {boolean} unlocked
 */
function optionTitle(kind, option, unlocked) {
  if (!option) return kind.noneLabel;
  if (!unlocked) return `${option.name}: buy the pattern for ${money(option.unlockCost)}`;
  return option.premium ? `${option.name} · adds ${money(option.premium)}` : option.name;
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

/** @param {Element} node @param {string} text */
function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

/** @param {Element} node @param {string} name @param {string} value */
function setAttr(node, name, value) {
  if (node.getAttribute(name) !== value) node.setAttribute(name, value);
}
