// A part against a whole over the last stretch of play, as the runs a machine did against the runs
// it had time for. A single step says little — runs come one at a time — so the stretch evens
// them out.

import { addAmounts } from '../game/throughput.js';

/**
 * A meter that answers with its parts over its wholes across the last `seconds` of play, or across
 * all of it while there has been less.
 * @param {number} seconds  how long a stretch it measures over
 */
export function stretchMeter(seconds) {
  if (!(seconds > 0)) throw new Error(`A stretch meter needs a stretch of time to measure over, not ${seconds}.`);
  /** @type {{ seconds: number, part: number, whole: number, came?: Record<string, number> }[]} */
  const steps = [];
  let covered = 0;
  let parts = 0;
  let wholes = 0;

  return {
    /**
     * Counts one step of play.
     * @param {number} stepSeconds  how long it lasted
     * @param {number} part @param {number} whole
     * @param {Record<string, number>} [came]  what all of the part came to, where that is more than one thing
     */
    record(stepSeconds, part, whole, came) {
      steps.push({ seconds: stepSeconds, part, whole, came });
      covered += stepSeconds;
      parts += part;
      wholes += whole;
      // The oldest step goes once the others still cover the stretch without it.
      while (steps.length > 1 && covered - steps[0].seconds >= seconds) {
        const oldest = /** @type {{ seconds: number, part: number, whole: number }} */ (steps.shift());
        covered -= oldest.seconds;
        parts -= oldest.part;
        wholes -= oldest.whole;
      }
    },
    /** The parts over the wholes across the stretch; null while there is no whole to measure against. */
    ratio() {
      return wholes > 0 ? parts / wholes : null;
    },
    /** What a part of one came to on average across the stretch; null while there has been none. */
    mix() {
      /** @type {Record<string, number>} */
      const all = {};
      let parts = 0;
      for (const { part, came } of steps) {
        parts += part;
        if (came) addAmounts(all, came);
      }
      return parts > 0 ? Object.fromEntries(Object.entries(all).map(([id, n]) => [id, n / parts])) : null;
    },
  };
}
