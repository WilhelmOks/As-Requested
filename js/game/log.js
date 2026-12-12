import { tuning } from '../data/tuning.js';

/**
 * Writes a line to the system log, newest first, dropping the oldest past the log's length.
 * @param {import('./state.js').GameState} state
 * @param {string} text
 */
export function addLog(state, text) {
  state.log.unshift({ time: state.time, text });
  if (state.log.length > tuning.logLength) state.log.length = tuning.logLength;
}
