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
  owned: { mill: 0, glassworks: 0, stylist: 0, marketing: 0, press: 45, metalworks: 30, steelworks: 35, 'concrete-works': 35, refinery: 20, 'silicon-works': 20, 'electronics-factory': 25, 'data-centre': 20 },
  /** What stands on every field, as far as it can: one that digs for each raw supply there, and up to so many works in all the first of these there is something for. */
  worksOnEach: 3,
  plants: ['nuclear-plant', 'solar-park', 'wind-park', 'oil-plant'],
  /** How much there is of each material the AI makes on its land, and of each supply that is mined there. */
  ofEachMaterial: 50000,
  ofEachSupply: 50000,
};
