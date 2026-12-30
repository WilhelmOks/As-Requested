// What the planning costs and how much it offers at once. It says what the land lacks or has too much of, and where to
// do something about that (see js/game/planning.js). Building by hand on the map takes none of this.

import { pictured } from './icons.js';

export const planning = {
  /**
   * The computing time that carrying out one proposal takes, whatever it is: a unit of it is one of computing power for a
   * second. It stays the same for good, so that more computing power is what lets the player plan more often.
   */
  price: 5000,
  /** How many of them there can be computing time for at most. More would leave enough after every pause for the price not to matter. */
  holds: 10,
  /** How many things there is too little of, and how many there is too much of, it says at once. */
  offers: 3,
};

/** The picture of computing time. */
export const timeIcon = pictured('computing-time');
