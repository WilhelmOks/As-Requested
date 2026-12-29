// What humans do to stop the AI, once it takes land nobody sold it. Every field it takes over wakes
// resistance, evading that ties up computing power, and all mines and machines go slower by the share of
// it tied up. How they come together is worked out in js/game/resistance.js.

/**
 * What each side starts from: the AI's computing power, and the people it has against it.
 * @type {{ computing: number, field: number, byPeople: Record<import('./fields.js').People, number> }}
 */
export const contest = {
  /**
   * The computing power the AI has without any data centre. More of it makes the resistance of the first
   * fields slow it down less, and the first data centres do less against that.
   */
  computing: 30,
  /** What a field taken over counts by itself, beside what stands on it (`stirs` in works.js). */
  field: 1,
  /** How many times over all of that counts, by how many people live there. */
  byPeople: { 0: 1, 1: 2, 2: 3, 3: 5, 4: 8 },
};

/** The picture of resistance: a sign held up in protest. */
export const resistanceIcon = `<path d="M12 13 V22" stroke-width="2.4"/><path d="M3 5.2 L20.4 2.6 L21.6 11.4 L4.2 14 Z" fill="#B995F5"/>
  <path d="M8.2 8.9 L10.6 8.5 M13.4 8.1 L17 7.6" stroke-width="1.8"/>`;
