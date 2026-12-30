// How the land of Antarctica is seen on its map (see sector.js).

import { seen } from './sector.js';

export const { ground, gridsOf, project } = seen({
  sector: 'antarctica',
  wide: 1,
  above: [0, -90], aboveAt: [.375, 1.6875],
  slim: .8,
  moreRivers: [],
  moreLakes: [],
  without: ['south-america', 'africa', 'australia'],
  weather: {
    warmth: () => 0,
    dryness: () => .72,
    needles: () => 0,
    frost: () => .22,
  },
});
