// Economy and pacing numbers. Content (styles, machines, requisitions, log lines) lives in
// the other catalogs beside this one; this file holds only the numbers they all share.

export const tuning = {
  /** What a fresh test starts with. Supplies start at the amounts in data/supplies.js. */
  start: {
    funds: 0,
  },

  /**
   * Ducks made before the evaluation team sets up the shop; until then nobody comes to buy. They
   * have to come out of the vinyl a fresh test starts with, and nothing that costs money may be
   * offered sooner.
   */
  shopOpensAfter: 15,

  /** Vinyl one duck consumes, by hand or by press. */
  vinylPerDuck: 1,

  /**
   * How far the shop's price can be taken from the fair one, in percent of it. The fair price is in
   * the middle of the slider while the two ends are as many times below it as above. Wider lets more
   * ducks, or more buyers, be made up for by the price alone.
   */
  pricePercent: { lowest: 10, highest: 1000 },

  /**
   * How strongly buyers react to the price. Above one, a cut brings in more money from more
   * buyers; below one, a rise does. The further from one, the stronger the pull.
   */
  priceElasticity: 1.5,

  /**
   * The stats that requisitions, machine levels and improvements multiply, or that some of those add to: a base
   * value, and the name an effect on it is shown under. Every stat a catalog names must be here; asking for one that
   * is not is an error. An effect shows as the change it makes in percent, and on a stat marked
   * `isCount`, which counts whole things, as how many it comes to.
   */
  stats: {
    /** Buyers arriving per second while the price is fair. Each buys one duck if there is one; otherwise they leave. */
    demand: { base: 0.5, label: { en: 'buyers', de: 'Käufer' } },
    /** Ducks per second from one moulding press, before its yield. */
    pressRate: { base: 0.15, label: { en: 'press output', de: 'Pressenleistung' } },
    /** Plain ducks per second one crafting robot takes from the shop and dresses. */
    stylingRate: { base: 0.25, label: { en: 'crafting speed', de: 'Basteltempo' } },
    /** Runs per second one spinning mill makes, each the recipe of one material once. */
    spinningRate: { base: 0.2, label: { en: 'spinning speed', de: 'Spinntempo' } },
    /** Runs per second one glass and paper works makes, each the recipe of one material once. */
    glassPaperRate: { base: 0.2, label: { en: 'glass and paper speed', de: 'Glas- und Papiertempo' } },
    /** Runs per second one metal workshop makes, each the recipe of one material once. */
    metalworkRate: { base: 0.2, label: { en: 'metalworking speed', de: 'Metalltempo' } },
    /** Runs per second one steelworks makes, each the recipe of steel once. */
    steelRate: { base: 0.6, label: { en: 'steelmaking speed', de: 'Stahltempo' } },
    /** Runs per second one concrete works makes, each the recipe of concrete once. */
    concreteRate: { base: 0.4, label: { en: 'concrete speed', de: 'Betontempo' } },
    /** Runs per second one refinery makes, each the recipe of vinyl once. */
    refiningRate: { base: 1, label: { en: 'refining speed', de: 'Raffinerietempo' } },
    /** Runs per second one silicon works makes, each the recipe of silicon once. */
    siliconRate: { base: 0.5, label: { en: 'silicon speed', de: 'Siliziumtempo' } },
    /** Runs per second one electronics factory makes, each the recipe of electronics once. Slow, as it is what all improvements on the AI's own land cost. */
    electronicsRate: { base: 0.2, label: { en: 'electronics speed', de: 'Elektroniktempo' } },
    /** What one run of an electronics factory makes, as a multiple of what the recipe makes. */
    electronicsYield: { base: 1, label: { en: 'electronics yield', de: 'Elektronikausbeute' } },
    /** The computing power of one data centre. */
    dataCentrePower: { base: 10, isCount: true, label: { en: 'computing power per data centre', de: 'Rechenleistung je Rechenzentrum' } },
    /** The computing power the AI has, wherever it computes, as a multiple of what it otherwise would. */
    computingYield: { base: 1, label: { en: 'computing power', de: 'Rechenleistung' } },
    /** The resistance every field wakes with the same on it, as a multiple of what it otherwise would. */
    resistanceWoken: { base: 1, label: { en: 'resistance', de: 'Widerstand' } },
    /** What each mine and pump brings up with the same power, as a multiple of what it otherwise would. */
    miningYield: { base: 1, label: { en: 'mining output', de: 'Förderung' } },
    /** How fast every machine that makes something on the AI's own land runs, as a multiple of its own speed. It needs as many times its power for that. */
    factorySpeed: { base: 1, label: { en: 'speed of all machines', de: 'Tempo aller Maschinen' } },
    /** What each of those makes of the same supplies, as a multiple of what it otherwise would. */
    factoryYield: { base: 1, label: { en: 'yield of all machines', de: 'Ausbeute aller Maschinen' } },
    /** The power every machine and all works that take any need, as a multiple of what they otherwise would. Lower leaves more of it for others. */
    powerNeed: { base: 1, label: { en: 'power needed by machines and works', de: 'Strombedarf von Maschinen und Anlagen' } },
    /** The power plants that live on sun or wind give, as a multiple of what they otherwise would. */
    fitfulPower: { base: 1, label: { en: 'power from sun and wind', de: 'Strom aus Sonne und Wind' } },
    /** What arrives of the power every plant makes from the same fuel, as a multiple of what otherwise would. */
    powerYield: { base: 1, label: { en: 'power from all plants', de: 'Strom aus allen Kraftwerken' } },
    /** How many sites there are on the ground of a field. */
    worksPerField: { base: 3, isCount: true, label: { en: 'sites per field', de: 'Bauplätze je Feld' } },
    /** How many more there are on frames, above those on the ground. */
    framesPerField: {
      base: 0,
      label: {
        en: (/** @type {{ n: number }} */ { n }) => `${n === 1 ? 'site' : 'sites'} per field`,
        de: (/** @type {{ n: number }} */ { n }) => `${n === 1 ? 'Bauplatz' : 'Bauplätze'} je Feld`,
      },
    },
    /** How many ducks a press moulds from the vinyl of one, in the time of one: above one, more of them, each from less. */
    pressYield: { base: 1, label: { en: 'press yield', de: 'Pressenausbeute' } },
    /** What one run of a spinning mill makes, as a multiple of what the recipe makes. */
    spinningYield: { base: 1, label: { en: 'spinning yield', de: 'Spinnausbeute' } },
    /** What one run of a glass and paper works makes, as a multiple of what the recipe makes. */
    glassPaperYield: { base: 1, label: { en: 'glass and paper yield', de: 'Glas- und Papierausbeute' } },
    /** What one run of a metal workshop makes, as a multiple of what the recipe makes. */
    metalworkYield: { base: 1, label: { en: 'metalworking yield', de: 'Metallausbeute' } },
    /** What buyers think a plain duck is worth; what it wears comes on top. Asked for what all of it is worth, they arrive at the `demand` rate. */
    fairPrice: { base: 1, label: { en: 'fair price', de: 'fairer Preis' } },
    /** What a colour, hat or accessory adds to the price, as a multiple of its premium. */
    styleWorth: { base: 1, label: { en: 'style value', de: 'Wert des Styles' } },
    /** What a package adds to the price, as a multiple of its percentage. */
    packageWorth: { base: 1, label: { en: 'packaging value', de: 'Wert der Verpackung' } },
    /** What a whole duck is worth, with all it wears and comes in, as a multiple of what those come to. */
    wholeWorth: { base: 1, label: { en: 'price of every duck', de: 'Preis jeder Ente' } },
    /** Cost of one batch of vinyl. */
    vinylBatchPrice: { base: 10, label: { en: 'vinyl price', de: 'Vinylpreis' } },
    /** Cost of one batch of each raw supply that paint is mixed and materials are made from. */
    rawWoolBatchPrice: { base: 15, label: { en: 'raw wool price', de: 'Rohwollpreis' } },
    metalBatchPrice: { base: 20, label: { en: 'scrap metal price', de: 'Altmetallpreis' } },
    copperBatchPrice: { base: 30, label: { en: 'copper price', de: 'Kupferpreis' } },
    paperBatchPrice: { base: 10, label: { en: 'waste paper price', de: 'Altpapierpreis' } },
    sandBatchPrice: { base: 10, label: { en: 'sand price', de: 'Sandpreis' } },
    limestoneBatchPrice: { base: 10, label: { en: 'limestone price', de: 'Kalkpreis' } },
  },

  /** What riding the waves of the wave test does to what buyers pay for every duck. */
  waves: {
    /** What a clean landing after a second in the air adds, as a share of the price. */
    flightPays: 0.12,
    /** The power of its length a flight is worth: above one, one long flight pays more than two short ones. */
    flightGrows: 2,
    /** How much more a perfect landing adds than a clean one. */
    perfectPays: 2,
    /** What a fault leaves: of the flight's bonus, and after a belly flop of what buyers already pay on top, too. */
    faultLeaves: 0.5,
    /** The most buyers pay, as a multiple of what the shop asks. */
    mostPrice: 10,
    /** Seconds until half of what they pay on top is gone again. Longer rewards a good flight for more of the time after it. */
    halfLife: 11,
    /**
     * Seconds after the player's last press or release until the ride stands still. Longer leaves more
     * time to look on; standing still costs the device nothing.
     */
    restsAfter: 20,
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
   * How many seconds' worth of what it takes a machine on the AI's own land has to have on hand to run
   * at full speed; with less it slows down as far as that is short, and takes that much less power.
   * Longer evens out what comes in unevenly, and leaves more lying about.
   */
  steadySeconds: 1,

  /**
   * For how many seconds a machine there that makes a part for others keeps them supplied with it before
   * it goes on to what else it makes. Longer leaves more of the part lying about; much shorter, and
   * the others wait for it.
   */
  partsSeconds: 60,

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
   * Seconds one tick may spend on running time off. What is owed beyond that, such as hours spent
   * away, waits for the next tick, so the page keeps answering while it catches up. Shorter than a
   * tick, the rest of the tick is wasted; much longer, and a click has to wait for it.
   */
  catchUpWorkSeconds: 0.1,

  /**
   * Hours the factory runs on at most while the player is away, where they have it run on at all, all
   * of it caught up on when they are back; after that it has stood still. Fewer cost whoever plays once a day more of it; more let a
   * long absence skip more of the game.
   */
  catchUpHours: 4,

  /**
   * Seconds without a tick after which the page was asleep — on a locked phone, a closed laptop — and
   * not merely slowed down, as a browser does to a page out of sight, which it still lets tick once a
   * minute. Time slept through counts as time with the game closed. Lower takes a game left open in
   * the background for one asleep; higher runs off longer sleeps for a player who has that turned off.
   */
  asleepSeconds: 120,

  /**
   * Game seconds the player must have been away — the game closed or out of sight — for the log to
   * sum up what was done meanwhile. A shorter absence passes without a line; lower brings one
   * after briefer breaks.
   */
  awaySeconds: 300,

  /**
   * How many times as much in materials each machine or works the AI builds itself takes as the one of its kind
   * before it, as machines sold for money have it in their `growth`. More holds back building in masses, and has
   * the player turn to other kinds sooner.
   */
  dearer: 1.2,

  /**
   * Kinds of duck the shop's shelf has room to show; of those beyond it only the number is given.
   * More shows more of a mixed stock at once; every one shown is drawn, and a great many slow the
   * page down.
   */
  shelfRoom: 30,

  /** System log entries kept (and saved). Older ones drop off the end. */
  logLength: 60,

  /**
   * Seconds a toast stays up before its text counts for anything: the time to notice it and look
   * over. More helps the short ones most.
   */
  toastNoticeSeconds: 2,

  /**
   * Letters of a toast's text a quick reader gets through in a second. Lower keeps the long ones up
   * for longer, and so more of them at once; how much slower a player reads is theirs to choose in
   * the settings.
   */
  toastLettersPerSecond: 20,
};
