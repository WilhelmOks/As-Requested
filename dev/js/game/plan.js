// Which step of the AI's plan it is at.

import { plan } from '../data/plan.js';

/** The first step of the plan whose time it is. @param {import('./state.js').GameState} state */
export function nextStep(state) {
  const step = plan.find(step => step.when(state));
  if (!step) throw new Error('The plan has no step for this state: its last must always hold.');
  return step;
}
