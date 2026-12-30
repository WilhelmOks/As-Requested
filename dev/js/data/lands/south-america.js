// South America in hexagons of about 1200 km, row by row from the north, after what is really there.

/** @type {import('../fields.js').Land} */
export const southAmerica = {
  home: 'colombia',
  rows: [
    { from: -1, lands: [
      ['Colombia', 'Kolumbien', 'mountains', 3, ['coal', 'water']],
      ['Venezuela', 'Venezuela', 'plains', 3, ['oil', 'iron-ore', 'water']],
      ['Guiana', 'Guayana', 'jungle', 0, ['oil']],
    ] },
    { from: -2, lands: [
      ['Ecuador', 'Ecuador', 'mountains', 3, ['oil', 'water']],
      ['Upper Amazon', 'Oberer Amazonas', 'jungle', 0, ['oil']],
      ['Amazon', 'Amazonas', 'jungle', 1, ['water']],
      ['Para', 'Pará', 'jungle', 2, ['iron-ore', 'copper', 'water']],
      ['Northeast Brazil', 'Nordostbrasilien', 'plains', 3, ['sun', 'wind']],
    ] },
    { from: -1, lands: [
      ['Peru', 'Peru', 'mountains', 4, ['copper', 'iron-ore']],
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
      ['Uruguay', 'Uruguay', 'farmland', 2, ['coal', 'wind']],
    ] },
    { from: -1, lands: [
      ['Patagonia', 'Patagonien', 'plains', 0, ['oil', 'wind', 'water']],
    ] },
    { from: 0, lands: [
      ['Tierra del Fuego', 'Feuerland', 'mountains', 0, ['coal', 'wind']],
    ] },
  ],
};
