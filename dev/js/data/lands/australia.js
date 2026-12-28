// Australia, New Guinea and New Zealand in hexagons of about 1000 km, row by row from the north, after what
// is really there. What lies in the open sea joins the last of them to the others.

/** @type {import('../fields.js').Land} */
export const australia = {
  home: 'queensland',
  size: 10,
  rows: [
    { from: 0, lands: [
      ['New Guinea', 'Neuguinea', 'jungle', 2, ['copper', 'oil', 'water']],
    ] },
    { from: -2, lands: [
      ['Arnhem Land', 'Arnhemland', 'forest', 0, ['uranium', 'sun']],
      ['Cape York', 'Kap York', 'jungle', 0, ['sand', 'wind']],
    ] },
    { from: -2, lands: [
      ['Kimberley', 'Kimberley', 'desert', 0, ['iron-ore', 'oil', 'sun']],
      ['Northern Territory', 'Nordterritorium', 'desert', 0, ['copper', 'sun']],
      ['Queensland', 'Queensland', 'farmland', 1, ['coal', 'copper', 'sun']],
    ] },
    { from: -3, lands: [
      ['Pilbara', 'Pilbara', 'desert', 0, ['iron-ore', 'sun']],
      ['Great Victoria Desert', 'Große Victoria-Wüste', 'desert', 0, ['limestone', 'sun']],
      ['South Australia', 'Südaustralien', 'desert', 1, ['uranium', 'copper', 'sun']],
      ['New South Wales', 'New South Wales', 'farmland', 3, ['coal', 'limestone', 'sun']],
    ] },
    { from: -2, lands: [
      ['Perth', 'Perth', 'farmland', 2, ['titanium', 'limestone', 'wind']],
      null,
      ['Victoria', 'Victoria', 'farmland', 3, ['titanium', 'coal', 'wind']],
      ['Sydney', 'Sydney', 'forest', 4, ['coal', 'sand']],
    ] },
    { from: 1, lands: [
      ['Tasman Sea', 'Tasmansee', 'sea', 0, ['wind']],
      ['New Zealand', 'Neuseeland', 'forest', 2, ['titanium', 'coal', 'water']],
    ] },
  ],
};
