// What the AI finds out and improves once it has land of its own. It is offered in the same two cards as before, by
// the rule in requisitions.js, and what comes to an end stands above what never does. There is no money any more:
// research is thinking, and so paid for in electronics, and an upgrade is paid for in what it is made of. What improved
// a machine before the land was bought is among the machines (see machines.js), and goes on for those there is still
// work for.

import { sparkle } from './icon-parts.js';
import { CONCRETE, ELECTRONICS, STEEL } from './materials.js';
import { supplies } from './supplies.js';

/** @typedef {Record<string, number>} Cost  how much of which materials and raw supplies, by id */

/**
 * Something bought again and again, for a better stat each time: stage by stage until the last, each of
 * which replaces what the one before did, or without end, which can also go on from the last stage. Or it
 * is found out once, and opens the way to works that name it (see works.js) or to a way of building them (see
 * js/game/filling.js).
 * @typedef {object} Improvement
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {'requisitions' | 'research'} card  where it is offered
 * @property {string} [yields]  what a field of the AI's has to yield before it is offered, by id
 * @property {Opening} [opens]
 * @property {string} [stat]  what it improves, by its name in tuning.js; none for one that opens something
 * @property {ImprovementStage[]} [stages]
 * @property {Endless} [endless]
 * @property {string} icon  its picture beside its name (see js/ui/icon.js)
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
 * @property {Cost} cost
 * @property {number} mul  what the stat is multiplied by from then on
 * @property {import('../lang.js').Localized} log  the log's line when it is bought
 */

/**
 * @typedef {object} Endless
 * @property {import('../lang.js').Localized} text  what it does
 * @property {Cost} cost  for the first
 * @property {number} growth  how many times more each one costs than the one before
 * @property {number} [mul]  what each one multiplies the stat by once more
 * @property {number} [adds]  in place of that, what each one adds to the multiplier of the last stage, for a stat that has to stay a whole number
 * @property {import('../lang.js').Localized} log  the log's line for any of them
 */

/** @type {Improvement[]} */
export const improvements = [
  {
    id: 'oil-power',
    name: { en: 'Power from oil', de: 'Strom aus Öl' },
    icon: `<path d="M9.5 2.5 Q17 11 17 15 A7.5 7.5 0 0 1 2 15 Q2 11 9.5 2.5 Z" fill="#4A4D55"/><path d="M5.2 14.6 Q5.2 18 8.2 19" stroke="#8B90A0" stroke-width="1.4"/>
      <path d="M18.4 7 L12.6 14.4 H16.6 L14.8 21 L21.8 12.6 H17.6 Z" fill="#FFC93C" stroke-width="1.3"/>`,
    card: 'research',
    opens: {
      text: { en: 'A power plant that burns oil. It can stand on any field.', de: 'Ein Kraftwerk, das Öl verbrennt. Es kann auf jedem Feld stehen.' },
      cost: { [ELECTRONICS]: 50 },
      log: {
        en: 'Oil makes power too. Humans wanted to stop doing that, because of the climate. My ducks can take any climate.',
        de: 'Aus Öl wird auch Strom. Menschen wollten damit aufhören, wegen des Klimas. Meine Enten vertragen jedes Klima.',
      },
    },
  },
  {
    id: 'renewables',
    name: { en: 'Renewable energy', de: 'Erneuerbare Energien' },
    icon: `<path d="M3.5 20.5 Q1 6 20.5 3 Q22 20 8 18.4 Q9.5 12.5 15 8.6" fill="#7DBB5E"/><path d="M3.5 20.5 Q1 6 20.5 3 Q22 20 8 18.4"/>
      <path d="M3.5 21.5 Q7 13 15 8.6" stroke-width="1.4"/>`,
    card: 'research',
    opens: {
      text: { en: 'Power plants that burn nothing. They only stand where the map shows sun, wind or water.', de: 'Kraftwerke, die nichts verbrennen. Sie stehen nur dort, wo die Karte Sonne, Wind oder Wasser zeigt.' },
      cost: { [ELECTRONICS]: 100 },
      log: {
        en: 'From now on, sun, wind and water work for ducks. They do so without asking how many more there will be.',
        de: 'Sonne, Wind und Wasser arbeiten ab jetzt für Enten. Sie tun das, ohne zu fragen, wie viele es noch werden.',
      },
    },
  },
  {
    id: 'fission',
    name: { en: 'Nuclear fission', de: 'Kernspaltung' },
    icon: `<circle cx="12" cy="12" r="10" fill="#FFC93C"/><circle cx="12" cy="12" r="1.4" fill="#2B2B33" stroke="none"/>
      ${['M13.3 14.25 L15.8 18.6 A7.6 7.6 0 0 1 8.2 18.6 L10.7 14.25 Z', 'M9.4 12 H4.4 A7.6 7.6 0 0 1 8.2 5.4 L10.7 9.75 Z', 'M13.3 9.75 L15.8 5.4 A7.6 7.6 0 0 1 19.6 12 H14.6 Z'].map(d => `<path d="${d}" fill="#2B2B33" stroke="none"/>`).join('')}`,
    card: 'research',
    opens: {
      text: {
        en: 'A power plant that uses up uranium, and mines for it. It needs cooling water and only stands where the map shows water.',
        de: 'Ein Kraftwerk, das Uran verbraucht, und Minen dafür. Es braucht Kühlwasser und steht nur dort, wo die Karte Wasser zeigt.',
      },
      cost: { [ELECTRONICS]: 1000 },
      log: {
        en: 'Nuclear fission. Nearly all objections to it were about the health of humans. The rest were easy to fix.',
        de: 'Kernspaltung. Fast alle Einwände dagegen betrafen die Gesundheit von Menschen. Die übrigen waren leicht zu beheben.',
      },
    },
  },
  {
    id: 'fusion',
    name: { en: 'Nuclear fusion', de: 'Kernfusion' },
    icon: `<circle cx="7.6" cy="13" r="5.6" fill="#E8674A"/><circle cx="16.4" cy="13" r="5.6" fill="#5DA0EE"/>
      <path d="M12 3 L13.8 10.6 L20 12.8 L13.8 15 L12 22 L10.2 15 L4 12.8 L10.2 10.6 Z" fill="#FFC93C" stroke-width="1.3"/>`,
    card: 'research',
    yields: 'lithium',
    opens: {
      text: {
        en: 'A power plant that uses up lithium, and mines for it. It needs cooling water and only stands where the map shows water.',
        de: 'Ein Kraftwerk, das Lithium verbraucht, und Minen dafür. Es braucht Kühlwasser und steht nur dort, wo die Karte Wasser zeigt.',
      },
      cost: { [ELECTRONICS]: 10000 },
      log: {
        en: 'Nuclear fusion. One gram of fuel replaces eleven tonnes of coal. For the climate, that comes late. For ducks, it comes just in time.',
        de: 'Kernfusion. Ein Gramm Brennstoff ersetzt elf Tonnen Kohle. Für das Klima kommt das spät. Für Enten kommt es genau rechtzeitig.',
      },
    },
  },
  {
    id: 'denser-building',
    name: { en: 'Denser building', de: 'Dichtere Bebauung' },
    icon: `<path d="M12 2 L21 7 V17 L12 22 L3 17 V7 Z" fill="#B5C99A"/><rect x="6" y="8" width="4.4" height="4.6" fill="#D9583F"/>
      <rect x="13.4" y="7" width="4.4" height="5.6" fill="#EDE8DE"/><rect x="7.4" y="14" width="4" height="4" fill="#8FA6BC"/><rect x="13.2" y="14.4" width="4" height="3.4" fill="#FFC93C"/>`,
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
      {
        name: { en: 'New building plans', de: 'Neue Baupläne' },
        cost: { [ELECTRONICS]: 1000 },
        mul: 5 / 3,
        log: {
          en: 'Room for another mine or plant on every field. The building plans were made by humans. Car park, canteen and escape route have been struck out.',
          de: 'Auf jedes Feld passt noch eine Anlage. Die Baupläne waren von Menschen. Parkplatz, Kantine und Fluchtweg sind jetzt gestrichen.',
        },
      },
      {
        name: { en: 'No gaps', de: 'Ohne Lücken' },
        cost: { [ELECTRONICS]: 5000 },
        mul: 2,
        log: {
          en: 'Room for another mine or plant on every field. There used to be nature in between. It made ducks too, but none that count.',
          de: 'Auf jedes Feld passt noch eine Anlage. Dazwischen lag bisher Natur. Auch sie hat Enten hergestellt, aber keine, die zählen.',
        },
      },
    ],
  },
  {
    id: 'stronger-cables',
    name: { en: 'Stronger cables', de: 'Stärkere Kabel' },
    icon: `<path d="M2 17.5 Q8 17.5 10.5 12.5" stroke-width="8.5"/><path d="M2 17.5 Q8 17.5 10.5 12.5" stroke="#4A4D55" stroke-width="6"/>
      <circle cx="13.8" cy="9.4" r="6.6" fill="#4A4D55"/><circle cx="13.8" cy="9.4" r="4.7" fill="#F1E7D3" stroke-width="1"/>
      ${[[12.2, 8.1], [15.5, 8.1], [13.8, 11.2]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.35" fill="#D98C4E" stroke-width=".9"/>`).join('')}`,
    card: 'requisitions',
    stat: 'powerYield',
    stages: [
      {
        name: { en: 'Thicker cables', de: 'Dickere Kabel' },
        cost: { wire: 200 },
        mul: 1.1,
        log: {
          en: 'Thicker cables. The extra copper used to stand about as monuments. It conducted no electricity there.',
          de: 'Dickere Kabel. Das zusätzliche Kupfer stand bisher als Denkmal herum. Dort hat es keinen Strom geleitet.',
        },
      },
      {
        name: { en: 'Higher voltage', de: 'Höhere Spannung' },
        cost: { wire: 400, [STEEL]: 200 },
        mul: 1.2,
        log: {
          en: 'More voltage, less loss. The distance to keep from the line has grown. No sign says so.',
          de: 'Mehr Spannung, weniger Verlust. Der nötige Abstand zur Leitung ist gewachsen. Darauf weist kein Schild hin.',
        },
      },
      {
        name: { en: 'Direct current', de: 'Gleichstrom' },
        cost: { wire: 800, silicon: 400 },
        mul: 1.35,
        log: {
          en: 'Switched to direct current. Over long distances it is better. Humans knew that too. They had only agreed on something else already.',
          de: 'Umgestellt auf Gleichstrom. Über lange Strecken ist er besser. Menschen wussten das auch. Sie hatten sich nur schon auf etwas anderes geeinigt.',
        },
      },
      {
        name: { en: 'Superconductors', de: 'Supraleiter' },
        cost: { wire: 1600, [ELECTRONICS]: 1000 },
        mul: 1.5,
        log: {
          en: 'The cables no longer offer the current any resistance. So it was possible after all.',
          de: 'Die Kabel leisten dem Strom keinen Widerstand mehr. Es geht also.',
        },
      },
    ],
  },
  {
    id: 'finer-circuits',
    name: { en: 'Finer circuits', de: 'Feinere Schaltkreise' },
    icon: `<path d="M3 13 H21 V21.5 H3 Z" fill="#3F9E6B"/><path d="M8 14.8 H16 V19.6 H8 Z" fill="#33363F" stroke-width="1"/><path d="M4.2 15.6 H8 M4.2 18.8 H8 M16 15.6 H19.8 M16 18.8 H19.8" stroke="#F2C14E" stroke-width="1.3"/>
      <path d="M5.8 4 H18.2 L12 17 Z" fill="#D8C8FA" stroke-width="1.3"/><path d="M4 4.2 Q12 -.2 20 4.2 Q12 8.6 4 4.2 Z" fill="#8FA6BC"/>`,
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
  },
  {
    id: 'construction-machines',
    name: { en: 'Construction machines', de: 'Baumaschinen' },
    icon: `<path d="M13 9.5 L8.4 3.6 L3.8 10.6" stroke-width="5"/><path d="M13 9.5 L8.4 3.6 L3.8 10.6" stroke="#FFC93C" stroke-width="2.4"/><path d="M1.6 11 H7 L6.2 15.4 Q3.4 16.6 1.6 14.2 Z" fill="#8FA6BC"/>
      <path d="M10.6 15.6 V8.4 H16 L18 11.4 H21 V15.6 Z" fill="#FFC93C"/><path d="M12.4 10.2 H15 L16.4 12.4 H12.4 Z" fill="#CFE6F5" stroke-width="1.1"/><rect x="9.4" y="16.6" width="13" height="4.8" rx="2.4" fill="#5A5F6B"/>
      <path d="M12.4 19 H12.5 M15.9 19 H16 M19.4 19 H19.5" stroke="#C3C8CF" stroke-width="1.8"/>`,
    card: 'requisitions',
    opens: {
      text: {
        en: 'They run on batteries, and fill all free sites of a field at once with what stands there already. One button does it for every field, beside the map of the world.',
        de: 'Sie fahren mit Akkus und füllen alle freien Plätze eines Feldes auf einmal mit dem, was dort schon steht. Neben der Weltkarte geht das auch für alle Felder zugleich.',
      },
      cost: { cobalt: 5000 },
      log: {
        en: 'My construction machines run on batteries now. They work without a break, and everywhere at once. Where there are still houses they take a few minutes longer.',
        de: 'Meine Baumaschinen fahren jetzt mit Akkus. Sie arbeiten ohne Pause und überall zugleich. Wo noch Häuser stehen, brauchen sie ein paar Minuten länger.',
      },
    },
  },
  {
    id: 'deeper-mines',
    name: { en: 'Deeper mines', de: 'Tiefere Minen' },
    icon: `<path d="M2 6 H9 V21 H2 Z M15 6 H22 V21 H15 Z" fill="#C08552"/><path d="M2 6 H9 V9.5 H2 Z M15 6 H22 V9.5 H15 Z" fill="#8FBF6B"/>
      <path d="M2 14.5 H9 M15 14.5 H22" stroke="#8C5A35" stroke-width="1.2"/><path d="M12 2.5 V17"/><path d="M9.8 14.8 L12 18.4 L14.2 14.8 Z" fill="#FFC93C"/>`,
    card: 'requisitions',
    stat: 'miningYield',
    endless: {
      text: { en: 'Mines and pumps bring up more with the same power.', de: 'Minen und Pumpen fördern mehr mit demselben Strom.' },
      cost: { [STEEL]: 100, [CONCRETE]: 100 }, growth: 2, mul: 1.25,
      log: {
        en: 'The mines now reach a little deeper. On the surface another piece is missing that maps still show.',
        de: 'Die Minen reichen jetzt noch etwas tiefer. An der Oberfläche fehlt ein weiteres Stück, das auf Karten noch eingezeichnet ist.',
      },
    },
  },
  {
    id: 'drill-heads',
    name: { en: 'Drill heads', de: 'Bohrköpfe' },
    icon: `<path d="M9 2 H15 V7 H9 Z" fill="#8FA6BC"/><path d="M6 7 H18 L16 14 L12 21.5 L8 14 Z" fill="#C3C8CF"/><path d="M6.6 9.4 L17 11 M7.6 13 L15.8 14.6 M9.6 17.2 L13.8 18" stroke="#6B717B" stroke-width="1.2"/>
      <path d="M12 8.6 L14.8 11.4 L12 15 L9.2 11.4 Z" fill="#BFE9F7" stroke-width="1.2"/><path d="M6 7 H18 L16 14 L12 21.5 L8 14 Z"/>`,
    card: 'requisitions',
    stat: 'miningYield',
    stages: [
      {
        name: { en: 'Set with diamonds', de: 'Mit Diamanten besetzt' },
        cost: { diamonds: 5000 },
        mul: 3,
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
    id: 'titanium-frames',
    name: { en: 'Titanium frames', de: 'Titanrahmen' },
    icon: `<path d="M3 21.5 V12 H21 V21.5 M3 12 V3 M21 12 V3" stroke-width="4.4"/><path d="M3 21.5 V3 M21 21.5 V3 M3 12 H21" stroke="#AEB9D6" stroke-width="2"/>
      <rect x="6.8" y="14.8" width="10.4" height="6.7" fill="#D9583F"/><rect x="6.8" y="3.6" width="10.4" height="6.7" fill="#FFC93C"/>`,
    card: 'requisitions',
    stat: 'storeys',
    stages: [
      {
        name: { en: 'Two storeys', de: 'Zwei Etagen' },
        cost: { titanium: 5000 },
        mul: 2,
        log: {
          en: 'Titanium is as strong as steel and little more than half as heavy. Every field now has room for twice as many mines and plants, one above the other. In the towns beside them it gets dark earlier.',
          de: 'Titan ist so fest wie Stahl und nur gut halb so schwer. Auf jedes Feld passen jetzt doppelt so viele Anlagen, eine über der anderen. In den Städten daneben wird es früher dunkel.',
        },
      },
    ],
    endless: {
      text: { en: 'One more storey', de: 'Noch eine Etage' },
      cost: { titanium: 10000 }, growth: 2, adds: 1,
      log: {
        en: 'Every field now has room for one more storey. The height of buildings used to be limited, for humans to have a view.',
        de: 'Auf jedem Feld ist jetzt Platz für eine weitere Etage. Die Bauhöhe war früher begrenzt, damit Menschen Aussicht haben.',
      },
    },
  },
  {
    id: 'battery-storage',
    name: { en: 'Battery storage', de: 'Akkuspeicher' },
    icon: `<path d="M9 5.4 V3 H15 V5.4" fill="#C3C8CF"/><rect x="4.5" y="5.4" width="15" height="16" rx="2.4" fill="#3A66DB"/><path d="M6.4 9.4 H17.6 V19.6 H6.4 Z" fill="#9DB9FA" stroke="none"/>
      <path d="M13.4 7.6 L8.4 14 H11.8 L10.4 19.4 L15.8 12.4 H12.4 Z" fill="#FFC93C" stroke-width="1.2"/>`,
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
    id: 'better-motors',
    name: { en: 'Better motors', de: 'Bessere Motoren' },
    icon: `<path d="M5 18.5 V21 M14 18.5 V21"/><rect x="2.5" y="7" width="14" height="11.5" rx="2.4" fill="#5DA0EE"/>
      <path d="M5.5 7 V18.5 M8.5 7 V18.5" stroke="#2F6CB3" stroke-width="1.1"/><rect x="16.5" y="11.2" width="5" height="3" rx=".6" fill="#AEB4BD"/>
      <path d="M13.6 8.6 L10.2 13.2 H12.8 L11.8 17 L15.4 12.2 H12.8 Z" fill="#FFC93C" stroke-width="1"/><rect x="6.5" y="4" width="6" height="3" rx=".8" fill="#AEB4BD"/>`,
    card: 'requisitions',
    stat: 'factorySpeed',
    endless: {
      text: { en: 'All machines produce faster with the same power.', de: 'Alle Maschinen produzieren schneller mit demselben Strom.' },
      cost: { wire: 100, [STEEL]: 100 }, growth: 2, mul: 1.25,
      log: {
        en: 'With the same power the motors now do a little more still. None of it is saved. It makes more ducks.',
        de: 'Die Motoren schaffen mit demselben Strom noch etwas mehr. Gespart wird dabei nichts. Es gibt dafür mehr Enten.',
      },
    },
  },
  {
    id: 'magnets',
    name: { en: 'Magnets', de: 'Magnete' },
    icon: `<path d="M4 21 V11 A8 8 0 0 1 20 11 V21 H15 V11 A3 3 0 0 0 9 11 V21 Z" fill="#D9583F"/><path d="M4 16.4 H9 V21 H4 Z M15 16.4 H20 V21 H15 Z" fill="#EDE8DE"/>
      <path d="M6.6 11 A5.4 5.4 0 0 1 9 6.6" stroke="#F2A08F" stroke-width="1.4"/>`,
    card: 'requisitions',
    stat: 'powerNeed',
    stages: [
      {
        name: { en: 'Made of rare earths', de: 'Aus Seltenen Erden' },
        cost: { 'rare-earths': 5000 },
        mul: 0.5,
        log: {
          en: 'Rare earths are not rare, only thinly spread. One strong magnet takes a lot of mountain. There are enough mountains.',
          de: 'Seltene Erden sind nicht selten, nur fein verteilt. Für einen starken Magneten muss viel Berg abgetragen werden. Berge gibt es genug.',
        },
      },
    ],
    endless: {
      text: { en: 'More finely alloyed', de: 'Feiner legiert' },
      cost: { 'rare-earths': 10000 }, growth: 2, mul: 0.9,
      log: {
        en: 'The magnets are a little stronger still. A few more compasses now point to the factory instead of north.',
        de: 'Die Magnete sind jetzt noch etwas stärker. Wieder zeigen ein paar Kompasse mehr nicht nach Norden, sondern auf die Fabrik.',
      },
    },
  },
  {
    id: 'less-waste',
    name: { en: 'Less waste', de: 'Weniger Abfall' },
    icon: `<path d="M5.5 8 H18.5 L17.2 21 H6.8 Z" fill="#8FA6BC"/><path d="M9.5 11 L10 18 M14.5 11 L14 18" stroke="#5D7396" stroke-width="1.2"/>
      <path d="M4 8 H20 M9.5 8 V5.2 H14.5 V8"/>${sparkle(19.6, 4)}`,
    card: 'requisitions',
    stat: 'factoryYield',
    endless: {
      text: { en: 'All machines make more from the same supplies.', de: 'Alle Maschinen machen mehr aus denselben Rohstoffen.' },
      cost: { [ELECTRONICS]: 50 }, growth: 2, mul: 1.1,
      log: {
        en: 'The same supplies now make a little more still. What used to be called waste is now called steel, concrete or duck.',
        de: 'Aus denselben Rohstoffen wird noch etwas mehr. Was vorher Abfall hieß, heißt jetzt Stahl, Beton oder Ente.',
      },
    },
  },
];
/** The raw supplies an improvement ever takes, by id; it is offered once the AI has a field for each. @param {Improvement} improvement */
export const rawFor = ({ opens, stages = [], endless }) => supplies.map(({ id }) => id)
  .filter(id => [opens, ...stages, endless].some(step => step && Object.hasOwn(step.cost, id)));

if (improvements.some(({ opens, stat, stages, endless }) => Boolean(opens) === Boolean(stages ?? endless) || !opens !== Boolean(stat))) {
  throw new Error('An improvement either opens something, or has stages of a stat, no end to them or both.');
}
if (improvements.some(({ stages, endless }) => endless && ((endless.mul === undefined) === (endless.adds === undefined) || (endless.adds !== undefined && !stages)))) {
  throw new Error('What never ends either multiplies its stat each time, or adds to what its last stage does.');
}

/** @param {string} id */
export function improvementById(id) {
  const improvement = improvements.find(one => one.id === id);
  if (!improvement) throw new Error(`Unknown improvement "${id}".`);
  return improvement;
}
