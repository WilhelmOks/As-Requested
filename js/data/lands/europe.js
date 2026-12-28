// Europe in hexagons of about 750 km, row by row from the north, after what is really there.

/** @type {import('../fields.js').Land} */
export const europe = {
  home: 'portugal',
  size: 10,
  rows: [
    { from: 0, lands: [
      ['Lapland', 'Lappland', 'taiga', 0, ['iron-ore', 'copper', 'wind']],
    ] },
    { from: -1, lands: [
      ['Scandinavia', 'Skandinavien', 'mountains', 2, ['oil', 'water']],
      ['Finland', 'Finnland', 'taiga', 2, ['copper', 'water']],
    ] },
    { from: -2, lands: [
      ['Britain', 'Großbritannien', 'farmland', 4, ['coal', 'oil', 'wind']],
      ['Denmark', 'Dänemark', 'farmland', 3, ['limestone', 'wind']],
      ['Baltic', 'Baltikum', 'forest', 3, ['sand', 'wind', 'water']],
      ['Belarus', 'Belarus', 'forest', 3, ['oil', 'sand']],
    ] },
    { from: -2, lands: [
      ['Benelux', 'Benelux', 'farmland', 4, ['special-machines', 'limestone', 'wind']],
      ['Germany', 'Deutschland', 'forest', 4, ['special-machines', 'coal']],
      ['Western Ukraine', 'Westukraine', 'farmland', 3, ['coal', 'oil']],
      ['Eastern Ukraine', 'Ostukraine', 'farmland', 3, ['coal', 'iron-ore', 'uranium']],
    ] },
    { from: -3, lands: [
      ['Portugal', 'Portugal', 'farmland', 3, ['copper', 'wind', 'sun']],
      ['Southern France', 'Südfrankreich', 'farmland', 3, ['uranium', 'limestone', 'sun']],
      ['Northern Italy', 'Norditalien', 'mountains', 4, ['limestone', 'water']],
      ['Balkans', 'Balkan', 'mountains', 2, ['copper', 'coal', 'water']],
      ['Romania', 'Rumänien', 'farmland', 3, ['oil', 'water']],
    ] },
    { from: -3, lands: [
      ['Andalusia', 'Andalusien', 'farmland', 3, ['iron-ore', 'wind', 'sun']],
      null,
      ['Southern Italy', 'Süditalien', 'farmland', 3, ['sand', 'sun']],
      ['Greece', 'Griechenland', 'mountains', 3, ['limestone', 'sun', 'water']],
    ] },
  ],
};
