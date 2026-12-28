// Latin America in hexagons of about 1400 km, row by row from the north, after what is really there.

/** @type {import('../fields.js').Land} */
export const latinAmerica = {
  home: 'northern-mexico',
  size: 10,
  price: { first: 50000, farther: 1.15 },
  rows: [
    { from: -3, lands: [
      ['Northern Mexico', 'Nordmexiko', 'desert', 2, ['copper', 'sun']],
    ] },
    { from: -3, lands: [
      ['Southern Mexico', 'Südmexiko', 'mountains', 4, ['oil', 'limestone']],
      ['Central America', 'Mittelamerika', 'jungle', 2, ['water']],
    ] },
    { from: -1, lands: [
      ['Colombia', 'Kolumbien', 'mountains', 3, ['coal', 'water']],
      ['Venezuela', 'Venezuela', 'plains', 3, ['oil', 'iron-ore', 'water']],
      ['Guiana', 'Guayana', 'jungle', 0, ['oil']],
    ] },
    { from: -1, lands: [
      ['Peru', 'Peru', 'jungle', 3, ['copper', 'water']],
      ['Amazon', 'Amazonas', 'jungle', 1, ['water']],
      ['Para', 'Pará', 'jungle', 2, ['iron-ore', 'copper', 'water']],
    ] },
    { from: 0, lands: [
      ['Bolivia', 'Bolivien', 'mountains', 2, ['lithium', 'sun']],
      ['Mato Grosso', 'Mato Grosso', 'farmland', 1, ['limestone', 'water']],
      ['Bahia', 'Bahia', 'plains', 3, ['uranium', 'sun', 'wind']],
    ] },
    { from: -1, lands: [
      ['Atacama', 'Atacama', 'desert', 1, ['lithium', 'copper', 'sun']],
      ['Gran Chaco', 'Gran Chaco', 'forest', 1, ['water']],
      ['Sao Paulo', 'São Paulo', 'forest', 4, ['iron-ore', 'water']],
    ] },
    { from: 0, lands: [
      ['Pampas', 'Pampa', 'farmland', 4, ['oil', 'wind']],
    ] },
    { from: -1, lands: [
      ['Patagonia', 'Patagonien', 'plains', 0, ['coal', 'wind', 'water']],
    ] },
  ],
};
