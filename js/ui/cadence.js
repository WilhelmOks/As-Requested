// A rate of money that changes hands now and then, as a purchase made whenever a stock runs low:
// what moved over an account's latest intervals between payments, over the time they took. The
// stretch it measures over follows how far apart the payments come, so the rate holds steady
// between them however far apart that is, and starts to fall only once the next is overdue.

/**
 * @param {number} intervals  how many of the latest intervals between payments it averages over
 */
export function cadenceMeter(intervals) {
  if (!(intervals >= 1)) throw new Error(`A cadence meter needs at least one interval to average over, not ${intervals}.`);
  /** The latest payments, oldest first: one more than the intervals between them. @type {{ time: number, amount: number }[]} */
  const payments = [];

  return {
    /** Counts a payment. @param {number} time  seconds of play @param {number} amount */
    record(time, amount) {
      const last = payments[payments.length - 1];
      if (last && time <= last.time) throw new Error(`A payment at ${time} s comes after one at ${last.time} s, not before.`);
      payments.push({ time, amount });
      if (payments.length > intervals + 1) payments.shift();
    },
    /**
     * Money per second at a moment of play; nothing until two payments have come to measure
     * between. @param {number} now  seconds of play
     */
    rate(now) {
      if (payments.length < 2) return 0;
      const first = payments[0];
      const last = payments[payments.length - 1];
      const span = last.time - first.time;
      const due = span / (payments.length - 1);
      // While the next payment is overdue, the time past when it was due counts as well.
      const overdue = Math.max(0, now - last.time - due);
      // The first payment only opens the stretch; what it moved came before it.
      const moved = payments.slice(1).reduce((sum, payment) => sum + payment.amount, 0);
      return moved / (span + overdue);
    },
  };
}
