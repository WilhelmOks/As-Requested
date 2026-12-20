/**
 * Every styled or packed duck waiting in the shop, one by one, for what a test asks of each.
 * @param {import('../js/game/state.js').GameState} state
 * @returns {import('../js/game/state.js').ShelvedDuck[]}
 */
export function shelvedDucks(state) {
  return state.stockStyled.flatMap(({ n, ...duck }) => Array(n).fill(duck));
}
