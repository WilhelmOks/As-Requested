// What it takes to find something by research, and how it turns up. Patterns come in kinds and
// packages in sets, each with an order of its own. A find is the next one of an order drawn by
// chance: the player knows what it costs but not what it will be.

/**
 * @typedef {object} Research
 * @property {number[]} costs  what each find costs, the first to the last, whichever it turns out to
 *   be: a price of its own for every thing to find would give away what comes next
 * @property {number} mostAhead  how many more may be found of one order than of the one furthest
 *   behind. More lets luck decide more: one order can pull ahead, and how fast the game goes depends
 *   on which. At one, every order gives one find before any gives another.
 */

/**
 * The costs climb faster than the premiums of the patterns do, so that finds stay as far apart as
 * income grows; climbing as slowly, each find would pay for the next ever sooner.
 * @type {Research}
 */
export const patternResearch = {
  costs: [
    20, 30, 45, 70, 120, 250,
    700, 3500, 12000, 30000, 75000, 160000,
    350000, 620000, 1000000, 1500000, 2100000, 3000000,
  ],
  mostAhead: 2,
};

/**
 * The first package of each set comes with the packaging department and has no price here. There is
 * little between the finds of one place in the sets, and much from one place to the next.
 * @type {Research}
 */
export const packageResearch = {
  costs: [250000, 350000, 850000, 1200000, 2600000, 3400000, 6500000, 9000000],
  mostAhead: 1,
};
