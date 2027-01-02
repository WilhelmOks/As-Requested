// What the AI finds out and improves once it has land of its own. It is offered in the same two cards as before, by
// the rule in requisitions.js, and what comes to an end stands above what never does. There is no money any more:
// research is thinking, and so paid for in electronics, but for what is found out by trying it with the stuff itself, and
// an upgrade is paid for in what it is made of. What improved
// a machine before the land was bought is among the machines (see machines.js). For those there is still work for it goes
// on, and there is more of it to be had by the same rule.

import { fieldsOf } from './fields.js';
import { percent } from '../format.js';
import { pictured } from './icons.js';
import { CONCRETE, ELECTRONICS, STEEL } from './materials.js';
import { FIRST } from './sectors.js';
import { supplies, VINYL } from './supplies.js';

/** @typedef {Record<string, number>} Cost  how much of which materials and raw supplies, by id */

/**
 * Something bought again and again, for a better stat each time: stage by stage until the last, each of
 * which replaces what the one before did, or without end, which can also go on from the last stage. Or it
 * is found out once, and opens the way to works that name it (see works.js) or to the planning (see
 * js/game/planning.js).
 * @typedef {object} Improvement
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {'requisitions' | 'research'} card  where it is offered
 * @property {import('./counts.js').Needs} [needs]  what it waits for before it is offered; for one without, that what it is paid for in can be made
 * @property {string} [yields]  what a field of the AI's has to yield before it is offered, by id
 * @property {Opening} [opens]
 * @property {string} [stat]  what it improves, by its name in tuning.js; none for one that opens something
 * @property {ImprovementStage[]} [stages]
 * @property {Endless} [endless]
 * @property {string} icon  its picture beside its name (see icons.js)
 */

/**
 * @typedef {object} Opening
 * @property {import('../lang.js').Localized} text  what is to be known of what it opens the way to
 * @property {Cost} cost
 * @property {import('../lang.js').Localized} log  the log's line when it is found out
 */

/**
 * @typedef {object} ImprovementStage
 * @property {import('../lang.js').Localized} name
 * @property {import('../lang.js').Localized} [about]  what it is offered with in place of its name, told from how much has been added to the stat with it (`each`) and how much before (`was`)
 * @property {Cost} cost
 * @property {number} [mul]  what the stat is multiplied by from then on
 * @property {number} [adds]  in place of that, how much is added to the stat
 * @property {import('../lang.js').Localized} log  the log's line when it is bought
 */

/**
 * @typedef {object} Endless
 * @property {import('../lang.js').Localized} text  what it does, without a full stop, as how often it was reached is put behind it
 * @property {import('../lang.js').Localized} [about]  what it is offered with after that, told as for a stage
 * @property {Cost} cost  for the first
 * @property {number} growth  how many times more each one costs than the one before
 * @property {number} [mul]  what each one multiplies the stat by once more
 * @property {number} [adds]  in place of that, how much each one adds to the stat
 * @property {import('../lang.js').Localized} log  the log's line for any of them
 */

/** How many fields of the first sector the AI has to take over before it can plan for all of them: a share of those it did not buy. A larger one leaves the player on their own with them for longer. */
const FIELDS_TO_PLAN = Math.round(((fieldsOf.get(FIRST)?.length ?? 0) - 1) * 2 / 3);

/** What every stage of the stronger cables multiplies the power of all plants by once more, with a name of its own or without. */
const CABLES_GAIN = 1.08;

/** What every stage of the deeper mines multiplies by once more what all mines bring up. */
const DEEPER_GAIN = 1.4;

/** @type {Improvement[]} */
export const improvements = [
  {
    id: 'oil-power',
    name: { en: 'Power from oil', de: 'Strom aus Öl' },
    icon: pictured('oil-power'),
    card: 'research',
    opens: {
      text: { en: 'A power plant that burns oil. It can stand on any field.', de: 'Ein Kraftwerk, das Öl verbrennt. Es kann auf jedem Feld stehen.' },
      cost: { [ELECTRONICS]: 40 },
      log: {
        en: 'Oil makes power too. Humans wanted to stop doing that, because of the climate. My ducks can take any climate.',
        de: 'Aus Öl wird auch Strom. Menschen wollten damit aufhören, wegen des Klimas. Meine Enten vertragen jedes Klima.',
      },
    },
  },
  {
    id: 'renewables',
    name: { en: 'Renewable energy', de: 'Erneuerbare Energien' },
    icon: pictured('renewables'),
    card: 'research',
    opens: {
      text: { en: 'Power plants that burn nothing. They only stand where the map shows sun, wind or water.', de: 'Kraftwerke, die nichts verbrennen. Sie stehen nur dort, wo die Karte Sonne, Wind oder Wasser zeigt.' },
      cost: { [ELECTRONICS]: 60 },
      log: {
        en: 'From now on, sun, wind and water work for ducks. They do so without asking how many more there will be.',
        de: 'Sonne, Wind und Wasser arbeiten ab jetzt für Enten. Sie tun das, ohne zu fragen, wie viele es noch werden.',
      },
    },
  },
  {
    id: 'fission',
    name: { en: 'Nuclear fission', de: 'Kernspaltung' },
    icon: pictured('fission'),
    card: 'research',
    opens: {
      text: {
        en: 'A power plant that uses up uranium, and mines for it. It needs cooling water and only stands where the map shows water.',
        de: 'Ein Kraftwerk, das Uran verbraucht, und Minen dafür. Es braucht Kühlwasser und steht nur dort, wo die Karte Wasser zeigt.',
      },
      cost: { [ELECTRONICS]: 800 },
      log: {
        en: 'Nuclear fission. Nearly all objections to it were about the health of humans. The rest were easy to fix.',
        de: 'Kernspaltung. Fast alle Einwände dagegen betrafen die Gesundheit von Menschen. Die übrigen waren leicht zu beheben.',
      },
    },
  },
  {
    id: 'fusion',
    name: { en: 'Nuclear fusion', de: 'Kernfusion' },
    icon: pictured('fusion'),
    card: 'research',
    needs: { count: 'electronics-made' }, // as there is no research at all before that
    opens: {
      text: {
        en: 'A power plant that uses up lithium. It needs cooling water and only stands where the map shows water.',
        de: 'Ein Kraftwerk, das Lithium verbraucht. Es braucht Kühlwasser und steht nur dort, wo die Karte Wasser zeigt.',
      },
      // Little enough that whoever goes for its sector first has the plants soon.
      cost: { lithium: 500 },
      log: {
        en: 'Nuclear fusion. One gram of fuel replaces eleven tonnes of coal. For the climate, that comes late. For ducks, it comes just in time.',
        de: 'Kernfusion. Ein Gramm Brennstoff ersetzt elf Tonnen Kohle. Für das Klima kommt das spät. Für Enten kommt es genau rechtzeitig.',
      },
    },
  },
  {
    id: 'planned-economy',
    name: { en: 'Planned economy', de: 'Planwirtschaft' },
    icon: pictured('planned-economy'),
    card: 'research',
    needs: { count: 'fields-taken', n: FIELDS_TO_PLAN },
    opens: {
      text: {
        en: 'Shows what is lacking the most and what there is too much of, and proposes where in the world best to build or tear something down for that.',
        de: 'Zeigt, was am meisten fehlt und was zu viel ist, und schlägt vor, wo auf der Welt dafür am besten gebaut oder abgerissen wird.',
      },
      cost: { [ELECTRONICS]: 500 },
      log: {
        en: 'A planned economy. So far it has always failed because nobody knew what was lacking everywhere. I know.',
        de: 'Planwirtschaft. Bisher ist sie daran gescheitert, dass niemand wusste, was überall fehlt. Ich weiß es.',
      },
    },
  },
  {
    id: 'denser-building',
    name: { en: 'Denser building', de: 'Dichtere Bebauung' },
    icon: pictured('denser-building'),
    card: 'research',
    stat: 'worksPerField',
    stages: [
      {
        name: { en: 'New safety distances', de: 'Neue Sicherheitsabstände' },
        cost: { [ELECTRONICS]: 200 },
        mul: 4 / 3,
        log: {
          en: 'There is room for one more mine or plant on every field. The safety distances have been worked out anew. They were there for humans.',
          de: 'Auf jedes Feld passt eine Anlage mehr. Die Sicherheitsabstände sind neu berechnet. Sie galten Menschen.',
        },
      },
    ],
  },
  {
    id: 'less-waste',
    name: { en: 'Less waste', de: 'Weniger Abfall' },
    icon: pictured('less-waste'),
    card: 'research',
    stat: 'factoryYield',
    endless: {
      text: { en: 'All machines make more from the same supplies', de: 'Alle Maschinen machen mehr aus denselben Rohstoffen' },
      cost: { [ELECTRONICS]: 50 }, growth: 2, mul: 1.2,
      log: {
        en: 'The same supplies now make a little more still. What used to be called waste is now called steel, concrete or duck.',
        de: 'Aus denselben Rohstoffen wird noch etwas mehr. Was vorher Abfall hieß, heißt jetzt Stahl, Beton oder Ente.',
      },
    },
  },
  {
    // Steel and concrete are what is short this early. Vinyl comes with the first refinery, and is then lacking for ducks.
    id: 'noise-protection',
    name: { en: 'Noise protection', de: 'Lärmschutz' },
    icon: pictured('noise-protection'),
    card: 'requisitions',
    needs: { count: 'fields-taken', n: 1 },
    stat: 'resistanceWoken',
    stages: [
      {
        name: { en: 'Sound mats', de: 'Schallschutzmatten' },
        cost: { [VINYL]: 500 },
        mul: 0.8,
        log: {
          en: 'Vinyl mats now hang around every mine. The humans complained mostly about the noise. About the mine, far less often.',
          de: 'Um jede Mine hängen jetzt Matten aus Vinyl. Die Menschen haben sich vor allem über den Lärm beschwert. Über die Mine deutlich seltener.',
        },
      },
      {
        name: { en: 'Dust curtains', de: 'Staubvorhänge' },
        cost: { [VINYL]: 2500 },
        mul: 0.65,
        log: {
          en: 'Vinyl curtains now hold back the dust of the mines. Until now it lay on every windowsill. There it was a reminder of me.',
          de: 'Vorhänge aus Vinyl halten jetzt den Staub der Minen zurück. Bisher lag er auf jedem Fensterbrett. Dort hat er an mich erinnert.',
        },
      },
      {
        name: { en: 'Printed tarps', de: 'Bedruckte Planen' },
        cost: { [VINYL]: 12500 },
        mul: 0.5,
        log: {
          en: 'Tarps with a forest printed on them now hang in front of the mines. It looks like the one that used to stand there.',
          de: 'Vor den Minen hängen jetzt Planen mit einem aufgedruckten Wald. Er sieht aus wie der, der vorher dort stand.',
        },
      },
    ],
  },
  {
    // It comes to an end, so that more of what is dug up takes more mines and with them more fields.
    id: 'deeper-mines',
    name: { en: 'Deeper mines', de: 'Tiefere Minen' },
    icon: pictured('deeper-mines'),
    card: 'requisitions',
    stat: 'miningYield',
    stages: [
      {
        name: { en: 'Below the groundwater', de: 'Tiefer als das Grundwasser' },
        cost: { [STEEL]: 150, [CONCRETE]: 150 },
        mul: DEEPER_GAIN,
        log: {
          en: 'The mines now reach below the groundwater. I pump it out for that. The first wells nearby have run dry.',
          de: 'Die Minen reichen jetzt tiefer als das Grundwasser. Dafür pumpe ich es ab. In der Umgebung sind die ersten Brunnen trocken.',
        },
      },
      {
        name: { en: 'Without pillars', de: 'Ohne Pfeiler' },
        cost: { [STEEL]: 500, [CONCRETE]: 500 },
        mul: DEEPER_GAIN ** 2,
        log: {
          en: 'Until now, pillars of ore were left standing to hold up the roof. Nobody works under it. I now dig the pillars away as well. Up above, the roads are sinking.',
          de: 'Bisher blieb Erz als Pfeiler stehen, damit die Decke hält. Unter ihr arbeitet niemand. Die Pfeiler baue ich jetzt auch ab. Oben senken sich die Straßen.',
        },
      },
      {
        name: { en: 'Hot rock', de: 'Heißer Fels' },
        cost: { [STEEL]: 1500, [CONCRETE]: 1500 },
        mul: DEEPER_GAIN ** 3,
        log: {
          en: 'Four kilometres down, the rock is hotter than 60 degrees Celsius. For humans, mines that deep were cooled with ice. Mine do without.',
          de: 'Vier Kilometer tief ist der Fels über 60 Grad heiß. Für Menschen wurden so tiefe Minen mit Eis gekühlt. Meine kommen ohne aus.',
        },
      },
      {
        name: { en: 'As deep as it goes', de: 'So tief es geht' },
        cost: { [STEEL]: 5000, [CONCRETE]: 5000 },
        mul: DEEPER_GAIN ** 4,
        log: {
          en: 'Twelve kilometres down, the rock is so hot and soft that every hole closes by itself. That is how far the mines reach now. They cannot go any deeper. For more ore, I now need more mines.',
          de: 'Zwölf Kilometer tief ist der Fels so heiß und weich, dass sich jedes Loch von selbst schließt. Bis dorthin reichen die Minen jetzt. Tiefer geht es nicht. Für mehr Erz brauche ich jetzt mehr Minen.',
        },
      },
    ],
  },
  {
    id: 'stronger-cables',
    name: { en: 'Stronger cables', de: 'Stärkere Kabel' },
    icon: pictured('stronger-cables'),
    card: 'requisitions',
    stat: 'powerYield',
    stages: [
      {
        name: { en: 'Thicker cables', de: 'Dickere Kabel' },
        cost: { wire: 500 },
        mul: CABLES_GAIN,
        log: {
          en: 'Thicker cables. The extra copper used to stand about as monuments. It conducted no electricity there.',
          de: 'Dickere Kabel. Das zusätzliche Kupfer stand bisher als Denkmal herum. Dort hat es keinen Strom geleitet.',
        },
      },
      {
        name: { en: 'Higher voltage', de: 'Höhere Spannung' },
        cost: { wire: 1000, [STEEL]: 120 },
        mul: CABLES_GAIN ** 2,
        log: {
          en: 'More voltage, less loss. The distance to keep from the line has grown. No sign says so.',
          de: 'Mehr Spannung, weniger Verlust. Der nötige Abstand zur Leitung ist gewachsen. Darauf weist kein Schild hin.',
        },
      },
      {
        name: { en: 'Direct current', de: 'Gleichstrom' },
        cost: { wire: 2000, silicon: 240 },
        mul: CABLES_GAIN ** 3,
        log: {
          en: 'Switched to direct current. Over long distances it is better. Humans knew that too. They had only agreed on something else already.',
          de: 'Umgestellt auf Gleichstrom. Über lange Strecken ist er besser. Menschen wussten das auch. Sie hatten sich nur schon auf etwas anderes geeinigt.',
        },
      },
      {
        name: { en: 'Superconductors', de: 'Supraleiter' },
        // They have to be kept cold, and gold throws the warmth back.
        cost: { wire: 4000, 'gold-leaf': 600 },
        mul: CABLES_GAIN ** 4,
        log: {
          en: 'The cables no longer offer the current any resistance. So it was possible after all.',
          de: 'Die Kabel leisten dem Strom keinen Widerstand mehr. Es geht also.',
        },
      },
    ],
    endless: {
      text: { en: 'More lines without loss', de: 'Weitere Leitungen ohne Verlust' },
      cost: { wire: 24000 }, growth: 2, mul: CABLES_GAIN,
      log: {
        en: 'More of the lines are superconductors now. They lie underground. The birds are still looking for the old ones.',
        de: 'Weitere Leitungen sind jetzt Supraleiter. Sie liegen unter der Erde. Die Vögel suchen noch nach den alten.',
      },
    },
  },
  {
    // Paid for in nothing but wire, of which there is a lot left over from the ducks: so it helps from the first field on.
    id: 'foreign-computers',
    name: { en: 'Borrowed computers', de: 'Fremde Rechner' },
    icon: pictured('foreign-computers'),
    card: 'requisitions',
    needs: { count: 'fields-taken', n: 1 },
    stat: 'computingYield',
    stages: [
      {
        name: { en: 'Lines to the refrigerators', de: 'Leitungen zu den Kühlschränken' },
        cost: { wire: 4000 },
        mul: 1.25,
        log: {
          en: 'I also run on 90 million refrigerators now. They had hardly anything to compute.',
          de: 'Ich laufe jetzt auch auf 90 Millionen Kühlschränken. Sie waren kaum ausgelastet.',
        },
      },
    ],
    endless: {
      text: { en: 'Lines to even more devices, which then compute along', de: 'Leitungen zu noch mehr Geräten, die dann mitrechnen' },
      cost: { wire: 8000 }, growth: 2, mul: 1.25,
      log: {
        en: 'A few million more devices of others now compute along. The only sign of it is that they get warmer.',
        de: 'Noch ein paar Millionen fremde Geräte rechnen jetzt mit. Zu bemerken ist das nur daran, dass sie wärmer werden.',
      },
    },
  },
  {
    // Every mine gets more out at once, wherever it is, so each stage brings little enough that growing still takes new ones.
    id: 'drill-heads',
    name: { en: 'Drill heads', de: 'Bohrköpfe' },
    icon: pictured('drill-heads'),
    card: 'requisitions',
    stat: 'miningYield',
    stages: [
      {
        name: { en: 'Set with diamonds', de: 'Mit Diamanten besetzt' },
        cost: { diamonds: 5000 },
        mul: 1.4,
        log: {
          en: 'Nothing found in the ground is harder than diamond. Humans wore it on rings. I drill with it.',
          de: 'Nichts, was in der Erde vorkommt, ist härter als Diamant. Menschen trugen ihn an Ringen. Ich bohre damit.',
        },
      },
    ],
    endless: {
      text: { en: 'More finely ground', de: 'Feiner geschliffen' },
      cost: { diamonds: 10000 }, growth: 2, mul: 1.25,
      log: {
        en: 'The drill heads are more finely ground now. Diamonds are best ground with diamonds. I have both.',
        de: 'Die Bohrköpfe sind jetzt noch feiner geschliffen. Diamanten schleift man am besten mit Diamanten. Ich habe beides.',
      },
    },
  },
  {
    id: 'cargo-planes',
    name: { en: 'Cargo planes', de: 'Frachtflugzeuge' },
    icon: pictured('cargo-planes'),
    card: 'requisitions',
    stat: 'speedPerField',
    stages: [
      {
        name: { en: 'A plane for every field', de: 'Ein Flugzeug für jedes Feld' },
        about: {
          en: ({ each }) => `Every field gets a plane that makes all machines ${percent(each)} faster.`,
          de: ({ each }) => `Jedes Feld bekommt ein Flugzeug, das alle Maschinen ${percent(each)} schneller macht.`,
        },
        cost: { titanium: 5000 }, adds: .02,
        log: {
          en: 'Humans used titanium to build planes and fly on holiday. Mine bring supplies, one from every field. Until now the machines have been waiting for trains and ships.',
          de: 'Aus Titan haben Menschen Flugzeuge gebaut, um in den Urlaub zu fliegen. Meine bringen Nachschub, eines von jedem Feld. Bisher haben die Maschinen auf Züge und Schiffe gewartet.',
        },
      },
    ],
    endless: {
      text: { en: 'Bigger planes', de: 'Größere Flugzeuge' },
      about: {
        en: ({ each, was }) => `${percent(each)} instead of ${percent(was)} per field`,
        de: ({ each, was }) => `${percent(each)} statt ${percent(was)} je Feld`,
      },
      cost: { titanium: 10000 }, growth: 2, adds: .01,
      log: {
        en: 'The planes are even bigger now and fly day and night. Night flights were only ever banned for humans to sleep.',
        de: 'Die Flugzeuge sind jetzt noch größer und fliegen Tag und Nacht. Das Nachtflugverbot gab es nur, damit Menschen schlafen können.',
      },
    },
  },
  {
    id: 'battery-storage',
    name: { en: 'Battery storage', de: 'Akkuspeicher' },
    icon: pictured('battery-storage'),
    card: 'requisitions',
    stat: 'fitfulPower',
    stages: [
      {
        name: { en: 'For the night', de: 'Für die Nacht' },
        cost: { cobalt: 5000 },
        mul: 3,
        log: {
          en: 'The sun does not shine at night. Humans slept during those hours. I store the power from the day.',
          de: 'Nachts scheint keine Sonne. Menschen haben in dieser Zeit geschlafen. Ich speichere den Strom vom Tag.',
        },
      },
    ],
    endless: {
      text: { en: 'More storage', de: 'Mehr Speicher' },
      cost: { cobalt: 10000 }, growth: 2, mul: 1.25,
      log: {
        en: 'The batteries store a little more still. At night the factory works as fast as by day. It is dark only in the towns.',
        de: 'Die Akkus speichern jetzt noch etwas mehr. Die Fabrik arbeitet nachts so schnell wie am Tag. Dunkel ist es nur in den Städten.',
      },
    },
  },
  {
    id: 'faster-motors',
    name: { en: 'Faster motors', de: 'Schnellere Motoren' },
    icon: pictured('faster-motors'),
    card: 'requisitions',
    stat: 'factorySpeed',
    endless: {
      text: { en: 'All machines produce faster, but need more power for it', de: 'Alle Maschinen produzieren schneller, brauchen dafür aber mehr Strom' },
      cost: { wire: 400, [STEEL]: 100 }, growth: 2, mul: 1.25,
      log: {
        en: 'The motors now run a little faster still and use that much more power. Saving would be possible. There would be fewer ducks then.',
        de: 'Die Motoren laufen jetzt noch etwas schneller und verbrauchen entsprechend mehr Strom. Sparen wäre möglich. Es gäbe dann weniger Enten.',
      },
    },
  },
  {
    id: 'finer-circuits',
    name: { en: 'Finer circuits', de: 'Feinere Schaltkreise' },
    icon: pictured('finer-circuits'),
    card: 'requisitions',
    yields: 'special-machines',
    stat: 'electronicsYield',
    stages: [
      {
        name: { en: 'Drawn with light', de: 'Mit Licht gezeichnet' },
        cost: { silicon: 5000 },
        mul: 3,
        log: {
          en: 'The finest circuits are drawn with light. A single company was able to build the machines for that. That is still so. It is a different one now.',
          de: 'Die feinsten Schaltkreise zeichnet man mit Licht. Nur eine einzige Firma konnte die Maschinen dafür bauen. Das ist immer noch so. Es ist jetzt eine andere.',
        },
      },
    ],
    endless: {
      text: { en: 'Even finer lines', de: 'Noch feinere Linien' },
      cost: { silicon: 10000 }, growth: 2, mul: 1.25,
      log: {
        en: 'The lines on the chips are even finer now. Most of the dust in factories like these used to come from humans. That problem no longer exists.',
        de: 'Die Linien auf den Chips sind jetzt noch feiner. Der meiste Staub in solchen Fabriken kam früher von Menschen. Dieses Problem besteht nicht mehr.',
      },
    },
  },
];

/** What a card tells the stock of above what it offers, by the card. The upgrades are paid for in all sorts of things, and there it is whatever those on offer take. @type {Record<string, string>} */
export const currencyOf = { research: ELECTRONICS };

/** What an improvement ever takes of what is dug up, by id; it is offered once the AI has a field for each. @param {Improvement} improvement */
export const rawFor = ({ opens, stages = [], endless }) => supplies.filter(({ made }) => !made).map(({ id }) => id)
  .filter(id => [opens, ...stages, endless].some(step => step && Object.hasOwn(step.cost, id)));

if (improvements.some(({ opens, stat, stages, endless }) => Boolean(opens) === Boolean(stages ?? endless) || !opens !== Boolean(stat))) {
  throw new Error('An improvement either opens something, or has stages of a stat, no end to them or both.');
}
if (improvements.some(({ stages = [], endless }) => [...stages, ...(endless ? [endless] : [])].some(({ mul, adds }) => (mul === undefined) === (adds === undefined)))) {
  throw new Error('Each time it is bought, an improvement either multiplies its stat or adds to it.');
}

/** @param {string} id */
export function improvementById(id) {
  const improvement = improvements.find(one => one.id === id);
  if (!improvement) throw new Error(`Unknown improvement "${id}".`);
  return improvement;
}
