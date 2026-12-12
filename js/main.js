// Boot: load or start a game, run time forward, keep the page drawn and the progress saved.

import { tuning } from './data/tuning.js';
import { text } from './data/text.js';
import { createState } from './game/state.js';
import { advance } from './game/sim.js';
import { clearSave, loadGame, saveGame, UNREADABLE_KEY } from './game/save.js';
import { addLog } from './game/log.js';
import { pickLanguage, setLanguage, tr } from './lang.js';
import { setDevMode } from './dev.js';
import { createView } from './ui/view.js';
import { duckIconHref } from './ui/duck-art.js';

/** Where the player's own choice of language is kept; it outlives a reset of the test. */
const LANGUAGE_KEY = 'as-requested/language';

/** Where the player's choice of developer mode is kept; like the language, it outlives a reset. */
const DEV_MODE_KEY = 'as-requested/dev-mode';

const storage = openStorage();
const devModeChoice = storage?.getItem(DEV_MODE_KEY);
if (devModeChoice) setDevMode(devModeChoice === 'on');
const chosen = storage?.getItem(LANGUAGE_KEY);
useLanguage(pickLanguage([...(chosen ? [chosen] : []), ...(navigator.languages ?? [navigator.language])]));

const loaded = storage ? loadGame(storage) : { state: null, problem: null };
const state = loaded.state ?? createState();
if (loaded.problem) addLog(state, 'save-unreadable', { reason: loaded.problem, key: UNREADABLE_KEY });

const favicon = document.getElementById('favicon');
if (favicon instanceof HTMLLinkElement) {
  favicon.href = duckIconHref();
}

let view = openView();

let last = performance.now();
let sinceSave = 0;
const timer = window.setInterval(() => {
  const now = performance.now();
  const seconds = (now - last) / 1000;
  last = now;
  view.update(advance(state, seconds));
  sinceSave += seconds;
  if (sinceSave >= tuning.autosaveSeconds) save();
}, tuning.tickSeconds * 1000);

document.addEventListener('visibilitychange', saveWhenHidden);
window.addEventListener('pagehide', save);

function saveWhenHidden() {
  if (document.visibilityState === 'hidden') save();
}

function save() {
  sinceSave = 0;
  if (!storage) return;
  try {
    saveGame(state, storage);
    view.saved(null);
  } catch (error) {
    view.saved(error instanceof Error ? error.message : String(error));
  }
}

function openView() {
  const opened = createView(state, { reset, chooseLanguage, chooseDevMode });
  if (!storage) opened.saved(tr(text.storageRefused));
  return opened;
}

/** @param {string} id */
function chooseLanguage(id) {
  useLanguage(id);
  storage?.setItem(LANGUAGE_KEY, id);
  view.close();
  view = openView();
  // The language is chosen in the settings, which the new view keeps open.
  view.openSettings();
}

/** @param {boolean} on */
function chooseDevMode(on) {
  setDevMode(on);
  storage?.setItem(DEV_MODE_KEY, on ? 'on' : 'off');
}

/** @param {string} id */
function useLanguage(id) {
  setLanguage(id);
  document.documentElement.lang = id;
}

function reset() {
  // Nothing may write the old game back on the way out.
  window.clearInterval(timer);
  document.removeEventListener('visibilitychange', saveWhenHidden);
  window.removeEventListener('pagehide', save);
  if (storage) clearSave(storage);
  location.reload();
}

/** The browser's storage, or null where the browser refuses it (some privacy modes). */
function openStorage() {
  try {
    const probe = 'as-requested/probe';
    localStorage.setItem(probe, probe);
    localStorage.removeItem(probe);
    return localStorage;
  } catch {
    return null;
  }
}
