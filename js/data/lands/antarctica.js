// Antarctica in hexagons of about 1000 km, row by row from the coast that faces Africa, after what is really there.

/** @type {import('../fields.js').Land} */
export const antarctica = {
  home: 'palmer-land',
  rows: [
    { from: 0, lands: [
      ['Princess Martha Coast', 'Prinzessin-Martha-Küste', 'ice', 0, ['coal', 'cold']],
      ['Queen Maud Land', 'Königin-Maud-Land', 'ice', 0, ['copper', 'cold']],
      ['Enderby Land', 'Enderbyland', 'ice', 0, ['iron-ore', 'wind', 'cold']],
    ] },
    { from: -2, lands: [
      ['Palmer Land', 'Palmerland', 'ice', 0, ['copper', 'water', 'cold']],
      ['Berkner Island', 'Berkner-Insel', 'ice', 0, ['oil', 'cold']],
      ['Polar Plateau', 'Polarplateau', 'ice', 0, ['cold']],
      ['Dome Fuji', 'Dome Fuji', 'ice', 0, ['cold']],
      ['Mac Robertson Land', 'Mac-Robertson-Land', 'ice', 0, ['iron-ore', 'coal', 'cold']],
    ] },
    { from: -1, lands: [
      ['Ellsworth Land', 'Ellsworthland', 'ice', 0, ['limestone', 'cold']],
      ['South Pole', 'Südpol', 'ice', 0, ['cold']],
      ['Dome Argus', 'Dome Argus', 'ice', 0, ['cold']],
      ['Vostok', 'Wostok', 'ice', 0, ['water', 'cold']],
      ['Queen Mary Land', 'Königin-Mary-Land', 'ice', 0, ['wind', 'cold']],
    ] },
    { from: -1, lands: [
      ['Marie Byrd Land', 'Marie-Byrd-Land', 'ice', 0, ['wind', 'cold']],
      ['Beardmore Glacier', 'Beardmore-Gletscher', 'ice', 0, ['coal', 'uranium', 'cold']],
      ['Concordia', 'Concordia', 'ice', 0, ['cold']],
      ['Wilkes Land', 'Wilkesland', 'ice', 0, ['iron-ore', 'wind', 'cold']],
    ] },
    { from: 1, lands: [
      ['Victoria Land', 'Viktorialand', 'ice', 0, ['coal', 'sand', 'cold']],
      ['Adelie Land', 'Adélieland', 'ice', 0, ['wind', 'cold']],
    ] },
  ],
};
