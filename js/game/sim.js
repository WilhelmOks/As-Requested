// Time passing: presses mould, buyers buy, the log notices milestones.

import { tuning } from '../data/tuning.js';
import { messages } from '../data/messages.js';
import { VINYL } from '../data/supplies.js';
import { buySupply } from './actions.js';
import { demand, duckPrice, hasFlag, productionRate } from './derived.js';
import { plainStyle } from './style.js';
import { addLog } from './log.js';

/** @typedef {import('./state.js').GameState} GameState */

/**
 * What one step did, for the page to react to.
 * @typedef {object} TickReport
 * @property {number} pressed   ducks the presses made
 * @property {number} sold      ducks bought
 * @property {number} revenue   money those sales brought in
 * @property {string[]} logged  ids of the lines written to the log
 */

/**
 * Runs any span of time as steps of the normal length, so a long gap — a background tab the
 * browser wakes rarely — plays out exactly as if it had been watched: money earned early in
 * the gap pays for vinyl later in it.
 * @param {GameState} state
 * @param {number} seconds
 * @returns {TickReport}
 */
export function advance(state, seconds) {
  /** @type {TickReport} */
  const total = { pressed: 0, sold: 0, revenue: 0, logged: [] };
  let remaining = seconds;
  while (remaining > 0) {
    const step = Math.min(remaining, tuning.tickSeconds);
    const report = tick(state, step);
    total.pressed += report.pressed;
    total.sold += report.sold;
    total.revenue += report.revenue;
    total.logged.push(...report.logged);
    remaining -= step;
  }
  return total;
}

/**
 * One step. Callers with a span of unknown length use `advance`.
 * @param {GameState} state
 * @param {number} dt  seconds
 * @returns {TickReport}
 */
export function tick(state, dt) {
  state.time += dt;
  const pressed = runPresses(state, dt);
  const { sold, revenue } = serveBuyers(state, dt);
  const logged = checkMessages(state);
  return { pressed, sold, revenue, logged };
}

/** @param {GameState} state @param {number} dt */
function runPresses(state, dt) {
  const rate = productionRate(state);
  if (rate === 0) return 0;
  state.pressProgress += rate * dt;
  const due = Math.floor(state.pressProgress);
  state.pressProgress -= due;
  if (due === 0) return 0;

  const vinylNeeded = due * tuning.vinylPerDuck;
  if (hasFlag(state, 'autoVinyl')) {
    while (state.supplies[VINYL] < vinylNeeded && buySupply(state, VINYL)) { /* reorder until covered or broke */ }
  }
  // A press cycle with no vinyl to fill it is simply lost, and so is one while vinyl is owed.
  const made = Math.max(0, Math.min(due, Math.floor(state.supplies[VINYL] / tuning.vinylPerDuck)));
  state.supplies[VINYL] -= made * tuning.vinylPerDuck;
  state.stockPlain += made;
  state.ducksMade += made;
  return made;
}

/** @param {GameState} state @param {number} dt */
function serveBuyers(state, dt) {
  state.buyerProgress += demand(state) * dt;
  const buyers = Math.floor(state.buyerProgress);
  state.buyerProgress -= buyers;
  if (buyers === 0) return { sold: 0, revenue: 0 };

  // Styled ducks sit at the front of the shelf and go first; buyers who find nothing leave.
  let revenue = 0;
  const styled = state.stockStyled.splice(0, buyers);
  for (const duck of styled) revenue += duckPrice(state, duck.style);
  const plain = Math.min(buyers - styled.length, state.stockPlain);
  state.stockPlain -= plain;
  revenue += plain * duckPrice(state, plainStyle());

  const sold = styled.length + plain;
  state.ducksSold += sold;
  state.funds += revenue;
  state.totalEarned += revenue;
  return { sold, revenue };
}

/** @param {GameState} state */
function checkMessages(state) {
  const logged = [];
  for (const message of messages) {
    if (!message.when || state.firedMessages.includes(message.id) || !message.when(state)) continue;
    state.firedMessages.push(message.id);
    addLog(state, message.id);
    logged.push(message.id);
  }
  return logged;
}
