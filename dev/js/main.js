// Boot: load or start a game, run time forward, keep the page drawn and the progress saved.

import { tuning } from './data/tuning.js';
import { text } from './data/text.js';
import { createState } from './game/state.js';
import { advance } from './game/sim.js';
import { hasBegun } from './game/derived.js';
import { bringBackBeforeLand, clearSave, hasBeforeLand, keepBeforeLand, loadGame, saveGame, UNREADABLE_KEY } from './game/save.js';
import { addLog, noticeHour } from './game/log.js';
import { gameNearLand } from './game/near-land.js';
import { gameNearWorld } from './game/near-world.js';
import { logTimeAway, timeOwed, wentAway } from './game/away.js';
import { pickLanguage, setLanguage, tr } from './lang.js';
import { keepDevModeOn, setDevMode, setFreeClicks } from './dev.js';
import { newsWaits, noteNewsRead } from './news.js';
import { inDevelopment, storageFor } from './storage.js';
import { createView } from './ui/view.js';
import { arrangementsFrom } from './ui/arrangement.js';
import { looksFrom } from './ui/looks.js';
import { toastChoiceFrom, toastStayFrom } from './ui/toasts.js';
import { showBriefing } from './ui/briefing.js';
import { listenForInstall } from './ui/install.js';
import { watchForNewVersion } from './ui/new-version.js';
import { duckIconHref } from './ui/duck-art.js';

/** Where the player's own choice of language is kept; it outlives a reset of the test. */
const LANGUAGE_KEY = 'as-requested/language';

/** Where the player's choice of developer mode is kept; like the language, it outlives a reset. */
const DEV_MODE_KEY = 'as-requested/dev-mode';

/** Where the choice of whether developer mode has things come free is kept; it outlives a reset too. */
const FREE_CLICKS_KEY = 'as-requested/free-clicks';

/** Where the cards the player folded are kept; like the language, they outlive a reset. */
const FOLDED_KEY = 'as-requested/folded';

/** Where the parts of cards the player folded are kept; they outlive a reset too. */
const FOLDED_PARTS_KEY = 'as-requested/folded-parts';

/** Where the player's arrangements of the cards are kept; they outlive a reset too. */
const ARRANGEMENTS_KEY = 'as-requested/arrangements';

/** Where the player's choice to keep one card open at a time is kept; it outlives a reset too. */
const ONE_OPEN_KEY = 'as-requested/one-open';

/** Where the player's choice of which log lines come up as toasts is kept; it outlives a reset too. */
const TOASTS_KEY = 'as-requested/toasts';

/** Where the player's choice of how long a toast stays up is kept; it outlives a reset too. */
const TOAST_STAY_KEY = 'as-requested/toast-stay';

/** Where the player's choice of whether the factory runs on while the game is closed is kept; it outlives a reset too. */
const OFFLINE_KEY = 'as-requested/offline';

/** Where what the player looks at is kept; it goes with the game, so it does not outlive a reset. */
const LOOKS_KEY = 'as-requested/looks';

const storage = openStorage();
const devModeChoice = storage?.getItem(DEV_MODE_KEY);
if (devModeChoice) setDevMode(devModeChoice === 'on');
if (storage?.getItem(FREE_CLICKS_KEY) === 'off') setFreeClicks(false);
if (inDevelopment(location.pathname)) keepDevModeOn();
const chosen = storage?.getItem(LANGUAGE_KEY);
useLanguage(pickLanguage([...(chosen ? [chosen] : []), ...(navigator.languages ?? [navigator.language])]));

/** @type {import('./ui/folding.js').Folding} */
let folding = {
  folded: namesIn(storage?.getItem(FOLDED_KEY)),
  oneOpen: storage?.getItem(ONE_OPEN_KEY) === 'on',
  foldedParts: namesIn(storage?.getItem(FOLDED_PARTS_KEY)),
};

const arrangements = arrangementsFrom(storage?.getItem(ARRANGEMENTS_KEY));

let toastChoice = toastChoiceFrom(storage?.getItem(TOASTS_KEY));
let toastStay = toastStayFrom(storage?.getItem(TOAST_STAY_KEY));

/** Whether time spent with the game closed is run when it is opened again: only where the player turned that on. */
let runsOffline = storage?.getItem(OFFLINE_KEY) === 'on';

/** Whether time stands still, which only developer mode can have it do; a reload sets it running again. */
let paused = false;

const loaded = storage ? loadGame(storage) : { state: null, asOf: null, problem: null };
const state = loaded.state ?? createState();
const looks = looksFrom(loaded.state && storage?.getItem(LOOKS_KEY));
const unreadable = loaded.problem ? addLog(state, 'save-unreadable', { reason: loaded.problem, key: UNREADABLE_KEY }) : null;

/** Whether the player is still to be shown what is new in the game. */
let newsWaiting = storage !== null && newsWaits(storage, loaded.state !== null);

/** Game seconds that have passed and not been run yet; the ticks run them off. */
let owed = 0;
/** Whether more time has passed since the player was last here than the factory runs on alone. */
let stoodStill = false;
// A clock put back since the save owes nothing.
if (runsOffline && loaded.asOf !== null) owe(Math.max(0, (Date.now() - loaded.asOf) / 1000));

/**
 * What the game stood at when the player went away — closed it, or put it out of sight — until
 * they are back and the time they were away has been run and summed up in the log; null while
 * they are here.
 * @type {import('./game/away.js').AwayStart | null}
 */
let away = owed > 0 ? wentAway(state) : null;

listenForInstall();
watchForNewVersion();

const favicon = document.getElementById('favicon');
if (favicon instanceof HTMLLinkElement) {
  favicon.href = duckIconHref();
}

/** @type {ReturnType<typeof createView>} */
let view;
let last = 0;
let sinceSave = 0;
let timer = 0;

if (hasBegun(state)) begin();
else showBriefing(begin, rememberLanguage);

/** Builds the page and sets time running; a new test does this once its task is accepted. */
function begin() {
  view = openView();
  // Written before there was a page, it comes up as soon as there is one.
  if (unreadable) view.toast(unreadable);
  last = performance.now();
  timer = window.setInterval(tick, tuning.tickSeconds * 1000);
  document.addEventListener('visibilitychange', saveWhenHidden);
  document.addEventListener('visibilitychange', noteAway);
  window.addEventListener('pagehide', save);
}

/** Takes on time that has passed, to be run off by the ticks. @param {number} seconds */
function owe(seconds) {
  const next = timeOwed(owed, seconds, runsOffline);
  owed = next.owed;
  stoodStill ||= next.stoodStill;
}

function tick() {
  const now = performance.now();
  const seconds = (now - last) / 1000;
  last = now;
  if (!paused) owe(seconds);
  const until = now + tuning.catchUpWorkSeconds * 1000;
  const report = advance(state, owed, () => performance.now() < until);
  owed -= report.seconds;
  if (owed === 0 && document.visibilityState === 'visible') {
    if (away) logTimeAway(state, away, stoodStill);
    away = null;
    stoodStill = false;
    noticeHour(state, new Date());
  }
  view.update(report);
  view.catchingUp(owed);
  if (newsWaiting && owed === 0) {
    newsWaiting = false;
    view.openNews();
  }
  sinceSave += seconds;
  if (sinceSave >= tuning.autosaveSeconds) save();
}

function saveWhenHidden() {
  if (document.visibilityState === 'hidden') save();
}

/**
 * Notes the moment the player puts the game out of sight. Where they were away already — it was
 * opened onto time still being caught up — the earlier moment stands.
 */
function noteAway() {
  if (document.visibilityState === 'hidden' && !away) away = wentAway(state);
}

function save() {
  sinceSave = 0;
  if (!storage) return;
  try {
    // Time still owed is not in the saved game yet, so the save is as of that much earlier.
    saveGame(state, storage, Date.now() - owed * 1000);
    storage.setItem(LOOKS_KEY, JSON.stringify(looks));
    view.saved(null);
  } catch (error) {
    view.saved(error instanceof Error ? error.message : String(error));
  }
}

function openView() {
  const hooks = {
    reset, chooseLanguage, chooseDevMode, chooseFreeClicks, chooseFolding, keepArrangements, chooseToasts, chooseToastStay, chooseOffline, stopCatchingUp, newsRead,
    landIsBought, canGoBack: () => storage !== null && hasBeforeLand(storage), goBack,
    skipTo: storage && skipTo, startWith: storage && startWith, isPaused: () => paused, pause,
  };
  const opened = createView(state, hooks, folding, toastChoice, toastStay, runsOffline, looks, arrangements);
  if (!storage) opened.saved(tr(text.storageRefused));
  return opened;
}

/** @param {string} id */
function chooseLanguage(id) {
  rememberLanguage(id);
  view.close();
  view = openView();
  // The language is chosen in the settings, which the new view keeps open.
  view.openSettings();
}

/** @param {boolean} on */
function chooseFreeClicks(on) {
  setFreeClicks(on);
  storage?.setItem(FREE_CLICKS_KEY, on ? 'on' : 'off');
}

/** @param {boolean} on */
function chooseDevMode(on) {
  setDevMode(on);
  storage?.setItem(DEV_MODE_KEY, on ? 'on' : 'off');
  // The button to set time running again goes with it.
  if (!on) pause(false);
}

/** Has time stand still, or run again. What the player does meanwhile still counts. @param {boolean} on */
function pause(on) {
  paused = on;
}

/** @param {import('./ui/folding.js').Folding} next */
function chooseFolding(next) {
  folding = next;
  storage?.setItem(FOLDED_KEY, next.folded.join(','));
  storage?.setItem(ONE_OPEN_KEY, next.oneOpen ? 'on' : 'off');
  storage?.setItem(FOLDED_PARTS_KEY, next.foldedParts.join(','));
}

function keepArrangements() {
  storage?.setItem(ARRANGEMENTS_KEY, JSON.stringify(arrangements));
}

/** The names in a list kept as text, none where nothing was kept. @param {string | null | undefined} kept */
function namesIn(kept) {
  return (kept ?? '').split(',').filter(Boolean);
}

/** @param {string} id */
function chooseToasts(id) {
  toastChoice = toastChoiceFrom(id);
  storage?.setItem(TOASTS_KEY, id);
}

/** @param {string} id */
function chooseToastStay(id) {
  toastStay = toastStayFrom(id);
  storage?.setItem(TOAST_STAY_KEY, id);
}

/** Lets go of the time still owed: the game plays on from as far as it has caught up, and the next save is as of now. */
function stopCatchingUp() {
  owed = 0;
  // Not run as far as that, the factory did not stop by itself.
  stoodStill = false;
}

function newsRead() {
  if (storage) noteNewsRead(storage);
}

/** Takes effect the next time the player is back, which is when time spent away is run. @param {boolean} on */
function chooseOffline(on) {
  runsOffline = on;
  storage?.setItem(OFFLINE_KEY, on ? 'on' : 'off');
}

/** Uses the language the player picked, and keeps the choice for their next visit. @param {string} id */
function rememberLanguage(id) {
  useLanguage(id);
  storage?.setItem(LANGUAGE_KEY, id);
}

/** @param {string} id */
function useLanguage(id) {
  setLanguage(id);
  document.documentElement.lang = id;
}

function reset() {
  leaveGame();
  if (storage) clearSave(storage);
  location.reload();
}

/** Stops the game for the page to be loaded with another: nothing may write this one back on the way out. */
function leaveGame() {
  window.clearInterval(timer);
  document.removeEventListener('visibilitychange', saveWhenHidden);
  document.removeEventListener('visibilitychange', noteAway);
  window.removeEventListener('pagehide', save);
  storage?.removeItem(LOOKS_KEY);
}

/** Called right before the land is bought in developer mode, for which the game is kept as it still stands. */
function landIsBought() {
  if (!storage) return;
  try {
    keepBeforeLand(state, storage);
  } catch (error) {
    view.saved(error instanceof Error ? error.message : String(error));
  }
}

/** Goes back to the game from before the land was bought. */
function goBack() {
  if (!storage) throw new Error('Without storage no game was kept to go back to.');
  leaveGame();
  bringBackBeforeLand(storage);
  location.reload();
}

/** The ready-made games: moments before the land can be paid for, and before the last field of the first sector is taken. @type {Record<string, () => import('./game/state.js').GameState>} */
const readyMade = { land: gameNearLand, world: gameNearWorld };

/** Puts a ready-made game in place of this one. @param {string} where */
function skipTo(where) {
  if (!storage) throw new Error('Without storage there is no game to put another in place of.');
  if (!readyMade[where]) throw new Error(`There is no ready-made game before "${where}".`);
  startWith(readyMade[where]());
}

/**
 * Puts another game in place of this one. No time has gone by for it since it was saved, or one
 * read from a file would bring that in again whenever it is.
 * @param {import('./game/state.js').GameState} other
 */
function startWith(other) {
  if (!storage) throw new Error('Without storage there is no game to put another in place of.');
  leaveGame();
  saveGame(other, storage, Date.now());
  location.reload();
}

/** The browser's storage, or null where the browser refuses it (some privacy modes). */
function openStorage() {
  try {
    const probe = 'as-requested/probe';
    localStorage.setItem(probe, probe);
    localStorage.removeItem(probe);
    return storageFor(localStorage, location.pathname);
  } catch {
    return null;
  }
}
