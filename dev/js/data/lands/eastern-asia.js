// Eastern Asia in hexagons of about 1000 km, row by row from the north, after what is really there.

/** @type {import('../fields.js').Land} */
export const easternAsia = {
  home: 'mongolia',
  size: 10,
  price: { first: 200000, farther: 1.15 },
  rows: [
    { from: -2, lands: [
      ['Dzungaria', 'Dsungarei', 'desert', 2, ['coal', 'oil', 'wind']],
      ['Western Mongolia', 'Westmongolei', 'mountains', 0, ['coal', 'sun']],
      ['Mongolia', 'Mongolei', 'plains', 1, ['coal', 'copper']],
      ['Inner Mongolia', 'Innere Mongolei', 'plains', 1, ['coal', 'uranium', 'wind']],
      ['Manchuria', 'Mandschurei', 'farmland', 3, ['coal', 'oil', 'water']],
    ] },
    { from: -3, lands: [
      ['Kashgar', 'Kaschgar', 'mountains', 1, ['iron-ore', 'water']],
      ['Tarim', 'Tarim', 'desert', 0, ['oil', 'sand', 'sun']],
      ['Gansu', 'Gansu', 'desert', 1, ['copper', 'sun', 'wind']],
      ['North China', 'Nordchina', 'farmland', 4, ['rare-earths', 'coal', 'iron-ore']],
      ['Korea', 'Korea', 'forest', 4, ['iron-ore', 'limestone']],
      ['Japan', 'Japan', 'forest', 4, ['limestone', 'water']],
    ] },
    { from: -2, lands: [
      ['Tibet', 'Tibet', 'mountains', 0, ['copper', 'sun', 'water']],
      ['Eastern Tibet', 'Osttibet', 'mountains', 0, ['copper', 'water']],
      ['Sichuan', 'Sichuan', 'farmland', 4, ['rare-earths', 'iron-ore', 'water']],
      ['Shanghai', 'Shanghai', 'farmland', 4, ['limestone', 'water']],
    ] },
    { from: -1, lands: [
      ['Yunnan', 'Yunnan', 'forest', 3, ['copper', 'water']],
      ['Guangdong', 'Guangdong', 'forest', 4, ['rare-earths', 'uranium', 'water']],
    ] },
  ],
};
