// Which step of the AI's plan it is at, and when it had nothing left to explain.

import { plan } from '../data/plan.js';

/** The first step of the plan whose time it is, or null once there is none left. @param {import('./state.js').GameState} state */
export function nextStep(state) {
  return plan.find(step => step.when(state)) ?? null;
}

/**
 * Notes when the plan comes to its last step for good, which a duck in a pattern just found is the
 * sign of: before that, the last step also shows while the next one's time has not come yet.
 * @param {import('./state.js').GameState} state
 */
export function notePlanExplained(state) {
  if (state.explainedAt !== null || state.styledMade === 0) return;
  if (nextStep(state) === plan.at(-1)) state.explainedAt = state.ducksMade;
}
