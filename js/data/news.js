// What the game tells a player who comes back to find something new in it. Only the latest notice is
// kept; the next one takes its place, under an id of its own (see js/news.js for who gets it).

/**
 * @typedef {object} News
 * @property {string} id
 * @property {string} picture  its file, as the page finds it
 * @property {import('../lang.js').Localized} title
 * @property {import('../lang.js').Localized[]} lines  a paragraph each
 */

/** @type {News} */
export const news = {
  id: 'packages',
  picture: 'pictures/packages.webp',
  title: { en: 'New: packages', de: 'Neu: Verpackungen' },
  lines: [
    {
      en: 'The test protocol has been extended. The task is still the same. All that is new is what the ducks arrive in.',
      de: 'Das Testprotokoll wurde erweitert. Die Aufgabe ist dieselbe geblieben. Neu ist nur, worin die Enten ankommen.',
    },
    {
      en: 'Ducks can now be packed, hard or soft. A packed duck sells for more. The packaging department is among the upgrades once half of all patterns have been found.',
      de: 'Enten lassen sich jetzt verpacken, hart oder weich. Eine verpackte Ente bringt mehr ein. Die Verpackungsabteilung steht bei den Upgrades, sobald die Hälfte aller Muster gefunden ist.',
    },
    { en: 'Your progress is kept.', de: 'Dein Fortschritt bleibt erhalten.' },
  ],
};
