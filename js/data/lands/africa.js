// Africa and Madagascar in hexagons of about 1500 km, row by row from the north, after what is really there.

/** @type {import('../fields.js').Land} */
export const africa = {
  home: 'senegal',
  size: 10,
  rows: [
    { from: -2, lands: [
      ['Morocco', 'Marokko', 'desert', 2, ['cobalt', 'iron-ore', 'wind']],
      ['Algeria', 'Algerien', 'desert', 3, ['oil', 'iron-ore', 'sun']],
      ['Libya', 'Libyen', 'desert', 1, ['oil', 'sand', 'sun']],
      ['Egypt', 'Ägypten', 'desert', 4, ['limestone', 'sun', 'water']],
    ] },
    { from: -3, lands: [
      ['Senegal', 'Senegal', 'plains', 2, ['limestone', 'sun', 'wind']],
      ['Mali', 'Mali', 'desert', 1, ['sand', 'sun']],
      ['Niger', 'Niger', 'desert', 1, ['uranium', 'coal', 'sun']],
      ['Sudan', 'Sudan', 'desert', 2, ['copper', 'sun', 'water']],
      ['Eritrea', 'Eritrea', 'desert', 2, ['copper', 'sun', 'wind']],
    ] },
    { from: -2, lands: [
      ['Guinea', 'Guinea', 'jungle', 3, ['iron-ore', 'water']],
      ['Nigeria', 'Nigeria', 'farmland', 4, ['oil', 'coal', 'limestone']],
      ['Central Africa', 'Zentralafrika', 'plains', 1, ['uranium', 'water']],
      ['South Sudan', 'Südsudan', 'plains', 1, ['oil', 'water']],
      ['Horn of Africa', 'Horn von Afrika', 'desert', 2, ['sun', 'wind']],
    ] },
    { from: -1, lands: [
      ['Gabon', 'Gabun', 'jungle', 3, ['oil', 'iron-ore', 'water']],
      ['Congo', 'Kongo', 'jungle', 2, ['cobalt', 'copper', 'water']],
      ['Tanzania', 'Tansania', 'plains', 3, ['coal', 'uranium', 'wind']],
    ] },
    { from: 0, lands: [
      ['Angola', 'Angola', 'plains', 1, ['iron-ore', 'uranium', 'water']],
      ['Zambia', 'Sambia', 'plains', 2, ['cobalt', 'copper', 'water']],
      ['Madagascar', 'Madagaskar', 'jungle', 2, ['cobalt', 'sand', 'water']],
    ] },
    { from: 0, lands: [
      ['South Africa', 'Südafrika', 'farmland', 4, ['coal', 'iron-ore', 'uranium']],
    ] },
  ],
};
