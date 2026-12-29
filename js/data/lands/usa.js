// The USA in hexagons of about 500 km, row by row from the north, after what is really there.

/** @type {import('../fields.js').Land} */
export const usa = {
  home: 'utah',
  rows: [
    { from: -4, lands: [
      ['Washington', 'Washington', 'forest', 2, ['water']],
      ['Idaho', 'Idaho', 'mountains', 1, ['water']],
      ['Montana', 'Montana', 'mountains', 0, ['coal', 'copper']],
      ['North Dakota', 'North Dakota', 'plains', 0, ['oil', 'wind']],
      ['Minnesota', 'Minnesota', 'forest', 2, ['iron-ore']],
      ['Wisconsin', 'Wisconsin', 'forest', 2, ['sand']],
      null,
      null,
      ['Maine', 'Maine', 'forest', 1, ['wind']],
    ] },
    { from: -5, lands: [
      ['Oregon', 'Oregon', 'forest', 2, ['water', 'wind']],
      ['Eastern Oregon', 'Ost-Oregon', 'desert', 0, ['uranium']],
      ['Yellowstone', 'Yellowstone', 'mountains', 0, []],
      ['Wyoming', 'Wyoming', 'plains', 0, ['coal', 'uranium', 'wind']],
      ['Nebraska', 'Nebraska', 'farmland', 1, ['wind']],
      ['Iowa', 'Iowa', 'farmland', 2, ['limestone', 'wind']],
      ['Michigan', 'Michigan', 'forest', 3, ['iron-ore', 'copper']],
      ['Pennsylvania', 'Pennsylvania', 'forest', 3, ['coal', 'limestone']],
      ['New York', 'New York', 'forest', 4, ['water']],
    ] },
    { from: -4, lands: [
      ['Nevada', 'Nevada', 'desert', 1, ['sun']],
      ['Utah', 'Utah', 'desert', 1, ['iron-ore', 'coal', 'limestone', 'sand']],
      ['Colorado', 'Colorado', 'mountains', 2, ['uranium']],
      ['Kansas', 'Kansas', 'farmland', 1, ['oil', 'wind']],
      ['Missouri', 'Missouri', 'farmland', 2, ['iron-ore', 'limestone']],
      ['Illinois', 'Illinois', 'farmland', 4, ['coal']],
      ['Ohio', 'Ohio', 'farmland', 3, ['coal', 'limestone']],
      ['Virginia', 'Virginia', 'forest', 3, ['uranium']],
    ] },
    { from: -5, lands: [
      ['California', 'Kalifornien', 'plains', 4, ['limestone', 'sun']],
      ['Mojave Desert', 'Mojave-Wüste', 'desert', 0, ['sand', 'sun']],
      ['Arizona', 'Arizona', 'desert', 1, ['copper', 'sun']],
      ['New Mexico', 'New Mexico', 'desert', 1, ['uranium', 'sun']],
      ['Oklahoma', 'Oklahoma', 'plains', 2, ['oil', 'wind']],
      ['Arkansas', 'Arkansas', 'forest', 1, ['oil']],
      ['Tennessee', 'Tennessee', 'forest', 2, ['coal', 'water']],
      ['Carolina', 'Carolina', 'forest', 2, ['sand']],
    ] },
    { from: -3, lands: [
      ['Sonoran Desert', 'Sonora-Wüste', 'desert', 0, ['copper', 'sand', 'sun']],
      ['El Paso', 'El Paso', 'desert', 2, ['sun']],
      ['Texas', 'Texas', 'plains', 3, ['oil', 'wind']],
      ['East Texas', 'Osttexas', 'forest', 3, ['coal', 'oil']],
      ['Louisiana', 'Louisiana', 'forest', 2, ['oil']],
      ['Georgia', 'Georgia', 'forest', 3, ['limestone']],
    ] },
    { from: -1, lands: [
      ['South Texas', 'Südtexas', 'plains', 1, ['oil', 'uranium', 'wind']],
      null,
      null,
      ['Florida', 'Florida', 'forest', 3, ['sun']],
    ] },
  ],
};
