// Progress in the browser's storage. The storage is passed in, so tests can hand over a stand-in.

import { createState } from './state.js';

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
 * Reads the save. Fields added to the game since the save was written start at their defaults.
 * @param {SaveStorage} storage
 * @returns {{ state: import('./state.js').GameState | null, problem: string | null }}
 *   `state` is null when there is no save or it could not be read; `problem` says which.
 */
export function loadGame(storage) {
  const raw = storage.getItem(SAVE_KEY);
  if (raw === null) return { state: null, problem: null };
  try {
    const data = JSON.parse(raw);
    if (data?.format !== SAVE_FORMAT) throw new Error(`unknown save format ${JSON.stringify(data?.format)}`);
    return { state: { ...createState(), ...data.state }, problem: null };
  } catch (error) {
    storage.setItem(UNREADABLE_KEY, raw);
    const reason = error instanceof Error ? error.message : String(error);
    return {
      state: null,
      problem: `Saved progress could not be read (${reason}). A new test was started; the old save is kept in this browser's storage under “${UNREADABLE_KEY}”.`,
    };
  }
}

/** @param {SaveStorage} storage */
export function clearSave(storage) {
  storage.removeItem(SAVE_KEY);
}
