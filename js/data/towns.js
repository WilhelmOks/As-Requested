// The towns on the fields. The AI can put one on its own net: it takes power from then on, before the
// factory gets any, and as far as it gets all it needs, nobody there resists the AI any more. Taken off
// the net again, it is without any, as its own plants were shut down the moment the AI's power came.

import { pictured } from './icons.js';

/**
 * How much power a town takes all the time, by how many people live there. Where hardly anybody does,
 * there is no town.
 * @type {Record<import('./fields.js').People, number>}
 */
export const townNeeds = { 0: 0, 1: 1, 2: 3, 3: 8, 4: 20 };

/** The picture of a town. */
export const townIcon = pictured('town');
