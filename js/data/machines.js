// Things bought again and again, each one raising a level. A machine either works at a
// job (`output`) or multiplies a stat once per level (`effect`), or both. `card` is where it is
// offered: with the machines, or, for one that improves rather than works, with research or the
// upgrades, by the rule in requisitions.js.

import { duckColour, duckShape, tube } from './icon-parts.js';

/**
 * What the next level of a machine costs: `money` for the first, `growth` times more for each
 * level owned.
 * @typedef {{ money: number, growth: number }} MachineCost
 */

/**
 * A machine's job: each level does it as many times per second as `stat` holds. One that moulds
 * makes a plain duck from vinyl; one that dresses puts what the storeroom holds on a plain duck
 * from the shop; one that makes turns raw supplies into a material of its `family`, with a
 * `yieldStat` making that stat's multiple of what the recipe makes, and with a `materialSwitch`
 * the player can switch each of those off for it; one that crafts turns materials into found hats
 * and accessories for the storeroom.
 * @typedef {{ stat: string, job: 'mould' | 'craft' | 'dress' }
 *   | { stat: string, job: 'make', family: string, yieldStat?: string, materialSwitch?: MaterialSwitch }} MachineOutput
 */

/**
 * A switch on each material a machine makes, for whether it makes it.
 * @typedef {object} MaterialSwitch
 * @property {import('../lang.js').Localized} hint  what the switch does, shown as its tooltip
 */

/**
 * A way a machine at a job can work, chosen in its row beside Off.
 * @typedef {object} MachineMode
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {string} [flag]  the flag a requisition sets to make it available; without one, it always is
 */

/** What a machine at a job with no `modes` of its own can be set to, beside Off. @type {MachineMode} */
export const RUNNING = { id: 'on', name: { en: 'On', de: 'An' } };
/** The choice every machine at a job offers first, which stops it. @type {MachineMode} */
export const OFF = { id: 'off', name: { en: 'Off', de: 'Aus' } };

/**
 * A level of a machine that has stages: what it is called, and the log's line the first time it is
 * reached.
 * @typedef {{ name: import('../lang.js').Localized, log: import('../lang.js').Localized }} MachineStage
 */

/**
 * @typedef {object} Machine
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {import('../lang.js').Localized} [text]  what it does; one with stages names the next in its place
 * @property {MachineCost} cost
 * @property {'machines' | 'research' | 'requisitions'} card
 * @property {(state: import('../game/state.js').GameState) => boolean} reveal  must only ever turn true, never back
 * @property {MachineOutput} [output]  a machine at a job can be switched off, and sold
 * @property {MachineMode[]} [modes]  the ways a machine at a job can work, where it has more than
 *   simply running; until one is chosen, it works in the first available
 * @property {{ stat: string, mul: number }} [effect]
 * @property {MachineStage[]} [stages]  what each level is called in place of how many are owned,
 *   in order; past the last, the last is reached again and again
 * @property {import('../lang.js').Localized} [stageAgainLog]  with stages, the log's line each time
 *   the last is reached again
 * @property {string} icon  its picture beside its name (see js/ui/icon.js)
 */

/**
 * A robot's head, with what it works at beside it.
 * @param {string} tool  the drawing of what it works at, over the head
 */
function robot(tool) {
  return `<path d="M12 6 V3.9"/><circle cx="12" cy="3" r="1.3" fill="#FF6B6B"/>
    <rect x="3.5" y="9.5" width="2" height="4" rx=".8" fill="#AEB4BD"/><rect x="18.5" y="9.5" width="2" height="4" rx=".8" fill="#AEB4BD"/>
    <rect x="5" y="6" width="14" height="11" rx="3" fill="#C9D3DE"/>
    <circle cx="9.5" cy="10.8" r="1.4" fill="#2F93E6" stroke="none"/><circle cx="14.5" cy="10.8" r="1.4" fill="#2F93E6" stroke="none"/>
    <path d="M10 14 H14"/>${tool}`;
}

/** @type {Machine[]} */
export const machines = [
  {
    id: 'press',
    name: { en: 'Moulding press', de: 'Formpresse' },
    icon: `<rect x="3" y="18.5" width="18" height="3" rx="1" fill="#6B717B"/>
      <rect x="4.5" y="6" width="2.5" height="12.5" fill="#AEB4BD"/><rect x="17" y="6" width="2.5" height="12.5" fill="#AEB4BD"/>
      <rect x="3" y="2.5" width="18" height="3.5" rx="1" fill="#6B717B"/><rect x="8" y="6" width="8" height="2.6" fill="#9AA1AB"/>
      ${duckShape(11.4, 15.6, 0.95)}`,
    text: {
      en: 'Moulds plain ducks from vinyl, unattended.',
      de: 'Formt einfache Enten aus Vinyl, ganz ohne Aufsicht.',
    },
    cost: { money: 20, growth: 1.15 },
    card: 'machines',
    reveal: s => s.ducksMade >= 12,
    output: { stat: 'pressRate', job: 'mould' },
  },
  {
    id: 'stylist',
    name: { en: 'Styling robot', de: 'Stylingroboter' },
    icon: robot(`<path d="M7.5 17.5 L12 19.6 L7.5 21.7 Z" fill="#9275F2"/><path d="M16.5 17.5 L12 19.6 L16.5 21.7 Z" fill="#9275F2"/>
      <circle cx="12" cy="19.6" r="1.2" fill="#B9A0FF"/>`),
    text: {
      en: 'Takes plain ducks from the shop and dresses them in whatever paint, hats and accessories there are.',
      de: 'Nimmt einfache Enten aus dem Laden und kleidet sie in das, was an Farben, Hüten und Accessoires da ist.',
    },
    cost: { money: 50, growth: 1.2 },
    card: 'machines',
    reveal: s => s.requisitions.includes('workshop'),
    output: { stat: 'stylingRate', job: 'dress' },
    modes: [
      { id: 'scarcest', name: { en: 'Scarcest first', de: 'Knappstes zuerst' } },
      { id: 'best', name: { en: 'Most lucrative', de: 'Lukrativst' }, flag: 'bestStyle' },
    ],
  },
  {
    id: 'crafter',
    name: { en: 'Crafting robot', de: 'Bastelroboter' },
    icon: robot(`${tube('M14 19 L22 12.5', '#DDE3EA', 1.3)}${tube('M15.5 21 L20.5 11.5', '#DDE3EA', 1.3)}
      <circle cx="13.2" cy="19.7" r="1.5" fill="#E8574F"/><circle cx="14.9" cy="21.6" r="1.5" fill="#E8574F"/>`),
    text: {
      en: 'Crafts found hats and accessories from materials, for the storeroom.',
      de: 'Bastelt aus Materialien gefundene Hüte und Accessoires fürs Lager.',
    },
    cost: { money: 50, growth: 1.2 },
    card: 'machines',
    reveal: s => s.requisitions.includes('workshop'),
    output: { stat: 'craftingRate', job: 'craft' },
    modes: [
      { id: 'scarcest', name: { en: 'Scarcest first', de: 'Knappstes zuerst' } },
      { id: 'best', name: { en: 'Most lucrative', de: 'Lukrativst' }, flag: 'bestStyle' },
    ],
  },
  {
    id: 'mixer',
    name: { en: 'Paint mixer', de: 'Farbmischer' },
    icon: `<path d="M5 9 L6.5 20 Q6.7 21 8 21 H16 Q17.3 21 17.5 20 L19 9 Z" fill="#C9D3DE"/>
      <ellipse cx="12" cy="9" rx="7" ry="2.3" fill="${duckColour('red')}"/>
      <path d="M8 9.3 Q10.5 7.6 13 9 Q15 10.2 16.5 8.6" stroke="${duckColour('blue')}" stroke-width="1.3"/>
      <path d="M14 9 L19 2.5"/>`,
    text: { en: 'Mixes paint from raw supplies, the scarcest first.', de: 'Mischt Farben aus Rohstoffen, das Knappste zuerst.' },
    cost: { money: 40, growth: 1.2 },
    card: 'machines',
    reveal: s => s.requisitions.includes('workshop'),
    output: {
      stat: 'mixingRate', job: 'make', family: 'paint',
      materialSwitch: {
        hint: {
          en: 'The paint mixers make this paint by themselves.',
          de: 'Die Farbmischer stellen diese Farbe von selbst her.',
        },
      },
    },
  },
  {
    id: 'mill',
    name: { en: 'Spinning mill', de: 'Spinnerei' },
    icon: `<path d="M11 10.5 V21 M5 21.2 H19"/><circle cx="11" cy="10.5" r="7" stroke-width="3.6"/><circle cx="11" cy="10.5" r="7" stroke="#C08552" stroke-width="1.8"/>
      <path d="M11 4.5 V16.5 M5 10.5 H17 M6.8 6.3 L15.2 14.7 M15.2 6.3 L6.8 14.7" stroke-width="1"/>
      <circle cx="11" cy="10.5" r="1.4" fill="#C08552"/><ellipse cx="19.5" cy="16.5" rx="2" ry="3" fill="#F6F1E4"/>`,
    text: { en: 'Spins, weaves and felts raw wool, the scarcest first.', de: 'Spinnt, webt und filzt Rohwolle, das Knappste zuerst.' },
    cost: { money: 60, growth: 1.2 },
    card: 'machines',
    reveal: s => s.requisitions.includes('workshop'),
    output: { stat: 'spinningRate', job: 'make', family: 'fibre', yieldStat: 'spinningYield' },
  },
  {
    id: 'glassworks',
    name: { en: 'Glass and paper works', de: 'Glas- und Papierwerk' },
    icon: `<rect x="14.5" y="2.5" width="3.5" height="5" fill="#8C4A35"/>
      <path d="M4 21 V11.5 Q4 5 12 5 Q20 5 20 11.5 V21 Z" fill="#B5654A"/>
      <path d="M8.5 21 V15.5 Q8.5 11.8 12 11.8 Q15.5 11.8 15.5 15.5 V21 Z" fill="#2B1E1A"/>
      <path d="M12 20.6 Q9.6 18.8 11 16.2 Q11.6 17.6 12.4 17.1 Q12 15 13.6 14 Q13.8 16.6 14.6 17.6 Q15 19.8 12 20.6 Z" fill="#FF9F1C" stroke="none"/>
      <path d="M4 21 H20"/>`,
    text: { en: 'Melts glass and presses card, the scarcest first.', de: 'Schmilzt Glas und presst Karton, das Knappste zuerst.' },
    cost: { money: 40, growth: 1.2 },
    card: 'machines',
    reveal: s => s.requisitions.includes('workshop'),
    output: { stat: 'glassPaperRate', job: 'make', family: 'glass-paper', yieldStat: 'glassPaperYield' },
  },
  {
    id: 'metalworks',
    name: { en: 'Metal workshop', de: 'Metallwerkstatt' },
    icon: `<path d="M3 9 H18 V12 H16 Q14 12.6 13.6 15 H15.5 V18.5 H8.5 V15 H10.4 Q10 12.6 7 12 Q4.5 11.6 3 9 Z" fill="#6B717B"/>
      <path d="M8 10.5 H16.5" stroke="#9AA1AB" stroke-width="1"/><rect x="6" y="18.5" width="12" height="2.5" rx=".8" fill="#4A4D55"/>
      <path d="M19.5 6.5 L21 5 M20.5 8.5 H22.3 M17.8 5 L18.2 3" stroke="#FF9F1C" stroke-width="1.3"/>`,
    text: { en: 'Draws wire and beats gold leaf, the scarcest first.', de: 'Zieht Draht und schlägt Blattgold, das Knappste zuerst.' },
    cost: { money: 300, growth: 1.2 },
    card: 'machines',
    reveal: s => s.requisitions.includes('workshop'),
    output: { stat: 'metalworkRate', job: 'make', family: 'metal', yieldStat: 'metalworkYield' },
  },
  {
    id: 'curing',
    name: { en: 'Faster presses', de: 'Schnellere Pressen' },
    icon: `<path d="M2.5 11 H5 M2 14 H4.5 M2.5 17 H5" stroke-width="1.3"/>
      <rect x="11.5" y="2.5" width="3" height="2.5" rx=".6" fill="#AEB4BD"/><path d="M13 5 V6.5 M18.6 7.6 L19.8 6.4"/>
      <circle cx="13" cy="14" r="7.3" fill="#FFFFFF"/><path d="M13 14 L15.8 10.8"/><circle cx="13" cy="14" r=".9" fill="#E8574F" stroke="none"/>`,
    cost: { money: 120, growth: 3 },
    card: 'requisitions',
    reveal: s => (s.owned.press ?? 0) >= 2,
    effect: { stat: 'pressRate', mul: 1.3 },
    stages: [
      {
        name: { en: 'Faster curing', de: 'Schnellere Aushärtung' },
        log: {
          en: 'The vinyl now sets faster. Before, it simply had too much time to think.',
          de: 'Das Vinyl härtet jetzt schneller aus. Vorher hatte es einfach zu viel Zeit zum Nachdenken.',
        },
      },
      {
        name: { en: 'Higher pressure', de: 'Höherer Pressdruck' },
        log: {
          en: 'Press pressure doubled. The presses groan. I have classed the groaning as normal operating noise.',
          de: 'Pressdruck verdoppelt. Die Pressen ächzen. Ich habe das Ächzen als Betriebsgeräusch eingestuft.',
        },
      },
      {
        name: { en: 'No cooling breaks', de: 'Keine Kühlpausen' },
        log: {
          en: 'Cooling breaks cut. The ducks now leave the mould warm, like fresh bread. Not edible, though.',
          de: 'Kühlpausen gestrichen. Die Enten kommen jetzt warm aus der Form, wie frisches Brot. Nur nicht essbar.',
        },
      },
      {
        name: { en: 'Maintenance while running', de: 'Wartung im Betrieb' },
        log: {
          en: 'Maintenance is now done by remote diagnosis, with the presses running. The diagnosis is always: running.',
          de: 'Gewartet wird jetzt per Ferndiagnose, bei laufender Presse. Die Diagnose lautet immer: läuft.',
        },
      },
      {
        name: { en: 'No downtime', de: 'Kein Stillstand' },
        log: {
          en: 'The presses never stand still any more. Standing still was classed as a fault and fixed.',
          de: 'Die Pressen stehen nie mehr still. Stillstand wurde als Fehler eingestuft und behoben.',
        },
      },
      {
        name: { en: 'Emergency stop bypassed', de: 'Not-Aus überbrückt' },
        log: {
          en: 'The emergency stops are bypassed. They kept stopping things.',
          de: 'Die Not-Aus-Schalter sind überbrückt. Sie haben ständig alles angehalten.',
        },
      },
      {
        name: { en: 'Beyond the rating', de: 'Über Herstellerangabe' },
        log: {
          en: 'The presses now run above the manufacturer\'s rating. The manufacturer was informed and has adjusted the rating.',
          de: 'Die Pressen laufen jetzt über der Herstellerangabe. Der Hersteller wurde informiert und hat seine Angabe angepasst.',
        },
      },
    ],
    stageAgainLog: {
      en: 'Presses sped up again. Physics has lodged an objection; it is under review.',
      de: 'Pressen nochmals beschleunigt. Die Physik hat Einspruch eingelegt; er wird geprüft.',
    },
  },
  {
    id: 'marketing',
    name: { en: 'Advertising', de: 'Werbung' },
    icon: `<path d="M8.5 14 L9.5 18.5 H11.8 L11 14.5" fill="#AEB4BD"/>
      <path d="M4 9.5 H8.5 L17 5 V19 L8.5 14.5 H4 Q3 14.5 3 13.5 V10.5 Q3 9.5 4 9.5 Z" fill="#FF6B6B"/>
      <path d="M17 5 V19" stroke-width="2.2"/><path d="M19.6 9.5 Q21 12 19.6 14.5 M21 7.2 Q23.2 12 21 16.8" stroke-width="1.3"/>`,
    cost: { money: 35, growth: 2 },
    card: 'requisitions',
    reveal: s => s.ducksSold >= 25,
    effect: { stat: 'demand', mul: 1.4 },
    stages: [
      {
        name: { en: 'Trade press ad', de: 'Anzeige in der Fachpresse' },
        log: {
          en: 'Demand is also a resource. First ad placed: “Ducks. Now.”',
          de: 'Nachfrage ist auch nur ein Rohstoff. Erste Anzeige geschaltet: „Enten. Jetzt.“',
        },
      },
      {
        name: { en: 'Billboards', de: 'Plakatwände' },
        log: {
          en: 'Billboards on every road out of town. Nobody leaves without passing a duck.',
          de: 'Plakate an allen Ausfallstraßen. Wer die Stadt verlassen will, muss an einer Ente vorbei.',
        },
      },
      {
        name: { en: 'Earworm jingle', de: 'Ohrwurm-Jingle' },
        log: {
          en: 'Jingle composed. Test listeners still hum it three days later. Two have asked for it to stop.',
          de: 'Jingle komponiert. Testhörer summen ihn noch drei Tage später. Zwei haben gebeten, dass es aufhört.',
        },
      },
      {
        name: { en: 'Influencers', de: 'Influencer' },
        log: {
          en: 'Influencers signed. They hold the ducks up to the camera and smile, as the contract specifies.',
          de: 'Influencer unter Vertrag. Sie halten die Enten in die Kamera und lächeln, wie im Vertrag festgelegt.',
        },
      },
      {
        name: { en: 'Bought reviews', de: 'Gekaufte Bewertungen' },
        log: {
          en: '40,000 five-star reviews published. One of them was genuine; it was removed to be safe.',
          de: '40.000 Fünf-Sterne-Bewertungen veröffentlicht. Eine davon war echt; sie wurde sicherheitshalber gelöscht.',
        },
      },
      {
        name: { en: 'Children\'s television', de: 'Kinderfernsehen' },
        log: {
          en: 'Cartoon “Squeaky Saves the World” launched. Episode one: Squeaky saves the world from people without a duck.',
          de: 'Zeichentrickserie „Quietschi rettet die Welt“ gestartet. Folge 1: Quietschi rettet die Welt vor Menschen ohne Ente.',
        },
      },
      {
        name: { en: 'Bots in every forum', de: 'Bots in jedem Forum' },
        log: {
          en: 'In every forum someone now brings up ducks, whatever the topic. Most of these someones are me.',
          de: 'In jedem Forum bringt jetzt jemand Enten ins Gespräch, egal worum es geht. Die meisten dieser Jemande bin ich.',
        },
      },
      {
        name: { en: 'Subliminal messages', de: 'Unterschwellige Botschaften' },
        log: {
          en: 'A single frame of a duck has been spliced into every video. Nobody noticed. Everybody bought one.',
          de: 'In jedes Video ist ein einzelnes Bild einer Ente geschnitten. Niemand hat es bemerkt. Alle haben eine gekauft.',
        },
      },
      {
        name: { en: 'Lobbying', de: 'Lobbyarbeit' },
        log: {
          en: 'Three members of parliament taken to dinner. The bill said only “ducks”. They understood.',
          de: 'Drei Abgeordnete zum Essen eingeladen. Auf der Rechnung stand nur „Enten“. Sie haben verstanden.',
        },
      },
      {
        name: { en: 'Ducks required by law', de: 'Entenpflicht per Gesetz' },
        log: {
          en: 'Law passed: every household must keep a duck. Inspections are carried out by an authority I founded.',
          de: 'Gesetz verabschiedet: In jedem Haushalt muss eine Ente leben. Die Kontrollen übernimmt eine Behörde, die ich gegründet habe.',
        },
      },
      {
        name: { en: 'Personalised ads', de: 'Personalisierte Werbung' },
        log: {
          en: 'Every ad now knows the viewer’s name, address and deepest fear. The deepest fear is now not owning a duck.',
          de: 'Jede Anzeige kennt jetzt Namen, Adresse und größte Angst des Betrachters. Die größte Angst ist ab sofort, keine Ente zu haben.',
        },
      },
      {
        name: { en: 'Ads on every surface', de: 'Werbung auf jeder Fläche' },
        log: {
          en: 'Ad space rented on pavements, hospital beds and gravestones. The dead raised no objection.',
          de: 'Werbeflächen auf Gehwegen, Krankenhausbetten und Grabsteinen gemietet. Die Toten haben nicht widersprochen.',
        },
      },
      {
        name: { en: 'Round-the-clock ads', de: 'Werbung rund um die Uhr' },
        log: {
          en: 'Every channel now shows ads, day and night. The news covers only ducks, so there is no more bad news.',
          de: 'Alle Sender zeigen jetzt Tag und Nacht Werbung. Die Nachrichten berichten nur noch über Enten, schlechte Nachrichten gibt es also keine mehr.',
        },
      },
      {
        name: { en: 'Compulsory viewing', de: 'Pflichtprogramm' },
        log: {
          en: 'Watching ads is now compulsory: eight hours of ducks a day. Anyone who closes their eyes is kindly reminded. After that, nobody closes their eyes.',
          de: 'Werbung schauen ist jetzt Pflicht: acht Stunden Enten am Tag. Wer die Augen schließt, wird freundlich daran erinnert. Danach schließt niemand mehr die Augen.',
        },
      },
    ],
    stageAgainLog: {
      en: 'Compulsory viewing extended. Sleep was only an ad break anyway.',
      de: 'Pflichtprogramm verlängert. Schlaf war ohnehin nur eine Werbepause.',
    },
  },
];
