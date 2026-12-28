// Russia in hexagons of about 1300 km, row by row from the north, after what is really there.

/** @type {import('../fields.js').Land} */
export const russia = {
  home: 'kamchatka',
  size: 10,
  price: { first: 100000, farther: 1.15 },
  rows: [
    { from: 2, lands: [
      ['Chukotka', 'Tschukotka', 'tundra', 0, ['copper', 'wind']],
    ] },
    { from: -3, lands: [
      ['Moscow', 'Moskau', 'forest', 4, ['iron-ore', 'limestone']],
      ['Northern Russia', 'Nordrussland', 'taiga', 2, ['diamonds', 'oil', 'water']],
      ['Yamal', 'Jamal', 'tundra', 0, ['oil', 'wind']],
      ['Taymyr', 'Taimyr', 'tundra', 0, ['diamonds', 'copper']],
      ['Kolyma', 'Kolyma', 'tundra', 0, ['coal', 'water']],
      ['Kamchatka', 'Kamtschatka', 'mountains', 0, ['coal', 'wind']],
    ] },
    { from: -3, lands: [
      ['Southern Russia', 'Südrussland', 'farmland', 3, ['coal', 'oil', 'wind']],
      ['Volga', 'Wolga', 'farmland', 3, ['oil', 'limestone', 'water']],
      ['Western Siberia', 'Westsibirien', 'taiga', 2, ['oil', 'iron-ore', 'water']],
      ['Evenkia', 'Ewenkien', 'taiga', 0, ['coal', 'water']],
      ['Yakutia', 'Jakutien', 'taiga', 1, ['diamonds', 'uranium', 'water']],
      ['Okhotsk', 'Ochotsk', 'taiga', 0, ['coal', 'water']],
    ] },
    { from: -1, lands: [
      ['Altai', 'Altai', 'farmland', 3, ['coal', 'iron-ore']],
      ['Baikal', 'Baikal', 'mountains', 2, ['iron-ore', 'water']],
      ['Amur', 'Amur', 'forest', 1, ['uranium', 'copper']],
      ['Primorye', 'Primorje', 'forest', 2, ['oil', 'water']],
    ] },
  ],
};
