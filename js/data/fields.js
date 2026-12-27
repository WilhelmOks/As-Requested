// The land the AI mines on, once it has any of its own.

/**
 * @typedef {object} Field
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {string[]} yields  the raw supplies in its ground, by id
 */

/** The first land of its own, which the AI has to buy. @type {Field} */
export const home = {
  id: 'utah',
  name: { en: 'Utah', de: 'Utah' },
  yields: ['iron-ore', 'coal', 'limestone', 'sand'],
};
