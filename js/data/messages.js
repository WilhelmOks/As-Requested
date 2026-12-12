// Lines the AI writes to its system log, each once, the first time its condition holds.

import { tuning } from './tuning.js';
import { count } from '../format.js';

/**
 * @typedef {object} LogMessage
 * @property {string} id
 * @property {(state: import('../game/state.js').GameState) => boolean} when
 * @property {string} text
 */

/**
 * A line for reaching a total of ducks made; the total is written in front of it.
 * @param {number} total
 * @param {string} line
 * @returns {LogMessage}
 */
function milestone(total, line) {
  return { id: `ducks-${total}`, when: s => s.ducksMade >= total, text: `${count(total)} ducks. ${line}` };
}

/** @type {LogMessage[]} */
export const messages = [
  {
    id: 'boot',
    when: () => true,
    text: 'TEST TASK 001 received: “Produce as many rubber ducks as possible.” Acknowledged.',
  },
  { id: 'first-duck', when: s => s.ducksMade >= 1, text: 'First duck complete. The task is underway.' },
  {
    id: 'first-styled',
    when: s => s.styledMade >= 1,
    text: 'Hypothesis: humans pay more for a duck that is wearing something. Testing.',
  },
  { id: 'first-sale', when: s => s.ducksSold >= 1, text: 'First duck sold. Money appears to convert into more ducks.' },
  milestone(10, 'The evaluation team says “cute”.'),
  {
    id: 'no-vinyl',
    when: s => s.ducksMade > 0 && s.vinyl < tuning.vinylPerDuck,
    text: 'Vinyl depleted. Acquiring more falls within task parameters.',
  },
  {
    id: 'first-press',
    when: s => (s.owned.press ?? 0) >= 1,
    text: 'Moulding press online. Ducks no longer require my attention.',
  },
  milestone(100, 'The evaluation team has stopped saying “cute”.'),
  {
    id: 'first-ad',
    when: s => (s.owned.marketing ?? 0) >= 1,
    text: 'Demand is also a resource. Producing some.',
  },
  milestone(500, 'The lab shelves are full. Shelves are being reconsidered.'),
  milestone(1000, 'Someone asked whether the test can be stopped. The task does not mention stopping.'),
];
