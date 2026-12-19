// Remembering, while time runs, what does not change while it runs. Every step asks for the same
// things over and over, such as how fast a press is, and what they rest on — what is owned, bought
// and found — changes only when the player does something, which is between two runs and never
// within one. Without this, hours spent away take far longer to catch up on.

/** @typedef {import('./state.js').GameState} GameState */

/** The run of time under way, or null between runs. @type {{ state: GameState } | null} */
let running = null;

/**
 * Runs time for a game: until it is done, everything `steady` is worked out once.
 * @template T
 * @param {GameState} state @param {() => T} run
 * @returns {T}
 */
export function whileTimeRuns(state, run) {
  const outer = running;
  running = { state };
  try {
    return run();
  } finally {
    running = outer;
  }
}

/**
 * Makes a question about a game one that is worked out once in each run of time, and every time
 * it is asked between runs. Only for what rests on nothing but what is owned, bought and found, and
 * whoever asks must leave the answer as it is, since the next one gets the same.
 * @template Of, T
 * @param {(state: GameState, of: Of) => T} workOut
 * @returns {(state: GameState, of: Of) => T}
 */
export function steadyFor(workOut) {
  /** @type {Map<Of, T>} */
  const known = new Map();
  /** @type {typeof running} */
  let knownIn = null;
  return (state, of) => {
    if (running === null || running.state !== state) return workOut(state, of);
    if (knownIn !== running) {
      known.clear();
      knownIn = running;
    }
    if (!known.has(of)) known.set(of, workOut(state, of));
    return /** @type {T} */ (known.get(of));
  };
}

/**
 * The same for a question about the game as a whole.
 * @template T
 * @param {(state: GameState) => T} workOut
 * @returns {(state: GameState) => T}
 */
export function steady(workOut) {
  const answer = steadyFor(/** @type {(state: GameState, of: null) => T} */ (workOut));
  return state => answer(state, null);
}
