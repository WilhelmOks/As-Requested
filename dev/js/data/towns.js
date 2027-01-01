// The towns on the fields. The AI can put one on its own net: it takes power from then on, before the
// factory gets any, and as far as it gets all it needs, nobody there resists the AI any more. Taken off
// the net again, it has its own plants still, and all is as it was before.

import { pictured } from './icons.js';

/**
 * How much power a town takes all the time, by how many people live there. Where hardly anybody does,
 * there is no town. It should grow about as the resistance does that they wake (`byPeople` in
 * resistance.js): where it grows faster, the factory goes without more than it gains by a large one.
 * @type {Record<import('./fields.js').People, number>}
 */
export const townNeeds = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 5 };

/** The picture of a town. */
export const townIcon = pictured('town');
