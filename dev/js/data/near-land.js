// What a player who has unlocked everything there is typically has by the time the money for the land
// is nearly there. Developer mode loads a game with it (see js/game/near-land.js), so that what comes
// after the land can be tried without playing up to it.

export const nearLand = {
  /** How long the factory still has to earn until the land can be paid for. */
  secondsLeft: 20,
  /** How long the factory runs before the game is handed over, for the shelf to fill and its income to be known. */
  settleSeconds: 60,
  time: 5600,
  ducksMade: 50000,
  /** How many of them the AI dressed itself, at the workbench. */
  styledMade: 50,
  /** Deliveries bought so far, of what something waits for having been bought. @type {Record<string, number>} */
  batchesBought: { vinyl: 600 },
  pricePercent: 400,
  /** @type {Record<string, string>} */
  machineModes: { stylist: 'best' },
  /** @type {Record<string, number>} */
  owned: {
    press: 18, marketing: 19, stylist: 57, mill: 20, glassworks: 36, metalworks: 12,
    curing: 8, 'moulding-methods': 8, 'faster-spinning': 10, 'spinning-methods': 11,
    'hotter-furnaces': 11, 'recycling-methods': 10, 'heavier-hammers': 8, metallurgy: 9,
  },
  /** @type {Record<string, number>} */
  materials: {
    yarn: 160000, fabric: 200000, felt: 160000, ribbon: 180000,
    glass: 430000, card: 120000, wire: 80000, 'gold-leaf': 53000,
  },
};
