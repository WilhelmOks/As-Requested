// Boot: load or start a game, run time forward, keep the page drawn and the progress saved.

import { tuning } from './data/tuning.js';
import { createState } from './game/state.js';
import { advance } from './game/sim.js';
import { clearSave, loadGame, saveGame } from './game/save.js';
import { addLog } from './game/log.js';
import { plainStyle } from './game/style.js';
import { createView } from './ui/view.js';
import { duckSvg } from './ui/duck-art.js';

const storage = openStorage();
const loaded = storage ? loadGame(storage) : { state: null, problem: null };
const state = loaded.state ?? createState();
if (loaded.problem) addLog(state, loaded.problem);

const favicon = document.getElementById('favicon');
if (favicon instanceof HTMLLinkElement) {
  favicon.href = `data:image/svg+xml,${encodeURIComponent(duckSvg(plainStyle()))}`;
}

const view = createView(state, { reset });
if (!storage) view.saved('this browser is not allowing the page to store anything, so progress ends when the tab closes.');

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
