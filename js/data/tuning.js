// Economy and pacing numbers. Content (styles, machines, requisitions, log lines) lives in
// the other catalogs beside this one; this file holds only the numbers they all share.

export const tuning = {
  /** What a fresh test starts with. */
  start: {
    funds: 0,
    vinyl: 30,
  },

  /** Vinyl one duck consumes, by hand or by press. */
  vinylPerDuck: 1,

  /** Vinyl bought by one press of the buy button. Its price is the `vinylBatchPrice` stat. */
  vinylBatchSize: 50,

  /** What a duck with no styling sells for, before any price multiplier. */
  plainDuckPrice: 1,

  /**
   * The stats that requisitions and machine levels multiply: a base value, and the name an
   * effect on it is shown under. Every stat a catalog names must be here; asking for one that
   * is not is an error.
   */
  stats: {
    /** Buyers arriving per second. Each buys one duck if there is one; otherwise they leave. */
    demand: { base: 0.5, label: 'buyers' },
    /** Ducks per second from one moulding press. */
    pressRate: { base: 0.3, label: 'press output' },
    /** Multiplies the sale price of every duck. */
    priceFactor: { base: 1, label: 'duck prices' },
    /** Cost of one batch of vinyl. */
    vinylBatchPrice: { base: 10, label: 'vinyl price' },
  },

  /** Seconds between automatic saves. Raising it risks more lost progress on a crash. */
  autosaveSeconds: 10,

  /** Simulation step length in seconds. The simulation is step-length independent; this only sets UI smoothness. */
  tickSeconds: 0.1,

  /** System log entries kept (and saved). Older ones drop off the end. */
  logLength: 60,
};
