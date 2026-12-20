// What it takes to find patterns, and how they turn up. Each find is the next pattern of a kind drawn
// by chance: the player knows what it costs but not what it will be.

/**
 * What each find costs, the first to the last, whichever pattern it turns out to be: a price of its
 * own for every pattern would give away what comes next. The costs climb faster than the premiums
 * of the patterns do, so that finds stay as far apart as income grows; climbing as slowly, each
 * find would pay for the next ever sooner.
 */
export const researchCosts = [
  20, 30, 45, 70, 120, 250,
  700, 4000, 15000, 40000, 100000, 220000,
  500000, 900000, 1500000, 2300000, 3200000, 4500000,
];

/**
 * How many patterns more of one kind may be found than of the kind furthest behind. More lets luck
 * decide more: one kind can pull ahead, and how fast the game goes depends on which. At one, every
 * kind comes once before any comes again.
 */
export const mostAhead = 2;
