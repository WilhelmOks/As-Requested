// Southern Asia in hexagons of about 950 km, row by row from the north, after what is really there.

/** @type {import('../fields.js').Land} */
export const southernAsia = {
  home: 'vietnam',
  size: 10,
  rows: [
    { from: -3, lands: [
      ['Northern Pakistan', 'Nordpakistan', 'mountains', 2, ['copper', 'water']],
    ] },
    { from: -4, lands: [
      ['Karachi', 'Karachi', 'desert', 4, ['ship-graveyard', 'coal', 'sun']],
      ['Northern India', 'Nordindien', 'farmland', 4, ['copper', 'limestone', 'sun']],
      ['Nepal', 'Nepal', 'mountains', 2, ['limestone', 'water']],
      ['Assam', 'Assam', 'jungle', 2, ['coal', 'oil', 'water']],
    ] },
    { from: -3, lands: [
      ['Mumbai', 'Mumbai', 'farmland', 4, ['ship-graveyard', 'oil', 'wind']],
      ['Central India', 'Zentralindien', 'forest', 3, ['coal', 'iron-ore', 'limestone']],
      ['Bengal', 'Bengalen', 'farmland', 4, ['ship-graveyard', 'coal', 'water']],
      ['Laos', 'Laos', 'jungle', 1, ['coal', 'water']],
    ] },
    { from: -3, lands: [
      ['Southern India', 'Südindien', 'farmland', 4, ['iron-ore', 'uranium', 'wind']],
      null,
      ['Thailand', 'Thailand', 'farmland', 3, ['oil', 'limestone', 'sun']],
      ['Vietnam', 'Vietnam', 'jungle', 3, ['coal', 'copper', 'water']],
      null,
      ['Philippines', 'Philippinen', 'jungle', 2, ['copper', 'wind']],
    ] },
    { from: 0, lands: [
      ['Malaysia', 'Malaysia', 'jungle', 2, ['oil', 'water']],
      null,
      ['Northern Borneo', 'Nordborneo', 'jungle', 1, ['oil', 'water']],
    ] },
    { from: 0, lands: [
      ['Sumatra', 'Sumatra', 'jungle', 2, ['coal', 'oil']],
      ['Borneo', 'Borneo', 'jungle', 1, ['coal', 'sand', 'water']],
      ['Sulawesi', 'Sulawesi', 'jungle', 1, ['iron-ore', 'water']],
    ] },
    { from: 1, lands: [
      ['Java', 'Java', 'farmland', 3, ['limestone', 'sand']],
    ] },
  ],
};
