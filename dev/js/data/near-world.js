// What a player who holds all of the first sector but one field may have by then. Developer mode loads a
// game with it (see js/game/near-world.js), so that what comes after that sector can be tried without
// playing up to it. How long a game really takes to get here nobody has worked out yet.

export const nearWorld = {
  /** How long the works and the factory run before the game is handed over, for all to be under way. */
  settleSeconds: 60,
  time: 30000,
  /** How often each improvement that never ends has been bought. */
  endlessTimes: 4,
  /** @type {Record<string, number>} */
  owned: { mill: 0, glassworks: 0, stylist: 0, marketing: 0, press: 27, metalworks: 18, steelworks: 21, 'concrete-works': 21, refinery: 12, 'silicon-works': 12, 'electronics-factory': 15, 'data-centre': 12 },
  /** What stands on every field, as far as it can: one that digs for each raw supply there, and until so many sites are taken up the first of these there is something for. */
  sitesOnEach: 3,
  plants: ['nuclear-plant', 'solar-park', 'wind-park', 'oil-plant'],
  /** How much there is of each material the AI makes on its land, and of each supply that is mined there. */
  ofEachMaterial: 50000,
  ofEachSupply: 50000,
};
