// The towns on the fields. The AI can put one on its own net: it takes power from then on, before the
// factory gets any, and as far as it gets all it needs, nobody there resists the AI any more. Taken off
// the net again, it is without any, as its own plants were shut down the moment the AI's power came.

/**
 * How much power a town takes all the time, by how many people live there. Where hardly anybody does,
 * there is no town.
 * @type {Record<import('./fields.js').People, number>}
 */
export const townNeeds = { 0: 0, 1: 1, 2: 3, 3: 8, 4: 20 };

/** The picture of a town. */
export const townIcon = `<path d="M3 21 V11 H9 V21 Z" fill="#EDE8DE"/><path d="M15 21 V9 H21 V21 Z" fill="#D9A58F"/><path d="M8 21 V3.5 H16 V21 Z" fill="#8FA6BC"/>
  <path d="M11 7 H13 M11 10.5 H13 M11 14 H13 M11 17.5 H13" stroke="#FFC93C" stroke-width="1.6"/><path d="M1.5 21 H22.5"/>`;
