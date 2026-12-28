// Canada and Greenland in hexagons of about 1000 km, row by row from the north, after what is really there.

/** @type {import('../fields.js').Land} */
export const canada = {
  home: 'saskatchewan',
  size: 10,
  price: { first: 50000, farther: 1.3 },
  rows: [
    { from: 1, lands: [
      ['North Greenland', 'Nordgrönland', 'ice', 0, ['wind', 'cold']],
      ['East Greenland', 'Ostgrönland', 'ice', 0, ['oil', 'wind', 'cold']],
    ] },
    { from: -2, lands: [
      ['Yukon', 'Yukon', 'mountains', 0, ['copper', 'water']],
      ['Victoria Island', 'Victoria-Insel', 'tundra', 0, ['copper', 'wind', 'cold']],
      ['Baffin Island', 'Baffininsel', 'tundra', 0, ['iron-ore', 'cold']],
      ['West Greenland', 'Westgrönland', 'ice', 0, ['uranium', 'water', 'cold']],
    ] },
    { from: -2, lands: [
      ['British Columbia', 'British Columbia', 'mountains', 1, ['coal', 'copper', 'water']],
      ['Northwest Territories', 'Nordwest-Territorien', 'taiga', 0, ['oil', 'water']],
      ['Nunavut', 'Nunavut', 'tundra', 0, ['uranium', 'cold']],
      ['Nunavik', 'Nunavik', 'tundra', 0, ['copper', 'wind', 'cold']],
    ] },
    { from: -2, lands: [
      ['Alberta', 'Alberta', 'farmland', 2, ['oil', 'coal']],
      ['Saskatchewan', 'Saskatchewan', 'farmland', 1, ['uranium', 'wind']],
      ['Hudson Bay', 'Hudson Bay', 'taiga', 0, ['water']],
      ['Labrador', 'Labrador', 'taiga', 0, ['iron-ore', 'water']],
    ] },
    { from: 0, lands: [
      ['Ontario', 'Ontario', 'taiga', 1, ['lithium', 'iron-ore']],
      ['Quebec', 'Québec', 'forest', 4, ['lithium', 'water']],
    ] },
  ],
};
