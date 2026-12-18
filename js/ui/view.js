// The page. Reads the state and the catalogs, calls actions on clicks, and redraws. It decides
// nothing about the game: every rule it shows comes from game/ or data/, and every word from
// the data's own text, through tr().

import { styleKinds } from '../data/styles.js';
import { messages } from '../data/messages.js';
import { VINYL } from '../data/supplies.js';
import { stagesBought } from '../data/requisitions.js';
import { text } from '../data/text.js';
import { tuning } from '../data/tuning.js';
import { build, release } from '../data/version.js';
import { machines, OFF } from '../data/machines.js';
import {
  buyMachine, buyMaterial, buyRequisition, buySupply, craftItem, makeMaterial, pickStyle, research, sellMachine, shipDuck,
  chooseMachineMode, stepPrice, switchMaking, switchReorder,
} from '../game/actions.js';
import {
  batchPrice, boughtRequisitions, canCraftNow, canMake, canMakeByHand, demand, duckNeeds, duckPrice, effectAt, hasChoice, hasFlag, hasMakingSwitch, inStoreroom, isKnown, isRunning, level,
  machineMode, openModes,
  machineCost, machinesMake, materialBatchPrice, materialSwitch, materialById, materialsInUse, needOnHand, onHand, openRequisitions,
  handBatch, hasPresses, nextStage, pressesIdle, reorders, requisitionCost, requisitionEffects, resaleValue, shipBlocker, shopStock, stageAt, stat,
  statLabel, steppedPrice, supplyById, suppliesInUse, unfoundPatterns, visibleMachines,
} from '../game/derived.js';
import { isItem, kindById, kindOf, optionById, optionsOf, plainStyle } from '../game/style.js';
import { waitingCards } from '../game/cards.js';
import { change, clock, count, fullCount, list, money, percent, priceTag, rateSign, signedRate, wholeMoney } from '../format.js';
import { tr } from '../lang.js';
import { DEV_PASSPHRASE, devMode, devModeSwitchShown, findDevMode } from '../dev.js';
import { duckSvg } from './duck-art.js';
import { cardTitles, pageMarkup } from './page.js';
import { flowRows, netOf } from './flows.js';
import { cadenceMeter } from './cadence.js';
import { chooseOneOpen, foldOrOpen } from './folding.js';
import { toastChoiceFrom, toastChoices } from './toasts.js';
import { takeBooked } from '../game/ledger.js';
import { followCards } from './card-bar.js';
import { fitToWidth } from './fit.js';
import { spreadBoard } from './spread.js';
import { stretchMeter } from './stretch.js';
import { iconSvg } from './icon.js';
import { install, installWay } from './install.js';
import { languageButtons } from './language-picker.js';
import { newVersionUp, reloadFresh } from './new-version.js';
import { feedbackForm } from './feedback.js';
import { errorKind } from '../data/feedback.js';
import { REPORT_ERROR } from './error-line.js';

/** @typedef {import('../game/state.js').GameState} GameState */
/** @typedef {import('../game/sim.js').TickReport} TickReport */
/** @typedef {import('./folding.js').Folding} Folding */

/**
 * The column a phone shows, by its id, kept while the page is built again for another language;
 * null for the one the page starts on.
 */
let currentTab = /** @type {string | null} */ (null);

/**
 * Where each tab was scrolled to when it was left, so coming back finds it there again; kept, like
 * the open tab, while the page is built again for another language.
 * @type {Record<string, number>}
 */
const tabScroll = {};

/**
 * What the player has had in sight of what the tabs offer (see offersIn): all there was when the
 * page was first drawn, and since then what was in the open tab, or on a wide screen, where every
 * column is in sight, in any. A tab offering something not yet seen is marked new. Null until the
 * page is first drawn; kept, like the open tab, while it is built again.
 * @type {Set<string> | null}
 */
let seenOffers = null;

/**
 * The money each account has moved, by the account's kind and id, timed by when it was paid; an
 * account is here from the first money it moves on. Kept while the page is built again for another
 * language.
 * @type {Map<string, { account: import('./flows.js').Account, meter: ReturnType<typeof cadenceMeter> }>}
 */
const flows = new Map();

/**
 * How fully each machine has worked lately, and what it last ran short of, kept while the page is
 * built again for another language.
 * @type {Map<string, { meter: ReturnType<typeof stretchMeter>, short: import('../game/sim.js').Shortage | null }>}
 */
const workloads = new Map();

/** The title of each card a material can be offered in. @type {Record<import('../data/materials.js').Material['card'], import('../lang.js').Localized>} */

/** What each thing a machine can run short of reads as in its status. @type {Record<import('../game/sim.js').Shortage, import('../lang.js').Localized>} */
const shortageText = {
  vinyl: text.waitsVinyl, supplies: text.waitsSupplies, chosen: text.waitsChosen, materials: text.waitsMaterials, ducks: text.waitsDucks, items: text.waitsItems,
};

/** The buttons that open an explanation in a bubble, which a tap anywhere else closes. */
const hintActions = ['reorder-hint', 'making-hint', 'status-hint'];

/**
 * Builds the page for the state, in the current language. Choosing another language closes this
 * view and builds a new one, so everything drawn here follows the choice.
 * @param {GameState} state
 * @param {{ reset: () => void, chooseLanguage: (id: string) => void, chooseDevMode: (on: boolean) => void,
 *   chooseFolding: (folding: Folding) => void, chooseToasts: (id: string) => void,
 *   chooseOffline: (on: boolean) => void, stopCatchingUp: () => void }} hooks
 * @param {Folding} folding  which cards start folded, kept by the caller across views
 * @param {import('./toasts.js').ToastChoice} toastChoice  which log lines come up as toasts, kept
 *   by the caller too
 * @param {boolean} runsOffline  whether the factory runs on while the game is closed, kept by the
 *   caller too
 */
export function createView(state, hooks, folding, toastChoice, runsOffline) {
  document.body.innerHTML = pageMarkup;
  fillStaticText();

  const el = {
    taskQuote: byId('task-quote'),
    versionLabel: byId('version-label'),
    devMode: /** @type {HTMLInputElement} */ (byId('dev-mode')),
    devModeSetting: byId('dev-mode-setting'),
    installSetting: byId('install-setting'),
    installButton: byId('install-button'),
    installShare: byId('install-share'),
    oneOpen: /** @type {HTMLInputElement} */ (byId('one-open')),
    offline: /** @type {HTMLInputElement} */ (byId('offline')),
    ducksMade: byId('ducks-made'),
    moneyBar: byId('money-bar'),
    tabs: byId('tabs'),
    benchStage: byId('bench-stage'),
    pickers: byId('pickers'),
    ship: /** @type {HTMLButtonElement} */ (byId('ship')),
    shipLabel: byId('ship-label'),
    shipPrice: byId('ship-price'),
    benchNote: byId('bench-note'),
    funds: byId('funds'),
    rate: byId('rate'),
    barFunds: byId('bar-funds'),
    barRate: byId('bar-rate'),
    demand: byId('demand'),
    price: byId('price'),
    priceDown: /** @type {HTMLButtonElement} */ (byId('price-down')),
    priceUp: /** @type {HTMLButtonElement} */ (byId('price-up')),
    fairPrice: byId('fair-price'),
    sold: byId('sold'),
    shelf: byId('shelf'),
    shelfEmpty: byId('shelf-empty'),
    shelfLook: byId('shelf-look'),
    supplies: byId('supplies'),
    machinesCard: byId('machines-card'),
    machines: byId('machines'),
    researchMachines: byId('research-machines'),
    requisitionMachines: byId('requisition-machines'),
    researchReqs: byId('research-reqs'),
    paintsCard: byId('paints-card'),
    paints: byId('paints'),
    materialsCard: byId('materials-card'),
    materials: byId('materials'),
    research: /** @type {HTMLButtonElement} */ (byId('research')),
    researchBox: byId('research-box'),
    researchLeft: byId('research-left'),
    requisitions: byId('requisitions'),
    log: byId('log'),
    toasts: byId('toasts'),
    flows: byId('flows'),
    toastChoices: byId('toast-choices'),
    saveStatus: byId('save-status'),
    saveProblem: byId('save-problem'),
    newVersion: byId('new-version'),
    languages: byId('languages'),
    settings: /** @type {HTMLDialogElement} */ (byId('settings')),
    settingsMain: byId('settings-main'),
    settingsConfirm: byId('settings-confirm'),
    resetCancel: byId('reset-cancel'),
    done: /** @type {HTMLDialogElement} */ (byId('done')),
    doneTitle: byId('done-title'),
    doneList: byId('done-list'),
    report: /** @type {HTMLDialogElement} */ (byId('report')),
    reportDucks: byId('report-ducks'),
    reportTime: byId('report-time'),
    catchUp: /** @type {HTMLDialogElement} */ (byId('catch-up')),
    catchUpBar: /** @type {HTMLProgressElement} */ (byId('catch-up-bar')),
    catchUpLeft: byId('catch-up-left'),
  };

  el.taskQuote.textContent = tr(text.quote, { s: tr(text.task) });
  buildPickers(el.pickers);
  el.languages.innerHTML = languageButtons();
  const optionButtons = /** @type {HTMLButtonElement[]} */ ([...el.pickers.querySelectorAll('.option')]);
  const cards = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('[data-card]')]).map(card => {
    const button = card.querySelector('.fold');
    if (!button) throw new Error(`Card "${card.dataset.card}" has no heading to fold it by.`);
    return { name: /** @type {string} */ (card.dataset.card), card, button };
  });
  const cardNames = cards.map(c => c.name);

  // Keys of what each rebuilt section last showed; a section is rebuilt only when its key changes.
  // They start as null, which no key equals, so every section is built on the first update.
  /** @type {Record<'bench' | 'shelf' | 'supplies' | 'machines' | 'requisitions' | 'log', string | null>} */
  /**
   * How each card a machine can be offered in draws one.
   * @typedef {object} MachineCard
   * @property {HTMLElement} container
   * @property {HTMLElement} hides  hidden while the card offers no machine
   * @property {(machine: import('../data/machines.js').Machine) => string} markup
   *   one row, with [data-level], [data-effect], [data-foot] and the buy and sell buttons
   * @property {(cost: number) => string} label  the buy button's text, for a machine with a price
   */
  /** @type {Record<import('../data/machines.js').Machine['card'], MachineCard>} */
  /**
   * A card's view of what has been done in it: the button that opens it, what it is called, and
   * what it lists.
   * @typedef {object} DoneView
   * @property {HTMLElement} button
   * @property {import('../lang.js').Localized} title
   * @property {() => DoneEntry[]} entries
   */
  /**
   * @typedef {{ name: string, text: string, effect: string, list?: string[] }} DoneEntry  its name is
   *   markup, with an icon where the thing has one; `list` is listed under its text, in order
   */
  /** @type {Record<string, DoneView>} */
  const doneViews = {
    research: { button: byId('research-done'), title: text.researchedSoFar, entries: researched },
    requisitions: { button: byId('requisitions-done'), title: text.requisitionedSoFar, entries: () => doneIn('requisitions') },
  };

  /**
   * Where each card a material can be offered in lists it, and what is hidden while it lists none.
   * @type {Record<import('../data/materials.js').Material['card'], { container: HTMLElement, hides: HTMLElement }>}
   */
  const materialCards = {
    paints: { container: el.paints, hides: el.paintsCard },
    materials: { container: el.materials, hides: el.materialsCard },
  };

  const machineCards = {
    machines: {
      container: el.machines,
      hides: el.machinesCard,
      markup: m => `
        <div class="row" data-machine="${m.id}">
          <div class="row-main">
            <div class="row-title">${iconSvg(m.icon)}${tr(m.name)} <span class="row-level" data-level></span></div>
            <div class="row-text" data-about></div>
            <div class="row-effect" data-effect></div>
          </div>
          <div class="row-actions">
            <button type="button" class="buy" data-action="buy-machine" data-id="${m.id}"></button>
            <button type="button" class="buy sell" data-action="sell-machine" data-id="${m.id}"></button>
          </div>
          ${footMarkup(m)}
        </div>`,
      label: cost => tr(text.buyFor, { price: cost }),
    },
    // Beside research or the upgrades a machine looks like their boxes, and shows a bare price as they do.
    research: { container: el.researchMachines, hides: el.researchMachines, markup: boxMarkup, label: priceTag },
    requisitions: { container: el.requisitionMachines, hides: el.requisitionMachines, markup: boxMarkup, label: priceTag },
  };

  const shown = {
    bench: null, shelf: null, supplies: null, machines: /** @type {Record<string, string>} */ ({}),
    materials: /** @type {Record<string, string>} */ ({}),
    requisitions: /** @type {Record<string, string>} */ ({}), log: null, flows: null,
  };
  let benchEntrance = '';
  /** The catalog place of the look tapped on the shelf, whose line shows under it; null for none. */
  let shelfChoice = /** @type {number | null} */ (null);
  /** The explanation open in a bubble, as the action and id of the button that opened it; null for none. */
  let hintFor = /** @type {string | null} */ (null);
  /** Seconds of play since the figures of money per second were drawn; none have been yet. */
  let sinceRates = Infinity;
  /** The newest line of the log already offered as a toast; lines older than this view are not news to it. */
  let lastToasted = state.log[0] ?? null;

  const listening = new AbortController();
  const feedback = feedbackForm(state, listening.signal);
  // Reporting the error in the error line opens the form as a bug, the error written in already.
  window.addEventListener(REPORT_ERROR, event => {
    const error = /** @type {CustomEvent<string>} */ (event).detail;
    feedback.open({ kind: errorKind, text: tr(text.feedbackFromError, { error }) });
  }, { signal: listening.signal });
  document.addEventListener('click', event => {
    const target = /** @type {HTMLElement | null} */ (
      event.target instanceof Element ? event.target.closest('[data-action]') : null);
    // An open explanation behaves as a tooltip does: a tap anywhere but on a button that opens one
    // closes it.
    const closesHint = hintFor !== null && !hintActions.includes(target?.dataset.action ?? '');
    if (closesHint) hintFor = null;
    // A picker acts on the choice made in it, below, not on the tap that opens it.
    if (!target || target instanceof HTMLSelectElement) {
      if (closesHint) update(null);
      return;
    }
    // In developer mode Shift presses any button, greyed out or not, and what it does is free.
    const free = devMode() && event.shiftKey;
    if (target.getAttribute('aria-disabled') === 'true' && !free) return;
    act(target, free);
    // A language choice replaces this view, and the new one has drawn itself already.
    if (!listening.signal.aborted) update(null);
  }, { signal: listening.signal });
  document.addEventListener('change', event => {
    if (!(event.target instanceof HTMLSelectElement) || !event.target.dataset.action) return;
    act(event.target, false);
    update(null);
  }, { signal: listening.signal });

  // Catching up closes once it is done, or when its button stops it; Escape does neither.
  el.catchUp.addEventListener('cancel', event => event.preventDefault(), { signal: listening.signal });

  // The letters typed since the settings opened, as many as the passphrase has.
  let typed = '';
  document.addEventListener('keydown', event => {
    if (!el.settings.open || event.key.length !== 1) return;
    typed = (typed + event.key.toUpperCase()).slice(-DEV_PASSPHRASE.length);
    if (typed !== DEV_PASSPHRASE) return;
    findDevMode();
    showDevModeSwitch();
  }, { signal: listening.signal });

  /** @param {HTMLElement} target @param {boolean} free  costs nothing and uses nothing up */
  function act(target, free) {
    const { action, kind, option, id } = target.dataset;
    switch (action) {
      case 'pick': {
        if (pickStyle(state, /** @type {string} */ (kind), option || null)) benchEntrance = 'is-dressed';
        break;
      }
      case 'ship':
        if (shipDuck(state, free)) benchEntrance = 'is-arriving';
        break;
      case 'reorder-hint':
      case 'making-hint':
      case 'status-hint': {
        const key = `${action}:${id}`;
        hintFor = hintFor === key ? null : key;
        break;
      }
      case 'shelf-look': {
        const place = Number(id);
        shelfChoice = shelfChoice === place ? null : place;
        break;
      }
      case 'price-down':
        stepPrice(state, -1);
        break;
      case 'price-up':
        stepPrice(state, 1);
        break;
      case 'buy-supply':
        buySupply(state, /** @type {string} */ (id), free);
        break;
      case 'buy-machine':
        buyMachine(state, /** @type {string} */ (id), free);
        break;
      case 'sell-machine':
        sellMachine(state, /** @type {string} */ (id));
        break;
      case 'machine-mode':
        chooseMachineMode(state, /** @type {string} */ (id), /** @type {HTMLSelectElement} */ (target).value);
        break;
      case 'switch-reorder':
        switchReorder(state, /** @type {string} */ (id), /** @type {HTMLInputElement} */ (target).checked);
        break;
      case 'switch-making':
        switchMaking(state, /** @type {string} */ (id), /** @type {HTMLInputElement} */ (target).checked);
        break;
      case 'buy-material':
        buyMaterial(state, /** @type {string} */ (id), free);
        break;
      case 'make-material':
        makeMaterial(state, /** @type {string} */ (id), free);
        break;
      case 'craft-item':
        craftItem(state, /** @type {string} */ (kind), /** @type {string} */ (option), free);
        break;
      case 'research':
        research(state, free);
        break;
      case 'buy-requisition':
        buyRequisition(state, /** @type {string} */ (id), free);
        break;
      case 'settings':
        openSettings();
        break;
      case 'feedback':
        el.settings.close();
        feedback.open();
        break;
      case 'feedback-close':
        feedback.close();
        break;
      case 'settings-close':
        el.settings.close();
        break;
      case 'reload':
        reloadFresh();
        break;
      case 'install':
        install();
        showInstall();
        break;
      case 'tab':
        chooseTab(/** @type {string} */ (id));
        break;
      case 'jump':
        if (folding.folded.includes(/** @type {string} */ (id))) refold(foldOrOpen(folding, /** @type {string} */ (id), cardNames));
        cardBar.jump(/** @type {string} */ (id));
        break;
      case 'toast':
        target.remove();
        break;
      case 'toasts':
        toastChoice = toastChoiceFrom(/** @type {HTMLInputElement} */ (target).value);
        hooks.chooseToasts(toastChoice.id);
        drawToastChoices();
        break;
      case 'done':
        openDone(/** @type {string} */ (id));
        break;
      case 'report-close':
        el.report.close();
        break;
      case 'done-close':
        el.done.close();
        break;
      case 'dev-mode':
        hooks.chooseDevMode(el.devMode.checked);
        showDevMode();
        break;
      case 'fold':
        refold(foldOrOpen(folding, /** @type {string} */ (id), cardNames));
        break;
      case 'one-open':
        refold(chooseOneOpen(folding, el.oneOpen.checked, cardNames, cards.filter(c => !c.card.hidden).map(c => c.name)));
        break;
      case 'offline':
        hooks.chooseOffline(el.offline.checked);
        break;
      case 'catch-up-stop':
        hooks.stopCatchingUp();
        el.catchUp.close();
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
    const version = tr(text.versionLabel, { release, build });
    setText(el.versionLabel, devMode() ? `${version} · ${tr(text.devMark)}` : version);
    el.devMode.checked = devMode();
  }

  /** @param {Folding} next */
  function refold(next) {
    folding = next;
    hooks.chooseFolding(next);
    drawFolding();
  }

  function drawToastChoices() {
    for (const input of el.toastChoices.querySelectorAll('input')) input.checked = input.value === toastChoice.id;
  }

  function drawFolding() {
    for (const { name, card, button } of cards) {
      const folded = folding.folded.includes(name);
      card.classList.toggle('is-folded', folded);
      button.setAttribute('aria-expanded', String(!folded));
    }
    el.oneOpen.checked = folding.oneOpen;
  }

  /** Opens the report the evaluation team gives once nothing is left to unlock. */
  function openReport() {
    setText(el.reportDucks, fullCount(state.ducksMade));
    setText(el.reportTime, clock(state.time));
    if (!el.report.open) el.report.showModal();
  }

  /** How much game time was owed when the catching up in sight began; what its bar counts towards. */
  let catchUpFrom = 0;

  /**
   * Shows how much time the game is still catching up on while that takes longer than one tick,
   * and closes again once it has caught up.
   * @param {number} behind  game seconds still to run
   */
  function catchingUp(behind) {
    if (behind === 0) {
      if (el.catchUp.open) el.catchUp.close();
      return;
    }
    if (!el.catchUp.open) {
      catchUpFrom = behind;
      el.catchUp.showModal();
    }
    el.catchUpBar.max = catchUpFrom;
    el.catchUpBar.value = catchUpFrom - behind;
    setText(el.catchUpLeft, tr(text.catchUpLeft, { left: clock(behind) }));
  }

  /** Opens the view of what has been done in a card. @param {string} card */
  function openDone(card) {
    const view = doneViews[card];
    if (!view) throw new Error(`Card "${card}" has no view of what has been done in it.`);
    setText(el.doneTitle, tr(view.title));
    el.doneList.innerHTML = view.entries().map(entry => `
      <li class="req">
        <div class="req-main">
          <div class="req-name">${entry.name}</div>
          ${entry.text ? `<div class="req-text">${entry.text}</div>` : ''}
          ${entry.list?.length ? `<ol class="done-steps">${entry.list.map(line => `<li>${line}</li>`).join('')}</ol>` : ''}
          ${entry.effect ? `<div class="req-effect">${entry.effect}</div>` : ''}
        </div>
      </li>`).join('');
    el.done.showModal();
  }

  /** What research has done: the patterns it found, kind by kind, then what was bought in its card. @returns {DoneEntry[]} */
  function researched() {
    const found = styleKinds.flatMap(kind => {
      const options = kind.options.filter(option => state.patterns.includes(option.id));
      return options.length ? [{ name: tr(kind.label), text: list(options.map(option => tr(option.name))), effect: '' }] : [];
    });
    return [...found, ...doneIn('research')];
  }

  /** The machines owned and the requisitions bought that a card offers. @param {string} card @returns {DoneEntry[]} */
  function doneIn(card) {
    const owned = visibleMachines(state).filter(m => m.card === card && level(state, m.id) > 0).map(m => {
      const owned = level(state, m.id);
      const effect = machineEffect(m, owned, 'done');
      // One with stages lists every stage it has reached in place of a count and what it does.
      if (m.stages) return { name: `${iconSvg(m.icon)}${tr(m.name)}`, text: '', list: stagesReached(m, owned), effect };
      return { name: `${iconSvg(m.icon)}${tr(m.name)} ${count(owned)}`, text: machineAbout(m, owned), effect };
    });
    const bought = boughtRequisitions(state).filter(r => r.card === card).map(r => {
      const name = `${iconSvg(r.icon)}${tr(r.name)}`;
      const effect = requisitionEffects(state, r).map(effectLine).join(' · ');
      // One with stages lists every stage it has bought in place of what it does.
      if (r.stages) return { name, text: '', list: r.stages.slice(0, stagesBought(state, r)).map(stage => tr(stage.name)), effect };
      return { name, text: requisitionAbout(state, r), effect };
    });
    return [...owned, ...bought];
  }

  /** Decided as the settings open and when the passphrase is typed, never by the switch itself, which would hide it under the click. */
  function showDevModeSwitch() {
    el.devModeSetting.hidden = !devModeSwitchShown();
  }

  /** Offers the game as an app where this browser can install it, in the way it can. */
  function showInstall() {
    const way = installWay();
    el.installSetting.hidden = way === null;
    el.installButton.hidden = way !== 'prompt';
    el.installShare.hidden = way !== 'share';
  }

  /** Opens the settings at their start, never part-way into a reset. */
  function openSettings() {
    typed = '';
    showDevModeSwitch();
    showInstall();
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
    if (report) {
      recordFlows();
      recordWorkloads(report);
    }

    setText(el.ducksMade, fullCount(state.ducksMade));
    updateRates(report);
    el.newVersion.hidden = !newVersionUp();

    updateBench();
    updatePickers();
    updateShop();
    updateSupplies();
    updateMachines();
    updateMaterials();
    updateResearch();
    updateRequisitions();
    for (const view of Object.values(doneViews)) view.button.hidden = view.entries().length === 0;
    updateLog();
    toastNewLines();
    if (report?.logged.includes('phase-complete')) openReport();
    updateTabs();
  }

  /** Shows the cards whose time has come, and the tabs that have a card to show, marking those with something new. */
  function updateTabs() {
    for (const { name, card } of cards) if (waitingCards.includes(name)) card.hidden = !state.cardsShown.includes(name);
    // There is no money to show before the first sale, any more than a till.
    el.moneyBar.hidden = !state.cardsShown.includes('till');
    for (const tab of tabs) {
      const column = byId(/** @type {string} */ (tab.dataset.id));
      tab.hidden = [...column.children].every(card => /** @type {HTMLElement} */ (card).hidden);
    }
    markNewTabs();
  }

  /**
   * What a column offers, each by a name that stays the same while it is offered: its cards in
   * sight, and what can be bought, made or researched in them.
   * @param {HTMLElement} column
   */
  function offersIn(column) {
    return /** @type {HTMLElement[]} */ ([...column.querySelectorAll('[data-card], .buy:not(.sell)')])
      .filter(node => !node.closest('[hidden]'))
      .map(node => (node.dataset.card ? `card:${node.dataset.card}` : `${node.dataset.action}:${node.dataset.id ?? ''}`));
  }

  /** Takes what is in sight as seen, and marks each tab that offers something not yet seen. */
  function markNewTabs() {
    const offers = tabs.map(tab => offersIn(byId(/** @type {string} */ (tab.dataset.id))));
    const seen = (seenOffers ??= new Set(offers.flat()));
    const everyInSight = getComputedStyle(el.tabs).display === 'none';
    tabs.forEach((tab, i) => {
      if (everyInSight || tab.dataset.id === openTab()) for (const offer of offers[i]) seen.add(offer);
      tab.classList.toggle('is-new', !tab.hidden && offers[i].some(offer => !seen.has(offer)));
    });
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
      if (!blocker.supply.empty) throw new Error(`Supply "${blocker.supply.id}" stops a duck but has no text for running out.`);
      setText(el.shipLabel, tr(blocker.supply.empty));
      setText(el.shipPrice, tr(text.buyMore));
    } else if ('material' in blocker) {
      setText(el.shipLabel, tr(text.outOfStock));
      setText(el.shipPrice, tr(text.restockMaterial, { item: tr(blocker.material.name), card: tr(text[cardTitles[blocker.material.card]]) }));
    } else {
      setText(el.shipLabel, tr(text.outOfStock));
      setText(el.shipPrice, tr(text.restock, { item: stockedName(blocker.item) }));
    }
    setText(el.benchNote, tr(text.benchNeeds, { list: list(duckNeeds(state.bench).map(need => tr(text.amountHave, {
      n: need.n, name: needName(need), have: needOnHand(state, need),
    }))) }));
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
   * The storeroom line under a picker: how many of its chosen option are on hand, what crafting
   * more takes and how much of that there is; hidden while the choice is one nothing is taken
   * from the storeroom for.
   * @param {import('../data/styles.js').StyleKind} kind
   * @param {import('../data/styles.js').StyleOption | null} option
   */
  function updateStock(kind, option) {
    const row = /** @type {HTMLElement | null} */ (el.pickers.querySelector(`[data-picker-stock="${kind.id}"]`));
    if (!row) throw new Error(`Storeroom line for "${kind.id}" was not built.`);
    row.hidden = !option?.recipe;
    if (!option?.recipe) return;
    const recipe = option.recipe;
    const [countLine, needs, craft] = /** @type {[HTMLElement, HTMLElement, HTMLButtonElement]} */ ([...row.children]);
    setText(countLine, tr(text.inStoreroom, { n: inStoreroom(state, option) }));
    setText(needs, tr(text.fromRecipe, { list: list(Object.entries(recipe.uses).map(([id, n]) => {
      const material = materialById(id);
      return tr(text.amountHave, { n, name: tr(material.name), have: onHand(state, material) });
    })) }));
    setAttr(craft, 'data-option', option.id);
    setText(craft, tr(text.craftGo, { n: recipe.makes }));
    setDisabled(craft, !canCraftNow(state, recipe));
  }

  /** Counts the money booked since the last step, purchases clicked in between included, as paid when the step ended. */
  function recordFlows() {
    for (const { kind, id, amount } of takeBooked(state)) {
      const key = `${kind}:${id}`;
      let flow = flows.get(key);
      if (!flow) flows.set(key, flow = { account: { kind, id }, meter: cadenceMeter(tuning.flowIntervals) });
      flow.meter.record(state.time, amount);
    }
  }

  /** @param {{ account: import('./flows.js').Account, rate: number }[]} current */
  function updateFlows(current) {
    const rows = flowRows(current);
    const html = rows.map(row => `
      <div class="flow flow-${row.level} flow-depth-${row.depth}"><span>${row.label}</span>${flowAmount(row.rate)}</div>`).join('');
    if (html === shown.flows) return;
    shown.flows = html;
    el.flows.innerHTML = html;
  }

  /**
   * Draws the figures of money per second, on the first update and then once a stretch of play
   * has passed since the last time, however often the rest is drawn.
   * @param {TickReport | null} report
   */
  function updateRates(report) {
    if (report) sinceRates += report.seconds;
    if (sinceRates < tuning.rateShownSeconds) return;
    sinceRates = 0;
    const current = [...flows.values()].map(flow => ({ account: flow.account, rate: flow.meter.rate(state.time) }));
    const net = netOf(current);
    const amount = signedRate(net);
    const falling = rateSign(net) < 0;
    setText(el.rate, tr(text.netRate, { amount }));
    setText(el.barRate, tr(text.netRateShort, { amount }));
    el.rate.classList.toggle('is-falling', falling);
    el.barRate.classList.toggle('is-falling', falling);
    updateFlows(current);
  }

  function updateShop() {
    // The till's card, and on a phone the bar at the top of the screen in its place.
    // The funds round down, so that they never read as more than is held and a price they show
    // cannot be out of reach.
    const funds = wholeMoney(Math.floor(state.funds));
    setText(el.funds, funds);
    setText(el.barFunds, funds);
    setText(el.demand, tr(text.perMinute, { n: Math.round(demand(state) * 60) }));
    setText(el.price, money(state.price));
    setDisabled(el.priceDown, steppedPrice(state, -1) === null);
    setDisabled(el.priceUp, steppedPrice(state, 1) === null);
    setText(el.fairPrice, tr(text.fairPriceIs, { price: money(stat(state, 'fairPrice')) }));
    setText(el.sold, count(state.ducksSold));
    updateShelf();
  }

  /**
   * One duck for each look in stock, with how many wear it. The look tapped last says under the
   * shelf what it wears and what it sells for, until it is tapped again or sold out.
   */
  function updateShelf() {
    const stock = shopStock(state);
    const chosen = stock.find(look => look.place === shelfChoice);
    if (!chosen) shelfChoice = null;
    const key = `${stock.map(look => `${look.place}×${look.n}`).join()}/${state.price}/${shelfChoice}`;
    if (key === shown.shelf) return;
    shown.shelf = key;

    changeShelf(() => {
      // A duck already on the shelf keeps its place and is not drawn again: only a look that
      // arrives pops in, between the ones around it, and one that sells out fades away at nought.
      const places = new Set(stock.map(look => String(look.place)));
      const slots = /** @type {HTMLElement[]} */ ([...el.shelf.querySelectorAll(':scope > .shelf-slot')]);
      for (const slot of slots) {
        if (places.has(/** @type {string} */ (slot.dataset.id)) || slot.classList.contains('is-leaving')) continue;
        setText(/** @type {Element} */ (slot.querySelector('.shelf-count')), count(0));
        setAttr(slot, 'aria-pressed', 'false');
        slot.classList.remove('is-selected');
        // Where the row puts it, moved along by the slide it may be part way through. Only the
        // sideways shift counts: a duck still popping in is scaled, and its scaled box would set
        // it lower than it stands, out past the bottom of the row.
        const slide = new DOMMatrixReadOnly(getComputedStyle(slot).transform).m41;
        const left = slot.offsetLeft + slide;
        const top = slot.offsetTop;
        const { offsetWidth: width, offsetHeight: height } = slot;
        slot.classList.add('is-leaving');
        // Where it cannot fade — motion turned down, or the shelf out of sight — it goes at once.
        if (slot.getAnimations().length === 0) {
          slot.remove();
          continue;
        }
        // It fades where it stands: lifted out of the row, with a gap its size keeping its place, so
        // nothing that arrives or leaves around it meanwhile moves it.
        const gap = document.createElement('span');
        gap.className = 'shelf-gap';
        gap.dataset.id = slot.dataset.id;
        gap.style.width = `${width}px`;
        gap.style.height = `${height}px`;
        slot.before(gap);
        slot.style.left = `${left}px`;
        slot.style.top = `${top}px`;
      }
      for (const look of stock) {
        let slot = slots.find(slot => slot.dataset.id === String(look.place) && slot.isConnected);
        if (!slot) {
          slot = document.createElement('button');
          slot.type = 'button';
          slot.className = 'shelf-slot';
          slot.dataset.action = 'shelf-look';
          slot.dataset.id = String(look.place);
          slot.innerHTML = `<span class="shelf-count"></span>${duckSvg(look.style)}`;
          const after = [...el.shelf.children].find(other => Number(/** @type {HTMLElement} */ (other).dataset.id) > look.place);
          el.shelf.insertBefore(slot, after ?? null);
        }
        // A look back in stock while it was fading stays, in the place its gap kept.
        if (slot.classList.contains('is-leaving')) {
          gapOf(slot).remove();
          slot.classList.remove('is-leaving');
          slot.style.left = slot.style.top = '';
        }
        const picked = look === chosen;
        setText(/** @type {Element} */ (slot.querySelector('.shelf-count')), count(look.n));
        setAttr(slot, 'title', lookLine(look.style));
        setAttr(slot, 'aria-pressed', String(picked));
        slot.classList.toggle('is-selected', picked);
      }
    });
    showShelfOrEmpty();
    el.shelfLook.hidden = !chosen;
    if (chosen) setText(el.shelfLook, lookLine(chosen.style));
  }

  /** The shelf while any duck stands on it, fading ones too; the line saying it is empty after. */
  function showShelfOrEmpty() {
    el.shelf.hidden = el.shelf.children.length === 0;
    el.shelfEmpty.hidden = !el.shelf.hidden;
  }

  /** The gap keeping a fading duck's place in the row. @param {HTMLElement} slot */
  function gapOf(slot) {
    const gap = el.shelf.querySelector(`:scope > .shelf-gap[data-id="${slot.dataset.id}"]`);
    if (!gap) throw new Error(`The fading look ${slot.dataset.id} has no gap keeping its place on the shelf.`);
    return gap;
  }

  el.shelf.addEventListener('animationend', event => {
    const slot = /** @type {HTMLElement} */ (event.target);
    if (!slot.classList.contains('is-leaving')) return;
    changeShelf(() => {
      gapOf(slot).remove();
      slot.remove();
    });
    showShelfOrEmpty();
  }, { signal: listening.signal });

  /**
   * Makes a change to the shelf, and slides every duck it moves from where it stood to where it
   * stands now rather than letting it jump. A duck arriving pops in instead, and one fading stays
   * put anyway.
   * @param {() => void} change
   */
  function changeShelf(change) {
    const slots = () => /** @type {HTMLElement[]} */ ([...el.shelf.querySelectorAll(':scope > .shelf-slot')]);
    // Where each stood as seen, part way through a slide or not.
    const before = new Map(slots().map(slot => [slot, slot.getBoundingClientRect().left]));
    change();
    const standing = slots().filter(slot => !slot.classList.contains('is-leaving'));
    for (const slot of standing) {
      slot.style.transition = 'none';
      slot.style.transform = 'none';
    }
    const after = standing.map(slot => slot.getBoundingClientRect().left);
    standing.forEach((slot, i) => {
      const from = before.get(slot);
      if (from !== undefined) slot.style.transform = `translateX(${from - after[i]}px)`;
    });
    void el.shelf.offsetWidth; // start each from where it stood
    for (const slot of standing) slot.style.transition = slot.style.transform = '';
  }

  /** What a look wears and what it sells for. @param {import('../game/style.js').DuckStyle} style */
  function lookLine(style) {
    return `${optionsOf(style).map(o => tr(o.name)).join(', ')} · ${money(duckPrice(state, style))}`;
  }

  function updateSupplies() {
    const supplies = suppliesInUse(state);
    const supplyKey = supplies.map(s => s.id).join();
    if (supplyKey !== shown.supplies) {
      shown.supplies = supplyKey;
      el.supplies.innerHTML = supplies.map(s => `
        <div class="row" data-supply="${s.id}">
          <div class="row-main">
            <div class="row-title">${iconSvg(s.icon)}${tr(s.name)} <span class="row-level" data-amount></span></div>
          </div>
          <button type="button" class="buy" data-action="buy-supply" data-id="${s.id}"></button>
          <div class="row-foot" data-foot hidden>
            <span class="switch" data-reorder hidden>
              <label class="toggle" title="${tr(text.reorderHint)}">
                <input type="checkbox" data-action="switch-reorder" data-id="${s.id}"> <span>${tr(text.reorderSwitch)}</span>
              </label>
              <button type="button" class="hint-button" data-action="reorder-hint" data-id="${s.id}"
                aria-label="${tr(text.reorderAsk)}" aria-expanded="false">?</button>
            </span>
            <span class="row-note" data-note></span>
            <span class="hint-bubble" role="tooltip" data-hint hidden>${tr(text.reorderHint)}</span>
          </div>
        </div>`).join('');
    }
    for (const supply of supplies) {
      const row = el.supplies.querySelector(`[data-supply="${supply.id}"]`);
      if (!row) throw new Error(`Row for supply "${supply.id}" was not built.`);
      const vinyl = supply.id === VINYL;
      const idle = vinyl && pressesIdle(state);
      const ordered = hasFlag(state, supply.orderFlag);
      row.classList.toggle('is-warning', idle);
      setText(/** @type {Element} */ (row.querySelector('[data-amount]')), count(state.supplies[supply.id]));
      // The foot is there while its note can show, so the warning coming and going never moves the
      // page: for vinyl while there are presses to stand idle. A bought standing order adds its switch.
      const foot = /** @type {HTMLElement} */ (row.querySelector('[data-foot]'));
      foot.hidden = !(ordered || (vinyl && hasPresses(state)));
      const toggle = /** @type {HTMLElement} */ (foot.querySelector('[data-reorder]'));
      toggle.hidden = !ordered;
      /** @type {HTMLInputElement} */ (toggle.querySelector('input')).checked = reorders(state, supply);
      // The tooltip a touch screen never shows, opened by a tap on the ? instead.
      const explained = ordered && hintFor === `reorder-hint:${supply.id}`;
      /** @type {HTMLElement} */ (foot.querySelector('[data-hint]')).hidden = !explained;
      /** @type {HTMLElement} */ (toggle.querySelector('[data-action="reorder-hint"]')).setAttribute('aria-expanded', String(explained));
      setText(/** @type {Element} */ (foot.querySelector('[data-note]')), idle ? tr(text.pressesIdle) : '');
      const price = batchPrice(state, supply);
      const button = /** @type {HTMLButtonElement} */ (row.querySelector('button'));
      setText(button, tr(text.buyBatch, { n: supply.batchSize, price }));
      setDisabled(button, state.funds < price);
    }
  }

  function updateMachines() {
    const revealed = visibleMachines(state);
    const stray = revealed.find(m => !Object.hasOwn(machineCards, m.card));
    if (stray) throw new Error(`Machine "${stray.id}" is offered in card "${stray.card}", which the page does not have.`);
    for (const [card, look] of Object.entries(machineCards)) {
      look.hides.hidden = !drawMachines(card, look, revealed.filter(m => m.card === card));
    }
  }

  /**
   * Draws the machines offered in one card into its container, and says whether there are any.
   * @param {string} card @param {MachineCard} look @param {import('../data/machines.js').Machine[]} offered
   */
  function drawMachines(card, { container, markup, label }, offered) {
    const key = offered.map(m => m.id).join();
    if (key !== shown.machines[card]) {
      shown.machines[card] = key;
      container.innerHTML = offered.map(markup).join('');
    }
    for (const machine of offered) {
      const row = container.querySelector(`[data-machine="${machine.id}"]`);
      if (!row) throw new Error(`Row for machine "${machine.id}" was not built.`);
      const owned = level(state, machine.id);
      // One with stages tells its level by the stage it reaches next, in place of what it does.
      setText(/** @type {Element} */ (row.querySelector('[data-level]')), owned && !machine.stages ? count(owned) : '');
      setText(/** @type {Element} */ (row.querySelector('[data-about]')), machineAbout(machine, owned));
      setText(/** @type {Element} */ (row.querySelector('[data-effect]')), machineEffect(machine, owned));

      const buy = /** @type {HTMLButtonElement} */ (row.querySelector('[data-action="buy-machine"]'));
      const price = machineCost(state, machine);
      setText(buy, label(price));
      setDisabled(buy, state.funds < price);

      const sell = /** @type {HTMLButtonElement} */ (row.querySelector('[data-action="sell-machine"]'));
      sell.hidden = !machine.output || owned === 0;
      if (!sell.hidden) setText(sell, tr(text.sellFor, { price: resaleValue(state, machine) }));

      // The foot stays while the machine is owned, whatever its status says, so the status
      // coming and going never moves the page.
      const foot = /** @type {HTMLElement} */ (row.querySelector('[data-foot]'));
      foot.hidden = !machine.output || owned === 0;
      // One without a job has neither modes nor a status.
      if (!machine.output) continue;
      const running = isRunning(state, machine);
      drawModes(foot, machine, running);
      drawStatus(foot, machine, running);
    }
    return offered.length > 0;
  }

  /**
   * A machine's picker: Off, then each way it can work now, showing the one it is set to.
   * @param {HTMLElement} foot @param {import('../data/machines.js').Machine} machine @param {boolean} running
   */
  function drawModes(foot, machine, running) {
    const picker = /** @type {HTMLSelectElement} */ (foot.querySelector('[data-action="machine-mode"]'));
    const choices = [OFF, ...openModes(state, machine)];
    const offered = choices.map(choice => choice.id).join(' ');
    if (picker.dataset.offered !== offered) {
      picker.dataset.offered = offered;
      picker.innerHTML = choices.map(choice => `<option value="${choice.id}">${tr(choice.name)}</option>`).join('');
    }
    const chosen = running ? machineMode(state, machine).id : OFF.id;
    if (picker.value !== chosen) picker.value = chosen;
  }

  /**
   * A running machine's status dot: how fully it has worked lately, and what held it back. Its
   * words show as a tooltip, or on a touch screen in a bubble a tap on the dot opens.
   * @param {HTMLElement} foot @param {import('../data/machines.js').Machine} machine @param {boolean} running
   */
  function drawStatus(foot, machine, running) {
    const dot = /** @type {HTMLElement} */ (foot.querySelector('[data-status]'));
    const bubble = /** @type {HTMLElement} */ (foot.querySelector('[data-status-bubble]'));
    const work = workloads.get(machine.id);
    const share = running && work ? work.meter.ratio() : null;
    dot.hidden = share === null;
    const explained = share !== null && hintFor === `status-hint:${machine.id}`;
    bubble.hidden = !explained;
    dot.setAttribute('aria-expanded', String(explained));
    if (share === null || !work) return;
    const level = share === 1 ? 'is-full' : share === 0 ? 'is-idle' : 'is-short';
    for (const name of ['is-full', 'is-short', 'is-idle']) dot.classList.toggle(name, name === level);
    // A machine that missed a run never reads as working fully, nor one that did a run as idle.
    const shown = share === 0 || share === 1 ? share : Math.min(0.99, Math.max(0.01, Math.floor(share * 100) / 100));
    const parts = [tr(text.workload, { share: percent(shown) })];
    if (share < 1) {
      if (!work.short) throw new Error(`Machine "${machine.id}" fell short with nothing reported missing.`);
      parts.push(tr(shortageText[work.short]));
    }
    const line = parts.join(' · ');
    setAttr(dot, 'title', line);
    setAttr(dot, 'aria-label', line);
    setText(bubble, line);
  }

  /**
   * @param {import('../data/machines.js').Machine} machine @param {number} owned
   * @param {'offer' | 'done'} [where]  on its tile, what each level does; in the list of what has
   *   been done, how often that applied and what it comes to in all
   */
  function machineEffect(machine, owned, where = 'offer') {
    const parts = [];
    if (machine.output) {
      // A machine that makes or crafts counts its runs, each of which may yield several; the others
      // count the ducks they work on.
      const runs = machine.output.job === 'make' || machine.output.job === 'craft';
      const unit = tr(runs ? text.runsPerSecond : text.ducksPerSecond);
      const each = stat(state, machine.output.stat);
      if (!owned) parts.push(tr(text.rateEach, { each, unit }));
      else if (!isRunning(state, machine)) parts.push(tr(text.rateOff, { each, unit }));
      else parts.push(tr(text.rateTotal, { total: each * owned, each, unit }));
    }
    if (machine.effect && where === 'offer') parts.push(tr(text.perLevel, { effect: effectLine(machine.effect) }));
    if (machine.effect && where === 'done') {
      const total = effectLine({ ...machine.effect, mul: effectAt(machine, owned) });
      parts.push(tr(text.appliedSoFar, { effect: effectLine(machine.effect), n: owned, total }));
    }
    return parts.join(' · ');
  }

  function updateMaterials() {
    const inUse = materialsInUse(state);
    const stray = inUse.find(m => !Object.hasOwn(materialCards, m.card));
    if (stray) throw new Error(`Material "${stray.id}" is offered in card "${stray.card}", which the page does not have.`);
    for (const [card, { container, hides }] of Object.entries(materialCards)) {
      const offered = inUse.filter(m => m.card === card);
      hides.hidden = offered.length === 0;
      drawMaterials(card, container, offered);
    }
  }

  /**
   * Draws the materials in use that one card offers into its list.
   * @param {string} card @param {HTMLElement} container @param {import('../data/materials.js').Material[]} offered
   */
  function drawMaterials(card, container, offered) {
    const key = offered.map(m => m.id).join();
    if (key !== shown.materials[card]) {
      shown.materials[card] = key;
      container.innerHTML = offered.map(m => `
        <div class="row" data-material="${m.id}">
          <div class="row-main">
            <div class="row-title">${iconSvg(m.icon)}${tr(m.name)} <span class="row-level" data-amount></span></div>
            <div class="row-text" data-recipe>
              ${tr(text.madeFrom)}
              <ul class="recipe-list">${Object.keys(m.made.uses).map(id => `<li data-supply="${id}"></li>`).join('')}</ul>
            </div>
          </div>
          <div class="row-actions">
            <button type="button" class="buy" data-action="buy-material" data-id="${m.id}"></button>
            <button type="button" class="buy" data-action="make-material" data-id="${m.id}"></button>
          </div>
          ${makingSwitchMarkup(m)}
        </div>`).join('');
    }
    for (const material of offered) {
      const row = container.querySelector(`[data-material="${material.id}"]`);
      if (!row) throw new Error(`Row for material "${material.id}" was not built.`);
      setText(/** @type {Element} */ (row.querySelector('[data-amount]')), count(onHand(state, material)));
      const [buy, make] = /** @type {HTMLButtonElement[]} */ ([...row.querySelectorAll('button')]);
      setText(buy, tr(text.buyBatch, { n: material.batchSize, price: materialBatchPrice(material) }));
      setDisabled(buy, state.funds < materialBatchPrice(material));
      // The recipe is a list of its own rather than part of the button: a list of any length grows
      // there, where in a button it would push the card wider.
      const recipe = /** @type {HTMLElement} */ (row.querySelector('[data-recipe]'));
      make.hidden = recipe.hidden = !canMake(state, material);
      const batch = handBatch(material);
      for (const [id, n] of Object.entries(batch.uses)) {
        const line = recipe.querySelector(`[data-supply="${id}"]`);
        if (!line) throw new Error(`Recipe line for "${id}" in "${material.id}" was not built.`);
        setText(line, tr(text.amountHave, { n, name: tr(supplyById(id).name), have: state.supplies[id] ?? 0 }));
      }
      setText(make, tr(text.makeGo, { n: batch.makes }));
      setDisabled(make, !canMakeByHand(state, material));
      if (!materialSwitch(material)) continue;
      const foot = row.querySelector('[data-foot]');
      if (!(foot instanceof HTMLElement)) throw new Error(`The switch for material "${material.id}" was not built.`);
      foot.hidden = !hasMakingSwitch(state, material);
      /** @type {HTMLInputElement} */ (foot.querySelector('input')).checked = machinesMake(state, material);
      // The tooltip a touch screen never shows, opened by a tap on the ? instead.
      const explained = !foot.hidden && hintFor === `making-hint:${material.id}`;
      /** @type {HTMLElement} */ (foot.querySelector('[data-hint]')).hidden = !explained;
      /** @type {HTMLElement} */ (foot.querySelector('[data-action="making-hint"]')).setAttribute('aria-expanded', String(explained));
    }
  }

  /**
   * The foot of a material's row with the switch for whether its machine makes it, and the
   * explanation that comes with it; nothing for a material whose machine has no such switch.
   * @param {import('../data/materials.js').Material} material
   */
  function makingSwitchMarkup(material) {
    const found = materialSwitch(material);
    if (!found) return '';
    const hint = tr(found.hint);
    return `
          <div class="row-foot" data-foot hidden>
            <span class="switch">
              <label class="toggle" title="${hint}">
                <input type="checkbox" data-action="switch-making" data-id="${material.id}"> <span>${tr(text.makingSwitch)}</span>
              </label>
              <button type="button" class="hint-button" data-action="making-hint" data-id="${material.id}"
                aria-label="${tr(text.makingAsk)}" aria-expanded="false">?</button>
            </span>
            <span class="hint-bubble" role="tooltip" data-hint hidden>${hint}</span>
          </div>`;
  }

  function updateResearch() {
    const unfound = unfoundPatterns(state);
    const next = unfound[0];
    // With every pattern found there is nothing left to research, and the box goes.
    el.researchBox.hidden = !next;
    if (!next) return;
    setText(el.researchLeft, tr(text.researchLeft, { n: unfound.length }));
    setText(el.research, priceTag(next.researchCost));
    setDisabled(el.research, state.funds < next.researchCost);
  }

  function updateRequisitions() {
    const open = openRequisitions(state);
    const stray = open.find(r => r.card !== 'requisitions' && r.card !== 'research');
    if (stray) throw new Error(`Requisition "${stray.id}" is offered in card "${stray.card}", which the page does not have.`);
    // The card says it has nothing to offer only while no machine is offered in it either.
    const machinesHere = visibleMachines(state).some(m => m.card === 'requisitions');
    drawRequisitions('requisitions', el.requisitions, open.filter(r => r.card === 'requisitions'),
      machinesHere ? null : tr(text.nothingToRequisition));
    el.researchReqs.hidden = !drawRequisitions('research', el.researchReqs, open.filter(r => r.card === 'research'), null);
  }

  /**
   * Draws the open requisitions offered in one card into its list, and says whether there are any.
   * @param {string} card @param {HTMLElement} container
   * @param {import('../data/requisitions.js').Requisition[]} offered
   * @param {string | null} empty  what the list says while it has none; null leaves it empty
   */
  function drawRequisitions(card, container, offered, empty) {
    // A stage bought redraws the row, for the next stage it offers.
    const key = offered.map(r => `${r.id}:${stagesBought(state, r)}`).join();
    if (key !== shown.requisitions[card]) {
      shown.requisitions[card] = key;
      container.innerHTML = offered.length || empty === null
        ? offered.map(r => {
          const effects = r.stages ? nextStage(state, r)?.effects : r.effects;
          return `
          <li class="req" data-requisition="${r.id}">
            <div class="req-main">
              <div class="req-name">${iconSvg(r.icon)}${tr(r.name)}</div>
              <div class="req-text">${requisitionAbout(state, r)}</div>
              ${effects ? `<div class="req-effect">${effects.map(effectLine).join(' · ')}</div>` : ''}
            </div>
            <button type="button" class="buy" data-action="buy-requisition" data-id="${r.id}">${priceTag(requisitionCost(state, r))}</button>
          </li>`;
        }).join('')
        : `<li class="req-empty">${empty}</li>`;
    }
    for (const req of offered) {
      const button = container.querySelector(`[data-requisition="${req.id}"] button`);
      if (!(button instanceof HTMLButtonElement)) throw new Error(`Row for requisition "${req.id}" was not built.`);
      setDisabled(button, state.funds < requisitionCost(state, req));
    }
    return offered.length > 0;
  }

  function updateLog() {
    const newest = state.log[0];
    const key = newest ? `${state.log.length}/${newest.time}/${newest.id}` : '';
    if (key === shown.log) return;
    shown.log = key;
    el.log.replaceChildren(...state.log.map(entry => {
      const item = document.createElement('li');
      const time = document.createElement('time');
      time.textContent = clock(entry.time);
      const line = document.createElement('span');
      line.textContent = tr(messageOf(entry).text, entry.params);
      item.append(time, line);
      return item;
    }));
  }

  /** Offers each line written since the last look as a toast, oldest first. */
  function toastNewLines() {
    const written = [];
    for (const entry of state.log) {
      if (entry === lastToasted) break;
      written.push(entry);
    }
    lastToasted = state.log[0] ?? null;
    for (const entry of written.reverse()) toast(entry);
  }

  /**
   * Shows a line the log wrote as a toast as well, where the player's choice has it, until it
   * fades or is tapped away.
   * @param {import('../game/state.js').LogEntry} entry
   */
  function toast(entry) {
    const message = messageOf(entry);
    if (!toastChoice.shows(message)) return;
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'toast';
    item.dataset.action = 'toast';
    item.textContent = tr(message.text, entry.params);
    item.style.setProperty('--life', `${tuning.toastSeconds}s`);
    el.toasts.append(item);
    window.setTimeout(() => item.remove(), tuning.toastSeconds * 1000);
  }

  /** @param {string | null} problem  why saving failed, or null when it worked */
  function saved(problem) {
    // Saving says how it went in the settings; only when it fails does the page say so too.
    el.saveStatus.classList.toggle('is-warning', problem !== null);
    el.saveProblem.hidden = problem === null;
    if (problem !== null) {
      setText(el.saveStatus, tr(text.saveFailed, { problem }));
      setText(el.saveProblem, tr(text.saveFailed, { problem }));
      return;
    }
    setText(el.saveStatus, tr(text.saved));
    el.saveStatus.classList.remove('is-flash');
    void el.saveStatus.offsetWidth; // restart the flash animation
    el.saveStatus.classList.add('is-flash');
  }

  const columns = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('#board > .column')]);
  const tabs = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('.tab')]);

  /** Shows one column where the tabs are in use, a phone's width; elsewhere every column shows anyway. @param {string} id */
  function chooseTab(id) {
    if (!columns.some(column => column.id === id)) throw new Error(`No column "${id}" for a tab to show.`);
    tabScroll[openTab()] = window.scrollY;
    currentTab = id;
    drawTabs();
    markNewTabs();
    // The new tab's bar of cards and the room below its last card come first, so the place it
    // was left at can be scrolled back to.
    cardBar.refresh();
    window.scrollTo(0, tabScroll[id] ?? 0);
  }

  // The page marks the column a phone starts on.
  const startTab = columns.find(column => 'start' in column.dataset);
  if (!startTab) throw new Error('No column is marked data-start for a phone to open first.');

  /** The column a phone shows: the one it starts on, until a tab is chosen. */
  function openTab() {
    return currentTab ?? /** @type {HTMLElement} */ (startTab).id;
  }

  function drawTabs() {
    const shown = openTab();
    for (const column of columns) column.classList.toggle('is-current', column.id === shown);
    for (const tab of tabs) tab.setAttribute('aria-current', String(tab.dataset.id === shown));
  }

  /** Stops this view answering clicks, for when another takes over the page. */
  function close() {
    listening.abort();
  }

  el.toastChoices.innerHTML = toastChoices.map(choice => `
    <label class="toggle">
      <input type="radio" name="toasts" value="${choice.id}" data-action="toasts">
      <span>${tr(choice.label)}</span>
    </label>`).join('');

  showDevMode();
  drawFolding();
  drawToastChoices();
  el.offline.checked = runsOffline;
  drawTabs();
  update(null);
  spreadBoard(byId('board'), listening.signal);
  fitToWidth(el.ducksMade, listening.signal);
  const cardBar = followCards({ bar: byId('card-bar'), board: byId('board'), topBar: byId('money-bar'), signal: listening.signal });
  return { update, saved, close, openSettings, toast, catchingUp };
}

/** Money moved per second with its sign, as markup; a dash where it shows as none. @param {number} amount */
function flowAmount(amount) {
  const sign = rateSign(amount);
  if (sign === 0) return '<span class="flow-amount">—</span>';
  return `<span class="flow-amount ${sign > 0 ? 'is-in' : 'is-out'}">${signedRate(amount)}</span>`;
}

/** @param {import('../game/state.js').LogEntry} entry */
function messageOf(entry) {
  const message = messages.find(m => m.id === entry.id);
  if (!message) throw new Error(`The log holds an unknown message "${entry.id}".`);
  return message;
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

/**
 * A machine as a box among research or the upgrades.
 * @param {import('../data/machines.js').Machine} m
 */
function boxMarkup(m) {
  return `
        <li class="req" data-machine="${m.id}">
          <div class="req-main">
            <div class="req-name">${iconSvg(m.icon)}${tr(m.name)} <span class="row-level" data-level></span></div>
            <div class="req-text" data-about></div>
            <div class="req-effect" data-effect></div>
          </div>
          <div class="row-actions">
            <button type="button" class="buy" data-action="buy-machine" data-id="${m.id}"></button>
            <button type="button" class="buy sell" data-action="sell-machine" data-id="${m.id}"></button>
          </div>
          ${footMarkup(m)}
        </li>`;
}

/**
 * A machine's mode picker and status, hidden until the row says otherwise: only a machine at a job
 * that is owned shows them.
 * @param {import('../data/machines.js').Machine} machine
 */
function footMarkup(machine) {
  return `<div class="row-foot" data-foot hidden>
    <select class="mode-picker" data-action="machine-mode" data-id="${machine.id}" aria-label="${tr(text.machineMode)}"></select>
    <button type="button" class="status-dot" data-action="status-hint" data-id="${machine.id}" data-status
      aria-expanded="false" hidden></button>
    <span class="hint-bubble status-bubble" role="tooltip" data-status-bubble hidden></span>
  </div>`;
}

/**
 * Counts what each machine did in a step against what it had time for, and keeps what it last ran
 * short of.
 * @param {TickReport} report
 */
function recordWorkloads(report) {
  for (const machine of machines) {
    if (!machine.output) continue;
    let work = workloads.get(machine.id);
    if (!work) {
      work = { meter: stretchMeter(tuning.workloadSeconds), short: null };
      workloads.set(machine.id, work);
    }
    const runs = report.runs[machine.id];
    work.meter.record(report.seconds, runs?.done ?? 0, runs?.due ?? 0);
    if (runs?.short) work.short = runs.short;
  }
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
        <span class="picker-stock-needs"></span>
        <button type="button" class="buy" data-action="craft-item" data-kind="${kind.id}"></button>
      </div>
    </div>`).join('');
}

/** What one of an option is called in the storeroom. @param {import('../data/styles.js').StyleOption} option */
function stockedName(option) {
  const stocked = kindOf(option).stocked;
  if (!stocked) throw new Error(`"${option.id}" is of a kind nothing of is crafted, so it has no name in the storeroom.`);
  return tr(stocked, { name: tr(option.name) });
}

/**
 * What the stage a machine with stages is at on a level is called.
 * @param {import('../data/machines.js').Machine} machine @param {number} level  at least one
 */
function stageName(machine, level) {
  const { stage, times } = stageAt(machine, level);
  return times > 1 ? tr(text.stageAgain, { stage: tr(stage.name), times }) : tr(stage.name);
}

/**
 * The stages a machine with stages has reached, in order; the last says how often it was reached,
 * where it was reached again.
 * @param {import('../data/machines.js').Machine} machine @param {number} owned  at least one
 */
function stagesReached(machine, owned) {
  if (!machine.stages) throw new Error(`Machine "${machine.id}" has no stages.`);
  const reached = Math.min(owned, machine.stages.length);
  return Array.from({ length: reached }, (_, i) => stageName(machine, i + 1 === reached ? owned : i + 1));
}

/**
 * What a requisition's tile says of it: what it does, or for one with stages, the stage buying it
 * next reaches.
 * @param {GameState} state @param {import('../data/requisitions.js').Requisition} req
 */
function requisitionAbout(state, req) {
  if (req.stages) {
    const stage = nextStage(state, req);
    if (!stage) throw new Error(`Requisition "${req.id}" is bought to its last stage and offers none.`);
    return tr(stage.name);
  }
  if (!req.text) throw new Error(`Requisition "${req.id}" says neither what it does nor what its stages are.`);
  return tr(req.text);
}

/**
 * What a machine's tile says of it: what it does, or for one with stages, the stage buying another
 * level reaches.
 * @param {import('../data/machines.js').Machine} machine @param {number} owned
 */
function machineAbout(machine, owned) {
  if (machine.stages) return stageName(machine, owned + 1);
  if (!machine.text) throw new Error(`Machine "${machine.id}" says neither what it does nor what its stages are.`);
  return tr(machine.text);
}

/** What a need is called where the bench lists it. @param {import('../game/derived.js').Need} need */
function needName(need) {
  if ('supply' in need) return tr(need.supply.name);
  if ('material' in need) return tr(need.material.name);
  return stockedName(need.item);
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
  if (option.paint) parts.push(tr(text.paintOnHand, { n: onHand(state, materialById(option.paint)) }));
  if (isItem(option)) parts.push(tr(text.inStoreroom, { n: inStoreroom(state, option) }));
  if (option.premium) parts.push(tr(text.optionAdds, { premium: option.premium }));
  return parts.join(' · ');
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
