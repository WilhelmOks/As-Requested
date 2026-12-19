// Which step of the AI's plan it is at.

import { plan } from '../data/plan.js';

/** The first step of the plan whose time it is, or null once there is none left. @param {import('./state.js').GameState} state */
export function nextStep(state) {
  return plan.find(step => step.when(state)) ?? null;
}
