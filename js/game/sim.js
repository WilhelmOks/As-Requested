// Time passing: machines make ducks, buyers buy, the log notices milestones.

import { tuning } from '../data/tuning.js';
import { messages } from '../data/messages.js';
import { styleKinds } from '../data/styles.js';
import { VINYL } from '../data/supplies.js';
import { buySupply, craftItem } from './actions.js';
import { demand, duckPrice, hasFlag, hasFor, inStoreroom, isKnown, isStuck, outputRate, supplyById } from './derived.js';
import { isItem, plainStyle } from './style.js';
import { produceDuck } from './produce.js';
import { addLog } from './log.js';

/** @typedef {import('./state.js').GameState} GameState */

/**
 * What one step did, for the page to react to.
 * @typedef {object} TickReport
 * @property {number} made      ducks the machines made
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
  const total = { made: 0, sold: 0, revenue: 0, logged: [] };
  let remaining = seconds;
  while (remaining > 0) {
    const step = Math.min(remaining, tuning.tickSeconds);
    const report = tick(state, step);
    total.made += report.made;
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
  const made = runMachines(state, dt);
  const { sold, revenue } = serveBuyers(state, dt);
  // The team answers what the log has just noticed, so its line comes after.
  const logged = [...checkMessages(state), ...helpWhenStuck(state)];
  return { made, sold, revenue, logged };
}

/**
 * The evaluation team does not let the test stall: when it is stuck, the team hands over one batch
 * of vinyl. Vinyl rather than money, which could be spent on anything else.
 * @param {GameState} state
 * @returns {string[]} the line it logs, if it helped
 */
function helpWhenStuck(state) {
  if (!isStuck(state)) return [];
  const amount = supplyById(VINYL).batchSize;
  state.supplies[VINYL] += amount;
  addLog(state, 'vinyl-gift', { amount });
  return ['vinyl-gift'];
}

/** Presses mould plain ducks, then styling machines styled ones. @param {GameState} state @param {number} dt */
function runMachines(state, dt) {
  const pressed = cyclesDue(state, 'pressProgress', outputRate(state, false), dt);
  const dressed = cyclesDue(state, 'styleProgress', outputRate(state, true), dt);
  if (pressed + dressed === 0) return 0;

  if (hasFlag(state, 'autoVinyl')) {
    const vinylNeeded = (pressed + dressed) * tuning.vinylPerDuck;
    while (state.supplies[VINYL] < vinylNeeded && buySupply(state, VINYL)) { /* reorder until covered or broke */ }
  }
  // A cycle with no vinyl to fill it is simply lost.
  let made = 0;
  for (let i = 0; i < pressed + dressed && state.supplies[VINYL] >= tuning.vinylPerDuck; i++) {
    produceDuck(state, i < pressed ? plainStyle() : dressByMachine(state));
    made += 1;
  }
  return made;
}

/**
 * Adds a step's worth of work to a progress field and takes out the whole cycles it completes.
 * @param {GameState} state @param {'pressProgress' | 'styleProgress'} field @param {number} rate  cycles per second @param {number} dt
 */
function cyclesDue(state, field, rate, dt) {
  state[field] += rate * dt;
  const due = Math.floor(state[field]);
  state[field] -= due;
  return due;
}

/**
 * Picks the style a styling machine gives its next duck, and crafts what it picked if the
 * storeroom has none. For each kind it can only take what is there now: a found option on hand in
 * the storeroom or in the materials to craft it, or one made of nothing. Among those it picks at
 * random, or once market research has taught it, the one that adds the most. Kind by kind, so
 * that what one kind crafts from is no longer counted for the next.
 * @param {GameState} state
 * @param {() => number} [random]  a number from zero up to but not including one
 * @returns {import('./style.js').DuckStyle}
 */
export function dressByMachine(state, random = Math.random) {
  const best = hasFlag(state, 'bestStyle');
  /** @type {import('./style.js').DuckStyle} */
  const style = plainStyle();
  for (const kind of styleKinds) {
    const choices = [
      ...(kind.optional ? [null] : []),
      ...kind.options.filter(option => isKnown(state, option) && (!isItem(option) || inStoreroom(state, option) >= 1
        || hasFor(state.materials, /** @type {import('../data/materials.js').Recipe} */ (option.recipe)))),
    ];
    const pick = best
      ? choices.reduce((most, choice) => ((choice?.premium ?? 0) > (most?.premium ?? 0) ? choice : most))
      : choices[Math.floor(random() * choices.length)];
    if (pick && isItem(pick) && inStoreroom(state, pick) === 0 && !craftItem(state, kind.id, pick.id)) {
      throw new Error(`A machine picked ${kind.id} "${pick.id}" for its materials, but could not craft it.`);
    }
    style[kind.id] = pick?.id ?? null;
  }
  return style;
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
