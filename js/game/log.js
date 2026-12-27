import { tuning } from '../data/tuning.js';
import { messages } from '../data/messages.js';

/**
 * Writes a line to the system log, newest first, dropping the oldest past the log's length.
 * @param {import('./state.js').GameState} state
 * @param {string} id  a message in data/messages.js
 * @param {object} [params]  values the message's text is built from
 * @returns {import('./state.js').LogEntry} the line written
 */
export function addLog(state, id, params) {
  if (!messages.some(message => message.id === id)) throw new Error(`There is no log message "${id}".`);
  const entry = params ? { time: state.time, id, params } : { time: state.time, id };
  state.log.unshift(entry);
  if (state.log.length > tuning.logLength) state.log.length = tuning.logLength;
  return entry;
}

/**
 * Writes a line that is written only once in a game, unless it has been.
 * @param {import('./state.js').GameState} state @param {string} id
 * @param {object} [params]  values its text is built from
 * @returns {boolean} whether it was written now
 */
export function logOnce(state, id, params) {
  if (state.firedMessages.includes(id)) return false;
  state.firedMessages.push(id);
  addLog(state, id, params);
  return true;
}

/**
 * Writes the lines that wait for an hour of the player's clock. To be called only while they are
 * there to see it, since the lines say so.
 * @param {import('./state.js').GameState} state @param {Date} now
 */
export function noticeHour(state, now) {
  for (const { id, atHour } of messages) {
    if (atHour === now.getHours()) logOnce(state, id);
  }
}
