// North America in hexagons of about 1300 km, row by row from the north, after what is really there.

/** @type {import('../fields.js').Land} */
export const northAmerica = {
  home: 'utah',
  rows: [
    { from: 0, lands: [
      ['North Greenland', 'Nordgrönland', 'ice', 0, ['wind']],
      ['East Greenland', 'Ostgrönland', 'ice', 0, ['copper']],
    ] },
    { from: -3, lands: [
      ['Alaska', 'Alaska', 'mountains', 1, ['coal', 'oil']],
      ['Beaufort Coast', 'Beaufortküste', 'tundra', 0, ['oil']],
      ['Victoria Island', 'Victoria-Insel', 'tundra', 0, ['wind']],
      ['Baffin Island', 'Baffininsel', 'tundra', 0, ['iron-ore']],
      ['South Greenland', 'Südgrönland', 'ice', 0, ['uranium', 'water']],
    ] },
    { from: -2, lands: [
      ['Yukon', 'Yukon', 'mountains', 0, ['copper', 'water']],
      ['Northwest Territories', 'Nordwest-Territorien', 'taiga', 0, ['oil']],
      ['Nunavut', 'Nunavut', 'tundra', 0, ['uranium']],
      ['Nunavik', 'Nunavik', 'tundra', 0, ['copper', 'wind']],
    ] },
    { from: -2, lands: [
      ['British Columbia', 'British Columbia', 'mountains', 2, ['coal', 'water']],
      ['Saskatchewan', 'Saskatchewan', 'farmland', 1, ['uranium', 'wind']],
      ['Ontario', 'Ontario', 'taiga', 1, ['limestone', 'water']],
      ['Quebec', 'Québec', 'forest', 4, ['iron-ore', 'water']],
    ] },
    { from: -2, lands: [
      ['California', 'Kalifornien', 'plains', 4, ['limestone', 'sun']],
      ['Utah', 'Utah', 'desert', 1, ['iron-ore', 'coal', 'limestone', 'sand']],
      ['Illinois', 'Illinois', 'farmland', 4, ['iron-ore', 'coal', 'sand']],
      ['New York', 'New York', 'forest', 4, ['coal', 'limestone']],
    ] },
    { from: -2, lands: [
      ['Arizona', 'Arizona', 'desert', 2, ['copper', 'sun']],
      ['Texas', 'Texas', 'plains', 3, ['oil', 'sun', 'wind']],
      ['Louisiana', 'Louisiana', 'forest', 3, ['oil', 'sand']],
    ] },
    { from: -1, lands: [
      ['Northern Mexico', 'Nordmexiko', 'desert', 2, ['copper', 'sun']],
      ['Southern Mexico', 'Südmexiko', 'mountains', 4, ['oil', 'limestone']],
    ] },
    { from: 0, lands: [
      ['Central America', 'Mittelamerika', 'jungle', 2, ['water']],
    ] },
  ],
};
