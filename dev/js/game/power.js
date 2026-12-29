// How the power is shared out: what every plant makes is there for everybody at once, wherever the two of
// them are. The towns and whatever computes are served first, and what is left goes to all others alike,
// so that nobody of those goes short while another has more of what it needs.

/** @typedef {{ gives: number, turn: number }} Source  the most power it makes; one of a later turn makes only what those before it cannot */

/** @param {number[]} values */
const sum = values => values.reduce((all, one) => all + one, 0);

/** The share there is of what is needed; all of it where nothing is. @param {number} have @param {number} needs */
const shareOf = (have, needs) => (needs > have ? Math.max(0, have) / needs : 1);

/**
 * @param {Source[]} sources
 * @param {number} first  the power needed by all who are served first
 * @param {number} rest  that needed by all others
 * @returns {{ first: number, rest: number, made: number[] }}  the share of what they need that the ones and the
 *   others get, and the power each source makes
 */
export function shareOut(sources, first, rest) {
  const most = sum(sources.map(({ gives }) => gives));
  const made = sources.map(() => 0);
  let asked = Math.min(most, first + rest);
  for (const turn of [...new Set(sources.map(source => source.turn))].sort((a, b) => a - b)) {
    const share = shareOf(asked, sum(sources.map(source => (source.turn === turn ? source.gives : 0))));
    sources.forEach((source, i) => { if (source.turn === turn) made[i] = source.gives * share; });
    asked = Math.max(0, asked - sum(made.filter((_, i) => sources[i].turn === turn)));
  }
  return { first: shareOf(most, first), rest: shareOf(most - first, rest), made };
}
