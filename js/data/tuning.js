// Economy and pacing numbers. Content (styles, machines, requisitions, log lines) lives in
// the other catalogs beside this one; this file holds only the numbers they all share.

export const tuning = {
  /** What a fresh test starts with. Supplies start at the amounts in data/supplies.js. */
  start: {
    funds: 0,
  },

  /** Ducks made before the evaluation team sets up the shop; until then nobody comes to buy. */
  shopOpensAfter: 5,

  /** Vinyl one duck consumes, by hand or by press. */
  vinylPerDuck: 1,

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
    /** Plain ducks per second one styling robot takes from the shop and dresses. */
    stylingRate: { base: 0.25, label: { en: 'styling speed', de: 'Stylingtempo' } },
    /** Runs per second one crafting robot makes, each the recipe of one hat or accessory once. */
    craftingRate: { base: 0.25, label: { en: 'crafting speed', de: 'Basteltempo' } },
    /** Runs per second one paint mixer makes, each the recipe of one paint once. */
    mixingRate: { base: 0.2, label: { en: 'mixing speed', de: 'Mischtempo' } },
    /** Runs per second one spinning mill makes, each the recipe of one material once. */
    spinningRate: { base: 0.2, label: { en: 'spinning speed', de: 'Spinntempo' } },
    /** Runs per second one glass and paper works makes, each the recipe of one material once. */
    glassPaperRate: { base: 0.2, label: { en: 'glass and paper speed', de: 'Glas- und Papiertempo' } },
    /** Runs per second one metal workshop makes, each the recipe of one material once. */
    metalworkRate: { base: 0.2, label: { en: 'metalworking speed', de: 'Metalltempo' } },
    /** How many ducks one press moulds from one duck's worth of vinyl: above one, each takes less. */
    pressYield: { base: 1, label: { en: 'press yield', de: 'Pressenausbeute' } },
    /** What one run of a spinning mill makes, as a multiple of what the recipe makes. */
    spinningYield: { base: 1, label: { en: 'spinning yield', de: 'Spinnausbeute' } },
    /** What one run of a glass and paper works makes, as a multiple of what the recipe makes. */
    glassPaperYield: { base: 1, label: { en: 'glass and paper yield', de: 'Glas- und Papierausbeute' } },
    /** What one run of a metal workshop makes, as a multiple of what the recipe makes. */
    metalworkYield: { base: 1, label: { en: 'metalworking yield', de: 'Metallausbeute' } },
    /** The plain-duck price at which buyers arrive at the `demand` rate. A new shop's price starts here. */
    fairPrice: { base: 1, label: { en: 'fair price', de: 'fairer Preis' } },
    /** Cost of one batch of vinyl. */
    vinylBatchPrice: { base: 10, label: { en: 'vinyl price', de: 'Vinylpreis' } },
    /** Cost of one batch of each raw supply the workshop makes materials from. */
    rawWoolBatchPrice: { base: 15, label: { en: 'raw wool price', de: 'Rohwollpreis' } },
    metalBatchPrice: { base: 20, label: { en: 'scrap metal price', de: 'Altmetallpreis' } },
    copperBatchPrice: { base: 30, label: { en: 'copper price', de: 'Kupferpreis' } },
    paperBatchPrice: { base: 10, label: { en: 'waste paper price', de: 'Altpapierpreis' } },
    sandBatchPrice: { base: 10, label: { en: 'sand price', de: 'Sandpreis' } },
    limestoneBatchPrice: { base: 10, label: { en: 'limestone price', de: 'Kalkpreis' } },
  },

  /**
   * How many of an account's latest intervals between payments its money per second is averaged
   * over. More is steadier and slower to follow a change.
   */
  flowIntervals: 3,

  /**
   * Seconds of play a figure of money per second stays shown before it is drawn again. Longer is
   * calmer and slower to follow a change.
   */
  rateShownSeconds: 1,

  /**
   * Seconds of play a machine's workload is measured over. Longer is steadier and slower to follow
   * a change; a slow machine needs it long enough to hold several of its runs.
   */
  workloadSeconds: 30,

  /**
   * Seconds between asking the host, while the page is in sight, whether a newer version of the
   * game is up. Shorter notices it sooner and asks more often; coming back to the page asks at once.
   */
  versionCheckSeconds: 300,

  /** Seconds between automatic saves. Raising it risks more lost progress on a crash. */
  autosaveSeconds: 10,

  /** Simulation step length in seconds. The simulation is step-length independent; this only sets UI smoothness. */
  tickSeconds: 0.1,

  /**
   * Game seconds one tick runs at most. Time owed for longer, such as hours spent away, is run off
   * a slice per tick, so the page keeps answering while it catches up: larger catches up sooner
   * and leaves the page less time between slices.
   */
  catchUpSeconds: 600,

  /**
   * Game seconds the player must have been away — the game closed or out of sight — for the log to
   * sum up what was done meanwhile. A shorter absence passes without a line; lower brings one
   * after briefer breaks.
   */
  awaySeconds: 300,

  /** System log entries kept (and saved). Older ones drop off the end. */
  logLength: 60,

  /**
   * Seconds a line the log writes on its own stays up as a toast. Longer leaves more time to read
   * it, and more of them up at once.
   */
  toastSeconds: 8,
};
