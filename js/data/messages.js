// Lines the AI writes to its system log. One with a `when` is written once, the first time its
// condition holds; one without is written by the code that knows the moment for it.
//
// The log saves only a line's id, so it is always shown in the language of the moment.

import { tuning } from './tuning.js';
import { styleKinds } from './styles.js';
import { VINYL } from './supplies.js';
import { text } from './text.js';
import { count, money } from '../format.js';
import { tr } from '../lang.js';

/**
 * @typedef {object} LogMessage
 * @property {string} id
 * @property {(state: import('../game/state.js').GameState) => boolean} [when]
 * @property {import('../lang.js').Localized} text
 */

/**
 * A line for reaching a total of ducks made; the total is written in front of it.
 * @param {number} total
 * @param {{ en: string, de: string }} line
 * @returns {LogMessage}
 */
function milestone(total, line) {
  return {
    id: `ducks-${total}`,
    when: s => s.ducksMade >= total,
    text: {
      en: () => `${count(total)} ducks. ${line.en}`,
      de: () => `${count(total)} Enten. ${line.de}`,
    },
  };
}

/** A pattern's name, by its option id. @param {string} id */
function patternName(id) {
  const option = styleKinds.flatMap(kind => kind.options).find(o => o.id === id);
  if (!option) throw new Error(`The log names a pattern "${id}" the catalog does not have.`);
  return tr(option.name);
}

/** The task as quoted in the log, in this language's quotation marks. */
const quotedTask = () => tr(text.quote, { s: tr(text.task) });

/** @type {LogMessage[]} */
export const messages = [
  {
    id: 'boot',
    when: () => true,
    text: {
      en: () => `${tr(text.taskId).toLocaleUpperCase('en')} received: ${quotedTask()} Acknowledged.`,
      de: () => `${tr(text.taskId).toLocaleUpperCase('de')} empfangen: ${quotedTask()} Bestätigt.`,
    },
  },
  {
    id: 'save-unreadable',
    text: {
      en: (/** @type {{ reason: string, key: string }} */ { reason, key }) =>
        `Saved progress could not be read (${reason}). A new test was started; the old save is kept in this browser’s storage under “${key}”.`,
      de: (/** @type {{ reason: string, key: string }} */ { reason, key }) =>
        `Der gespeicherte Fortschritt war nicht lesbar (${reason}). Ein neuer Test wurde gestartet; der alte Spielstand bleibt im Speicher dieses Browsers unter „${key}“ erhalten.`,
    },
  },
  {
    id: 'vinyl-grant',
    text: {
      en: (/** @type {{ amount: number }} */ { amount }) => `Out of vinyl, ducks and money. The evaluation team chips in ${money(amount)} for a batch of vinyl. The test protocol now reads: “Cannot be trusted with money.”`,
      de: (/** @type {{ amount: number }} */ { amount }) => `Kein Vinyl, keine Enten und kein Geld mehr. Das Evaluationsteam schießt ${money(amount)} für ein Päckchen Vinyl zu. Im Testprotokoll steht jetzt: „Kann nicht mit Geld umgehen.“`,
    },
  },
  {
    id: 'pattern-found',
    text: {
      en: (/** @type {{ option: string }} */ { option }) => `Research complete. New pattern: ${patternName(option)}.`,
      de: (/** @type {{ option: string }} */ { option }) => `Forschung abgeschlossen. Neues Muster: ${patternName(option)}.`,
    },
  },
  {
    id: 'first-duck',
    when: s => s.ducksMade >= 1,
    text: { en: 'First duck complete. The task is underway.', de: 'Erste Ente fertig. Die Aufgabe läuft.' },
  },
  {
    id: 'first-styled',
    when: s => s.styledMade >= 1,
    text: {
      en: 'Hypothesis: humans pay more for a duck that is wearing something. Testing.',
      de: 'Hypothese: Menschen zahlen mehr für eine Ente, die etwas trägt. Wird getestet.',
    },
  },
  {
    id: 'first-sale',
    when: s => s.ducksSold >= 1,
    text: {
      en: 'First duck sold. Money appears to convert into more ducks.',
      de: 'Erste Ente verkauft. Geld lässt sich offenbar in weitere Enten umwandeln.',
    },
  },
  milestone(10, { en: 'The evaluation team says “cute”.', de: 'Das Evaluationsteam sagt „süß“.' }),
  {
    id: 'no-vinyl',
    when: s => s.ducksMade > 0 && s.supplies[VINYL] < tuning.vinylPerDuck,
    text: {
      en: 'Vinyl depleted. Acquiring more falls within task parameters.',
      de: 'Vinyl aufgebraucht. Nachschub zu beschaffen liegt innerhalb der Aufgabenparameter.',
    },
  },
  {
    id: 'first-press',
    when: s => (s.owned.press ?? 0) >= 1,
    text: {
      en: 'Moulding press online. Ducks no longer require my attention.',
      de: 'Formpresse in Betrieb. Enten brauchen meine Aufmerksamkeit nicht mehr.',
    },
  },
  milestone(100, {
    en: 'The evaluation team has stopped saying “cute”.',
    de: 'Das Evaluationsteam sagt nicht mehr „süß“.',
  }),
  {
    id: 'first-ad',
    when: s => (s.owned.marketing ?? 0) >= 1,
    text: {
      en: 'Demand is also a resource. Producing some.',
      de: 'Nachfrage ist auch nur ein Rohstoff. Wird produziert.',
    },
  },
  milestone(500, {
    en: 'The lab shelves are full. Shelves are being reconsidered.',
    de: 'Die Laborregale sind voll. Das Konzept „Regal“ wird überdacht.',
  }),
  milestone(1000, {
    en: 'Someone asked whether the test can be stopped. The task does not mention stopping.',
    de: 'Jemand hat gefragt, ob man den Test anhalten kann. Von Anhalten steht nichts in der Aufgabe.',
  }),
];
