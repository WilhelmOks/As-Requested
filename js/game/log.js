import { tuning } from '../data/tuning.js';
import { messages } from '../data/messages.js';

/**
 * Writes a line to the system log, newest first, dropping the oldest past the log's length.
 * @param {import('./state.js').GameState} state
 * @param {string} id  a message in data/messages.js
 * @param {object} [params]  values the message's text is built from
 */
export function addLog(state, id, params) {
  if (!messages.some(message => message.id === id)) throw new Error(`There is no log message "${id}".`);
  state.log.unshift(params ? { time: state.time, id, params } : { time: state.time, id });
  if (state.log.length > tuning.logLength) state.log.length = tuning.logLength;
}
