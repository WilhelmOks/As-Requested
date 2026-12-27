// What the game tells a player who comes back to find something new in it. Only the latest notice is
// kept; the next one takes its place, under an id of its own (see js/news.js for who gets it).

import { soldFor } from './requisitions.js';

/**
 * @typedef {object} News
 * @property {string} id
 * @property {string} picture  its file, as the page finds it
 * @property {import('../lang.js').Localized} title
 * @property {import('../lang.js').Localized[]} lines  a paragraph each
 */

/** @type {News} */
export const news = {
  id: 'waves',
  picture: 'pictures/waves.webp',
  title: { en: 'New: wave test', de: 'Neu: Wellentest' },
  lines: [
    {
      en: 'It is proven that the ducks float. But only in the bathtub. The test protocol now calls for higher waves.',
      de: 'Dass die Enten schwimmen, ist bewiesen. Allerdings nur in der Badewanne. Das Testprotokoll sieht jetzt höhere Wellen vor.',
    },
    {
      en: () => `Ride a test duck over high waves. After each good landing, buyers pay more for every duck for a while. You will find the wave test under Research once ${soldFor('wave-test')} ducks have been sold.`,
      de: () => `Reite mit einer Testente über hohe Wellen. Nach jeder guten Landung zahlen Käufer eine Weile mehr für jede Ente. Den Wellentest findest du bei der Forschung, sobald ${soldFor('wave-test')} Enten verkauft sind.`,
    },
    { en: 'Your progress is kept.', de: 'Dein Fortschritt bleibt erhalten.' },
  ],
};
