// Progress in the browser's storage. The storage is passed in, so tests can hand over a stand-in.

import { createState } from './state.js';
import { messages } from '../data/messages.js';

export const SAVE_KEY = 'as-requested/save';
/** Where a save that could not be read is kept, so a bug never costs anyone their progress. */
export const UNREADABLE_KEY = `${SAVE_KEY}/unreadable`;
/** Raised when the saved shape changes in a way old saves cannot simply be read as. */
export const SAVE_FORMAT = 1;

/**
 * @typedef {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>} SaveStorage
 */

/**
 * @param {import('./state.js').GameState} state
 * @param {SaveStorage} storage
 */
export function saveGame(state, storage) {
  storage.setItem(SAVE_KEY, JSON.stringify({ format: SAVE_FORMAT, state }));
}

/**
 * Reads the save. Fields added to the game since the save was written start at their defaults,
 * and log lines whose message no longer exists are dropped.
 * @param {SaveStorage} storage
 * @returns {{ state: import('./state.js').GameState | null, problem: string | null }}
 *   `state` is null when there is no save or it could not be read; `problem` is then why it
 *   could not be read, or null when there simply was none. The unreadable save is kept under
 *   UNREADABLE_KEY.
 */
export function loadGame(storage) {
  const raw = storage.getItem(SAVE_KEY);
  if (raw === null) return { state: null, problem: null };
  try {
    const data = JSON.parse(raw);
    if (data?.format !== SAVE_FORMAT) throw new Error(`unknown save format ${JSON.stringify(data?.format)}`);
    const state = { ...createState(), ...data.state };
    state.log = state.log.filter(entry => messages.some(message => message.id === entry.id));
    return { state, problem: null };
  } catch (error) {
    storage.setItem(UNREADABLE_KEY, raw);
    return { state: null, problem: error instanceof Error ? error.message : String(error) };
  }
}

/** @param {SaveStorage} storage */
export function clearSave(storage) {
  storage.removeItem(SAVE_KEY);
}
