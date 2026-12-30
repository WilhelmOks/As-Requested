// Asia without Russia in hexagons of about 1500 km, row by row from the north, after what is really there.

/** @type {import('../fields.js').Land} */
export const asia = {
  home: 'mongolia',
  rows: [
    { from: -3, lands: [
      ['Anatolia', 'Anatolien', 'plains', 4, ['ship-graveyard', 'coal', 'copper']],
      ['Caspian Coast', 'Kaspische Küste', 'desert', 2, ['oil', 'sand', 'wind']],
      ['Kazakhstan', 'Kasachstan', 'plains', 1, ['uranium', 'coal', 'wind']],
      ['Dzungaria', 'Dsungarei', 'desert', 1, ['coal', 'oil', 'wind']],
      ['Mongolia', 'Mongolei', 'plains', 1, ['coal', 'copper', 'sun']],
      ['Manchuria', 'Mandschurei', 'farmland', 3, ['coal', 'oil', 'water']],
      ['Japan', 'Japan', 'forest', 4, ['limestone', 'water']],
    ] },
    { from: -3, lands: [
      ['Mesopotamia', 'Mesopotamien', 'desert', 4, ['oil', 'limestone', 'sun']],
      ['Afghanistan', 'Afghanistan', 'mountains', 2, ['iron-ore', 'copper', 'sun']],
      ['Tarim', 'Tarim', 'desert', 1, ['oil', 'sand', 'sun']],
      ['Gansu', 'Gansu', 'desert', 1, ['copper', 'sun', 'wind']],
      ['North China', 'Nordchina', 'farmland', 4, ['rare-earths', 'coal', 'iron-ore']],
      ['Korea', 'Korea', 'forest', 4, ['iron-ore', 'limestone']],
    ] },
    { from: -3, lands: [
      ['Arabia', 'Arabien', 'desert', 2, ['oil', 'sand', 'sun']],
      ['Oman', 'Oman', 'desert', 3, ['oil', 'copper', 'wind']],
      ['Northern India', 'Nordindien', 'farmland', 4, ['ship-graveyard', 'copper', 'sun']],
      ['Bengal', 'Bengalen', 'farmland', 4, ['ship-graveyard', 'coal', 'water']],
      ['Sichuan', 'Sichuan', 'farmland', 4, ['rare-earths', 'iron-ore', 'water']],
      ['Guangdong', 'Guangdong', 'forest', 4, ['rare-earths', 'uranium', 'water']],
    ] },
    { from: -1, lands: [
      ['Southern India', 'Südindien', 'farmland', 4, ['iron-ore', 'uranium', 'wind']],
      ['Myanmar', 'Myanmar', 'jungle', 3, ['copper', 'oil', 'water']],
      ['Vietnam', 'Vietnam', 'jungle', 3, ['coal', 'limestone', 'water']],
      ['Philippines', 'Philippinen', 'jungle', 2, ['copper', 'wind']],
    ] },
    { from: 1, lands: [
      ['Sumatra', 'Sumatra', 'jungle', 2, ['coal', 'oil']],
      ['Borneo', 'Borneo', 'jungle', 1, ['coal', 'sand', 'water']],
    ] },
    { from: 1, lands: [
      ['Java', 'Java', 'farmland', 3, ['limestone', 'sand']],
    ] },
  ],
};
