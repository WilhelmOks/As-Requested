// A part against a whole over the last stretch of play: money taken against the seconds it came in
// over, or runs a machine did against the runs it had time for. A single step says little — sales
// and runs come one at a time — so the stretch evens them out.

/**
 * A meter that answers with its parts over its wholes across the last `seconds` of play, or across
 * all of it while there has been less.
 * @param {number} seconds  how long a stretch it measures over
 */
export function stretchMeter(seconds) {
  if (!(seconds > 0)) throw new Error(`A stretch meter needs a stretch of time to measure over, not ${seconds}.`);
  /** @type {{ seconds: number, part: number, whole: number }[]} */
  const steps = [];
  let covered = 0;
  let parts = 0;
  let wholes = 0;

  return {
    /**
     * Counts one step of play.
     * @param {number} stepSeconds  how long it lasted
     * @param {number} part @param {number} whole
     */
    record(stepSeconds, part, whole) {
      steps.push({ seconds: stepSeconds, part, whole });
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
  };
}
