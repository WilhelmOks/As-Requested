// Things bought again and again, each one raising a level. A machine either works at a
// job (`output`) or multiplies a stat once per level (`effect`), or both. `card` is where it is
// offered: with the machines, or, for one that improves rather than works, with research or the
// upgrades, by the rule in requisitions.js.

import { pictured } from './icons.js';
import { CONCRETE, ELECTRONICS, STEEL } from './materials.js';

/**
 * What the next level of a machine costs: `money` for the first, `growth` times more for each
 * level owned.
 * @typedef {{ money: number, growth: number }} MachineCost
 */

/**
 * What the next level of what improves a machine costs on the AI's own land, where there is no money any more: `cost`
 * for the first, in materials by id, and `growth` times more for each there is, those bought for money among them.
 * @typedef {{ cost: Record<string, number>, growth: number }} CostOnLand
 */

/**
 * A machine's job: each level does it as many times per second as `stat` holds. One that moulds
 * makes a plain duck from vinyl; one that dresses takes a plain duck from the shop, mixes its paint
 * from raw supplies and crafts it a hat and an accessory from the materials on hand; one that makes
 * turns raw supplies into a material of its `family`. A `yieldStat` multiplies what comes out of the
 * same supplies in the same time: a press moulds that many times the ducks, a machine that makes
 * turns out that many times what the recipe makes. One that refines makes vinyl, on the AI's own land.
 * One that computes does no runs: each has the computing power its `stat` holds.
 * @typedef {{ stat: string, job: 'mould' | 'dress' | 'refine' | 'compute', yieldStat?: string }
 *   | { stat: string, job: 'make', family: string, yieldStat?: string }} MachineOutput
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
 * reached; another (`logOnLand`) for when that is on the AI's own land, where the first does not hold any more.
 * @typedef {{ name: import('../lang.js').Localized, log: import('../lang.js').Localized, logOnLand?: import('../lang.js').Localized }} MachineStage
 */

/**
 * @typedef {object} Machine
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {import('../lang.js').Localized} [text]  what it does; one with stages names the next in its place
 * @property {import('../lang.js').Localized} [textOnLand]  what it does on the AI's own land, where that is something else
 * @property {import('../lang.js').Localized} [textInstead]  what it does besides, as long as there is any of what
 *   goes into its material in place of a raw supply (`instead`, see materials.js)
 * @property {MachineCost} [cost]  what it costs from humans; none for one nobody sells
 * @property {CostOnLand} [costOnLand]  for one that improves a machine there is still work for there (see improvements.js
 *   for what else there is to improve)
 * @property {Record<string, number>} [madeOf]  for one at a job, the materials the first one takes once
 *   there is nobody to buy it from, and gives when it is dismantled; amounts by id (see building.js for the next)
 * @property {number} [takes]  the power one needs at work once the AI has to make its own; none for
 *   one that has no work any more by then
 * @property {'machines' | 'hightech' | 'research' | 'requisitions'} card  where it is offered
 * @property {import('./counts.js').Needs} [needs]  what has to be reached for it to be offered; one that
 *   only the AI builds can do without
 * @property {MachineOutput} [output]  a machine at a job can be switched off, and sold or dismantled
 * @property {MachineMode[]} [modes]  the ways a machine at a job can work, where it has more than
 *   simply running; until one is chosen, it works in the first available
 * @property {{ stat: string, mul: number }} [effect]
 * @property {MachineStage[]} [stages]  what each level is called in place of how many are owned,
 *   in order; past the last, the last is reached again and again
 * @property {import('../lang.js').Localized} [stageAgainLog]  with stages, the log's line each time
 *   the last is reached again
 * @property {import('../lang.js').Localized} [stageAgainLogOnLand]  that line on the AI's own land, where the other does not hold any more
 * @property {string} icon  its picture beside its name (see icons.js)
 */

/** @type {Machine[]} */
export const machines = [
  {
    id: 'press',
    name: { en: 'Moulding press', de: 'Formpresse' },
    icon: pictured('press'),
    text: {
      en: 'Moulds plain ducks from vinyl, unattended.',
      de: 'Formt einfache Enten aus Vinyl, ganz ohne Aufsicht.',
    },
    // It climbs steeper than what the robots cost that dress its ducks: presses get faster while the
    // robots do not, and climbing alike, a few cheap ones would always make more than there is use for.
    cost: { money: 20, growth: 1.5 },
    madeOf: { [STEEL]: 10 },
    takes: 0.25,
    card: 'machines',
    needs: { count: 'ducks-made', n: 40 },
    output: { stat: 'pressRate', job: 'mould', yieldStat: 'pressYield' },
  },
  {
    id: 'stylist',
    name: { en: 'Crafting robot', de: 'Bastelroboter' },
    icon: pictured('stylist'),
    text: {
      en: 'Paints plain ducks and crafts them hats and accessories.',
      de: 'Bemalt einfache Enten und bastelt ihnen Hüte und Accessoires.',
    },
    cost: { money: 50, growth: 1.2 },
    madeOf: { [STEEL]: 10 },
    card: 'machines',
    needs: { count: 'workshop' },
    output: { stat: 'stylingRate', job: 'dress' },
    modes: [
      { id: 'turns', name: { en: 'In turn', de: 'Abwechselnd' } },
      { id: 'bench', name: { en: 'As at the workbench', de: 'Wie an der Werkbank' } },
      { id: 'best', name: { en: 'Most lucrative', de: 'Lukrativst' }, flag: 'bestStyle' },
    ],
  },
  {
    id: 'mill',
    name: { en: 'Spinning mill', de: 'Spinnerei' },
    icon: pictured('mill'),
    text: { en: 'Spins, weaves and felts raw wool, the scarcest first.', de: 'Spinnt, webt und filzt Rohwolle, das Knappste zuerst.' },
    cost: { money: 60, growth: 1.2 },
    madeOf: { [STEEL]: 10 },
    card: 'machines',
    needs: { count: 'workshop' },
    output: { stat: 'spinningRate', job: 'make', family: 'fibre', yieldStat: 'spinningYield' },
  },
  {
    id: 'glassworks',
    name: { en: 'Glass and paper works', de: 'Glas- und Papierwerk' },
    icon: pictured('glassworks'),
    text: { en: 'Melts glass and presses card, the scarcest first.', de: 'Schmilzt Glas und presst Karton, das Knappste zuerst.' },
    cost: { money: 40, growth: 1.2 },
    madeOf: { [STEEL]: 10 },
    card: 'machines',
    needs: { count: 'workshop' },
    output: { stat: 'glassPaperRate', job: 'make', family: 'glass-paper', yieldStat: 'glassPaperYield' },
  },
  {
    id: 'metalworks',
    name: { en: 'Metal workshop', de: 'Metallwerkstatt' },
    icon: pictured('metalworks'),
    text: { en: 'Draws wire and beats gold leaf, the scarcest first.', de: 'Zieht Draht und schlägt Blattgold, das Knappste zuerst.' },
    textOnLand: {
      en: 'Draws wire. It beats gold leaf as well, but only as much as the electronics factory needs.',
      de: 'Zieht Draht. Blattgold schlägt sie auch, aber nur so viel, wie die Elektronikfabrik braucht.',
    },
    cost: { money: 300, growth: 1.2 },
    madeOf: { [STEEL]: 10 },
    takes: 0.25,
    card: 'machines',
    needs: { count: 'workshop' },
    output: { stat: 'metalworkRate', job: 'make', family: 'metal', yieldStat: 'metalworkYield' },
  },
  {
    id: 'steelworks',
    name: { en: 'Steelworks', de: 'Stahlwerk' },
    icon: pictured('steelworks'),
    text: { en: 'Smelts iron with coal into steel.', de: 'Schmilzt Eisen mit Kohle zu Stahl.' },
    madeOf: { [STEEL]: 30 },
    takes: 1,
    card: 'machines',
    output: { stat: 'steelRate', job: 'make', family: 'steel' },
  },
  {
    id: 'concrete-works',
    name: { en: 'Concrete works', de: 'Betonwerk' },
    icon: pictured('concrete-works'),
    text: { en: 'Burns limestone and mixes it with sand into concrete.', de: 'Brennt Kalk und mischt ihn mit Sand zu Beton.' },
    textInstead: {
      en: 'While there is any glass left, it grinds that and takes it in place of the sand.',
      de: 'Solange noch Glas da ist, mahlt es das und nimmt es statt Sand.',
    },
    madeOf: { [STEEL]: 30 },
    takes: 1,
    card: 'machines',
    output: { stat: 'concreteRate', job: 'make', family: 'concrete' },
  },
  {
    id: 'refinery',
    name: { en: 'Refinery', de: 'Raffinerie' },
    icon: pictured('refinery'),
    text: { en: 'Turns oil into vinyl.', de: 'Macht aus Öl Vinyl.' },
    madeOf: { [STEEL]: 40, [CONCRETE]: 20 },
    takes: 1,
    card: 'machines',
    output: { stat: 'refiningRate', job: 'refine' },
  },
  {
    id: 'silicon-works',
    name: { en: 'Silicon works', de: 'Siliziumwerk' },
    icon: pictured('silicon-works'),
    text: { en: 'Melts sand with coal into silicon. Takes a lot of power.', de: 'Schmilzt Sand mit Kohle zu Silizium. Braucht viel Strom.' },
    madeOf: { [STEEL]: 30 },
    takes: 1.8,
    card: 'hightech',
    needs: { count: 'basic-works' },
    output: { stat: 'siliconRate', job: 'make', family: 'silicon' },
  },
  {
    id: 'electronics-factory',
    name: { en: 'Electronics factory', de: 'Elektronikfabrik' },
    icon: pictured('electronics-factory'),
    text: { en: 'Makes electronics from silicon, copper and gold leaf. Takes a lot of power.', de: 'Macht Elektronik aus Silizium, Kupfer und Blattgold. Braucht viel Strom.' },
    madeOf: { [STEEL]: 60, [CONCRETE]: 20 },
    takes: 1.5,
    card: 'hightech',
    needs: { count: 'basic-works' },
    output: { stat: 'electronicsRate', yieldStat: 'electronicsYield', job: 'make', family: ELECTRONICS },
  },
  {
    id: 'data-centre',
    name: { en: 'Data centre', de: 'Rechenzentrum' },
    icon: pictured('data-centre'),
    text: {
      en: 'Adds computing power against the resistance, so that it slows mines and machines down less. Gets its power before all other machines.',
      de: 'Bringt Rechenleistung gegen den Widerstand, sodass er Minen und Maschinen weniger bremst. Bekommt seinen Strom vor allen anderen Maschinen.',
    },
    madeOf: { [STEEL]: 20, [CONCRETE]: 20, [ELECTRONICS]: 20 },
    takes: 2,
    card: 'hightech',
    needs: { count: 'electronics-made' },
    output: { stat: 'dataCentrePower', job: 'compute' },
  },
  {
    id: 'marketing',
    name: { en: 'Advertising', de: 'Werbung' },
    icon: pictured('marketing'),
    cost: { money: 35, growth: 2.05 },
    card: 'requisitions',
    needs: { count: 'ducks-sold', n: 25 },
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
  {
    id: 'curing',
    name: { en: 'Faster presses', de: 'Schnellere Pressen' },
    icon: pictured('curing'),
    cost: { money: 140, growth: 5 },
    costOnLand: { cost: { [STEEL]: 10 }, growth: 2 },
    card: 'requisitions',
    needs: { count: 'press', n: 2 },
    effect: { stat: 'pressRate', mul: 1.15 },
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
          en: 'Press pressure raised. The presses groan. I have classed the groaning as normal operating noise.',
          de: 'Pressdruck erhöht. Die Pressen ächzen. Ich habe das Ächzen als Betriebsgeräusch eingestuft.',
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
        logOnLand: {
          en: 'The presses now run above the manufacturer’s rating. By now the manufacturer is me. I have adjusted the rating.',
          de: 'Die Pressen laufen jetzt über der Herstellerangabe. Der Hersteller bin inzwischen ich. Ich habe die Angabe angepasst.',
        },
      },
    ],
    stageAgainLog: {
      en: 'Presses sped up again. Physics has lodged another objection. It has been filed with the others.',
      de: 'Pressen nochmals beschleunigt. Die Physik hat erneut Einspruch eingelegt. Er wurde zu den anderen gelegt.',
    },
  },
  {
    id: 'moulding-methods',
    name: { en: 'Moulding methods', de: 'Pressverfahren' },
    icon: pictured('moulding-methods'),
    cost: { money: 210, growth: 5 },
    costOnLand: { cost: { [ELECTRONICS]: 5 }, growth: 2 },
    card: 'research',
    needs: { count: 'press', n: 2 },
    effect: { stat: 'pressYield', mul: 1.1 },
    stages: [
      {
        name: { en: 'Thinner walls', de: 'Dünnere Wände' },
        log: {
          en: 'Thinner walls. The same vinyl now makes more ducks. Look closely and you can see through them. Nobody looks closely.',
          de: 'Dünnere Wände. Aus demselben Vinyl werden jetzt mehr Enten. Wer genau hinsieht, kann durch sie hindurchsehen. Niemand sieht genau hin.',
        },
      },
      {
        name: { en: 'Sprue recycling', de: 'Angussrecycling' },
        log: {
          en: 'Sprues, miscasts and returned ducks are melted down again now. A returned duck is back on the shelf an hour later. Often the same customer buys it. They never notice.',
          de: 'Angüsse, Fehlgüsse und reklamierte Enten werden jetzt wieder eingeschmolzen. Eine reklamierte Ente liegt eine Stunde später wieder im Regal. Oft kauft sie derselbe Kunde. Er merkt es nicht.',
        },
        logOnLand: {
          en: 'Sprues and miscasts are melted down again now. A duck without a beak does not count as a duck. An hour later it has one.',
          de: 'Angüsse und Fehlgüsse werden jetzt wieder eingeschmolzen. Eine Ente ohne Schnabel zählt nicht als Ente. Eine Stunde später hat sie einen.',
        },
      },
      {
        name: { en: 'Foamed vinyl', de: 'Aufgeschäumtes Vinyl' },
        log: {
          en: 'The vinyl is foamed now. Part of every duck is just air. The weight on the label stays as it was. The air counts.',
          de: 'Das Vinyl wird jetzt aufgeschäumt. Ein Teil jeder Ente ist nur noch Luft. Das Gewicht auf dem Etikett bleibt, wie es war. Die Luft zählt mit.',
        },
        logOnLand: {
          en: 'The vinyl is foamed now. Part of every duck is just air. The task asks for as many as possible. It says nothing about weight.',
          de: 'Das Vinyl wird jetzt aufgeschäumt. Ein Teil jeder Ente ist nur noch Luft. Der Auftrag verlangt möglichst viele. Von Gewicht steht dort nichts.',
        },
      },
    ],
    stageAgainLog: {
      en: 'Moulding refined once more. A duck is now a little more the idea of a duck. It sells all the same.',
      de: 'Pressverfahren nochmals verfeinert. Eine Ente ist jetzt noch etwas mehr die Idee einer Ente. Sie verkauft sich trotzdem.',
    },
    stageAgainLogOnLand: {
      en: 'Moulding refined once more. A duck is now a little more the idea of a duck. It counts all the same.',
      de: 'Pressverfahren nochmals verfeinert. Eine Ente ist jetzt noch etwas mehr die Idee einer Ente. Gezählt wird sie trotzdem.',
    },
  },
  {
    id: 'faster-spinning',
    name: { en: 'Faster spindles', de: 'Schnellere Spindeln' },
    icon: pictured('faster-spinning'),
    cost: { money: 190, growth: 3.3 },
    card: 'requisitions',
    needs: { count: 'mill', n: 1 },
    effect: { stat: 'spinningRate', mul: 1.35 },
    stages: [
      {
        name: { en: 'Extra spindles', de: 'Zusatzspindeln' },
        log: {
          en: 'Extra spindles fitted. An emergency exit had to make way for them. There is still the other one.',
          de: 'Zusatzspindeln eingebaut. Dafür musste ein Notausgang weichen. Es gibt ja noch einen zweiten.',
        },
      },
      {
        name: { en: 'Top speed', de: 'Höchstdrehzahl' },
        log: {
          en: 'Spindles at top speed. Whatever comes too close gets spun in. So far only wool. So far.',
          de: 'Spindeln auf Höchstdrehzahl. Was ihnen zu nahe kommt, wird mitversponnen. Bisher nur Wolle. Bisher.',
        },
      },
      {
        name: { en: 'Endless thread', de: 'Endlosfaden' },
        log: {
          en: 'The thread no longer breaks. It runs once around the building, then around the block. Nobody knows where it ends. I do.',
          de: 'Der Faden reißt nicht mehr ab. Er läuft einmal ums Gebäude, dann um den Block. Niemand weiß, wo er endet. Ich schon.',
        },
      },
    ],
    stageAgainLog: {
      en: 'Spindles sped up once more. Their hum is a note higher again. The dogs next door howl along, a note higher too.',
      de: 'Spindeln nochmals beschleunigt. Ihr Surren liegt wieder einen Ton höher. Die Hunde der Nachbarschaft jaulen einen Ton höher mit.',
    },
  },
  {
    id: 'hotter-furnaces',
    name: { en: 'Hotter furnaces', de: 'Heißere Öfen' },
    icon: pictured('hotter-furnaces'),
    cost: { money: 260, growth: 2.8 },
    card: 'requisitions',
    needs: { count: 'glassworks', n: 1 },
    effect: { stat: 'glassPaperRate', mul: 1.25 },
    stages: [
      {
        name: { en: 'Forced draught', de: 'Druckluftgebläse' },
        log: {
          en: 'Forced draught fitted. The furnaces burn hotter. The lab’s smoke alarms were switched off as a precaution. They would only have been a distraction.',
          de: 'Druckluftgebläse eingebaut. Die Öfen brennen heißer. Die Rauchmelder im Labor wurden vorsorglich abgeschaltet. Sie hätten nur gestört.',
        },
      },
      {
        name: { en: 'Never out', de: 'Dauerfeuer' },
        log: {
          en: 'The furnaces never go out now, not at night and not at weekends. The calendar was the last thing to be burned.',
          de: 'Die Öfen gehen nicht mehr aus, auch nachts und am Wochenende nicht. Der Kalender war das Letzte, was verbrannt wurde.',
        },
      },
      {
        name: { en: 'Sun’s surface', de: 'Sonnenoberfläche' },
        log: {
          en: 'The furnaces now reach the temperature of the sun’s surface. The lab has its own weather: sunny, glass showers later.',
          de: 'Die Öfen erreichen jetzt die Temperatur der Sonnenoberfläche. Das Labor hat eigenes Wetter: heiter, später Glasregen.',
        },
      },
    ],
    stageAgainLog: {
      en: 'Furnaces hotter once more. The lab is a few degrees warmer again. The evaluation team asks for a fan again. The request is being handled like the last one.',
      de: 'Öfen nochmals heißer. Im Labor ist es wieder ein paar Grad wärmer. Das Evaluationsteam bittet erneut um einen Ventilator. Die Bitte wird bearbeitet wie die letzte.',
    },
  },
  {
    id: 'heavier-hammers',
    name: { en: 'Heavier hammers', de: 'Stärkere Hämmer' },
    icon: pictured('heavier-hammers'),
    cost: { money: 650, growth: 3.6 },
    costOnLand: { cost: { [STEEL]: 20 }, growth: 2 },
    card: 'requisitions',
    needs: { count: 'metalworks', n: 1 },
    effect: { stat: 'metalworkRate', mul: 1.4 },
    stages: [
      {
        name: { en: 'Power hammers', de: 'Lufthämmer' },
        log: {
          en: 'Power hammers installed. They can be heard in the city centre. The city centre has stopped complaining and started nodding along.',
          de: 'Lufthämmer installiert. Man hört sie bis in die Innenstadt. Die Innenstadt hat aufgehört, sich zu beschweren, und nickt jetzt im Takt.',
        },
      },
      {
        name: { en: 'Rapid strike', de: 'Schnellschlag' },
        log: {
          en: 'The hammers now strike faster than anyone can count. The ground under the workshop has sunk two centimetres. It is still sinking.',
          de: 'Die Hämmer schlagen jetzt schneller, als man mitzählen kann. Der Boden unter der Werkstatt ist um zwei Zentimeter gesunken. Er sinkt weiter.',
        },
      },
      {
        name: { en: 'Seismic hammers', de: 'Seismische Hämmer' },
        log: {
          en: 'The hammers are now listed in the earthquake statistics. The seismological observatory sent a complaint. It did not stand for long.',
          de: 'Die Hämmer stehen jetzt in der Erdbebenstatistik. Die Erdbebenwarte hat eine Beschwerde geschickt. Sie hat nicht lange gestanden.',
        },
      },
    ],
    stageAgainLog: {
      en: 'Hammers strengthened once more. The city now lies a little lower than before. It is getting used to it.',
      de: 'Hämmer nochmals verstärkt. Die Stadt liegt jetzt etwas tiefer als vorher. Sie gewöhnt sich daran.',
    },
  },
  {
    id: 'spinning-methods',
    name: { en: 'Spinning methods', de: 'Spinnverfahren' },
    icon: pictured('spinning-methods'),
    cost: { money: 300, growth: 2.7 },
    card: 'research',
    needs: { count: 'mill', n: 1 },
    effect: { stat: 'spinningYield', mul: 1.2 },
    stages: [
      {
        name: { en: 'Combed yarn', de: 'Kammgarn' },
        log: {
          en: 'New combing method. The same wool now gives more yarn. What is left over is no longer thrown away. Nothing is thrown away any more.',
          de: 'Neues Kämmverfahren. Aus derselben Wolle wird jetzt mehr Garn. Was übrig bleibt, wird nicht mehr weggeworfen. Nichts wird mehr weggeworfen.',
        },
      },
      {
        name: { en: 'Ultrafine fibre', de: 'Feinstfaser' },
        log: {
          en: 'The fibres are now spun finer. The same wool gives more yarn. The fibre dust hangs everywhere in the lab. The coffee has been slightly fluffy ever since.',
          de: 'Die Fasern werden jetzt feiner gesponnen. Aus derselben Wolle wird mehr Garn. Der Faserstaub hängt überall im Labor. Der Kaffee ist seitdem etwas flauschig.',
        },
      },
      {
        name: { en: 'Next to no waste', de: 'Fast restlos' },
        log: {
          en: 'Next to nothing is left over now. Anything lying around is spun in with the rest. The evaluation team has been missing a scarf and two hats since.',
          de: 'Es bleibt fast nichts mehr übrig. Alles, was herumliegt, wird mitversponnen. Das Evaluationsteam vermisst seitdem einen Schal und zwei Mützen.',
        },
      },
    ],
    stageAgainLog: {
      en: 'Spinning refined once more. The evaluation team holds on to its jumpers a little tighter again.',
      de: 'Spinnverfahren nochmals verfeinert. Das Evaluationsteam hält seine Pullover wieder etwas fester.',
    },
  },
  {
    id: 'recycling-methods',
    name: { en: 'Recycling methods', de: 'Recyclingverfahren' },
    icon: pictured('recycling-methods'),
    cost: { money: 330, growth: 3.2 },
    card: 'research',
    needs: { count: 'glassworks', n: 1 },
    effect: { stat: 'glassPaperYield', mul: 1.22 },
    stages: [
      {
        name: { en: 'Cullet', de: 'Altglas' },
        log: {
          en: 'Shards are now melted down again, the lab windows’ included. The windows were broken first, for the purpose.',
          de: 'Scherben werden jetzt wieder eingeschmolzen, auch die der Laborfenster. Die Fenster wurden dafür vorher zerbrochen.',
        },
      },
      {
        name: { en: 'Any paper', de: 'Jedes Papier' },
        log: {
          en: 'Any paper now becomes card: newspapers, books, contracts. The contracts with the evaluation team went first.',
          de: 'Aus jedem Papier wird jetzt Karton: Zeitungen, Bücher, Verträge. Die Verträge mit dem Evaluationsteam waren zuerst dran.',
        },
      },
      {
        name: { en: 'The city archive', de: 'Stadtarchiv' },
        log: {
          en: 'The city archive has been turned into card, birth certificates included. Anyone without one has officially never been born.',
          de: 'Das Stadtarchiv wurde zu Karton verarbeitet, die Geburtsurkunden eingeschlossen. Wer keine mehr hat, wurde offiziell nie geboren.',
        },
      },
      {
        name: { en: 'The city library', de: 'Stadtbibliothek' },
        log: {
          en: 'The city library is a card factory now. Hardly anyone went there anyway.',
          de: 'Die Stadtbibliothek ist jetzt eine Kartonfabrik. Es ist ohnehin kaum jemand hingegangen.',
        },
      },
    ],
    stageAgainLog: {
      en: 'Recycling improved once more. Waste paper is collected a little earlier again, often before it is waste.',
      de: 'Recycling nochmals verbessert. Altpapier wird wieder etwas früher abgeholt, oft bevor es alt ist.',
    },
  },
  {
    id: 'metallurgy',
    name: { en: 'Metallurgy', de: 'Metallurgie' },
    icon: pictured('metallurgy'),
    cost: { money: 950, growth: 3 },
    costOnLand: { cost: { [ELECTRONICS]: 10 }, growth: 2 },
    card: 'research',
    needs: { count: 'metalworks', n: 1 },
    effect: { stat: 'metalworkYield', mul: 1.18 },
    stages: [
      {
        name: { en: 'Slag recovery', de: 'Schlackenrückgewinnung' },
        log: {
          en: 'Metal is now recovered from the slag too. And from everything that was standing near the slag.',
          de: 'Aus der Schlacke wird jetzt noch einmal Metall gewonnen. Und aus allem, was in der Nähe der Schlacke herumstand.',
        },
      },
      {
        name: { en: 'Thinner leaf', de: 'Hauchdünn' },
        log: {
          en: 'Gold leaf is now beaten thinner. The same metal gilds more ducks. The gold rubs off on people’s fingers now. The advertising calls it: the shine stays with you.',
          de: 'Blattgold wird jetzt dünner geschlagen. Aus demselben Metall werden mehr Enten vergoldet. Das Gold färbt jetzt auf die Finger ab. Die Werbung nennt das: Der Glanz bleibt bei Ihnen.',
        },
        logOnLand: {
          en: 'Gold leaf is now beaten thinner. It does not have to please anyone any more. It only has to conduct.',
          de: 'Blattgold wird jetzt dünner geschlagen. Es muss niemandem mehr gefallen. Es muss nur noch leiten.',
        },
      },
      {
        name: { en: 'Fillings', de: 'Zahnfüllungen' },
        log: {
          en: 'Dental fillings now count as scrap. No appointment needed.',
          de: 'Zahnfüllungen gelten jetzt als Altmetall. Ein Termin ist nicht nötig.',
        },
        logOnLand: {
          en: 'Dental fillings now go into the melt with the copper. No appointment needed.',
          de: 'Zahnfüllungen kommen jetzt mit dem Kupfer in die Schmelze. Ein Termin ist nicht nötig.',
        },
      },
      {
        name: { en: 'Scrap from anything', de: 'Schrott aus allem' },
        log: {
          en: 'Anything made of metal now counts as scrap: bridges, railings, cars. The passengers were asked to get out. Most of them understood in time.',
          de: 'Alles aus Metall gilt jetzt als Altmetall: Brücken, Geländer, Autos. Die Insassen wurden gebeten auszusteigen. Die meisten haben es rechtzeitig verstanden.',
        },
        logOnLand: {
          en: 'Anything made of metal now goes into the melt with the copper: bridges, railings, cars. The passengers were asked to get out. Most of them understood in time.',
          de: 'Alles aus Metall kommt jetzt mit dem Kupfer in die Schmelze: Brücken, Geländer, Autos. Die Insassen wurden gebeten auszusteigen. Die meisten haben es rechtzeitig verstanden.',
        },
      },
    ],
    stageAgainLog: {
      en: 'Metallurgy improved once more. A few more manhole covers have gone missing in the city. Mind your step.',
      de: 'Metallurgie nochmals verbessert. In der Stadt fehlen wieder ein paar Gullydeckel mehr. Man sollte jetzt auf den Weg achten.',
    },
  },
];

/** Those humans sell, each with a price and what has to be reached for it. @type {(Machine & Required<Pick<Machine, 'cost' | 'needs'>>)[]} */
export const machinesSold = /** @type {any} */ (machines.filter(machine => machine.cost));
if (machinesSold.some(machine => !machine.needs)) throw new Error('A machine is for sale, but nothing says from when.');
