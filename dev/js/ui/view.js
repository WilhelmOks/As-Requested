// The page. Reads the state and the catalogs, calls actions on clicks, and redraws. It decides
// nothing about the game: every rule it shows comes from game/ or data/, and every word from
// the data's own text, through tr().

import { styleKinds } from '../data/styles.js';
import { messages } from '../data/messages.js';
import { news } from '../data/news.js';
import { VINYL } from '../data/supplies.js';
import { packageSets } from '../data/packages.js';
import { stagesBought } from '../data/requisitions.js';
import { fieldIcon } from '../data/fields.js';
import { currencyOf } from '../data/improvements.js';
import { text } from '../data/text.js';
import { tuning } from '../data/tuning.js';
import { workById, works } from '../data/works.js';
import { build, release } from '../data/version.js';
import { machines, OFF } from '../data/machines.js';
import {
  buildMachine, buildWork, buyImprovement, buyMachine, buyMaterial, buyRequisition, buySupply, makeMaterial, pickStyle, researchPackage, researchPattern, sellMachine, shipDuck,
  carryOut, chooseMachineMode, choosePackage, cutTown, dismantleMachines, joinTown, mineByHand, razeWork, setPrice, stepPrice, switchReorder, takeField,
} from '../game/actions.js';
import {
  batchPrice, benchLacks, benchPackage, boughtRequisitions, canBuild, canMakeByHand, cardNow, dearestDuck, demand, dismantledAtOnce, duckNeeds, duckPrice, duckWorth, effectAt, effectCount, hasAll, hasChoice, hasFlag, hasFor, hasInstead, hasWork, improverCost, inStock, isHandMade, isKnown, isMakeable, isRunning, leftToBurn, level, looksMatter,
  machineMode, openModes, powerFrom, packageCost, packagesHad, patternCost,
  machineById, machineCost, materialBatchPrice, materialById, materialsListed, needed, needOnHand, onHand, openImprovers, openRequisitions, optionNeeds, optionWorth, packageWorth,
  handBatch, hasPresses, nextStage, pressesIdle, recipeOf, reorders, requisitionCost, requisitionEffects, resaleValue, shipBlocker, shopOpen, shopStock, stageAt,
  spedByFields, statLabel, steppedPrice, stillImproves, supplyById, suppliesInUse, thingById, unfoundPackages, unfoundPatterns, unsoldDucks, visibleMachines,
} from '../game/derived.js';
import { asListed, machineParts, partsBack } from '../game/building.js';
import { circuit } from '../game/circuit.js';
import { inOrder, mixBefore, throughputInFactory, throughputOnLand } from '../game/throughput.js';
import { addedBy, endlessTimes, improvedBy, improvementCost, madeImprovements, openImprovements, timesImproved } from '../game/improvements.js';
import { isIndependent, ownFields } from '../game/land.js';
import { canPlan } from '../game/planning.js';
import { readSave, saveText } from '../game/save.js';
import { isResisted } from '../game/resistance.js';
import { packageById, packages } from '../game/packages.js';
import { kindsOnShow } from '../game/shelf.js';
import { isPlain, kindById, optionById, optionsOf, plainStyle } from '../game/style.js';
import { hasCome } from '../game/cards.js';
import { nextLocks } from '../game/locks.js';
import { nextStep } from '../game/plan.js';
import { change, clock, count, countAsked, fullCount, list, moneyHeld, moneySign, nearest, percent, priceTag, rateSign, roughMoney, signedDecimal, signedRate, sizeInWords, wholeMoney } from '../format.js';
import { tr } from '../lang.js';
import { DEV_PASSPHRASE, devMode, devModeSwitchShown, findDevMode, freeClicks, freeNeedsShift, pressedFree } from '../dev.js';
import { duckSvg } from './duck-art.js';
import { noPackageSign, packageImage } from './package-art.js';
import { pageMarkup } from './page.js';
import { flowRows, netOf } from './flows.js';
import { powerRows } from './power-flow.js';
import { cadenceMeter } from './cadence.js';
import { setAttr, setDisabled, setText, settle } from './dom.js';
import { Glide } from './glide.js';
import { chooseOneOpen, foldOrOpen, foldOrOpenPart } from './folding.js';
import { toastChoiceFrom, toastChoices, toastSeconds, toastStayFrom, toastStays } from './toasts.js';
import { takeBooked } from '../game/ledger.js';
import { followCards } from './card-bar.js';
import { carryCards } from './carry.js';
import { closeFromOutside } from './outside.js';
import { download } from './download.js';
import { fitToWidth } from './fit.js';
import { leave } from './leave.js';
import { showPlanning } from './planning.js';
import { percentAt, stepOf } from './price-slider.js';
import { spreadBoard } from './spread.js';
import { stretchMeter } from './stretch.js';
import { drawFigures, figureHeads } from './machine-figures.js';
import { markRows } from './rows.js';
import { pricedMarkup, stackIfTight, stackWhereTight } from './two-lines.js';
import { costMarkup, dealMarkup, gainMarkup, markCosts, stockedMarkup } from './amounts.js';
import { iconSvg } from './icon.js';
import { install, installWay } from './install.js';
import { languageButtons } from './language-picker.js';
import { newVersionUp, reloadFresh } from './new-version.js';
import { feedbackForm } from './feedback.js';
import { errorKind } from '../data/feedback.js';
import { REPORT_ERROR } from './error-line.js';
import { showMap } from './map/card.js';
import { playWaves } from './waves/card.js';

/** @typedef {import('../game/state.js').GameState} GameState */
/** @typedef {import('../game/sim.js').TickReport} TickReport */
/** @typedef {import('./folding.js').Folding} Folding */
/** @typedef {import('./looks.js').Looks} Looks */

/**
 * Where each tab was scrolled to when it was left, so coming back finds it there again; kept while
 * the page is built again for another language.
 * @type {Record<string, number>}
 */
const tabScroll = {};

/**
 * Everything the cards have offered so far (see offersIn), so that what comes after it is known to
 * be new. Null until the page is first drawn, whose offers are not news; kept, like that, while the
 * page is built again.
 * @type {Set<string> | null}
 */
let knownOffers = null;

/**
 * The cards something new has come to, by name, until the player touches the card, moves the mouse
 * on it, jumps to it or leaves its tab after having been there. Kept like the offers themselves.
 * @type {Set<string>}
 */
const newCards = new Set();

/**
 * The money each account has moved, by the account's kind and id, timed by when it was paid; an
 * account is here from the first money it moves on. Kept while the page is built again for another
 * language.
 * @type {Map<string, { account: import('./flows.js').Account, meter: ReturnType<typeof cadenceMeter> }>}
 */
const flows = new Map();

/**
 * How fully each machine has worked lately and what a run of it came to, what it last ran short of, and what a
 * run came to when there last was one, kept while the page is built again for another language.
 * @type {Map<string, { meter: ReturnType<typeof stretchMeter>, short: import('../game/sim.js').Shortage | null, mix: Record<string, number> | null }>}
 */
const workloads = new Map();

/** What each thing a machine can run short of reads as in its status. @type {Record<import('../game/sim.js').Shortage, import('../lang.js').Localized>} */
const shortageText = {
  power: text.waitsPower, vinyl: text.waitsVinyl, supplies: text.waitsSupplies, materials: text.waitsMaterials, ducks: text.waitsDucks,
  choice: text.waitsChoice,
};

/** Stands before what is still locked, in place of a picture of it. */
const PADLOCK = `<path d="M7.5 10.5 V7.5 A4.5 4.5 0 0 1 16.5 7.5 V10.5" stroke-width="2"/>
  <rect x="4.5" y="10.5" width="15" height="11" rx="2.5" fill="#F2C14E"/>
  <circle cx="12" cy="15" r="1.6" fill="currentColor" stroke="none"/><path d="M12 15.5 V18.2" stroke-width="1.8"/>`;

/** The buttons that open an explanation in a bubble, which a tap anywhere else closes. */
const hintActions = ['reorder-hint', 'status-hint', 'machine-hint', 'waves-hint', 'resistance-hint', 'rich-hint', 'sector-hint'];

/**
 * Builds the page for the state, in the current language. Choosing another language closes this
 * view and builds a new one, so everything drawn here follows the choice.
 * @param {GameState} state
 * @param {{ reset: () => void, chooseLanguage: (id: string) => void, chooseDevMode: (on: boolean) => void, chooseFreeClicks: (on: boolean) => void,
 *   chooseFolding: (folding: Folding) => void, keepArrangements: () => void, chooseToasts: (id: string) => void,
 *   chooseToastStay: (id: string) => void, chooseOffline: (on: boolean) => void,
 *   stopCatchingUp: () => void, newsRead: () => void,
 *   skipTo: ((where: string) => void) | null, startWith: ((other: GameState) => void) | null, isPaused: () => boolean,
 *   pause: (on: boolean) => void }} hooks  skipTo: puts the ready-made game before the `land` or the `world` in place of this one, and startWith: any other; both null where no game can be kept
 * @param {Folding} folding  which cards and parts of them start folded, kept by the caller across views
 * @param {import('./toasts.js').ToastChoice} toastChoice  which log lines come up as toasts, kept
 *   by the caller too
 * @param {import('./toasts.js').ToastStay} toastStay  how long a toast stays up, kept by the caller
 *   too
 * @param {boolean} runsOffline  whether the factory runs on while the game is closed, kept by the
 *   caller too
 * @param {Looks} looks  what the player looks at, kept by the caller too; every change is noted in it
 * @param {import('./arrangement.js').Arrangements} arrangements  how the player has arranged the cards, kept by the caller
 *   too; every change is noted in it, and the caller told to keep it
 */
export function createView(state, hooks, folding, toastChoice, toastStay, runsOffline, looks, arrangements) {
  document.body.innerHTML = pageMarkup;
  fillStaticText();

  const el = {
    taskQuote: byId('task-quote'),
    plan: byId('plan'),
    nextStep: byId('next-step'),
    versionLabel: byId('version-label'),
    pause: byId('pause'),
    devMode: /** @type {HTMLInputElement} */ (byId('dev-mode')),
    devModeSetting: byId('dev-mode-setting'),
    freeClicks: /** @type {HTMLInputElement} */ (byId('free-clicks')),
    freeClicksSetting: byId('free-clicks-setting'),
    freeClicksText: byId('free-clicks-text'),
    skipSetting: byId('skip-setting'),
    settingGroups: /** @type {HTMLElement[]} */ ([...document.querySelectorAll('.setting-group')]),
    devGroup: byId('settings-dev'),
    settingTabs: byId('setting-tabs'),
    installSetting: byId('install-setting'),
    installButton: byId('install-button'),
    installShare: byId('install-share'),
    oneOpen: /** @type {HTMLInputElement} */ (byId('one-open')),
    arrangingSetting: byId('arranging-setting'),
    arrangeAnew: /** @type {HTMLButtonElement} */ (byId('arrange-anew')),
    offline: /** @type {HTMLInputElement} */ (byId('offline')),
    ducksMade: byId('ducks-made'),
    ducksSize: byId('ducks-size'),
    topBar: byId('top-bar'),
    contests: /** @type {HTMLElement[]} */ ([...document.querySelectorAll('[data-contest]')]),
    tabs: byId('tabs'),
    benchDuck: byId('bench-duck'),
    benchPackage: byId('bench-package'),
    pickers: byId('pickers'),
    ship: /** @type {HTMLButtonElement} */ (byId('ship')),
    shipLabel: byId('ship-label'),
    shipPrice: byId('ship-price'),
    benchStock: byId('bench-stock'),
    benchNote: byId('bench-note'),
    funds: byId('funds'),
    rate: byId('rate'),
    barFunds: byId('bar-funds'),
    barRate: byId('bar-rate'),
    barPower: byId('bar-power'),
    barPowerLeft: byId('bar-power-left'),
    demand: byId('demand'),
    price: byId('price'),
    priceDown: /** @type {HTMLButtonElement} */ (byId('price-down')),
    priceUp: /** @type {HTMLButtonElement} */ (byId('price-up')),
    priceSlider: /** @type {HTMLInputElement} */ (byId('price-slider')),
    duckCosts: byId('duck-costs'),
    sold: byId('sold'),
    shelf: byId('shelf'),
    shelfMore: byId('shelf-more'),
    shelfEmpty: byId('shelf-empty'),
    shelfLook: byId('shelf-look'),
    supplies: byId('supplies'),
    machines: byId('machines'),
    building: byId('building'),
    hightech: byId('hightech'),
    duckworks: byId('duckworks'),
    factoryName: byId('factory-name'),
    packaging: byId('packaging'),
    stylePart: byId('style-part'),
    packagingPart: byId('packaging-part'),
    researchMachines: byId('research-machines'),
    requisitionMachines: byId('requisition-machines'),
    researchReqs: byId('research-reqs'),
    materials: byId('materials'),
    fuel: byId('fuel'),
    fuelLasts: byId('fuel-lasts'),
    research: /** @type {HTMLButtonElement} */ (byId('research')),
    researchBox: byId('research-box'),
    researchLeft: byId('research-left'),
    packageResearch: /** @type {HTMLButtonElement} */ (byId('package-research')),
    packageResearchBox: byId('package-research-box'),
    packageResearchLeft: byId('package-research-left'),
    requisitions: byId('requisitions'),
    log: byId('log'),
    toasts: byId('toasts'),
    flows: byId('flows'),
    powerLeft: byId('power-left'),
    powerUse: byId('power-use'),
    powerFlows: byId('power-flows'),
    toastChoices: byId('toast-choices'),
    toastStays: byId('toast-stays'),
    saveStatus: byId('save-status'),
    saveProblem: byId('save-problem'),
    newVersion: byId('new-version'),
    languages: byId('languages'),
    settings: /** @type {HTMLDialogElement} */ (byId('settings')),
    settingsMain: byId('settings-main'),
    settingsConfirm: byId('settings-confirm'),
    confirmTitle: byId('confirm-title'),
    confirmWarning: byId('confirm-warning'),
    confirmCancel: byId('confirm-cancel'),
    confirmGo: byId('confirm-go'),
    loadSave: byId('load-save'),
    loadFile: /** @type {HTMLInputElement} */ (byId('load-file')),
    loadProblem: byId('load-problem'),
    done: /** @type {HTMLDialogElement} */ (byId('done')),
    doneTitle: byId('done-title'),
    doneList: byId('done-list'),
    report: /** @type {HTMLDialogElement} */ (byId('report')),
    reportDucks: byId('report-ducks'),
    reportTime: byId('report-time'),
    catchUp: /** @type {HTMLDialogElement} */ (byId('catch-up')),
    catchUpBar: /** @type {HTMLProgressElement} */ (byId('catch-up-bar')),
    catchUpLeft: byId('catch-up-left'),
    news: /** @type {HTMLDialogElement} */ (byId('news')),
    newsPicture: /** @type {HTMLImageElement} */ (byId('news-picture')),
    newsTitle: byId('news-title'),
    newsLines: byId('news-lines'),
  };

  el.taskQuote.textContent = tr(text.quote, { s: tr(text.task) });
  buildPickers(el.pickers);
  buildPackaging(el.packaging);
  el.languages.innerHTML = languageButtons();
  const optionButtons = /** @type {HTMLButtonElement[]} */ ([...el.pickers.querySelectorAll('.option')]);
  const cards = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('[data-card]')]).map(card => {
    const button = card.querySelector('.fold');
    if (!button) throw new Error(`Card "${card.dataset.card}" has no heading to fold it by.`);
    return { name: /** @type {string} */ (card.dataset.card), card, button };
  });
  const cardNames = cards.map(c => c.name);
  const glide = new Glide();
  /** The list of what is still locked in a card, by the card's name, for the cards that can have such. */
  const lockLists = new Map(cards.flatMap(({ name, card }) => {
    const list = /** @type {HTMLElement | null} */ (card.querySelector('[data-locks]'));
    return list ? [[name, list]] : [];
  }));
  const foldingParts = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('[data-fold]')]);

  // Keys of what each rebuilt section last showed; a section is rebuilt only when its key changes.
  // They start as null, which no key equals, so every section is built on the first update.
  /** @type {Record<'bench' | 'shelf' | 'supplies' | 'machines' | 'requisitions' | 'log', string | null>} */
  /**
   * How each card a machine can be offered in draws one.
   * @typedef {object} MachineCard
   * @property {HTMLElement} container  hidden while the card offers no machine
   * @property {(machine: import('../data/machines.js').Machine) => string} markup
   * @property {(row: Element, machine: import('../data/machines.js').Machine, owned: number, isRead: boolean) => void} draw
   *   fills that in; `isRead` when its figures are to be drawn anew as well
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

  const machineCards = {
    machines: { container: el.machines, markup: rowMarkup, draw: drawRow },
    building: { container: el.building, markup: rowMarkup, draw: drawRow },
    hightech: { container: el.hightech, markup: rowMarkup, draw: drawRow },
    duckworks: { container: el.duckworks, markup: rowMarkup, draw: drawRow },
    // Beside research or the upgrades a machine looks like their boxes.
    research: { container: el.researchMachines, markup: boxMarkup, draw: drawBox },
    requisitions: { container: el.requisitionMachines, markup: boxMarkup, draw: drawBox },
  };

  const shown = {
    bench: null, benchPackage: /** @type {string | null} */ (null), costs: /** @type {Record<string, string>} */ ({}), shelf: null, supplies: null, machines: /** @type {Record<string, string>} */ ({}),
    materials: null, fuel: null, packaging: /** @type {Record<string, number>} */ ({}), packageCosts: /** @type {string | null} */ (null),
    requisitions: /** @type {Record<string, string>} */ ({}), improvements: /** @type {Record<string, string>} */ ({}), stocks: /** @type {Record<string, string>} */ ({}), log: null, flows: null, powerFlows: null,
  };
  let benchEntrance = '';
  /** The catalog place of the look tapped on the shelf, whose line shows under it; null for none. */
  let shelfChoice = /** @type {number | null} */ (null);
  /** The catalog places of the looks the shelf shows. */
  let shelfShows = /** @type {Set<number>} */ (new Set());
  /** The explanation open in a bubble, as the action and id of the button that opened it; null for none. */
  let hintFor = /** @type {string | null} */ (null);
  /** Seconds of play since the figures of money per second were drawn; none have been yet. */
  let sinceRates = Infinity;
  /** What is going on on the AI's own land, null while it has none, and seconds of play since that was looked at. */
  let land = /** @type {import('../game/circuit.js').Circuit | null} */ (null);
  let sinceLand = Infinity;
  /** Seconds of play since the figures of what machines take and make were drawn. */
  let sinceFigures = Infinity;
  /** The newest line of the log already offered as a toast; lines older than this view are not news to it. */
  let lastToasted = state.log[0] ?? null;

  const listening = new AbortController();
  for (const card of [el.machines, el.building, el.hightech, el.duckworks]) stackWhereTight(card, '.row-actions', listening.signal);
  const feedback = feedbackForm(state, listening.signal);
  const waves = playWaves(state, {
    box: byId('waves'), duck: byId('waves-duck'), price: byId('waves-price'), meter: byId('waves-meter'),
    back: /** @type {HTMLCanvasElement} */ (byId('waves-back')), front: /** @type {HTMLCanvasElement} */ (byId('waves-front')),
    unseen: byId('waves-unseen'),
  }, () => {
    // A press on the picture need not come to a click, which does both of these elsewhere.
    const met = meetCard(byId('waves'));
    if (hintFor === null && !met) return;
    hintFor = null;
    update(null);
  }, listening.signal);
  const map = showMap(state, {
    map: /** @type {SVGSVGElement} */ (/** @type {unknown} */ (byId('map'))), title: /** @type {HTMLElement} */ (document.querySelector('#map-title [data-text="mapTitle"]')), stock: byId('land-stock'), panel: byId('land-panel'),
    ask: byId('land-ask'), told: byId('land-told'),
    lenses: /** @type {HTMLButtonElement[]} */ ([...document.querySelectorAll('[data-action="map-lens"]')]),
    zooms: /** @type {HTMLButtonElement[]} */ ([...document.querySelectorAll('[data-action="map-zoom"]')]),
  }, looks.map, {
    pressed() {
      // Nor does a press on the map come to a click.
      const met = meetCard(byId('map'));
      if (hintFor === null && !met) return;
      hintFor = null;
      update(null);
    },
    changed: () => update(null),
  }, listening.signal);
  const plans = showPlanning(state, { time: byId('planning-time'), rate: byId('planning-rate'), body: byId('planning') });
  // Reporting the error in the error line opens the form as a bug, the error written in already.
  window.addEventListener(REPORT_ERROR, event => {
    const error = /** @type {CustomEvent<string>} */ (event).detail;
    feedback.open({ kind: errorKind, text: tr(text.feedbackFromError, { error }) });
  }, { signal: listening.signal });
  document.addEventListener('click', event => {
    const target = /** @type {HTMLElement | null} */ (
      event.target instanceof Element ? event.target.closest('[data-action]') : null);
    meetCard(event.target);
    // What a summary stands over is folded with the other parts of cards, so that it stays as it was left.
    if (target instanceof Element && target.closest('summary')) event.preventDefault();
    // An open explanation behaves as a tooltip does: a tap anywhere but on a button that opens one
    // closes it.
    const closesHint = hintFor !== null && !hintActions.includes(target?.dataset.action ?? '');
    if (closesHint) hintFor = null;
    // A picker acts on the choice made in it, below, not on the tap that opens it.
    if (!target || target instanceof HTMLSelectElement) {
      if (closesHint) update(null);
      return;
    }
    const greyed = target.getAttribute('aria-disabled') === 'true';
    const free = pressedFree({ shift: event.shiftKey, greyed });
    if (greyed && !free) return;
    act(target, free);
    // A language choice replaces this view, and the new one has drawn itself already.
    if (!listening.signal.aborted) update(null);
  }, { signal: listening.signal });
  // Only a mouse that moves has been to a card: one at rest where a card comes up has not.
  document.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || (event.movementX === 0 && event.movementY === 0)) return;
    if (meetCard(event.target)) markNew();
  }, { signal: listening.signal });
  el.loadFile.addEventListener('change', async () => {
    const file = el.loadFile.files?.[0];
    if (!file) return;
    const raw = await file.text();
    // For the same file to be chosen again, which would be no change.
    el.loadFile.value = '';
    offerToLoad(raw);
  }, { signal: listening.signal });
  el.priceSlider.addEventListener('input', () => {
    setPrice(state, percentAt(Number(el.priceSlider.value)));
    update(null);
  }, { signal: listening.signal });
  document.addEventListener('change', event => {
    if (!(event.target instanceof HTMLSelectElement) || !event.target.dataset.action) return;
    act(event.target, false);
    update(null);
  }, { signal: listening.signal });

  // Catching up closes once it is done, or when its button stops it; neither Escape nor a click beside it does.
  el.catchUp.addEventListener('cancel', event => event.preventDefault(), { signal: listening.signal });
  for (const dialog of /** @type {NodeListOf<HTMLDialogElement>} */ (document.querySelectorAll('.sheet'))) {
    if (dialog !== el.catchUp) closeFromOutside(dialog, listening.signal);
  }

  /** What is done once the player says yes to what the settings ask; null while they ask nothing. @type {(() => void) | null} */
  let confirmed = null;

  /** The group of settings chosen last, where a phone shows one at a time; null before the first choice. @type {string | null} */
  let settingGroup = null;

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
      case 'pick-package':
        choosePackage(state, option || null);
        break;
      case 'ship':
        if (shipDuck(state, free)) benchEntrance = 'is-arriving';
        break;
      case 'reorder-hint':
      case 'status-hint':
      case 'machine-hint':
      case 'waves-hint':
      case 'resistance-hint':
      case 'rich-hint':
      case 'sector-hint': {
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
      case 'dismantle':
        dismantleMachines(state, /** @type {string} */ (id), dismantledAtOnce(state, machineById(/** @type {string} */ (id))));
        break;
      case 'build-machine':
        buildMachine(state, /** @type {string} */ (id), free);
        break;
      case 'mine':
        mineByHand(state, /** @type {string} */ (id));
        break;
      case 'take-field':
        takeField(state, /** @type {string} */ (id), free);
        break;
      case 'join-town':
        joinTown(state, /** @type {string} */ (id));
        break;
      case 'cut-town':
        cutTown(state, /** @type {string} */ (id));
        break;
      case 'build-work':
        buildWork(state, /** @type {string} */ (target.dataset.field), /** @type {string} */ (id), free);
        break;
      case 'carry-out':
        carryOut(state, /** @type {'build' | 'raze'} */ (target.dataset.does), /** @type {string} */ (target.dataset.field), /** @type {string} */ (id), free);
        break;
      case 'raze-work':
        razeWork(state, /** @type {string} */ (target.dataset.field), /** @type {string} */ (id));
        break;
      case 'map-lens':
        map.switchLens(/** @type {import('./map/signs.js').Lens} */ (id));
        break;
      case 'map-zoom':
        map.zoom(/** @type {'in' | 'out'} */ (id));
        break;
      case 'map-sector':
        map.goTo(/** @type {string} */ (id));
        break;
      case 'machine-mode':
        chooseMachineMode(state, /** @type {string} */ (id), /** @type {HTMLSelectElement} */ (target).value);
        break;
      case 'switch-reorder':
        switchReorder(state, /** @type {string} */ (id), /** @type {HTMLInputElement} */ (target).checked);
        break;
      case 'buy-material':
        buyMaterial(state, /** @type {string} */ (id), free);
        break;
      case 'make-material':
        makeMaterial(state, /** @type {string} */ (id), free);
        break;
      case 'research':
        researchPattern(state, free);
        break;
      case 'research-package':
        researchPackage(state, free);
        break;
      case 'buy-requisition':
        buyRequisition(state, /** @type {string} */ (id), free);
        break;
      case 'buy-improvement':
        buyImprovement(state, /** @type {string} */ (id), free);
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
      case 'setting-group':
        settingGroup = /** @type {string} */ (id);
        drawSettingGroups();
        el.settings.scrollTop = 0;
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
        newCards.delete(/** @type {string} */ (id));
        break;
      case 'toast': {
        const toast = target.closest('.toast');
        if (!toast) throw new Error('A button to close a toast is not in one.');
        toast.remove();
        break;
      }
      case 'toasts':
        toastChoice = toastChoiceFrom(/** @type {HTMLInputElement} */ (target).value);
        hooks.chooseToasts(toastChoice.id);
        break;
      case 'toast-stay':
        toastStay = toastStayFrom(/** @type {HTMLInputElement} */ (target).value);
        hooks.chooseToastStay(toastStay.id);
        break;
      case 'done':
        openDone(/** @type {string} */ (id));
        break;
      case 'report-close':
        el.report.close();
        break;
      case 'news-close':
        el.news.close();
        break;
      case 'done-close':
        el.done.close();
        break;
      case 'pause':
        hooks.pause(!hooks.isPaused());
        showDevMode();
        break;
      case 'skip-to':
        askFirst({ title: text.loadConfirmTitle, warning: id === 'land' ? text.skipToLandWarning : text.skipToWorldWarning, go: text.loadConfirm },
          () => hooks.skipTo?.(/** @type {string} */ (id)));
        break;
      case 'export-save':
        // Named by the version and the moment, so that several lie in the order they were made.
        download(`as-requested-${build}-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.json`, saveText(state, Date.now()));
        break;
      case 'load-save':
        el.loadFile.click();
        break;
      case 'free-clicks':
        hooks.chooseFreeClicks(el.freeClicks.checked);
        break;
      case 'dev-mode':
        hooks.chooseDevMode(el.devMode.checked);
        showDevMode();
        break;
      case 'fold-part':
        refold(foldOrOpenPart(folding, /** @type {string} */ (id)));
        break;
      case 'fold':
        refold(foldOrOpen(folding, /** @type {string} */ (id), cardNames));
        break;
      case 'one-open':
        refold(chooseOneOpen(folding, el.oneOpen.checked, cardNames, cards.filter(c => !c.card.hidden).map(c => c.name)));
        break;
      case 'arrange-anew':
        for (const columns of Object.keys(arrangements)) delete arrangements[Number(columns)];
        hooks.keepArrangements();
        showArranging();
        glide.changed();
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
        askFirst({ title: text.resetConfirmTitle, warning: text.resetWarning, go: text.resetConfirm }, hooks.reset);
        break;
      case 'confirm-cancel':
        askNothing();
        break;
      case 'confirm-go':
        confirmed?.();
        break;
      default:
        throw new Error(`No handler for data-action="${action}".`);
    }
  }

  function showDevMode() {
    const version = tr(text.versionLabel, { release, build });
    setText(el.versionLabel, devMode() ? `${version} · ${tr(text.devMark)}` : version);
    el.pause.hidden = !devMode();
    setText(el.pause, tr(hooks.isPaused() ? text.goOn : text.pause));
    el.pause.classList.toggle('is-on', hooks.isPaused());
    el.skipSetting.hidden = !(devMode() && hooks.skipTo);
    el.devMode.checked = devMode();
    el.freeClicksSetting.hidden = !devMode();
    el.freeClicks.checked = freeClicks();
    setText(el.freeClicksText, tr(text.freeClicksText, { needsShift: freeNeedsShift() }));
  }

  /** @param {Folding} next */
  function refold(next) {
    folding = next;
    hooks.chooseFolding(next);
    drawFolding();
  }

  function drawFolding() {
    for (const { name, card, button } of cards) {
      const folded = folding.folded.includes(name);
      fold(card, button, folded, () => glide.fold(card, folded));
    }
    for (const part of foldingParts) {
      const folded = folding.foldedParts.includes(/** @type {string} */ (part.dataset.fold));
      fold(part, part.querySelector('.fold, .stock-fold'), folded, () => {
        part.classList.toggle('is-folded', folded);
        if (part instanceof HTMLDetailsElement) part.open = !folded;
      });
    }
    el.oneOpen.checked = folding.oneOpen;
  }

  /**
   * Folds a card or a part of one, or opens it, unless it is so already.
   * @param {HTMLElement} box @param {Element | null} button @param {boolean} folded @param {() => void} turn  what does it
   */
  function fold(box, button, folded, turn) {
    button?.setAttribute('aria-expanded', String(!folded));
    if (folded === box.classList.contains('is-folded')) return;
    turn();
    if (!folded) settle(box);
  }

  /** Opens the report that this is as far as the game goes for now, with the figures the log has of it. */
  function openReport() {
    const { ducks, seconds } = /** @type {import('../data/messages.js').LastFieldParams} */ (state.log.find(({ id }) => id === 'last-field')?.params);
    setText(el.reportDucks, fullCount(ducks));
    setText(el.reportTime, clock(seconds));
    if (!el.report.open) el.report.showModal();
  }

  /** Opens the notice of what is new in the game, which has been read once it is closed, by whatever way. */
  function openNews() {
    el.newsPicture.src = news.picture;
    setText(el.newsTitle, tr(news.title));
    el.newsLines.innerHTML = news.lines.map(line => `<p>${tr(line)}</p>`).join('');
    el.news.addEventListener('close', hooks.newsRead, { once: true });
    el.news.showModal();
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

  /** What research has done: the patterns it found, kind by kind, the packages, then what was bought in its card. Where looks do not matter any more, only that. @returns {DoneEntry[]} */
  function researched() {
    if (!looksMatter(state)) return doneIn('research');
    const found = styleKinds.flatMap(kind => {
      const options = kind.options.filter(option => state.patterns.includes(option.id));
      return options.length ? [{ name: tr(kind.label), text: list(options.map(option => tr(option.name))), effect: '' }] : [];
    });
    const packs = packages.filter(pack => state.packagesFound.includes(pack.id));
    if (packs.length) found.push({ name: tr(text.packagingTitle), text: list(packs.map(pack => tr(pack.name))), effect: '' });
    return [...found, ...doneIn('research')];
  }

  /**
   * What was bought of all a card offers, in the order it offers it: requisitions and machines, or once
   * the AI is independent, what it has improved, and what was bought before that still does something.
   * @param {string} card @returns {DoneEntry[]}
   */
  function doneIn(card) {
    const own = isIndependent(state);
    const improved = madeImprovements(state).filter(improvement => improvement.card === card).map(improvement => {
      const { name, icon, opens, stages, endless } = improvement, times = timesImproved(state, improvement);
      if (opens) return { name: `${iconSvg(icon)}${tr(name)}`, text: tr(opens.text), effect: openedLine(state, improvement.id) };
      const total = gainLine(state, improvement, times);
      if (stages) {
        const again = endlessTimes(improvement, times);
        const last = endless && again > 0 ? [reachedAgain(endless.text, again)] : [];
        return { name: `${iconSvg(icon)}${tr(name)}`, text: '', list: [...stages.slice(0, times).map(stage => tr(stage.name)), ...last], effect: total };
      }
      const { text: about } = /** @type {import('../data/improvements.js').Endless} */ (endless);
      return { name: `${iconSvg(icon)}${tr(name)}`, text: reachedAgain(about, times), effect: tr(text.appliedSoFar, { effect: gainLine(state, improvement, 1), n: times, total }) };
    });
    const acting = own ? machines.filter(m => stillImproves(state, m)) : visibleMachines(state);
    const owned = acting.filter(m => m.card === card && level(state, m.id) > 0).map(m => {
      const owned = level(state, m.id);
      const effect = machineEffect(m, owned, 'done');
      // One with stages lists every stage it has reached in place of a count and what it does.
      if (m.stages) return { name: `${iconSvg(m.icon)}${tr(m.name)}`, text: '', list: stagesReached(m, owned), effect };
      return { name: `${iconSvg(m.icon)}${tr(m.name)} ${count(owned)}`, text: machineAbout(state, m, owned), effect };
    });
    const bought = own ? [] : boughtRequisitions(state).filter(r => r.card === card).map(r => {
      const name = `${iconSvg(r.icon)}${tr(r.name)}`;
      const effect = requisitionEffects(state, r).map(effectLine).join(' · ');
      // One with stages lists every stage it has bought in place of what it does.
      if (r.stages) return { name, text: '', list: r.stages.slice(0, stagesBought(state, r)).map(stage => tr(stage.name)), effect };
      return { name, text: requisitionAbout(state, r), effect };
    });
    return [...improved, ...bought, ...owned];
  }

  /** Decided as the settings open and when the passphrase is typed, never by the switch itself, which would hide it under the click. */
  function showDevModeSwitch() {
    el.devModeSetting.hidden = !devModeSwitchShown();
    el.devGroup.hidden = !(devMode() || devModeSwitchShown());
    drawSettingGroups();
  }

  /** Marks the group of settings a phone shows, and its tab: the one chosen last, or the first where that is out of sight. */
  function drawSettingGroups() {
    const open = el.settingGroups.find(({ id, hidden }) => id === settingGroup && !hidden) ?? el.settingGroups[0];
    for (const group of el.settingGroups) group.classList.toggle('is-current', group === open);
    for (const tab of /** @type {HTMLCollectionOf<HTMLElement>} */ (el.settingTabs.children)) {
      tab.hidden = byId(/** @type {string} */ (tab.dataset.id)).hidden;
      tab.setAttribute('aria-current', String(tab.dataset.id === open.id));
    }
  }

  /** Offers the game as an app where this browser can install it, in the way it can. */
  function showInstall() {
    const way = installWay();
    el.installSetting.hidden = way === null;
    el.installButton.hidden = way !== 'prompt';
    el.installShare.hidden = way !== 'share';
  }

  /** Opens the settings at their start, never at what they asked when they were closed. */
  function openSettings() {
    typed = '';
    showDevModeSwitch();
    showInstall();
    showArranging();
    askNothing();
    el.loadSave.hidden = hooks.startWith === null;
    el.loadProblem.hidden = true;
    if (!el.settings.open) el.settings.showModal();
  }

  /** Shows the setting for the cards' places where they can be given others, its button greyed while the page has them all where it puts them itself. */
  function showArranging() {
    el.arrangingSetting.hidden = !byId('board').classList.contains('is-spread');
    setDisabled(el.arrangeAnew, Object.keys(arrangements).length === 0);
  }

  /**
   * Swaps the settings for the warning that comes before what cannot be undone.
   * @param {Record<'title' | 'warning' | 'go', import('../lang.js').Localized>} question  `go` is the button to do it all the same
   * @param {() => void} act  what is done then
   */
  function askFirst({ title, warning, go }, act) {
    confirmed = act;
    setText(el.confirmTitle, tr(title));
    setText(el.confirmWarning, tr(warning));
    setText(el.confirmGo, tr(go));
    showWarning(true);
    el.confirmCancel.focus();
  }

  /** Goes back to the settings, with nothing done. */
  function askNothing() {
    confirmed = null;
    showWarning(false);
  }

  /** @param {boolean} shown */
  function showWarning(shown) {
    el.settingsMain.hidden = el.settingTabs.hidden = shown;
    el.settingsConfirm.hidden = !shown;
  }

  /** Asks whether the game in a file is to take the place of this one, or says that there is none in it. @param {string} raw  what is in the file */
  function offerToLoad(raw) {
    /** @type {GameState} */
    let other;
    try {
      other = readSave(raw).state;
    } catch {
      el.loadProblem.hidden = false;
      return;
    }
    el.loadProblem.hidden = true;
    askFirst({ title: text.loadConfirmTitle, warning: text.loadWarning, go: text.loadConfirm }, () => hooks.startWith?.(other));
  }

  /** @param {TickReport | null} report  what the last step did, or null after a click */
  function update(report) {
    if (report) {
      recordFlows();
      recordWorkloads(report);
    }

    setText(el.ducksMade, fullCount(state.ducksMade));
    setText(el.ducksSize, sizeInWords(state.ducksMade));
    const step = nextStep(state);
    if (step) {
      el.plan.hidden = false;
      setText(el.nextStep, tr(step.text, state));
    } else {
      leave(el.plan);
    }
    updateRates(report);
    el.newVersion.hidden = !newVersionUp();

    if (hasCome(state, 'bench')) {
      updateBench();
      const lacks = benchLacks(state);
      updatePickers(lacks);
      updatePackaging(lacks);
    }
    updateShop();
    updateLand(report);
    updatePower();
    if (land && canPlan(state)) plans.update(land);
    updateContest();
    updateSupplies();
    updateMachines(report);
    updateMaterials();
    updateFuel();
    updateResearch();
    updateRequisitions();
    updateImprovements();
    waves.update();
    const wavesExplained = hintFor === 'waves-hint:waves';
    byId('waves-help').hidden = !wavesExplained;
    byId('waves-ask').setAttribute('aria-expanded', String(wavesExplained));
    updateLocks();
    for (const view of Object.values(doneViews)) view.button.hidden = view.entries().length === 0;
    updateLog();
    toastNewLines();
    if (report?.logged.includes('last-field')) openReport();
    updateTabs();
  }

  /**
   * Shows the cards that have come, and of those that have not, the ones with something locked to
   * tell of, but nothing else in them; and the tabs that have a card to show, marking those with
   * something new.
   */
  function updateTabs() {
    for (const { name, card } of cards) {
      const come = hasCome(state, name);
      card.hidden = !come && (lockLists.get(name)?.hidden ?? true);
      card.classList.toggle('is-locked', !come);
    }
    // There is no money to show before the first sale, any more than a till, nor once there is no money.
    const isPaid = hasCome(state, 'till');
    el.barFunds.hidden = el.barRate.hidden = !isPaid;
    el.barPower.hidden = !isIndependent(state);
    el.topBar.hidden = !isPaid && !isIndependent(state);
    // Without the workbench there is nothing in the factory but machines.
    setText(el.factoryName, tr(isIndependent(state) ? text.machinesTitle : text.tabFactory));
    for (const tab of tabs) {
      const empty = cardsOf(tab).every(({ card }) => card.hidden);
      // One that was not there before moves as it comes, to be noticed.
      if (tab.hidden && !empty) tab.classList.add('is-arriving');
      tab.hidden = empty;
    }
    markNew();
  }

  /** The cards a tab shows. @param {HTMLElement} tab */
  function cardsOf(tab) {
    return cards.filter(({ card }) => card.parentElement?.id === tab.dataset.id);
  }

  /**
   * What a card offers, each by a name that stays the same while it is offered: the card itself,
   * and what can be bought, made or researched in it; nothing while it has not come.
   * @param {HTMLElement} card
   */
  function offersIn(card) {
    if (card.classList.contains('is-locked')) return [];
    // What stands in a part marked quiet comes and goes with what the player looks at, and is no news.
    const buttons = /** @type {HTMLElement[]} */ ([...card.querySelectorAll('.buy:not(.sell, [data-quiet] *)')]);
    return [`card:${card.dataset.card}`,
      ...foldingParts.filter(part => card.contains(part) && !part.hidden).map(part => `part:${part.dataset.fold}`),
      ...buttons.filter(button => !button.closest('[hidden]')).map(button => `${button.dataset.action}:${button.dataset.id ?? ''}`)];
  }

  /**
   * Takes what is new in the card around an element as met, and says whether anything was.
   * @param {EventTarget | null} target
   */
  function meetCard(target) {
    const card = target instanceof Element ? target.closest('[data-card]') : null;
    return card instanceof HTMLElement && newCards.delete(/** @type {string} */ (card.dataset.card));
  }

  /**
   * Marks each card something new has come to: on a phone its button, and its tab while that is
   * not the open one; on a wide screen, which has neither, the card itself.
   */
  function markNew() {
    const first = knownOffers === null;
    const known = (knownOffers ??= new Set());
    for (const { name, card } of cards) {
      for (const offer of offersIn(card)) {
        if (known.has(offer)) continue;
        known.add(offer);
        if (!first) newCards.add(name);
      }
    }
    const everyInSight = getComputedStyle(el.tabs).display === 'none';
    for (const { name, card } of cards) card.classList.toggle('is-new', everyInSight && newCards.has(name));
    for (const button of jumps) button.classList.toggle('is-new', newCards.has(/** @type {string} */ (button.dataset.id)));
    for (const tab of tabs) {
      tab.classList.toggle('is-new', tab.dataset.id !== openTab() && cardsOf(tab).some(({ name }) => newCards.has(name)));
    }
  }

  function updateBench() {
    const key = JSON.stringify(state.bench);
    if (key !== shown.bench || benchEntrance) {
      shown.bench = key;
      el.benchDuck.innerHTML = duckSvg(state.bench, { className: benchEntrance });
      benchEntrance = '';
    }
    const packedIn = benchPackage(state);
    if (shown.benchPackage !== state.benchPackage) {
      shown.benchPackage = state.benchPackage;
      el.benchPackage.innerHTML = packedIn ? packageImage(packedIn) : '';
    }
    const blocker = shipBlocker(state);
    setDisabled(el.ship, blocker !== null);
    if (!blocker) {
      setText(el.shipLabel, tr(text.makeDuck));
      setText(el.shipPrice, shopOpen(state) ? tr(text.sellsFor, { price: duckPrice(state, state.bench, state.benchPackage) })
        : tr(text.noBuyersYet));
    } else if ('supply' in blocker && blocker.supply.empty) {
      setText(el.shipLabel, tr(blocker.supply.empty));
      setText(el.shipPrice, tr(text.buyMore));
    } else {
      setText(el.shipLabel, tr(text.outOfStock));
      setText(el.shipPrice, tr(text.restock, { item: tr(needed(blocker).name), card: tr('supply' in blocker ? text.suppliesTitle : text.materialsTitle) }));
    }
    // Where a duck goes once it is made: up with each one made, down with each one sold, also where
    // the shop itself is in another tab.
    setText(el.benchStock, tr(shopOpen(state) ? text.inShop : text.inLab, { n: unsoldDucks(state) }));
    // Only what every duck takes: what it wears and comes in is listed where that is chosen.
    setText(el.benchNote, tr(text.benchNeeds, { list: needList(state, duckNeeds(plainStyle())) }));
  }

  /** @param {ReturnType<typeof benchLacks>} lacks  what the bench duck is held up by */
  function updatePickers(lacks) {
    for (const button of optionButtons) {
      const kind = kindById(/** @type {string} */ (button.dataset.kind));
      const option = button.dataset.option ? optionById(kind.id, button.dataset.option) : null;
      const selected = state.bench[kind.id] === (option?.id ?? null);
      button.hidden = !!option && !isKnown(state, option);
      button.classList.toggle('is-selected', selected);
      setAttr(button, 'aria-pressed', String(selected));
      setAttr(button, 'title', optionTitle(state, kind, option));
    }
    el.stylePart.hidden = !styleKinds.some(kind => hasChoice(state, kind));
    for (const kind of styleKinds) {
      const picker = /** @type {HTMLElement | null} */ (el.pickers.querySelector(`[data-picker="${kind.id}"]`));
      const value = el.pickers.querySelector(`[data-picker-value="${kind.id}"]`);
      const premium = el.pickers.querySelector(`[data-picker-premium="${kind.id}"]`);
      const cost = el.pickers.querySelector(`[data-picker-cost="${kind.id}"]`);
      if (!picker || !value || !premium || !cost) throw new Error(`Picker for "${kind.id}" was not built.`);
      picker.hidden = !hasChoice(state, kind);
      const id = state.bench[kind.id];
      const option = id ? optionById(kind.id, id) : null;
      setText(value, option ? tr(option.name) : noneLabel(kind));
      setText(premium, option?.premium ? `+${wholeMoney(optionWorth(state, option))}` : '');
      const costs = needsMarkup(state, option, lacks);
      if (costs !== shown.costs[kind.id]) {
        shown.costs[kind.id] = costs;
        cost.innerHTML = costs;
      }
    }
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
    const html = flowMarkup(flowRows(current), signedRate, moneySign);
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
    const falling = moneySign(net) < 0;
    setText(el.rate, tr(text.netRate, { amount }));
    setText(el.barRate, tr(text.netRateShort, { amount }));
    el.rate.classList.toggle('is-falling', falling);
    el.barRate.classList.toggle('is-falling', falling);
    updateFlows(current);
  }

  /**
   * Looks at the land after a click, and otherwise once a stretch of play has passed since the last
   * time: what is dug, burnt and made there per second changes a little all the time.
   * @param {TickReport | null} report
   */
  function updateLand(report) {
    if (report) sinceLand += report.seconds;
    if (report && sinceLand < tuning.rateShownSeconds) return map.restock();
    sinceLand = 0;
    land = isIndependent(state) ? circuit(state) : null;
    map.update(land, hintFor);
  }

  /** How the power on the land stands, and where it comes from and goes. */
  function updatePower() {
    if (!land) return;
    const { most, needs, first, rest } = land.power, lacks = (/** @type {number} */ share) => share < 1 - 1e-6, isShort = lacks(first) || lacks(rest);
    const left = tr(isShort ? text.powerMissing : text.powerLeft, { n: Math.abs(most - needs) });
    setText(el.powerLeft, left);
    // On a phone the bar at the top of the screen has only room for the number.
    setText(el.barPowerLeft, signedDecimal(most - needs));
    for (const name of ['title', 'aria-label']) setAttr(el.barPower, name, `${tr(text.power)}: ${left}`);
    el.barPower.classList.toggle('is-short', isShort);
    setText(el.powerUse, lacks(first) ? tr(text.powerForFirst, { share: percent(first) }) : isShort ? tr(text.powerForRest, { share: percent(rest) }) : tr(text.powerUsed, { needs, most }));
    for (const line of [el.powerLeft, el.powerUse]) line.classList.toggle('is-short', isShort);
    const html = flowMarkup(powerRows(land), signedDecimal, rateSign);
    if (html === shown.powerFlows) return;
    shown.powerFlows = html;
    el.powerFlows.innerHTML = html;
  }

  function updateContest() {
    const explained = hintFor === 'resistance-hint:contest', knowsCentres = canBuild(state, workById('data-centre'));
    const more = tr(text.moreComputingHow, { knowsCentres });
    const said = [tr(text.resistanceHint), `${tr(text.lessResistance)} ${tr(text.lessResistanceHow)}`, `${tr(text.moreComputing)} ${more}`, tr(text.contestRests)].join('\n');
    for (const bar of el.contests) {
      bar.hidden = !isResisted(state);
      if (bar.hidden || !land) continue;
      const { tied, resistance, computing } = land;
      const all = (/** @type {string} */ selector) => /** @type {NodeListOf<HTMLElement>} */ (bar.querySelectorAll(selector));
      setAttr(bar, 'title', said);
      for (const fill of all('[data-fill]')) fill.style.width = `${(tied * 100).toFixed(1)}%`;
      for (const sum of all('[data-resistance]')) setText(sum, count(nearest(resistance)));
      for (const sum of all('[data-computing]')) setText(sum, count(computing));
      // It never ties up all of the AI, and so is never said to.
      for (const slower of all('[data-slower]')) setText(slower, tr(text.slowedBy, { share: percent(Math.min(tied, .99)) }));
      for (const help of all('[data-help]')) help.hidden = !explained;
      for (const how of all('[data-more-computing]')) setText(how, more);
      for (const ask of all('[data-action]')) setAttr(ask, 'aria-expanded', String(explained));
    }
  }

  /** Says how fast the stock of something grows or shrinks on the AI's own land, after its amount. @param {Element} row @param {number | undefined} perSecond */
  function showNetRate(row, perSecond) {
    const rate = /** @type {Element} */ (row.querySelector('[data-rate]')), sign = rateSign(perSecond ?? 0);
    setText(rate, perSecond ? tr(text.perSecond, { n: perSecond }) : '');
    rate.classList.toggle('is-in', sign > 0);
    rate.classList.toggle('is-out', sign < 0);
  }

  function updateShop() {
    // The till's card, and on a phone the bar at the top of the screen in its place.
    const funds = moneyHeld(state.funds);
    setText(el.funds, funds);
    setText(el.barFunds, funds);
    setText(el.demand, tr(text.perMinute, { n: Math.round(demand(state) * 60) }));
    const asked = percent(state.pricePercent / 100);
    setText(el.price, asked);
    // Left where it is while it stands for the price there is, since several places on it can.
    if (percentAt(Number(el.priceSlider.value)) !== state.pricePercent) el.priceSlider.value = String(stepOf(state.pricePercent));
    setAttr(el.priceSlider, 'aria-valuetext', asked);
    setDisabled(el.priceDown, steppedPrice(state, -1) === null);
    setDisabled(el.priceUp, steppedPrice(state, 1) === null);
    // Once ducks are dressed or packed a plain one hardly sells any more, and its price says little about what the shop takes in.
    const { style, packedIn } = dearestDuck(state);
    setText(el.duckCosts, tr(isPlain(style) && !packedIn ? text.plainDuckCosts : text.dearestDuckCosts, {
      price: duckPrice(state, style, packedIn), fair: duckWorth(state, style, packedIn),
    }));
    setText(el.sold, count(state.ducksSold));
    updateShelf();
  }

  /**
   * One duck for each look in stock, as far as there is room, with how many wear it, and beside it a
   * little picture of the package they are in; after them, how many looks there was no room for. The
   * look tapped last says under the shelf what it wears, what it is packed in and what it sells for,
   * until it is tapped again or sold out.
   */
  function updateShelf() {
    const waiting = shopStock(state);
    const chosen = waiting.find(look => look.place === shelfChoice);
    if (!chosen) shelfChoice = null;
    const stock = kindsOnShow(waiting, tuning.shelfRoom, shelfShows, shelfChoice);
    shelfShows = new Set(stock.map(look => look.place));
    const more = waiting.length - stock.length;
    const key = `${more}/${stock.map(look => `${look.place}×${look.n} ${duckPrice(state, look.style, look.packedIn)}`).join()}/${shelfChoice}`;
    if (key === shown.shelf) return;
    shown.shelf = key;

    changeShelf(() => {
      // A duck already on the shelf keeps its place and is not drawn again: only a look that
      // arrives pops in, between the ones around it, and one that sells out fades away at nought.
      // One that makes room for another fades away too, with the number there still are of it.
      const places = new Set(stock.map(look => String(look.place)));
      const slots = /** @type {HTMLElement[]} */ ([...el.shelf.querySelectorAll(':scope > .shelf-slot')]);
      for (const slot of slots) {
        if (places.has(/** @type {string} */ (slot.dataset.id)) || slot.classList.contains('is-leaving')) continue;
        if (!waiting.some(look => String(look.place) === slot.dataset.id)) setText(/** @type {Element} */ (slot.querySelector('.shelf-count')), count(0));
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
          slot.innerHTML = `<span class="shelf-count"></span>${duckSvg(look.style)}${look.packedIn ? packageImage(packageById(look.packedIn)) : ''}`;
          const after = [...el.shelf.children].find(other => Number(/** @type {HTMLElement} */ (other).dataset.id) > look.place);
          el.shelf.insertBefore(slot, after ?? el.shelfMore);
        }
        // A look back in stock while it was fading stays, in the place its gap kept.
        if (slot.classList.contains('is-leaving')) {
          gapOf(slot).remove();
          slot.classList.remove('is-leaving');
          slot.style.left = slot.style.top = '';
        }
        const picked = look === chosen;
        setText(/** @type {Element} */ (slot.querySelector('.shelf-count')), count(look.n));
        setAttr(slot, 'title', lookLine(look));
        setAttr(slot, 'aria-pressed', String(picked));
        slot.classList.toggle('is-selected', picked);
      }
    });
    el.shelfMore.hidden = more === 0;
    setText(el.shelfMore, tr(text.shelfMore, { n: more }));
    showShelfOrEmpty();
    el.shelfLook.hidden = !chosen;
    if (chosen) setText(el.shelfLook, lookLine(chosen));
  }

  /** The shelf while any duck stands on it, fading ones too; the line saying it is empty after. */
  function showShelfOrEmpty() {
    el.shelf.hidden = el.shelf.querySelector(':scope > .shelf-slot') === null;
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

  /** What a duck wears, what it is packed in and about what it sells for. @param {import('../game/state.js').ShelvedDuck} duck */
  function lookLine({ style, packedIn }) {
    const things = [...optionsOf(style), ...(packedIn ? [packageById(packedIn)] : [])];
    return `${things.map(thing => tr(thing.name)).join(', ')} · ${roughMoney(duckPrice(state, style, packedIn))}`;
  }

  function updateSupplies() {
    const supplies = suppliesInUse(state);
    const supplyKey = supplies.map(s => s.id).join();
    if (supplyKey !== shown.supplies) {
      shown.supplies = supplyKey;
      el.supplies.innerHTML = supplies.map(s => `
        <div class="row" data-supply="${s.id}">
          <div class="row-main">
            <div class="row-title">${iconSvg(s.icon)}${tr(s.name)} <span class="row-level" data-amount></span> <span class="row-rate" data-rate></span></div>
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
      // Nobody sells anything any more once the AI is independent.
      const sold = !isIndependent(state);
      const ordered = sold && supply.orderFlag !== undefined && hasFlag(state, supply.orderFlag);
      row.classList.toggle('is-warning', idle);
      setText(/** @type {Element} */ (row.querySelector('[data-amount]')), count(state.supplies[supply.id]));
      showNetRate(row, land?.supplies[supply.id]);
      // The foot is there while its note can show, so the warning coming and going never moves the
      // page: for vinyl while there are presses to stand idle. A bought standing order adds its switch.
      const foot = /** @type {HTMLElement} */ (row.querySelector('[data-foot]'));
      foot.hidden = !(ordered || (sold && vinyl && hasPresses(state)));
      const toggle = /** @type {HTMLElement} */ (foot.querySelector('[data-reorder]'));
      toggle.hidden = !ordered;
      /** @type {HTMLInputElement} */ (toggle.querySelector('input')).checked = reorders(state, supply);
      // The tooltip a touch screen never shows, opened by a tap on the ? instead.
      const explained = ordered && hintFor === `reorder-hint:${supply.id}`;
      /** @type {HTMLElement} */ (foot.querySelector('[data-hint]')).hidden = !explained;
      /** @type {HTMLElement} */ (toggle.querySelector('[data-action="reorder-hint"]')).setAttribute('aria-expanded', String(explained));
      setText(/** @type {Element} */ (foot.querySelector('[data-note]')), idle ? tr(text.pressesIdle) : '');
      const button = /** @type {HTMLButtonElement} */ (row.querySelector('[data-action="buy-supply"]'));
      button.hidden = !sold;
      if (!sold) continue;
      const price = batchPrice(state, supply);
      setText(button, tr(text.buyBatch, { n: supply.batchSize, price }));
      setDisabled(button, state.funds < price);
    }
  }

  /** @param {TickReport | null} report */
  function updateMachines(report) {
    sinceFigures += report ? report.seconds : Infinity;
    const isRead = sinceFigures >= tuning.rateShownSeconds;
    if (isRead) sinceFigures = 0;
    const revealed = visibleMachines(state);
    const stray = revealed.find(m => !Object.hasOwn(machineCards, cardNow(state, m)));
    if (stray) throw new Error(`Machine "${stray.id}" is offered in card "${cardNow(state, stray)}", which the page does not have.`);
    for (const [card, look] of Object.entries(machineCards)) {
      look.container.hidden = !drawMachines(card, look, revealed.filter(m => cardNow(state, m) === card), isRead);
    }
  }

  /**
   * Draws the machines offered in one card into its container, and says whether there are any.
   * @param {string} card @param {MachineCard} look @param {import('../data/machines.js').Machine[]} offered @param {boolean} isRead
   */
  function drawMachines(card, { container, markup, draw }, offered, isRead) {
    const key = offered.map(m => m.id).join(), isNew = key !== shown.machines[card];
    if (isNew) {
      shown.machines[card] = key;
      container.innerHTML = offered.map(markup).join('');
    }
    for (const machine of offered) {
      const row = container.querySelector(`[data-machine="${machine.id}"]`);
      if (!row) throw new Error(`Row for machine "${machine.id}" was not built.`);
      const owned = level(state, machine.id);
      // One with stages tells its level by the stage it reaches next, in place of what it does.
      setText(/** @type {Element} */ (row.querySelector('[data-level]')), owned && !machine.stages ? count(owned) : '');
      draw(row, machine, owned, isRead || isNew);
    }
    return offered.length > 0;
  }

  /** A machine's box among research or the upgrades. @type {MachineCard['draw']} */
  function drawBox(row, machine, owned) {
    setText(/** @type {Element} */ (row.querySelector('[data-about]')), machineAbout(state, machine, owned));
    setText(/** @type {Element} */ (row.querySelector('[data-effect]')), machineEffect(machine, owned));
    const buy = /** @type {HTMLButtonElement} */ (row.querySelector('[data-action="buy-machine"]'));
    const price = machineCost(state, machine);
    setText(buy, priceTag(price));
    setDisabled(buy, state.funds < price);
  }

  /** The row of a machine at a job. @type {MachineCard['draw']} */
  function drawRow(row, machine, owned, isRead) {
    const works = hasWork(state, machine), running = isRunning(state, machine);
    const find = (/** @type {string} */ selector) => /** @type {HTMLElement} */ (row.querySelector(selector));
    if (isIndependent(state)) offerToBuild(row, machine, owned);
    else offerToBuy(row, machine, owned);
    drawAbout(row, machine, owned);
    find('[data-still]').hidden = works;
    const table = find('[data-table]');
    table.hidden = !works;
    // All there is to say with none of it there is what one would do. The room for the rest stays, so the first one moves nothing.
    table.classList.toggle('is-none', owned === 0);
    if (works) drawModes(row, machine, running);
    drawStatus(row, machine, works && running && owned > 0);
    if (works && isRead) drawFigures(find('[data-figures]'), throughputOf(machine, running));
  }

  /** What a machine takes and makes. @param {import('../data/machines.js').Machine} machine @param {boolean} running */
  function throughputOf(machine, running) {
    if (land) return throughputOnLand(state, machine, land);
    const work = workloads.get(machine.id);
    // One that has only just been bought is taken to have all it needs until it has had time for a run.
    return throughputInFactory(state, machine, { share: running ? work?.meter.ratio() ?? 1 : 0, short: running && work ? work.short : null, mix: mixOf(machine) });
  }

  /** What a run of a machine came to lately, or when there last was one; before the first, what it would. @param {import('../data/machines.js').Machine} machine */
  function mixOf(machine) {
    const work = workloads.get(machine.id);
    if (work) work.mix = work.meter.mix() ?? work.mix;
    return work?.mix ?? mixBefore(state, machine);
  }

  /**
   * What a machine does, in a bubble its question mark opens, and for one whose table only sums up what it dresses ducks in,
   * what that is.
   * @param {Element} row @param {import('../data/machines.js').Machine} machine @param {number} owned
   */
  function drawAbout(row, machine, owned) {
    const explained = hintFor === `machine-hint:${machine.id}`, bubble = /** @type {HTMLElement} */ (row.querySelector('[data-about]'));
    bubble.hidden = !explained;
    setAttr(/** @type {Element} */ (row.querySelector('[data-action="machine-hint"]')), 'aria-expanded', String(explained));
    if (!explained) return;
    const said = [machineAbout(state, machine, owned)];
    const isDressing = machine.output?.job === 'dress' && hasWork(state, machine);
    if (isDressing) said.push(tr(text.takesLately, { names: list(inOrder(mixOf(machine)).map(id => tr(thingById(id).thing.name))) }));
    setText(bubble, said.join('\n'));
  }

  /** The buttons in the row of a machine that is bought and sold. @param {Element} row @param {import('../data/machines.js').Machine} machine @param {number} owned */
  function offerToBuy(row, machine, owned) {
    for (const action of ['build-machine', 'dismantle']) buttonOf(row, action).hidden = true;
    const buy = buttonOf(row, 'buy-machine'), sell = buttonOf(row, 'sell-machine');
    const price = machineCost(state, machine), back = owned > 0 ? resaleValue(state, machine) : null, offer = `${price} ${back}`;
    sell.hidden = back === null;
    if (buy.dataset.offer !== offer) {
      buy.dataset.offer = offer;
      buy.innerHTML = pricedMarkup(tr(text.buy), priceTag(price));
      sell.innerHTML = back === null ? '' : pricedMarkup(tr(text.sell), wholeMoney(back));
      stackIfTight(/** @type {Element} */ (buy.parentElement));
    }
    setDisabled(buy, state.funds < price);
  }

  /** @param {Element} row @param {string} action */
  const buttonOf = (row, action) => /** @type {HTMLButtonElement} */ (row.querySelector(`[data-action="${action}"]`));

  /**
   * The buttons in the row of a machine once there is nobody to buy it from or sell it to: it is built from
   * materials and gives them back when it is taken apart, which is all there is to do with those that
   * have no work any more.
   * @param {Element} row @param {import('../data/machines.js').Machine} machine @param {number} owned
   */
  function offerToBuild(row, machine, owned) {
    for (const action of ['buy-machine', 'sell-machine']) buttonOf(row, action).hidden = true;
    const make = buttonOf(row, 'build-machine'), dismantle = buttonOf(row, 'dismantle');
    const works = hasWork(state, machine), parts = machineParts(state, machine), offer = `${works} ${owned}`;
    // One more or fewer changes what the next takes and gives back.
    if (dismantle.dataset.offer !== offer) {
      dismantle.dataset.offer = offer;
      make.innerHTML = dealMarkup(tr(text.buildMachine), costMarkup(parts));
      dismantle.innerHTML = dealMarkup(tr(works ? text.dismantle : text.dismantleAll), gainMarkup(partsBack(state, machine, dismantledAtOnce(state, machine))));
    }
    make.hidden = !works;
    markCosts(state, make);
    setDisabled(make, !hasFor(state.materials, parts));
    setDisabled(dismantle, owned === 0);
  }

  /**
   * A machine's picker: Off, then each way it can work now, showing the one it is set to.
   * @param {Element} row @param {import('../data/machines.js').Machine} machine @param {boolean} running
   */
  function drawModes(row, machine, running) {
    const picker = /** @type {HTMLSelectElement} */ (row.querySelector('[data-action="machine-mode"]'));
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
   * @param {Element} row @param {import('../data/machines.js').Machine} machine @param {boolean} running
   */
  function drawStatus(row, machine, running) {
    const dot = /** @type {HTMLElement} */ (row.querySelector('[data-status]'));
    const bubble = /** @type {HTMLElement} */ (row.querySelector('[data-status-bubble]'));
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
   * What a machine without a job is good for.
   * @param {import('../data/machines.js').Machine} machine @param {number} owned
   * @param {'offer' | 'done'} [where]  on its tile, what each level does; in the list of what has
   *   been done, how often that applied and what it comes to in all
   */
  function machineEffect(machine, owned, where = 'offer') {
    if (!machine.effect) throw new Error(`Machine "${machine.id}" stands among research or the upgrades, but improves nothing.`);
    const effect = effectLine(machine.effect);
    if (where === 'offer') return tr(text.perLevel, { effect });
    return tr(text.appliedSoFar, { effect, n: owned, total: effectLine({ ...machine.effect, mul: effectAt(machine, owned) }) });
  }

  /**
   * Shows the packages there are to choose from, a row for each set, and above them the one chosen.
   * @param {ReturnType<typeof benchLacks>} lacks  what the bench duck is held up by
   */
  function updatePackaging(lacks) {
    const find = (/** @type {string} */ selector) => {
      const found = el.packaging.querySelector(selector);
      if (!found) throw new Error(`The packages were built without "${selector}".`);
      return /** @type {HTMLElement} */ (found);
    };
    el.packagingPart.hidden = packageSets.every(set => packagesHad(state, set).length === 0);
    for (const set of packageSets) {
      // Choosing leaves the buttons and their pictures as they are; only a package found adds one.
      const had = packagesHad(state, set);
      if (shown.packaging[set.id] === had.length) continue;
      shown.packaging[set.id] = had.length;
      find(`[data-set="${set.id}"]`).innerHTML = had.map(packageButton).join('');
    }
    const chosen = benchPackage(state);
    const costs = needsMarkup(state, chosen, lacks);
    if (costs !== shown.packageCosts) {
      shown.packageCosts = costs;
      find('[data-part="cost"]').innerHTML = costs;
    }
    setText(find('[data-part="name"]'), tr(chosen?.name ?? text.noPackage));
    setText(find('[data-part="percent"]'), chosen ? change(1 + packageWorth(state, chosen) / 100) : '');
    for (const button of /** @type {NodeListOf<HTMLElement>} */ (el.packaging.querySelectorAll('.option'))) {
      const selected = button.dataset.option === (chosen?.id ?? '');
      button.classList.toggle('is-selected', selected);
      setAttr(button, 'aria-pressed', String(selected));
    }
  }

  function updateMaterials() {
    const offered = materialsListed(state);
    const sold = !isIndependent(state);
    const key = offered.map(m => m.id).join();
    if (key !== shown.materials) {
      shown.materials = key;
      el.materials.innerHTML = offered.map(m => `
        <div class="row" data-material="${m.id}">
          <div class="row-main">
            <div class="row-title">${iconSvg(m.icon)}${tr(m.name)} <span class="row-level" data-amount></span> <span class="row-rate" data-rate></span></div>
            <div class="row-text" data-recipe>
              ${tr(text.madeFrom)}
              <ul class="recipe-list">${takenFor(m).map(({ id }) => `<li data-part="${id}"></li>`).join('')}</ul>
            </div>
          </div>
          <div class="row-actions">
            <button type="button" class="buy" data-action="buy-material" data-id="${m.id}"></button>
            <button type="button" class="buy" data-action="make-material" data-id="${m.id}"></button>
          </div>
        </div>`).join('');
    }
    for (const material of offered) {
      const row = el.materials.querySelector(`[data-material="${material.id}"]`);
      if (!row) throw new Error(`Row for material "${material.id}" was not built.`);
      setText(/** @type {Element} */ (row.querySelector('[data-amount]')), count(inStock(state, material.id)));
      showNetRate(row, land?.[thingById(material.id).stock][material.id]);
      const [buy, make] = /** @type {HTMLButtonElement[]} */ ([...row.querySelectorAll('button')]);
      buy.hidden = !sold;
      if (sold) {
        setText(buy, tr(text.buyBatch, { n: material.batchSize, price: materialBatchPrice(material) }));
        setDisabled(buy, state.funds < materialBatchPrice(material));
      }
      // The recipe is a list of its own rather than part of the button: a list of any length grows
      // there, where in a button it would push the card wider.
      const recipe = /** @type {HTMLElement} */ (row.querySelector('[data-recipe]'));
      recipe.hidden = !isMakeable(state, material);
      make.hidden = !isHandMade(state, material);
      for (const { id, n, name, have } of takenFor(material)) {
        const line = recipe.querySelector(`[data-part="${id}"]`);
        if (!line) throw new Error(`Recipe line for "${id}" in "${material.id}" was not built.`);
        setText(line, tr(text.amountHave, { n, name: tr(name), have }));
      }
      if (make.hidden) continue;
      setText(make, tr(text.makeGo, { n: handBatch(material).makes }));
      setDisabled(make, !canMakeByHand(state, material));
    }
  }

  /** What a material takes, and how much of it there is: for as many as are made by hand at a time, or for one run of its machine. @param {import('../data/materials.js').Material | import('../data/supplies.js').Supply} material */
  function takenFor(material) {
    const { uses, parts = {} } = isHandMade(state, material) ? handBatch(material) : recipeOf(state, material);
    return [
      ...Object.entries(uses).map(([id, n]) => ({ id, n, name: supplyById(id).name, have: state.supplies[id] ?? 0 })),
      ...Object.entries(parts).map(([id, n]) => ({ id, n, name: materialById(id).name, have: onHand(state, materialById(id)) })),
    ];
  }

  /** What there is no other use for than to burn it, the first of which is what is burnt at the moment. */
  function updateFuel() {
    const left = leftToBurn(state);
    const key = left.map(({ thing }) => thing.id).join();
    if (key !== shown.fuel) {
      shown.fuel = key;
      el.fuel.innerHTML = left.map(({ thing }) => `
        <div class="row" data-fuel="${thing.id}">
          <div class="row-main">
            <div class="row-title">${iconSvg(thing.icon)}${tr(thing.name)} <span class="row-level" data-amount></span> <span class="row-rate" data-rate></span></div>
          </div>
        </div>`).join('');
    }
    const burnt = land?.burnt ?? 0;
    left.forEach(({ thing, have }, i) => {
      const row = el.fuel.querySelector(`[data-fuel="${thing.id}"]`);
      if (!row) throw new Error(`Row for "${thing.id}" to burn was not built.`);
      setText(/** @type {Element} */ (row.querySelector('[data-amount]')), count(have));
      showNetRate(row, i === 0 ? -burnt : 0);
    });
    setText(el.fuelLasts, burnt > 0 ? tr(text.fuelLasts, { seconds: left.reduce((sum, { have }) => sum + have, 0) / burnt }) : tr(text.fuelUnused));
  }

  function updateResearch() {
    drawResearch(el.researchBox, el.researchLeft, el.research, patternCost(state), () => tr(text.researchLeft, { n: unfoundPatterns(state).length }));
    drawResearch(el.packageResearchBox, el.packageResearchLeft, el.packageResearch, packageCost(state), () => tr(text.packagesLeft, { n: unfoundPackages(state).length }));
  }

  /**
   * Shows what the next find of some research costs and how many there are to come; with nothing to
   * find, its box goes.
   * @param {HTMLElement} box @param {HTMLElement} left @param {HTMLButtonElement} button
   * @param {number | null} cost @param {() => string} howMany
   */
  function drawResearch(box, left, button, cost, howMany) {
    box.hidden = cost === null;
    if (cost === null) return;
    setText(left, howMany());
    setText(button, priceTag(cost));
    setDisabled(button, state.funds < cost);
  }

  function updateRequisitions() {
    const open = openRequisitions(state);
    const stray = open.find(r => r.card !== 'requisitions' && r.card !== 'research');
    if (stray) throw new Error(`Requisition "${stray.id}" is offered in card "${stray.card}", which the page does not have.`);
    el.requisitions.hidden = !drawRequisitions('requisitions', el.requisitions, open.filter(r => r.card === 'requisitions'));
    el.researchReqs.hidden = !drawRequisitions('research', el.researchReqs, open.filter(r => r.card === 'research'));
  }

  /**
   * Draws the open requisitions offered in one card into its list, and says whether there are any.
   * @param {string} card @param {HTMLElement} container
   * @param {import('../data/requisitions.js').Requisition[]} offered
   */
  function drawRequisitions(card, container, offered) {
    // A stage bought redraws the row, for the next stage it offers.
    const key = offered.map(r => `${r.id}:${stagesBought(state, r)}`).join();
    if (key !== shown.requisitions[card]) {
      shown.requisitions[card] = key;
      container.innerHTML = offered.map(r => {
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
      }).join('');
    }
    for (const req of offered) {
      const button = container.querySelector(`[data-requisition="${req.id}"] button`);
      if (!(button instanceof HTMLButtonElement)) throw new Error(`Row for requisition "${req.id}" was not built.`);
      setDisabled(button, state.funds < requisitionCost(state, req));
    }
    return offered.length > 0;
  }

  /**
   * Shows what the AI can improve on its own land, with more of what improved its machines before below it, in the two cards it is offered in; and above it, where nearly
   * all of that is paid for in the same, how much of it there is and what becomes of that every second.
   */
  function updateImprovements() {
    const open = openImprovements(state), improvers = openImprovers(state);
    for (const part of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('[data-improving]'))) {
      const card = /** @type {string} */ (part.dataset.improving), offered = open.filter(improvement => improvement.card === card), more = improvers.filter(machine => machine.card === card);
      const stocks = /** @type {HTMLElement} */ (document.querySelector(`[data-stocks="${card}"]`));
      stocks.hidden = part.hidden = offered.length + more.length === 0;
      if (part.hidden) continue;
      // One more bought redraws the part, for what it offers and costs next, and so does another field, for what one does for every field.
      const key = [ownFields(state).length, ...offered.map(improvement => `${improvement.id}:${timesImproved(state, improvement)}`), ...more.map(({ id }) => `${id}:${level(state, id)}`)].join();
      if (key !== shown.improvements[card]) {
        shown.improvements[card] = key;
        part.innerHTML = `<ul class="req-list">${offered.map(improvementMarkup).join('')}${more.map(improverMarkup).join('')}</ul>`;
      }
      const costs = [
        ...offered.map(improvement => ({ id: improvement.id, cost: improvementCost(state, improvement) ?? {} })),
        ...more.map(machine => ({ id: machine.id, cost: improverCost(state, machine) })),
      ];
      drawStocks(card, stocks, currencyOf[card] === undefined ? asListed(costs.flatMap(({ cost }) => Object.keys(cost))) : [currencyOf[card]]);
      for (const { id, cost } of costs) {
        const button = part.querySelector(`[data-id="${id}"]`);
        if (!(button instanceof HTMLButtonElement)) throw new Error(`Row for improvement "${id}" was not built.`);
        setDisabled(button, !hasAll(state, cost));
        markCosts(state, button);
      }
    }
  }

  /** By the card, what keeps its stock marked while that takes more than one row, for those that can be folded away. @type {Map<string, ReturnType<typeof markRows>>} */
  const stockRows = new Map([.../** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('[data-stocks][data-fold]'))]
    .map(box => [/** @type {string} */ (box.dataset.stocks), markRows(box, listening.signal)]));

  /** Shows above what a card offers how much there is of some things, and how fast that grows or shrinks. @param {string} card @param {HTMLElement} box @param {string[]} ids */
  function drawStocks(card, box, ids) {
    const key = ids.join(), isOther = key !== shown.stocks[card], find = (/** @type {string} */ selector) => /** @type {HTMLElement} */ (box.querySelector(selector));
    if (isOther) {
      shown.stocks[card] = key;
      find('[data-stock-list]').innerHTML = ids.map(id => stockedMarkup(id, '<span class="row-rate" data-rate></span>')).join('');
      const icons = box.querySelector('[data-stock-icons]');
      if (icons) icons.innerHTML = ids.map(id => iconSvg(thingById(id).thing.icon)).join('');
    }
    for (const id of ids) {
      const pill = find(`[data-stock="${id}"]`);
      setText(/** @type {Element} */ (pill.querySelector('[data-have]')), count(inStock(state, id)));
      showNetRate(pill, land?.[thingById(id).stock][id]);
    }
    if (isOther) stockRows.get(card)?.([...box.querySelectorAll('[data-stock]')].map(pill => /** @type {HTMLElement} */ (pill)));
  }

  /**
   * An improvement as a box: the works it opens the way to, or the stage it reaches next, with what it comes to by then; for one
   * that never ends, with what the next stage does by itself, as that is all there is to say of those without a name.
   * @param {import('../data/improvements.js').Improvement} improvement
   */
  function improvementMarkup(improvement) {
    const { id, name, icon, opens, stages, endless } = improvement, times = timesImproved(state, improvement);
    const stage = stages?.[times], effect = opens ? openedLine(state, id) : gainLine(state, improvement, times + 1, endless ? times : 0);
    const added = { each: addedBy(improvement, times + 1), was: addedBy(improvement, times) };
    const step = /** @type {import('../data/improvements.js').Endless} */ (endless);
    return offerMarkup({
      name: `${iconSvg(icon)}${tr(name)}`,
      about: opens ? tr(opens.text)
        : stage ? (stage.about ? tr(stage.about, added) : tr(stage.name))
        : reachedAgain(step.text, endlessTimes(improvement, times + 1)) + (step.about ? `: ${tr(step.about, added)}` : ''),
      effect: endless?.mul && !stage ? tr(text.perLevel, { effect }) : effect,
      action: 'buy-improvement', id, cost: improvementCost(state, improvement) ?? {},
    });
  }

  /** One more of what improved machines before the land was bought, as a box. @param {import('../data/machines.js').Machine} machine */
  function improverMarkup(machine) {
    const { id, name, icon } = machine, owned = level(state, id);
    return offerMarkup({
      name: `${iconSvg(icon)}${tr(name)}`, about: machineAbout(state, machine, owned), effect: machineEffect(machine, owned),
      action: 'buy-machine', id, cost: improverCost(state, machine),
    });
  }

  /** Something to be had for materials and raw supplies, as a box. @param {{ name: string, about: string, effect: string, action: string, id: string, cost: Record<string, number> }} offer */
  const offerMarkup = ({ name, about, effect, action, id, cost }) => `
      <li class="req">
        <div class="req-main">
          <div class="req-name">${name}</div>
          <div class="req-text">${about}</div>
          ${effect && `<div class="req-effect">${effect}</div>`}
        </div>
        <button type="button" class="buy" data-action="${action}" data-id="${id}">${costMarkup(cost)}</button>
      </li>`;

  /** Shows, in the card each will be in, what the next things to unlock wait for, but not what they are. */
  function updateLocks() {
    const locks = nextLocks(state);
    const stray = locks.find(({ card }) => !lockLists.has(card));
    if (stray) throw new Error(`Something is locked in card "${stray.card}", which has no list for it.`);
    for (const [card, list] of lockLists) {
      const here = locks.filter(lock => lock.card === card);
      drawLocks(list, here);
      list.hidden = here.length === 0;
    }
  }

  /** @param {HTMLElement} list @param {import('../game/locks.js').Lock[]} locks */
  function drawLocks(list, locks) {
    const rows = /** @type {HTMLCollectionOf<HTMLElement>} */ (list.children);
    for (const row of [...rows]) if (!locks.some(lock => lock.count.id === row.dataset.lock)) row.remove();
    // Those left are in order, so one that is not in its place is new. They stay as they are: built
    // again, every one of them would seem to have just come.
    locks.forEach(({ count: { id, name, isMoney }, have, goal }, i) => {
      if (rows[i]?.dataset.lock !== id) {
        const row = document.createElement('li');
        row.className = 'lock';
        row.dataset.lock = id;
        row.innerHTML = `${iconSvg(PADLOCK)}<span class="lock-name">${tr(name)}</span><span class="lock-amount"></span>
          <progress class="lock-bar" aria-label="${tr(name)}"></progress>`;
        list.insertBefore(row, rows[i] ?? null);
      }
      const figure = isMoney ? wholeMoney : count;
      setText(/** @type {Element} */ (rows[i].querySelector('.lock-amount')), tr(text.lockProgress, { have: figure(Math.floor(have)), goal: figure(goal) }));
      const bar = /** @type {HTMLProgressElement} */ (rows[i].querySelector('.lock-bar'));
      bar.max = goal;
      bar.value = have;
    });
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

  /**
   * Offers each line written since the last look as a toast, oldest first. While the player rides
   * the waves none is in sight, as it would lie over the picture and take the presses meant for it:
   * the lines written meanwhile wait until the ride stands still.
   */
  function toastNewLines() {
    const riding = waves.riding();
    el.toasts.classList.toggle('is-waiting', riding);
    if (riding) return;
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
   * fades or its × is tapped. Its heading names where the line can be read later: the log's card,
   * and on a phone, the tab that card is in.
   * @param {import('../game/state.js').LogEntry} entry
   */
  function toast(entry) {
    const message = messageOf(entry);
    if (!toastChoice.shows(message)) return;
    const item = document.createElement('div');
    item.className = 'toast';
    item.innerHTML = `
      <div class="toast-head">
        <span><span class="toast-tab">${logTab} › </span>${tr(text.logTitle)}</span>
        <button type="button" class="toast-close" data-action="toast" aria-label="${tr(text.close)}">×</button>
      </div>`;
    const line = tr(message.text, entry.params);
    item.append(line);
    el.toasts.append(item);
    const seconds = toastSeconds(toastStay, line);
    if (!Number.isFinite(seconds)) return; // up until its × is tapped
    item.classList.add('is-passing');
    item.style.setProperty('--life', `${seconds}s`);
    window.setTimeout(() => item.remove(), seconds * 1000);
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
  const jumps = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('.card-jump')]);
  /** What the tab the log is in is called. */
  const logTab = tabs.find(tab => cardsOf(tab).some(({ name }) => name === 'log'))?.querySelector('[data-text]')?.textContent;
  if (!logTab) throw new Error('The log is in no tab.');

  /** Shows one column where the tabs are in use, a phone's width; elsewhere every column shows anyway. @param {string} id */
  function chooseTab(id) {
    if (!columns.some(column => column.id === id)) throw new Error(`No column "${id}" for a tab to show.`);
    const left = openTab();
    tabScroll[left] = window.scrollY;
    if (left !== id) for (const { name, card } of cards) if (card.parentElement?.id === left) newCards.delete(name);
    looks.tab = id;
    drawTabs();
    if (left !== id) settle(byId(id));
    markNew();
    // The new tab's bar of cards and the room below its last card come first, so the place it
    // was left at can be scrolled back to.
    cardBar.refresh();
    window.scrollTo(0, tabScroll[id] ?? 0);
  }

  // The page marks the column a phone starts on.
  const startTab = columns.find(column => 'start' in column.dataset);
  if (!startTab) throw new Error('No column is marked data-start for a phone to open first.');
  // One looked at in an earlier version may be gone from the page.
  if (!columns.some(({ id }) => id === looks.tab)) looks.tab = null;

  /** The column a phone shows: the one it starts on, until a tab is chosen. */
  function openTab() {
    return looks.tab ?? /** @type {HTMLElement} */ (startTab).id;
  }

  function drawTabs() {
    const shown = openTab();
    for (const column of columns) column.classList.toggle('is-current', column.id === shown);
    document.documentElement.classList.toggle('wide-tab-open', byId(shown).querySelector(':scope > .is-wide') !== null);
    for (const tab of tabs) tab.setAttribute('aria-current', String(tab.dataset.id === shown));
  }

  /** Stops this view answering clicks, for when another takes over the page. */
  function close() {
    listening.abort();
  }

  el.toastChoices.innerHTML = choiceButtons('toasts', toastChoices, toastChoice);
  el.toastStays.innerHTML = choiceButtons('toast-stay', toastStays, toastStay);

  showDevMode();
  drawFolding();
  el.offline.checked = runsOffline;
  drawTabs();
  // Where the plan was over before the page was built, there is nothing to be seen going.
  el.plan.hidden = nextStep(state) === null;
  update(null);
  fitToWidth(el.ducksMade, listening.signal);
  for (const line of document.querySelectorAll('.picker-cost-line')) fitToWidth(/** @type {HTMLElement} */ (line), listening.signal);
  const cardBar = followCards({ bar: byId('card-bar'), board: byId('board'), topBar: el.topBar, signal: listening.signal });
  const hand = spreadBoard(byId('board'), {
    above: /** @type {HTMLElement} */ (document.querySelector('.masthead')), glide, arrangements, arranged: hooks.keepArrangements, changed: cardBar.refresh, signal: listening.signal,
  });
  carryCards(byId('board'), hand, listening.signal);
  return { update, saved, close, openSettings, openNews, toast, catchingUp };
}

/**
 * A setting's choices as radio buttons, as markup; each calls the action with its own id as the value.
 * @template {{ id: string, label: import('../lang.js').Localized }} Choice
 * @param {string} action
 * @param {Choice[]} choices
 * @param {Choice} chosen
 */
function choiceButtons(action, choices, chosen) {
  return choices.map(choice => `
    <label class="toggle">
      <input type="radio" name="${action}" value="${choice.id}" data-action="${action}"${choice === chosen ? ' checked' : ''}>
      <span>${tr(choice.label)}</span>
    </label>`).join('');
}

/**
 * The rows of a breakdown, as markup, each with how much comes in or goes out; a dash where that shows as none.
 * @param {import('./flows.js').FlowRow[]} rows @param {(amount: number) => string} signed  an amount with its sign
 * @param {(amount: number) => number} signOf  which way it goes as shown
 */
function flowMarkup(rows, signed, signOf) {
  return rows.map(({ level, depth, label, rate }) => {
    const sign = signOf(rate);
    const amount = sign === 0 ? '<span class="flow-amount">—</span>' : `<span class="flow-amount ${sign > 0 ? 'is-in' : 'is-out'}">${signed(rate)}</span>`;
    return `<div class="flow flow-${level} flow-depth-${depth}"><span>${label}</span>${amount}</div>`;
  }).join('');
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

/** What an effect comes to: how many of what counts whole things, or how much more or less of anything else. @param {{ stat: string, mul: number }} effect */
function effectLine(effect) {
  const n = effectCount(effect);
  return `${n === null ? change(effect.mul) : count(n)} ${tr(statLabel(effect.stat))}`;
}

/**
 * What an improvement does to its stat once it has been bought so often, or only since it had been some of these times; for one
 * that does something for every field, what all of them come to, and what they came to before.
 * @param {import('../game/state.js').GameState} state @param {import('../data/improvements.js').Improvement} improvement @param {number} times @param {number} [since]
 */
function gainLine(state, improvement, times, since = 0) {
  const each = addedBy(improvement, times);
  if (each > 0) return tr(text.fieldsSpeedUp, { icon: iconSvg(fieldIcon), n: ownFields(state).length, now: spedByFields(state, each), was: spedByFields(state, addedBy(improvement, since)) });
  return effectLine({ stat: /** @type {string} */ (improvement.stat), mul: improvedBy(improvement, times) / improvedBy(improvement, since) });
}

/** The plants a piece of research opens the way to, and the power each gives in the first sector. @param {import('../game/state.js').GameState} state @param {string} improvementId */
function openedLine(state, improvementId) {
  return works.flatMap(work => (work.gives && work.research === improvementId ? [tr(text.givesPower, { name: tr(work.name), gives: powerFrom(state, work) })] : [])).join(' · ');
}

/**
 * A machine at a job as a row in a card of nothing but machines: what it is, a table of what it takes and makes
 * with how it works on the frame, and below that the buttons.
 * @param {import('../data/machines.js').Machine} m
 */
function rowMarkup(m) {
  if (!m.output) throw new Error(`Machine "${m.id}" is at no job, so there is nothing to say of it in a row.`);
  return `
        <div class="row machine-row" data-machine="${m.id}">
          <div class="machine-head">
            <div class="row-title">${iconSvg(m.icon)}${tr(m.name)} <span class="row-level" data-level></span></div>
            <button type="button" class="status-dot" data-action="status-hint" data-id="${m.id}" data-status aria-expanded="false" hidden></button>
            <button type="button" class="hint-button machine-ask" data-action="machine-hint" data-id="${m.id}" aria-label="${tr(text.machineAsk)}" aria-expanded="false">?</button>
            <span class="hint-bubble machine-about" role="tooltip" data-about hidden></span>
            <span class="hint-bubble status-bubble" role="tooltip" data-status-bubble hidden></span>
          </div>
          <div class="machine-table" data-table>
            <select class="mode-picker" data-action="machine-mode" data-id="${m.id}" aria-label="${tr(text.machineMode)}"></select>
            ${figureHeads()}
            <div class="figures" data-figures></div>
          </div>
          <p class="machine-still" data-still hidden>${tr(text.noWork)}</p>
          <div class="row-actions">
            <button type="button" class="buy sell" data-action="sell-machine" data-id="${m.id}"></button>
            <button type="button" class="buy sell" data-action="dismantle" data-id="${m.id}"></button>
            <button type="button" class="buy" data-action="buy-machine" data-id="${m.id}"></button>
            <button type="button" class="buy" data-action="build-machine" data-id="${m.id}"></button>
          </div>
        </div>`;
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
          <button type="button" class="buy" data-action="buy-machine" data-id="${m.id}"></button>
        </li>`;
}

/**
 * Counts what each machine did in a step against what it had time for, and keeps what it last ran
 * short of.
 * @param {TickReport} report
 */
function recordWorkloads(report) {
  if (report.seconds === 0) return; // time stands still
  for (const machine of machines) {
    if (!machine.output) continue;
    let work = workloads.get(machine.id);
    if (!work) {
      work = { meter: stretchMeter(tuning.workloadSeconds), short: null, mix: null };
      workloads.set(machine.id, work);
    }
    const runs = report.runs[machine.id];
    work.meter.record(report.seconds, runs?.done ?? 0, runs?.due ?? 0, runs?.came);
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
        <span><span class="picker-label">${tr(kind.label)}:</span> <span data-picker-value="${kind.id}"></span></span>
        <span class="picker-premium" data-picker-premium="${kind.id}"></span>
      </div>
      <div class="picker-cost"><span class="picker-cost-line" data-picker-cost="${kind.id}"></span></div>
      <div class="picker-options" role="group" aria-label="${tr(kind.label)}">
        ${kind.optional ? optionButton(kind, null) : ''}
        ${kind.options.map(option => optionButton(kind, option)).join('')}
      </div>
    </div>`).join('');
}

/**
 * One picker for all packages, like those for what a duck wears: a row for each set, and beside the
 * rows the one choice for none. @param {HTMLElement} container
 */
function buildPackaging(container) {
  const places = 1 + Math.max(...packageSets.map(set => set.packages.length));
  container.innerHTML = `
    <div class="picker">
      <div class="picker-head">
        <span data-part="name"></span>
        <span class="picker-premium" data-part="percent"></span>
      </div>
      <div class="picker-cost"><span class="picker-cost-line" data-part="cost"></span></div>
      <div class="package-rows" style="--rows: ${packageSets.length}; --places: ${places}" role="group" aria-label="${tr(text.packagingTitle)}">
        ${packageButton(null)}
        ${packageSets.map(set => `<div class="package-row" role="group" aria-label="${tr(set.name)}" data-set="${set.id}"></div>`).join('')}
      </div>
    </div>`;
}

/** @param {import('../data/packages.js').Package | null} pack  null for "none" */
function packageButton(pack) {
  const name = tr(pack?.name ?? text.noPackage);
  return `<button type="button" class="option${pack ? '' : ' option-none'}" data-action="pick-package"
      data-option="${pack?.id ?? ''}" aria-label="${name}" title="${name}">
      ${pack ? packageImage(pack) : noPackageSign}
    </button>`;
}

/**
 * What a stage is called that is reached so many times. Reached again, it also says how often, and that there is no
 * end to it; the first time it is still one of those to unlock.
 * @param {import('../lang.js').Localized} name @param {number} times  at least one
 */
const reachedAgain = (name, times) => (times > 1 ? tr(text.stageEndless, { stage: tr(name), times }) : tr(name));

/** What the stage a machine with stages is at on a level is called. @param {import('../data/machines.js').Machine} machine @param {number} level  at least one */
function stageName(machine, level) {
  const { stage, times } = stageAt(machine, level);
  return reachedAgain(stage.name, times);
}

/**
 * The stages a machine with stages has reached, in order.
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
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine @param {number} owned
 */
function machineAbout(state, machine, owned) {
  if (machine.stages) return stageName(machine, owned + 1);
  if (machine.textOnLand && isIndependent(state)) return tr(machine.textOnLand);
  if (!machine.text) throw new Error(`Machine "${machine.id}" says neither what it does nor what its stages are.`);
  return tr(machine.text) + (machine.textInstead && hasInstead(state, machine) ? ` ${tr(machine.textInstead)}` : '');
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
 * What a duck takes to wear an option or to go into a package, each thing with its picture; for one
 * it is held up by, also how much there is of it. Nothing for an option that takes nothing.
 * @param {GameState} state
 * @param {Parameters<typeof optionNeeds>[0] | null} option  null for none of its kind
 * @param {ReturnType<typeof benchLacks>} lacks  what the bench duck is held up by
 */
function needsMarkup(state, option, lacks) {
  const needs = option ? optionNeeds(option) : [];
  return needs.map(need => needMarkup(need, lacks.has(needed(need)) ? needOnHand(state, need) : undefined)).join('');
}

/**
 * One thing a choice takes, with its picture.
 * @param {import('../game/derived.js').Need} need
 * @param {number} [have]  how much there is of it, for one there is too little of
 */
function needMarkup(need, have) {
  const { name, icon } = needed(need);
  const amount = { n: need.n, name: tr(name) };
  return have === undefined
    ? `<span class="picker-need">${iconSvg(icon)}${tr(text.amount, { ...amount, n: countAsked(amount.n) })}</span>`
    : `<span class="picker-need is-lacking">${iconSvg(icon)}${tr(text.amountHave, { ...amount, have })}</span>`;
}

/**
 * Some needs in a row, each with how much there is of it.
 * @param {GameState} state @param {import('../game/derived.js').Need[]} needs
 */
function needList(state, needs) {
  return list(needs.map(need => tr(text.amountHave, { n: need.n, name: tr(needed(need).name), have: needOnHand(state, need) })));
}

/**
 * @param {GameState} state
 * @param {import('../data/styles.js').StyleKind} kind
 * @param {import('../data/styles.js').StyleOption | null} option
 */
function optionTitle(state, kind, option) {
  if (!option) return noneLabel(kind);
  const parts = [tr(option.name)];
  const needs = optionNeeds(option);
  if (needs.length > 0) parts.push(tr(text.fromRecipe, { list: needList(state, needs) }));
  if (option.premium) parts.push(tr(text.optionAdds, { premium: optionWorth(state, option) }));
  return parts.join(' · ');
}

/** @param {string} id */
function byId(id) {
  const found = document.getElementById(id);
  if (!found) throw new Error(`The page has no element #${id}.`);
  return found;
}
