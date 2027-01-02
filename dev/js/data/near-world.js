// A game really played up to the last field of the first sector, as a save has it, in whole numbers and without its log.
// Developer mode loads it (see js/game/near-world.js), so that what comes after that sector can be tried without playing
// up to it. Its steel and concrete are made up, enough for that field and the first one of the next sector, and so are its
// glass, as little as is left by then, and the stages of its cables and its mines, for about as much power and ore as there
// was when it was played. Its data centre was put on a field that had nothing on it.
// For a newer one, take a game exported moments before that field is taken.

export const nearWorld = {
  /** The format it was saved in, for it to be read like any other save. */
  format: 17,
  state: {
    supplies: {
      vinyl: 783, oil: 1691, 'raw-wool': 0, paper: 0, sand: 718, limestone: 1635, copper: 2109, metal: 0, iron: 2844,
      coal: 1342, uranium: 195, lithium: 0, diamonds: 0, titanium: 0, cobalt: 0,
    },
    batchesBought: { vinyl: 616, 'raw-wool': 377, sand: 327, limestone: 164, copper: 226, metal: 53 },
    pricePercent: 400,
    ducksMade: 51786,
    styledMade: 50,
    ducksSold: 51723,
    totalEarned: 172236385,
    stockPlain: 62,
    stockStyled: [{ style: { colour: 'gold', hat: 'crown', accessory: 'goldchain' }, packedIn: 'vitrine', n: 1 }],
    machineModes: { stylist: 'best' },
    owned: {
      press: 0, marketing: 19, stylist: 0, mill: 0, glassworks: 0, metalworks: 1, curing: 8, 'moulding-methods': 8,
      'faster-spinning': 10, 'spinning-methods': 11, 'hotter-furnaces': 11, 'recycling-methods': 10,
      'heavier-hammers': 8, metallurgy: 9, steelworks: 8, 'concrete-works': 6, 'silicon-works': 2,
      'electronics-factory': 4, refinery: 1,
    },
    requisitions: [
      'glossy', 'glossy', 'glossy', 'glossy', 'glossy', 'price-psychology', 'price-psychology', 'price-psychology',
      'price-psychology', 'price-psychology', 'wave-test', 'collector-value', 'unboxing', 'supplier', 'supplier',
      'supplier', 'supplier', 'supplier', 'standing-order', 'supply-order', 'workshop', 'market-research', 'packaging',
      'utah-land',
    ],
    patterns: [
      'red', 'blue', 'mint', 'lavender', 'midnight', 'gold', 'party', 'beanie', 'chef', 'tophat', 'mortarboard',
      'crown', 'bowtie', 'cape', 'sunglasses', 'monocle', 'pearls', 'goldchain',
    ],
    packagesFound: [
      'pouch', 'felt-bag', 'travel-bag', 'canopy-bed', 'window-box', 'display-case', 'glass-dome', 'vitrine',
    ],
    materials: {
      yarn: 0, fabric: 0, felt: 0, ribbon: 0, card: 0, glass: 5120, wire: 1964, 'gold-leaf': 46438, steel: 2500,
      concrete: 2500, silicon: 797, electronics: 288,
    },
    madeAt: {
      fabric: 5697, glass: 5697, wire: 9657, ribbon: 5697, felt: 5697, yarn: 5697, concrete: 9657, steel: 9657,
      silicon: 9657, electronics: 9657,
    },
    lastWorn: ['canopy-bed', 'gold', 'crown', 'goldchain', 'vitrine'],
    fieldsTaken: [
      'illinois', 'arizona', 'california', 'texas', 'new-york', 'quebec', 'ontario', 'nunavik', 'baffin-island',
      'louisiana', 'victoria-island', 'british-columbia', 'northwest-territories', 'beaufort-coast', 'alaska',
      'north-greenland', 'northern-mexico', 'nunavut', 'south-greenland', 'saskatchewan', 'southern-mexico', 'yukon',
      'central-america',
    ],
    works: {
      utah: { 'mine-iron': 3, 'mine-coal': 1 },
      illinois: { 'mine-sand': 1, 'mine-iron': 2, 'mine-coal': 1 },
      arizona: { 'mine-copper': 3 },
      california: { 'solar-park': 2 },
      texas: { 'pump-oil': 2, 'wind-park': 1 },
      quebec: { 'hydro-plant': 2 },
      ontario: { 'hydro-plant': 1, 'oil-plant': 1 },
      'baffin-island': { 'mine-iron': 4 },
      nunavik: { 'wind-park': 1, 'coal-plant': 1, 'mine-copper': 1 },
      'new-york': { 'mine-coal': 3, 'mine-limestone': 1 },
      'victoria-island': { 'wind-park': 2 },
      louisiana: { 'coal-plant': 1, 'mine-sand': 1 },
      'british-columbia': { 'hydro-plant': 2 },
      'northwest-territories': { 'pump-oil': 3, 'oil-plant': 1 },
      'beaufort-coast': { 'oil-plant': 1, 'pump-oil': 3 },
      alaska: { 'mine-coal': 4 },
      'north-greenland': { 'wind-park': 2 },
      'northern-mexico': { 'solar-park': 2 },
      nunavut: { 'mine-uranium': 4 },
      'south-greenland': { 'nuclear-plant': 2 },
      saskatchewan: { 'data-centre': 1 },
    },
    improved: {
      'stronger-cables': 4, 'foreign-computers': 5, 'faster-motors': 5, 'deeper-mines': 3, renewables: 1,
      'oil-power': 1, 'less-waste': 3, 'noise-protection': 1, 'denser-building': 1, fission: 1, 'planned-economy': 1,
    },
    computingTime: 6798,
    firedMessages: [
      'boot', 'first-duck', 'first-styled', 'first-sale', 'ducks-10', 'first-press', 'ducks-100', 'ducks-500',
      'ducks-1000', 'ducks-5000', 'ducks-10000', 'ducks-28800', 'price-tripled', 'hour-one', 'vinyl-hundred',
      'presses-ten', 'crown-worn', 'all-patterns', 'wave-test', 'packaging-department', 'collector-value', 'unboxing',
      'marketing-stage-1', 'marketing-stage-2', 'marketing-stage-3', 'marketing-stage-4', 'marketing-stage-5',
      'marketing-stage-6', 'marketing-stage-7', 'marketing-stage-8', 'marketing-stage-9', 'marketing-stage-10',
      'marketing-stage-11', 'marketing-stage-12', 'marketing-stage-13', 'marketing-stage-14', 'curing-stage-1',
      'curing-stage-2', 'curing-stage-3', 'curing-stage-4', 'curing-stage-5', 'curing-stage-6', 'curing-stage-7',
      'moulding-methods-stage-1', 'moulding-methods-stage-2', 'moulding-methods-stage-3', 'faster-spinning-stage-1',
      'faster-spinning-stage-2', 'faster-spinning-stage-3', 'hotter-furnaces-stage-1', 'hotter-furnaces-stage-2',
      'hotter-furnaces-stage-3', 'heavier-hammers-stage-1', 'heavier-hammers-stage-2', 'heavier-hammers-stage-3',
      'spinning-methods-stage-1', 'spinning-methods-stage-2', 'spinning-methods-stage-3', 'recycling-methods-stage-1',
      'recycling-methods-stage-2', 'recycling-methods-stage-3', 'recycling-methods-stage-4', 'metallurgy-stage-1',
      'metallurgy-stage-2', 'metallurgy-stage-3', 'metallurgy-stage-4', 'glossy-stage-1', 'glossy-stage-2',
      'glossy-stage-3', 'glossy-stage-4', 'glossy-stage-5', 'price-psychology-stage-1', 'price-psychology-stage-2',
      'price-psychology-stage-3', 'price-psychology-stage-4', 'price-psychology-stage-5', 'supplier-stage-1',
      'supplier-stage-2', 'supplier-stage-3', 'supplier-stage-4', 'supplier-stage-5', 'earned-thousand',
      'earned-million', 'no-vinyl', 'land-offered', 'ties-cut', 'machine-dismantled', 'first-concrete', 'first-steel',
      'first-mine', 'generator', 'first-plant', 'first-field', 'containment-begins', 'first-electronics',
      'resistance-20', 'city-mine', 'resistance-50', 'first-oil', 'presses-again', 'first-border', 'first-hydro-plant',
      'first-wind-park', 'first-solar-park', 'first-town', 'ten-fields', 'resistance-120', 'first-oil-plant',
      'first-data-centre', 'leftovers-burnt', 'greenland', 'first-nuclear-plant', 'all-oil',
    ],
    cardsShown: ['shop', 'till', 'supplies', 'research', 'requisitions'],
    explainedAt: 0,
    time: 9657,
  },
};
