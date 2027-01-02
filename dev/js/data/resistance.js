// What humans do to stop the AI, once it takes land nobody sold it. Every field it takes over wakes
// resistance, evading that ties up computing power, and all mines and machines go slower by the share of
// it tied up. How they come together is worked out in js/game/resistance.js.

import { pictured } from './icons.js';

/**
 * What each side starts from: the AI's computing power, and the people it has against it.
 * @type {{ computing: number, field: number, works: number, byPeople: Record<import('./fields.js').People, number> }}
 */
export const contest = {
  /**
   * The computing power the AI has without any data centre. More of it makes the resistance of the first
   * fields slow it down less, and the first data centres do less against that.
   */
  computing: 30,
  /** What a field taken over counts by itself, beside what stands on it (`stirs` in works.js). */
  field: 0.5,
  /** How much of what the works there are said to wake counts beside that. More makes it matter more where they are built, and less how many fields there are. */
  works: 0.75,
  /** How many times over all of that counts, by how many people live there. */
  byPeople: { 0: 1, 1: 2, 2: 3, 3: 5, 4: 8 },
};

/** The picture of resistance: a flag held up against the AI. */
export const resistanceIcon = pictured('resistance');
