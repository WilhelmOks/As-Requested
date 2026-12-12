// Economy and pacing numbers. Content (styles, machines, requisitions, log lines) lives in
// the other catalogs beside this one; this file holds only the numbers they all share.

export const tuning = {
  /** What a fresh test starts with. Supplies start at the amounts in data/supplies.js. */
  start: {
    funds: 0,
  },

  /** Vinyl one duck consumes, by hand or by press. */
  vinylPerDuck: 1,

  /**
   * What paint, a hat or an accessory costs bought ready-made, for each unit of craft supplies
   * it is made of. Against the price of craft supplies, it is what crafting saves.
   */
  readyMadeUnitPrice: 0.75,

  /** How many of a paint, hat or accessory one press of its Buy or Craft button adds to the storeroom. */
  itemBatch: 5,

  /** How far one press of the price buttons moves the shop's price. The price never drops below one step. */
  priceStep: 0.05,

  /**
   * How strongly buyers react to the price. Above one, a cut brings in more money from more
   * buyers; below one, a rise does. The further from one, the stronger the pull.
   */
  priceElasticity: 1.5,

  /**
   * The stats that requisitions and machine levels multiply: a base value, and the name an
   * effect on it is shown under. Every stat a catalog names must be here; asking for one that
   * is not is an error.
   */
  stats: {
    /** Buyers arriving per second while the price is fair. Each buys one duck if there is one; otherwise they leave. */
    demand: { base: 0.5, label: { en: 'buyers', de: 'Käufer' } },
    /** Ducks per second from one moulding press. */
    pressRate: { base: 0.3, label: { en: 'press output', de: 'Pressenleistung' } },
    /** The plain-duck price at which buyers arrive at the `demand` rate. A new shop's price starts here. */
    fairPrice: { base: 1, label: { en: 'fair price', de: 'fairer Preis' } },
    /** Cost of one batch of vinyl. */
    vinylBatchPrice: { base: 10, label: { en: 'vinyl price', de: 'Vinylpreis' } },
    /** Cost of one batch of craft supplies. */
    craftBatchPrice: { base: 15, label: { en: 'craft supply price', de: 'Bastelmaterialpreis' } },
  },

  /** Seconds between automatic saves. Raising it risks more lost progress on a crash. */
  autosaveSeconds: 10,

  /** Simulation step length in seconds. The simulation is step-length independent; this only sets UI smoothness. */
  tickSeconds: 0.1,

  /** System log entries kept (and saved). Older ones drop off the end. */
  logLength: 60,
};
