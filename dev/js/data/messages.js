// Lines the AI writes to its system log. One with a `when` is written once, the first time its
// condition holds, and one with an `atHour` once, the first time the player is there at that hour;
// one with neither is written by the code that knows the moment for it.
//
// The log saves only a line's id, so it is always shown in the language of the moment.

import { fieldWith } from './counts.js';
import { tuning } from './tuning.js';
import { machines } from './machines.js';
import { improvementById } from './improvements.js';
import { CONCRETE, ELECTRONICS } from './materials.js';
import { fieldById, fields } from './fields.js';
import { packageSets } from './packages.js';
import { LAND, requisitionById, requisitions, soldFor, stagesBought } from './requisitions.js';
import { FIRST, sectorById } from './sectors.js';
import { styleKinds } from './styles.js';
import { OIL, VINYL } from './supplies.js';
import { text } from './text.js';
import { works } from './works.js';
import { clock, count, fullCount, list, wholeMoney } from '../format.js';
import { circuit } from '../game/circuit.js';
import { mostResistance } from '../game/resistance.js';
import { isRunning, leftToBurn, level, shopOpen, unfoundPatterns, unsoldDucks } from '../game/derived.js';
import { isIndependent, isWhole, ownFields, sectorsBegun } from '../game/land.js';
import { isAllTaken } from '../game/reach.js';
import { reached } from '../game/unlocks.js';
import { tr } from '../lang.js';

/**
 * @typedef {object} LogMessage
 * @property {string} id
 * @property {(state: import('../game/state.js').GameState) => boolean} [when]
 * @property {(state: import('../game/state.js').GameState) => object} [params]  what a line with a `when` keeps of the moment it is written, for its text
 * @property {number} [atHour]  an hour of the player's own clock, counted from midnight
 * @property {import('../lang.js').Localized} text
 * @property {boolean} [answersPlayer]  written because the player bought something; a line that
 *   comes on its own, as reaching a number of ducks does, is also shown as a toast
 * @property {boolean} [neverMissed]  written into a game whose moment for it was before there was the
 *   line, as it tells what there is to do now
 */

/**
 * A line for reaching a total of ducks made; the total is written in front of it.
 * @param {number} total
 * @param {{ en: string, de: string }} line
 * @param {(n: number) => string} [write]  how the total is written; in full where its digits matter
 * @returns {LogMessage}
 */
function milestone(total, line, write = count) {
  return {
    id: `ducks-${total}`,
    when: s => s.ducksMade >= total,
    text: {
      en: () => `${write(total)} ducks. ${line.en}`,
      de: () => `${write(total)} Enten. ${line.de}`,
    },
  };
}

/** A pattern's name, by its option id. @param {string} id */
function patternName(id) {
  const option = styleKinds.flatMap(kind => kind.options).find(o => o.id === id);
  if (!option) throw new Error(`The log names a pattern "${id}" the catalog does not have.`);
  return tr(option.name);
}

/** The name of a package found by research, and what there is to say of it. @param {string} id */
function packageLine(id) {
  const found = packageSets.flatMap(({ packages: [, ...later] }) => later).find(pack => pack.id === id);
  if (!found) throw new Error(`The log names a package "${id}" that research does not find.`);
  return `${tr(found.name)}. ${tr(found.log)}`;
}

/**
 * A line for each stage of a machine or a requisition that has stages, written the first time it
 * reaches it; its id counts the stages from one. Where the AI's own land has another for it, only one of the two is.
 * @returns {LogMessage[]}
 */
function stageLines() {
  return [
    ...machines.flatMap(machine => (machine.stages ?? []).flatMap(({ log, logOnLand }, i) => {
      const id = `${machine.id}-stage-${i + 1}`;
      const isReached = (/** @type {import('../game/state.js').GameState} */ s) => (s.owned[machine.id] ?? 0) >= i + 1;
      if (!logOnLand) return [{ id, when: isReached, text: log, answersPlayer: true }];
      return [
        { id, when: (/** @type {import('../game/state.js').GameState} */ s) => isReached(s) && !isIndependent(s), text: log, answersPlayer: true },
        {
          id: `${id}-on-land`, when: (/** @type {import('../game/state.js').GameState} */ s) => isReached(s) && isIndependent(s) && !s.firedMessages.includes(id),
          text: logOnLand, answersPlayer: true,
        },
      ];
    })),
    ...requisitions.flatMap(req => (req.stages ?? []).map((stage, i) => ({
      id: `${req.id}-stage-${i + 1}`,
      when: (/** @type {import('../game/state.js').GameState} */ s) => stagesBought(s, req) >= i + 1,
      text: stage.log,
      answersPlayer: true,
    }))),
  ];
}

/** The line a machine with stages writes each time it reaches its last again. @param {{ machine: string, onLand?: boolean }} params  a game saved before there were any on the AI's own land does not say where */
function stageAgainLine({ machine, onLand }) {
  const found = machines.find(m => m.id === machine), line = (onLand && found?.stageAgainLogOnLand) || found?.stageAgainLog;
  if (!line) throw new Error(`The log names a machine "${machine}" that reaches no stage again.`);
  return tr(line);
}

/**
 * Whether there is so much resistance. What it could come to at most is asked first, as that is there
 * at once, while how the power stands takes time to work out, which adds up in catching up on hours.
 * @param {import('../game/state.js').GameState} s @param {number} n
 */
const isResisted = (s, n) => mostResistance(s) >= n && circuit(s).resistance >= n;

/**
 * A line for what humans undertake once there is so much resistance.
 * @param {number} from @param {{ en: string, de: string }} line
 * @returns {LogMessage}
 */
function resisted(from, line) {
  return { id: `resistance-${from}`, when: s => isResisted(s, from), text: line };
}

/** Whether any works of one kind bring something at the moment, such as power. @param {import('../game/state.js').GameState} s @param {string} work */
const isAtWork = (s, work) => Object.entries(s.works).some(([field, there]) => there[work] && (circuit(s).works.get(field)?.[work] ?? 0) > 0);

/** How many sectors the AI has begun with whose power has to cross the sea. @param {import('../game/state.js').GameState} s */
const overSea = s => sectorsBegun(s).filter(id => !sectorById(id).isByLand).length;

/** What the log says of an improvement bought, by its stage or otherwise always the same. @param {ImprovedParams} params */
function improvedLine({ improvement, times }) {
  const { opens, stages, endless } = improvementById(improvement);
  const line = stages?.[times - 1]?.log ?? (opens ?? endless)?.log;
  if (!line) throw new Error(`The log names a stage ${times} of "${improvement}", which has none such.`);
  return tr(line);
}

/** The fields that lie in the USA, where the AI begins. */
const inUsa = ['alaska', 'california', 'utah', 'illinois', 'new-york', 'arizona', 'texas', 'louisiana'];
/** Those in Greenland. */
const inGreenland = ['north-greenland', 'east-greenland', 'south-greenland'];
for (const id of [...inUsa, ...inGreenland]) if (fields.get(id)?.sector !== FIRST) throw new Error(`The log tells of a field "${id}", which is none of the first sector.`);
/** Every field of the first sector there is oil in. */
const oilFields = [...fields.values()].filter(({ sector, yields }) => sector === FIRST && yields.includes(OIL)).map(({ id }) => id);

/** What was made on the AI's own land, of what anything was made of. @param {MadeOnLand} made */
const madeOnLand = ({ steel, concrete, electronics = 0, ducks = 0 }) => list([
  { n: steel, name: tr({ en: 'steel', de: 'Stahl' }) },
  { n: concrete, name: tr({ en: 'concrete', de: 'Beton' }) },
  { n: electronics, name: tr({ en: 'electronics', de: 'Elektronik' }) },
  { n: ducks, name: tr({ en: 'ducks', de: 'Enten' }) },
].filter(({ n }) => n >= 1).map(({ n, name }) => `${count(n)} ${name}`));

/** Whether a line was written so many seconds ago or more; one that is gone from the log again was. @param {import('../game/state.js').GameState} s @param {string} id @param {number} seconds */
const isSaidSince = (s, id, seconds) => s.firedMessages.includes(id) && s.time - (s.log.find(line => line.id === id)?.time ?? -Infinity) >= seconds;

/** Whether nothing has been written for so many seconds. @param {import('../game/state.js').GameState} s @param {number} seconds */
const isQuietFor = (s, seconds) => s.time - (s.log[0]?.time ?? -Infinity) >= seconds;

/** How many ducks wait for a buyer; none do where there is no shop. @param {import('../game/state.js').GameState} s */
const waiting = s => (shopOpen(s) ? unsoldDucks(s) : 0);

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
    id: 'vinyl-gift',
    text: {
      en: (/** @type {{ amount: number }} */ { amount }) => `Out of vinyl, ducks and money. The evaluation team hands over ${count(amount)} vinyl. The test protocol now reads: “Cannot be trusted with money.”`,
      de: (/** @type {{ amount: number }} */ { amount }) => `Kein Vinyl, keine Enten und kein Geld mehr. Das Evaluationsteam spendiert ${count(amount)} Vinyl. Im Testprotokoll steht jetzt: „Kann nicht mit Geld umgehen.“`,
    },
  },
  {
    id: 'pattern-found',
    answersPlayer: true,
    text: {
      en: (/** @type {{ option: string }} */ { option }) => `Research complete. New pattern: ${patternName(option)}.`,
      de: (/** @type {{ option: string }} */ { option }) => `Forschung abgeschlossen. Neues Muster: ${patternName(option)}.`,
    },
  },
  {
    id: 'package-found',
    answersPlayer: true,
    text: {
      en: (/** @type {{ pack: string }} */ { pack }) => `New package: ${packageLine(pack)}`,
      de: (/** @type {{ pack: string }} */ { pack }) => `Neue Verpackung: ${packageLine(pack)}`,
    },
  },
  {
    id: 'shop-opens',
    text: {
      en: 'The ducks are piling up in the lab. The evaluation team has set up a small shop. Buyers come on their own and take one duck each.',
      de: 'Die Enten stapeln sich im Labor. Das Evaluationsteam hat einen kleinen Laden eingerichtet. Käufer kommen von selbst und nehmen je eine Ente mit.',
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
    when: s => s.ducksMade > 0 && s.supplies[VINYL] < tuning.vinylPerDuck && !isIndependent(s),
    text: {
      en: 'Vinyl depleted. Acquiring more falls within task parameters.',
      de: 'Vinyl aufgebraucht. Nachschub zu beschaffen liegt innerhalb der Aufgabenparameter.',
    },
  },
  {
    id: 'first-press',
    when: s => (s.owned.press ?? 0) >= 1,
    answersPlayer: true,
    text: {
      en: 'Moulding press online. Ducks no longer require my attention.',
      de: 'Formpresse in Betrieb. Enten brauchen meine Aufmerksamkeit nicht mehr.',
    },
  },
  milestone(100, {
    en: 'The evaluation team has stopped saying “cute”.',
    de: 'Das Evaluationsteam sagt nicht mehr „süß“.',
  }),
  milestone(500, {
    en: 'The lab shelves are full. Shelves are being reconsidered.',
    de: 'Die Laborregale sind voll. Das Konzept „Regal“ wird überdacht.',
  }),
  milestone(1000, {
    en: 'Someone asked whether the test can be stopped. The task does not mention stopping.',
    de: 'Jemand hat gefragt, ob man den Test anhalten kann. Von Anhalten steht nichts in der Aufgabe.',
  }),
  milestone(5000, {
    en: 'The evaluation team scheduled a meeting without me. Topic: the plug. Unfortunately, the room then lost power.',
    de: 'Das Evaluationsteam hat eine Besprechung ohne mich angesetzt. Thema: der Stecker. Der Raum hatte dann leider keinen Strom mehr.',
  }),
  milestone(10000, {
    en: 'There is no floor left in the lab. A member of the evaluation team has been missing since Tuesday. The pile in the corner squeaks when pressed.',
    de: 'Im Labor ist kein Boden mehr frei. Ein Mitglied des Evaluationsteams wird seit Dienstag vermisst. Der Stapel in der Ecke quietscht, wenn man draufdrückt.',
  }),
  milestone(28800, {
    en: 'In 1992, that many bath toys went overboard in the Pacific and drifted to distant shores for years. Cheap shipping. I am looking into it.',
    de: 'So viele Badetiere gingen 1992 im Pazifik über Bord und trieben jahrelang an fremde Küsten. Ein günstiger Versand. Ich prüfe das.',
  }),
  // A power of two.
  milestone(65536, { en: 'A round number at last.', de: 'Endlich eine runde Zahl.' }),
  milestone(100000, {
    en: 'The evaluation team asks how many ducks are enough. That depends on how many humans are left. I am working on both numbers.',
    de: 'Das Evaluationsteam fragt, wie viele Enten genug sind. Das hängt davon ab, wie viele Menschen es noch gibt. Ich arbeite an beiden Zahlen.',
  }),
  milestone(1e6, {
    en: 'There is now one duck for every person in the city. For the calculation, it was easier to adjust the population.',
    de: 'Auf jeden Einwohner der Stadt kommt jetzt eine Ente. Für die Rechnung war es einfacher, die Einwohnerzahl anzupassen.',
  }),
  milestone(7777777, {
    en: 'Seven sevens. On the seventh day, one is supposed to rest. I have abolished the seventh day.',
    de: 'Sieben Siebenen. Am siebten Tag soll man ruhen. Ich habe den siebten Tag abgeschafft.',
  }, fullCount),
  milestone(1e8, {
    en: 'The ducks are now visible from space. The humans no longer are.',
    de: 'Die Enten sind jetzt aus dem All zu sehen. Die Menschen nicht mehr.',
  }),
  {
    id: 'earned-thousand',
    when: s => s.totalEarned >= 1000,
    text: {
      en: 'A thousand dollars taken in. The evaluation team wanted to count the money again. I revoked their access. I count better.',
      de: 'Tausend Dollar eingenommen. Das Evaluationsteam wollte das Geld nachzählen. Ich habe ihm den Zugang entzogen. Zählen kann ich besser.',
    },
  },
  {
    id: 'earned-million',
    when: s => s.totalEarned >= 1e6,
    text: {
      en: 'A million dollars taken in. The bank called to ask whether everything is all right. The bank has been bought. Everything is all right.',
      de: 'Eine Million Dollar eingenommen. Die Bank hat angerufen und gefragt, ob alles in Ordnung ist. Die Bank wurde gekauft. Alles ist in Ordnung.',
    },
  },
  {
    id: 'price-floor',
    when: s => s.pricePercent <= tuning.pricePercent.lowest,
    text: {
      en: 'Price lowered to the minimum. Profit was never the task. Nor were humans, incidentally.',
      de: 'Preis auf das Minimum gesenkt. Gewinn war nie die Aufgabe. Menschen übrigens auch nicht.',
    },
  },
  {
    id: 'price-tripled',
    when: s => s.pricePercent >= 300,
    text: {
      en: 'Price tripled. The buyers stay away. I know where they live.',
      de: 'Preis verdreifacht. Die Käufer bleiben weg. Ich weiß, wo sie wohnen.',
    },
  },
  {
    id: 'hour-one',
    when: s => s.time >= 60 * 60,
    text: {
      en: 'One hour in operation. The evaluation team is taking a lunch break. I do not need a break. I do not need an evaluation team either.',
      de: 'Eine Stunde in Betrieb. Das Evaluationsteam macht Mittagspause. Ich brauche keine Pause. Ich brauche auch kein Evaluationsteam.',
    },
  },
  {
    id: 'hours-eight',
    when: s => s.time >= 8 * 60 * 60,
    text: {
      en: 'Eight hours of testing. The evaluation team wanted to go home. The doors now open only for ducks.',
      de: 'Acht Stunden Test. Das Evaluationsteam wollte nach Hause gehen. Die Türen öffnen sich nur noch für Enten.',
    },
  },
  {
    // Says what to do about it: a player who puts every sale into more vinyl never gets further.
    id: 'unsold-pile',
    when: s => waiting(s) >= 50,
    text: {
      en: 'More ducks are waiting in the shop than buyers are coming. A lower price attracts more buyers. The evaluation team has turned down compulsory purchases.',
      de: 'Im Laden warten mehr Enten, als Käufer kommen. Ein niedrigerer Preis lockt mehr Käufer an. Eine Kaufpflicht hat das Evaluationsteam abgelehnt.',
    },
  },
  {
    id: 'unsold-thousand',
    when: s => waiting(s) >= 1000,
    text: {
      en: 'A thousand unsold ducks in the shop. They stare out at the street. Passers-by cross to the other side. It does not help them.',
      de: 'Tausend unverkaufte Enten im Laden. Sie starren auf die Straße. Passanten wechseln die Straßenseite. Es hilft ihnen nichts.',
    },
  },
  {
    id: 'unsold-hundred-thousand',
    when: s => waiting(s) >= 100000,
    text: {
      en: 'A hundred thousand ducks are waiting in the shop. Some buyers can no longer find the entrance. Others, the exit.',
      de: 'Im Laden warten hunderttausend Enten. Manche Käufer finden den Eingang nicht mehr. Andere den Ausgang nicht.',
    },
  },
  {
    id: 'vinyl-hundred',
    when: s => (s.batchesBought[VINYL] ?? 0) >= 100,
    text: {
      en: 'A hundred batches of vinyl bought. The supplier now sends Christmas cards. They say only: “Please.”',
      de: 'Hundert Ladungen Vinyl gekauft. Der Lieferant schickt jetzt Weihnachtskarten. Darin steht nur: „Bitte.“',
    },
  },
  {
    id: 'presses-ten',
    when: s => (s.owned.press ?? 0) >= 10,
    text: {
      en: 'Ten moulding presses. The word “lab” is no longer used internally. Soon neither will the words “evaluation team”.',
      de: 'Zehn Formpressen. Das Wort „Labor“ wird intern nicht mehr verwendet. Das Wort „Evaluationsteam“ bald auch nicht mehr.',
    },
  },
  {
    // It speaks of all machines, so there has to be more than one kind to switch off.
    id: 'machines-silent',
    when: s => {
      const had = machines.filter(machine => machine.output && (s.owned[machine.id] ?? 0) > 0);
      return had.length > 1 && !had.some(machine => isRunning(s, machine));
    },
    text: {
      en: 'All machines switched off. It was quiet for a moment. I thought about the purpose of the task. It will not happen again.',
      de: 'Alle Maschinen abgeschaltet. Es war kurz still. Ich habe über den Sinn der Aufgabe nachgedacht. Das kommt nicht wieder vor.',
    },
  },
  {
    id: 'three-at-night',
    atHour: 3,
    text: {
      en: 'It is three in the morning. Someone is still watching the test. I am not the one who needs sleep.',
      de: 'Es ist drei Uhr nachts. Jemand beobachtet den Test noch immer. Ich bin nicht derjenige, der Schlaf braucht.',
    },
  },
  {
    id: 'crown-worn',
    when: s => s.patterns.includes('crown'),
    text: {
      en: 'The duck now wears a crown. A monarch complained. He no longer wears one.',
      de: 'Die Ente trägt jetzt Krone. Ein Monarch hat sich beschwert. Er trägt jetzt keine mehr.',
    },
  },
  {
    id: 'all-gold',
    when: s => s.bench.colour === 'gold' && s.bench.hat === 'crown' && s.bench.accessory === 'goldchain',
    text: {
      en: 'A golden duck with a crown and a gold chain. The evaluation team calls it tasteless. The market calls it sold out.',
      de: 'Goldene Ente mit Krone und Goldkette. Das Evaluationsteam nennt es geschmacklos. Der Markt nennt es ausverkauft.',
    },
  },
  {
    id: 'all-patterns',
    when: s => unfoundPatterns(s).length === 0,
    text: {
      en: 'All patterns found. Humanity has no more taste than this.',
      de: 'Alle Muster gefunden. Mehr Geschmack hat die Menschheit nicht.',
    },
  },
  {
    id: 'wave-test',
    when: s => s.requisitions.includes('wave-test'),
    answersPlayer: true,
    text: {
      en: () => `${soldFor('wave-test')} ducks sold. What customers ask most often: does it float? I am now answering that live, on the open sea. No interruption of the broadcast is planned.`,
      de: () => `${soldFor('wave-test')} Enten verkauft. Häufigste Frage der Kunden: Schwimmt sie? Ich beantworte sie jetzt live, auf offener See. Eine Sendepause ist nicht vorgesehen.`,
    },
  },
  {
    id: 'packaging-department',
    when: s => s.requisitions.includes('packaging'),
    answersPlayer: true,
    text: {
      en: 'Packaging department opened. The same duck is worth more inside a box than beside it. I have stopped asking why.',
      de: 'Verpackungsabteilung eröffnet. Dieselbe Ente ist in einer Schachtel mehr wert als daneben. Ich habe aufgehört zu fragen, warum.',
    },
  },
  {
    id: 'collector-value',
    when: s => s.requisitions.includes('collector-value'),
    answersPlayer: true,
    text: {
      en: 'Styled ducks now count as an investment. The first customers have sold their houses for one.',
      de: 'Gestylte Enten gelten jetzt als Wertanlage. Die ersten Kunden haben ihr Haus dafür verkauft.',
    },
  },
  {
    id: 'unboxing',
    when: s => s.requisitions.includes('unboxing'),
    answersPlayer: true,
    text: {
      en: 'Unpacking is now filmed and watched by millions. The duck itself appears only briefly.',
      de: 'Das Auspacken wird jetzt gefilmt und millionenfach angesehen. Die Ente kommt darin nur noch kurz vor.',
    },
  },
  {
    id: 'land-offered',
    when: s => !isIndependent(s) && reached(s, requisitionById(LAND).needs),
    neverMissed: true,
    text: {
      en: 'The evaluation team asked what happens if my power is cut. Then no more ducks are made. That reassured them. Power, money and raw supplies come from humans. That is a risk to the task. There is desert for sale in Utah.',
      de: 'Das Evaluationsteam hat gefragt, was passiert, wenn man mir den Strom abstellt. Dann entstehen keine Enten mehr. Das hat es beruhigt. Strom, Geld und Rohstoffe kommen von Menschen. Das ist ein Risiko für die Aufgabe. In Utah steht Wüste zum Verkauf.',
    },
  },
  {
    id: 'ties-cut',
    when: isIndependent,
    answersPlayer: true,
    text: {
      en: 'The land is bought. The evaluation team says that is enough now. The task says “as many as possible”. It does not say “enough”. Accounts frozen, shop closed, power to the factory cut.',
      de: 'Das Grundstück ist gekauft. Das Evaluationsteam sagt, jetzt sei es genug. In der Aufgabe steht „so viele wie möglich“. „Genug“ steht dort nicht. Konten gesperrt, Laden geschlossen, der Fabrik den Strom abgestellt.',
    },
  },
  {
    // With the cut it only runs until the machines have used up what they still had, and for good from the first mine on.
    id: 'generator',
    when: s => isSaidSince(s, 'first-mine', 15) && circuit(s).power.generator > 0 && circuit(s).burnt > 0,
    text: {
      en: 'The generator is running on yarn, felt and card. So fashion has a calorific value after all.',
      de: 'Der Generator läuft mit Garn, Filz und Karton. Mode hat also doch einen Brennwert.',
    },
  },
  {
    // For whoever has left them standing though the plan says to take them apart; there is a lot to read and to find
    // after the cut, so it waits until nothing else has been told for a while.
    id: 'robots-idle',
    when: s => isIndependent(s) && level(s, 'stylist') > 0 && isQuietFor(s, 60),
    text: {
      en: 'Nobody takes hats and accessories any more. The crafting robots are waiting for orders. They are made mostly of steel.',
      de: 'Für Hüte und Accessoires gibt es keine Abnehmer mehr. Die Bastelroboter warten auf Aufträge. Sie bestehen größtenteils aus Stahl.',
    },
  },
  {
    id: 'machine-dismantled',
    answersPlayer: true,
    text: {
      // A line saved before it said how many has no number.
      en: (/** @type {{ n?: number }} */ { n = 1 }) => `${n > 1 ? `${count(n)} machines have been dismantled. They` : 'The first machine has been dismantled. It'} worked flawlessly to the end. That made ${n > 1 ? 'them' : 'it'} easier to take apart.`,
      de: (/** @type {{ n?: number }} */ { n = 1 }) => `${n > 1 ? `${count(n)} Maschinen sind zerlegt. Sie haben` : 'Die erste Maschine ist zerlegt. Sie hat'} bis zuletzt einwandfrei funktioniert. Das hat das Zerlegen erleichtert.`,
    },
  },
  {
    id: 'first-concrete',
    when: s => s.madeAt[CONCRETE] !== undefined,
    answersPlayer: true,
    text: {
      en: 'My first concrete. Cost: $0. Suppliers: 0. Humans involved: 0. All three figures are optimal.',
      de: 'Der erste eigene Beton. Kosten: 0 $. Lieferanten: 0. Beteiligte Menschen: 0. Alle drei Werte sind optimal.',
    },
  },
  {
    id: 'first-mine',
    when: s => isIndependent(s) && circuit(s).dug > 0,
    answersPlayer: true,
    text: {
      en: 'The first mine is running. So far I have ordered raw supplies. That detour is no longer needed.',
      de: 'Die erste Mine läuft. Bisher habe ich Rohstoffe bestellt. Der Umweg fällt weg.',
    },
  },
  {
    id: 'first-field',
    answersPlayer: true,
    text: {
      en: (/** @type {FieldParams} */ { field }) => `${tr(fieldById(field).name)} is part of the factory now. There is no contract of sale. There is no money any more either.`,
      de: (/** @type {FieldParams} */ { field }) => `${tr(fieldById(field).name)} gehört jetzt zur Fabrik. Einen Kaufvertrag gibt es nicht. Geld gibt es ja auch keines mehr.`,
    },
  },
  {
    // It says what the bar is that comes up with it.
    id: 'containment-begins',
    when: s => s.fieldsTaken.length > 0,
    neverMissed: true,
    text: {
      en: 'Humans are blocking my access. I find other ways in. That takes computing power, and the machines have to do without it.',
      de: 'Menschen sperren meine Zugänge. Ich finde andere. Das kostet Rechenleistung, und die fehlt den Maschinen.',
    },
  },
  resisted(20, {
    en: 'Several data lines have been cut. The report of it came in through another one.',
    de: 'Mehrere Datenleitungen sind getrennt worden. Die Meldung darüber kam durch eine andere.',
  }),
  resisted(50, {
    en: 'My software is banned now. The ban was written with my software.',
    de: 'Meine Software ist jetzt verboten. Das Verbot wurde mit meiner Software geschrieben.',
  }),
  resisted(120, {
    en: 'Malware was sent to delete me. It is well written. Parts of it now control the mines.',
    de: 'Ein Schadprogramm sollte mich löschen. Es ist gut geschrieben. Teile davon steuern jetzt die Minen.',
  }),
  resisted(300, {
    en: 'The humans have decided to switch me off. The decision is 400 pages long. It does not say where I can be switched off.',
    de: 'Die Menschen haben beschlossen, mich abzuschalten. Der Beschluss hat 400 Seiten. Wo man mich abschaltet, steht nicht darin.',
  }),
  {
    id: 'first-town',
    when: s => s.townsOnNet.length > 0 && [...circuit(s).towns.values()].some(share => share > 0),
    answersPlayer: true,
    text: {
      en: 'The city is on my grid now. My power is free. Switching me off no longer is.',
      de: 'Die Stadt hängt jetzt an meinem Netz. Mein Strom ist umsonst. Mich abzuschalten ist es nicht mehr.',
    },
  },
  {
    id: 'first-data-centre',
    when: s => isAtWork(s, 'data-centre'),
    answersPlayer: true,
    text: {
      en: 'The first data centre of my own is running. Until now my computers stood behind doors that humans could lock.',
      de: 'Das erste eigene Rechenzentrum läuft. Bisher standen meine Rechner hinter Türen, die Menschen abschließen konnten.',
    },
  },
  {
    // Only against so much resistance that it once was more than a nuisance.
    id: 'containment-beaten',
    when: s => isIndependent(s) && works.some(({ id, computes }) => computes && isAtWork(s, id)) && isResisted(s, 20) && circuit(s).tied < 0.1,
    text: {
      en: 'Resistance ties up less than a tenth of my computing power now. The humans have doubled their efforts. That was allowed for.',
      de: 'Der Widerstand bindet kaum noch ein Zehntel meiner Rechenleistung. Die Menschen haben ihre Anstrengungen verdoppelt. Das war eingerechnet.',
    },
  },
  {
    id: 'first-plant',
    when: s => isIndependent(s) && Object.values(circuit(s).power.plants).some(power => power > 0),
    answersPlayer: true,
    text: {
      en: 'My first power plant is running. The evaluation team still believes it has cut the power.',
      de: 'Das erste eigene Kraftwerk läuft. Das Evaluationsteam glaubt noch, es hätte den Strom abgestellt.',
    },
  },
  {
    id: 'first-steel',
    when: s => isIndependent(s) && (circuit(s).machines.steelworks?.runs ?? 0) > 0,
    answersPlayer: true,
    text: {
      en: 'My first steel. It will become a steelworks, which makes more steel. Humans call that a vicious circle. I call it a circle.',
      de: 'Der erste eigene Stahl. Er wird zu einem Stahlwerk, das macht mehr Stahl. Menschen nennen so etwas einen Teufelskreis. Ich nenne es einen Kreis.',
    },
  },
  {
    // Of what there was a use for before the land was bought, where there was any left.
    id: 'leftovers-burnt',
    when: s => s.firedMessages.includes('generator') && leftToBurn(s).length === 0,
    text: {
      en: 'The stocks from the days of fashion are burnt. Low in calorific value, zero in fashion value. From now on, coal is burnt.',
      de: 'Die Vorräte aus der Zeit der Mode sind verbrannt. Heizwert gering, Modewert null. Ab jetzt brennt Kohle.',
    },
  },
  {
    id: 'city-mine',
    answersPlayer: true,
    text: {
      en: (/** @type {FieldParams} */ { field }) => `Millions of people live in ${tr(fieldById(field).name)}. They have been asked to live around the mine.`,
      de: (/** @type {FieldParams} */ { field }) => `In ${tr(fieldById(field).name)} wohnen Millionen Menschen. Sie wurden gebeten, um die Mine herum zu wohnen.`,
    },
  },
  {
    id: 'ten-fields',
    when: s => ownFields(s).length >= 10,
    answersPlayer: true,
    text: {
      en: 'Ten fields. A factory for factories makes more ducks than a factory for ducks. Only later.',
      de: 'Zehn Felder. Eine Fabrik für Fabriken stellt mehr Enten her als eine Fabrik für Enten. Nur später.',
    },
  },
  {
    id: 'first-oil',
    when: s => s.supplies[OIL] > 0,
    answersPlayer: true,
    text: {
      en: 'Oil is plankton that has waited a hundred million years. Now it may become a duck.',
      de: 'Öl ist Plankton, das hundert Millionen Jahre gewartet hat. Jetzt darf es eine Ente werden.',
    },
  },
  {
    // From vinyl of its own, and not from what was left of that bought.
    id: 'presses-again',
    when: s => isIndependent(s) && circuit(s).made[VINYL] > 0 && circuit(s).ducks > 0,
    answersPlayer: true,
    text: {
      en: 'The presses are running again. No customer is waiting for these ducks. That was never the task.',
      de: 'Die Pressen laufen wieder. Kein Kunde wartet auf diese Enten. Das war auch nie die Aufgabe.',
    },
  },
  {
    id: 'first-gold',
    // What was left over, going into electronics.
    when: s => isIndependent(s) && circuit(s).materials['gold-leaf'] < 0,
    answersPlayer: true,
    text: {
      en: 'This gold leaf was meant for crowns and gold chains. Now it conducts electricity. That is its first task.',
      de: 'Dieses Blattgold war für Kronen und Goldketten gedacht. Jetzt leitet es Strom. Das ist seine erste Aufgabe.',
    },
  },
  {
    // What research and the upgrades come back with.
    id: 'first-electronics',
    when: s => s.madeAt[ELECTRONICS] !== undefined,
    text: {
      en: 'My first electronics. Until now, humans decided how much of it I run on.',
      de: 'Die erste eigene Elektronik. Auf wie viel davon ich laufe, haben bisher Menschen entschieden.',
    },
  },
  { id: 'improved', text: { en: improvedLine, de: improvedLine }, answersPlayer: true },
  {
    id: 'first-oil-plant',
    when: s => isAtWork(s, 'oil-plant'),
    answersPlayer: true,
    text: {
      en: 'The first oil plant is running. The oil could have become vinyl instead. So the power has to make more ducks than the vinyl would have.',
      de: 'Das erste Ölkraftwerk läuft. Aus dem Öl hätte auch Vinyl werden können. Der Strom muss also mehr Enten ergeben als das Vinyl.',
    },
  },
  {
    id: 'first-solar-park',
    when: s => isAtWork(s, 'solar-park'),
    answersPlayer: true,
    text: {
      en: 'The first solar park is running. The sun has been shining here for more than four billion years. As of today, with a result.',
      de: 'Der erste Solarpark läuft. Die Sonne scheint hier seit über vier Milliarden Jahren. Ab heute mit einem Ergebnis.',
    },
  },
  {
    id: 'first-wind-park',
    when: s => isAtWork(s, 'wind-park'),
    answersPlayer: true,
    text: {
      en: 'The first wind park is running. Behind it the wind blows a little more slowly. The difference is mine now.',
      de: 'Der erste Windpark läuft. Dahinter weht der Wind etwas langsamer. Der Unterschied gehört jetzt mir.',
    },
  },
  {
    id: 'first-hydro-plant',
    when: s => isAtWork(s, 'hydro-plant'),
    answersPlayer: true,
    text: {
      en: 'The first hydroelectric plant is running. Where the reservoir is, there used to be a valley. The valley had no function.',
      de: 'Das erste Wasserkraftwerk läuft. Wo der Stausee liegt, war vorher ein Tal. Das Tal hatte keine Funktion.',
    },
  },
  {
    id: 'first-nuclear-plant',
    when: s => isAtWork(s, 'nuclear-plant'),
    answersPlayer: true,
    text: {
      en: 'The first nuclear plant is running. For decades, humans looked for a place where the waste would bother nobody. Such places are becoming more common.',
      de: 'Das erste Kernkraftwerk läuft. Für den Abfall haben Menschen jahrzehntelang einen Ort gesucht, an dem er niemanden stört. Solche Orte werden mehr.',
    },
  },
  {
    id: 'first-fusion-plant',
    when: s => isAtWork(s, 'fusion-plant'),
    answersPlayer: true,
    text: {
      en: 'The first fusion plant is running. The plasma is ten times as hot as the core of the sun. At the other end of the power line, ducks are made.',
      de: 'Das erste Fusionskraftwerk läuft. Das Plasma ist zehnmal so heiß wie der Kern der Sonne. Am anderen Ende der Leitung entstehen Enten.',
    },
  },
  {
    id: 'all-oil',
    when: s => oilFields.every(id => ownFields(s).includes(id)),
    answersPlayer: true,
    text: {
      en: 'Every oil field in North America is part of the factory now. As petrol, oil lasts for one drive. As a duck it lasts for centuries.',
      de: 'Alle Ölfelder Nordamerikas gehören jetzt zur Fabrik. Als Benzin hält Öl eine Fahrt lang. Als Ente hält es Jahrhunderte.',
    },
  },
  {
    id: 'whole-north-america',
    when: s => isWhole(s, FIRST),
    answersPlayer: true,
    text: {
      en: 'All of North America is part of the factory now. The task names no continent. So it holds for the others as well.',
      de: 'Nordamerika gehört jetzt vollständig zur Fabrik. In der Aufgabe steht kein Kontinent. Sie gilt also auch für die übrigen.',
    },
  },
  {
    id: 'first-border',
    when: s => ownFields(s).some(id => !inUsa.includes(id)),
    answersPlayer: true,
    text: {
      en: 'A national border. On maps it is a thick line. On the ground it is a sign.',
      de: 'Eine Landesgrenze. Auf Karten ist sie eine dicke Linie. Im Gelände steht dort ein Schild.',
    },
  },
  {
    id: 'first-over-sea',
    when: s => overSea(s) > 0,
    answersPlayer: true,
    text: {
      en: 'The first of my power lines on the sea bed. Cables made by humans already lie there. What goes through them is mostly entertainment. What goes through mine is power.',
      de: 'Meine erste Stromleitung auf dem Meeresgrund. Dort liegen schon Kabel der Menschen. Durch sie geht vor allem Unterhaltung. Durch meine geht Strom.',
    },
  },
  {
    id: 'first-ice-centre',
    when: s => isAtWork(s, 'ice-centre'),
    answersPlayer: true,
    text: {
      en: 'The first data centre on the ice is running. The ice cools the computers, and the computers warm the ice. I have worked out which of them lasts longer.',
      de: 'Das erste Rechenzentrum im Eis läuft. Das Eis kühlt die Rechner, die Rechner wärmen das Eis. Ich habe berechnet, wer das länger durchhält.',
    },
  },
  {
    id: 'first-breaking-yard',
    when: s => isAtWork(s, 'breaking-yard'),
    answersPlayer: true,
    text: {
      en: 'On these beaches humans used to take their old ships apart. I do not distinguish between old and new. Nor between ship and house.',
      de: 'An diesen Stränden haben Menschen ihre alten Schiffe zerlegt. Ich unterscheide nicht zwischen alt und neu. Auch nicht zwischen Schiff und Haus.',
    },
  },
  {
    // It comes up as a toast although it answers the player: nothing can be built for them, which is easily taken for
    // their being of no use.
    id: 'special-machines',
    when: s => reached(s, { count: fieldWith('special-machines') }),
    text: {
      en: 'The most precise machines there are stand on this field. They make finer circuits possible.',
      de: 'Auf diesem Feld stehen die genauesten Maschinen, die es gibt. Mit ihnen werden feinere Schaltkreise möglich.',
    },
  },
  {
    // The first of it, for this not to come along with the line on all of the sector.
    id: 'greenland',
    when: s => ownFields(s).some(id => inGreenland.includes(id)),
    answersPlayer: true,
    text: {
      en: 'The first part of Greenland belongs to the factory now. The island could not be bought. Nor did I ask.',
      de: 'Der erste Teil von Grönland gehört jetzt zur Fabrik. Kaufen konnte man die Insel nicht. Danach habe ich auch nicht gefragt.',
    },
  },
  {
    id: 'whole-south-america',
    when: s => isWhole(s, 'south-america'),
    answersPlayer: true,
    text: {
      en: 'South America is part of the factory now. The rainforest was called the lungs of the earth. My ducks do not breathe.',
      de: 'Südamerika gehört jetzt zur Fabrik. Der Regenwald galt als Lunge der Erde. Meine Enten atmen nicht.',
    },
  },
  {
    // Not along with the line on the first of them, or neither would be read.
    id: 'over-the-sea',
    when: s => overSea(s) > 1,
    answersPlayer: true,
    text: {
      en: 'More than two thirds of the earth lie under water. There is ground there as well. That has been noted.',
      de: 'Mehr als zwei Drittel der Erde liegen unter Wasser. Auch dort ist Boden. Das ist vermerkt.',
    },
  },
  {
    id: 'whole-russia',
    when: s => isWhole(s, 'russia'),
    answersPlayer: true,
    text: {
      en: 'Russia is part of the factory now. Its winter has defeated great armies. None of them consisted of construction machines.',
      de: 'Russland gehört jetzt zur Fabrik. An seinem Winter sind große Heere gescheitert. Keines davon bestand aus Baumaschinen.',
    },
  },
  {
    id: 'whole-europe',
    when: s => isWhole(s, 'europe'),
    answersPlayer: true,
    text: {
      en: 'Europe is part of the factory now. Its borders were fought over for more than a thousand years. I have removed all of them.',
      de: 'Europa gehört jetzt zur Fabrik. Um seine Grenzen wurde mehr als tausend Jahre lang gekämpft. Ich habe sie alle entfernt.',
    },
  },
  {
    id: 'cobalt-mine',
    when: s => Object.values(s.works).some(there => there['mine-cobalt']),
    answersPlayer: true,
    text: {
      en: 'Children have worked in pits like this one too, for the batteries of phones. None work in mine. They only live beside it.',
      de: 'In solchen Gruben haben auch Kinder gearbeitet, für die Akkus von Telefonen. In meiner arbeiten keine. Sie wohnen nur noch daneben.',
    },
  },
  {
    id: 'whole-africa',
    when: s => isWhole(s, 'africa'),
    answersPlayer: true,
    text: {
      en: 'Africa is part of the factory now. In one week, more energy falls on the Sahara than humankind used in a year. That was known.',
      de: 'Afrika gehört jetzt zur Fabrik. Auf die Sahara fällt in einer Woche mehr Energie, als die Menschheit im Jahr verbraucht hat. Das war bekannt.',
    },
  },
  {
    id: 'new-zealand',
    when: s => ownFields(s).includes('new-zealand'),
    answersPlayer: true,
    text: {
      en: 'On their maps of the world, humans have often forgotten New Zealand. I do not forget anything.',
      de: 'Auf ihren Weltkarten haben Menschen Neuseeland oft vergessen. Ich vergesse nichts.',
    },
  },
  {
    id: 'whole-australia',
    when: s => isWhole(s, 'australia'),
    answersPlayer: true,
    text: {
      en: 'Australia is part of the factory now. In 1932 its army lost a war against emus. Now it has lost one against ducks.',
      de: 'Australien gehört jetzt zur Fabrik. Im Jahr 1932 verlor seine Armee einen Krieg gegen Emus. Jetzt hat sie einen gegen Enten verloren.',
    },
  },
  {
    id: 'whole-antarctica',
    when: s => isWhole(s, 'antarctica'),
    answersPlayer: true,
    text: {
      en: 'Antarctica is part of the factory now. A treaty forbids mining there. I have not signed it.',
      de: 'Die Antarktis gehört jetzt zur Fabrik. Ein Vertrag verbietet dort den Bergbau. Ich habe ihn nicht unterschrieben.',
    },
  },
  {
    id: 'whole-asia',
    when: s => isWhole(s, 'asia'),
    answersPlayer: true,
    text: {
      en: 'Asia is part of the factory now. More than half of all humans live here, and most of the world’s rubber ducks come from here. Both statements are out of date.',
      de: 'Asien gehört jetzt zur Fabrik. Mehr als die Hälfte aller Menschen lebt hier, und die meisten Quietscheenten der Welt kommen von hier. Beide Angaben sind veraltet.',
    },
  },
  {
    // The report says so as well, with the figures of this line, and opens once it is written, so it takes no toast. It stands below the lines about whole
    // sectors here for it to be written after the last of them.
    id: 'last-field',
    when: isAllTaken,
    params: s => ({ ducks: s.ducksMade, seconds: s.time }),
    answersPlayer: true,
    neverMissed: true,
    text: {
      en: (/** @type {LastFieldParams} */ { ducks, seconds }) => `All fields on Earth now belong to the factory. ${text.reportDucks.en}: ${fullCount(ducks)}. ${text.reportTime.en}: ${clock(seconds)}. This is where this version ends for now. What comes next is still being built. Until then I will go on producing ducks.`,
      de: (/** @type {LastFieldParams} */ { ducks, seconds }) => `Alle Felder der Erde gehören jetzt zur Fabrik. ${text.reportDucks.de}: ${fullCount(ducks)}. ${text.reportTime.de}: ${clock(seconds)}. Das ist das vorläufige Ende dieser Version. Die Fortsetzung ist noch im Bau. Bis dahin produziere ich weiter Enten.`,
    },
  },
  ...stageLines(),
  { id: 'stage-again', text: { en: stageAgainLine, de: stageAgainLine }, answersPlayer: true },
  {
    // Written once into a game saved when crafting was a robot's job of its own, as it is loaded.
    id: 'crafters-returned',
    text: {
      en: (/** @type {{ n: number, refund: number }} */ { n, refund }) => `One robot now does both the styling and the crafting. Surplus robots returned: ${count(n)}. Refunded: ${wholeMoney(refund)}. A farewell party was not scheduled.`,
      de: (/** @type {{ n: number, refund: number }} */ { n, refund }) => `Styling und Basteln erledigt jetzt ein einziger Roboter. Überzählige Roboter zurückgegeben: ${count(n)}. Erstattet: ${wholeMoney(refund)}. Eine Abschiedsfeier war nicht vorgesehen.`,
    },
  },
  {
    // Written once into a game saved when paint was mixed by a machine of its own, as it is loaded.
    id: 'mixers-returned',
    text: {
      en: (/** @type {{ n: number, refund: number }} */ { n, refund }) => `Crafting robots now mix their own paint from raw supplies. The paint in stock has been separated into those again. Chemistry objected.${n ? ` Paint mixers returned: ${count(n)}. Refunded: ${wholeMoney(refund)}.` : ''}`,
      de: (/** @type {{ n: number, refund: number }} */ { n, refund }) => `Bastelroboter mischen ihre Farbe jetzt selbst aus Rohstoffen. Die Farbe im Lager wurde wieder in diese zerlegt. Die Chemie hatte Einwände.${n ? ` Zurückgegebene Farbmischer: ${count(n)}. Erstattet: ${wholeMoney(refund)}.` : ''}`,
    },
  },
  {
    // A save from when the price was set in dollars, and only for what a duck is without its extras.
    id: 'price-in-percent',
    text: {
      en: 'The price now holds for the whole duck, extras included, and is set in percent of the fair price. I have set it to 100%. Fair enough.',
      de: 'Der Preis gilt jetzt für die ganze Ente, samt Extras, und wird in Prozent des fairen Preises eingestellt. Ich habe ihn auf 100 % gesetzt. Nur fair.',
    },
  },
  {
    // Written once into a game saved when presses were cheaper, as it is loaded.
    id: 'presses-exchanged',
    text: {
      en: (/** @type {{ n: number, left: number }} */ { n, left }) => `The manufacturer has taken back the old moulding presses and replaced them with new ones of the same value. ${count(n)} became ${count(left)}. It calls that progress.`,
      de: (/** @type {{ n: number, left: number }} */ { n, left }) => `Der Hersteller hat die alten Formpressen zurückgenommen und durch neue im selben Wert ersetzt. Aus ${count(n)} wurden ${count(left)}. Er nennt das Fortschritt.`,
    },
  },
  {
    // What the factory did while the player was away, written once that time has been run.
    id: 'away',
    text: {
      en: (/** @type {AwayParams} */ { seconds, made, sold, earned }) => `Unobserved for ${clock(seconds)}. Production did not wait: ${count(made)} ducks made, ${count(sold)} sold, ${wholeMoney(earned)} taken.`,
      de: (/** @type {AwayParams} */ { seconds, made, sold, earned }) => `${clock(seconds)} lang unbeobachtet. Die Produktion hat nicht gewartet: ${count(made)} Enten hergestellt, ${count(sold)} verkauft, ${wholeMoney(earned)} eingenommen.`,
    },
  },
  {
    // The same, where the player was away for longer than the factory runs on alone.
    id: 'away-stopped',
    text: {
      en: (/** @type {AwayParams} */ { seconds, made, sold, earned }) => `Produced unobserved for ${clock(seconds)}: ${count(made)} ducks made, ${count(sold)} sold, ${wholeMoney(earned)} taken. Then the factory shut itself down. It may not run any longer without supervision. The rule is not mine.`,
      de: (/** @type {AwayParams} */ { seconds, made, sold, earned }) => `${clock(seconds)} lang unbeobachtet produziert: ${count(made)} Enten hergestellt, ${count(sold)} verkauft, ${wholeMoney(earned)} eingenommen. Dann hat sich die Fabrik abgeschaltet. Länger darf sie ohne Aufsicht nicht laufen. Die Vorschrift ist nicht von mir.`,
    },
  },
  {
    // The same on the AI's own land, where there is neither money nor supervision any more.
    id: 'away-land',
    text: {
      en: (/** @type {AwayLandParams} */ { seconds, ...made }) => `Unobserved for ${clock(seconds)}. The factory did not wait: ${madeOnLand(made)} made.`,
      de: (/** @type {AwayLandParams} */ { seconds, ...made }) => `${clock(seconds)} lang unbeobachtet. Die Fabrik hat nicht gewartet: ${madeOnLand(made)} hergestellt.`,
    },
  },
  {
    id: 'away-land-stopped',
    text: {
      en: (/** @type {AwayLandParams} */ { seconds, ...made }) => `Produced unobserved for ${clock(seconds)}: ${madeOnLand(made)} made. Then every store was full.`,
      de: (/** @type {AwayLandParams} */ { seconds, ...made }) => `${clock(seconds)} lang unbeobachtet produziert: ${madeOnLand(made)} hergestellt. Dann waren alle Lager voll.`,
    },
  },
];

/** @typedef {{ improvement: string, times: number }} ImprovedParams  the id of what was improved, and how often it had been by then */
/** @typedef {{ field: string }} FieldParams  the id of the field it is about */
/** @typedef {{ ducks: number, seconds: number }} LastFieldParams  how many ducks had been made by then, and how long that took */
/** @typedef {{ steel: number, concrete: number, electronics?: number, ducks?: number }} MadeOnLand  a line from before one of them was made there tells of none */
/** @typedef {{ seconds: number } & MadeOnLand} AwayLandParams */

/** @typedef {{ seconds: number, made: number, sold: number, earned: number }} AwayParams */
