// What the shop takes in, as money per second over the last stretch of play. Sales come one duck
// at a time, so a single step says little; the stretch evens them out.

/**
 * A meter of takings that answers with their rate over the last `seconds` of play, or over all of
 * it while there has been less.
 * @param {number} seconds  how long a stretch the rate is taken over
 */
export function incomeMeter(seconds) {
  if (!(seconds > 0)) throw new Error(`An income meter needs a stretch of time to measure over, not ${seconds}.`);
  /** @type {{ seconds: number, revenue: number }[]} */
  const steps = [];
  let covered = 0;
  let takings = 0;

  return {
    /** Counts what one step of play took in. @param {number} stepSeconds @param {number} revenue */
    record(stepSeconds, revenue) {
      steps.push({ seconds: stepSeconds, revenue });
      covered += stepSeconds;
      takings += revenue;
      // The oldest step goes once the others still cover the stretch without it.
      while (steps.length > 1 && covered - steps[0].seconds >= seconds) {
        const oldest = /** @type {{ seconds: number, revenue: number }} */ (steps.shift());
        covered -= oldest.seconds;
        takings -= oldest.revenue;
      }
    },
    /** Money per second over the stretch; nothing before any play. */
    rate() {
      return covered > 0 ? takings / covered : 0;
    },
  };
}
