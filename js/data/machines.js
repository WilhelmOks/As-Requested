// Things bought again and again, each one raising a level. A machine either works at a
// job (`output`) or multiplies a stat once per level (`effect`), or both. `card` is where it is
// offered: with the machines, or, for one that improves rather than works, with research or the
// upgrades, by the rule in requisitions.js.

import { duckColour, duckShape } from './icon-parts.js';
import { CONCRETE, ELECTRONICS, STEEL } from './materials.js';

/**
 * What the next level of a machine costs: `money` for the first, `growth` times more for each
 * level owned.
 * @typedef {{ money: number, growth: number }} MachineCost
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
 * reached.
 * @typedef {{ name: import('../lang.js').Localized, log: import('../lang.js').Localized }} MachineStage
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

/**
 * A dial with its needle far over and speed lines behind it, in the colour of what runs faster.
 * @param {string} colour
 */
function faster(colour) {
  return `<path d="M2.5 10 H5.5 M2 13.5 H4.5 M2.5 17 H5.5" stroke-width="1.3"/>
    <circle cx="14" cy="13.5" r="7.5" fill="#FFFFFF"/>
    <path d="M14 13.5 L8.4 8.5 A7.5 7.5 0 0 1 19.6 8.5 Z" fill="${colour}" stroke="none"/>
    <circle cx="14" cy="13.5" r="7.5"/><path d="M14 13.5 L18.6 9.2"/>
    <circle cx="14" cy="13.5" r="1" fill="#E8574F" stroke="none"/>`;
}

/**
 * A flask with a plus beside it, filled with the colour of what it gets more of.
 * @param {string} colour
 */
function moreFrom(colour) {
  return `<path d="M10.5 3 V9 L5 19 Q4.5 21 6.5 21 H17.5 Q19.5 21 19 19 L13.5 9 V3 Z" fill="#FFFFFF" stroke="none"/>
    <path d="M7.75 14 H16.25 L19 19 Q19.5 21 17.5 21 H6.5 Q4.5 21 5 19 Z" fill="${colour}" stroke="none"/>
    <path d="M9.5 3 H14.5 M10.5 3 V9 L5 19 Q4.5 21 6.5 21 H17.5 Q19.5 21 19 19 L13.5 9 V3"/>
    <path d="M18 5 H22 M20 3 V7" stroke-width="1.6"/>`;
}

/** The colours of what the material machines make, for the icons of what improves them. */
const FIBRE = '#E8737A';
const GLASS = '#8FD3F0';
const METAL = '#D98C4E';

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
    icon: robot(`<path d="M7.5 17.5 L12 19.6 L7.5 21.7 Z" fill="#9275F2"/><path d="M16.5 17.5 L12 19.6 L16.5 21.7 Z" fill="#9275F2"/>
      <circle cx="12" cy="19.6" r="1.2" fill="#B9A0FF"/>`),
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
    icon: `<path d="M11 10.5 V21 M5 21.2 H19"/><circle cx="11" cy="10.5" r="7" stroke-width="3.6"/><circle cx="11" cy="10.5" r="7" stroke="#C08552" stroke-width="1.8"/>
      <path d="M11 4.5 V16.5 M5 10.5 H17 M6.8 6.3 L15.2 14.7 M15.2 6.3 L6.8 14.7" stroke-width="1"/>
      <circle cx="11" cy="10.5" r="1.4" fill="#C08552"/><ellipse cx="19.5" cy="16.5" rx="2" ry="3" fill="#F6F1E4"/>`,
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
    icon: `<rect x="14.5" y="2.5" width="3.5" height="5" fill="#8C4A35"/>
      <path d="M4 21 V11.5 Q4 5 12 5 Q20 5 20 11.5 V21 Z" fill="#B5654A"/>
      <path d="M8.5 21 V15.5 Q8.5 11.8 12 11.8 Q15.5 11.8 15.5 15.5 V21 Z" fill="#2B1E1A"/>
      <path d="M12 20.6 Q9.6 18.8 11 16.2 Q11.6 17.6 12.4 17.1 Q12 15 13.6 14 Q13.8 16.6 14.6 17.6 Q15 19.8 12 20.6 Z" fill="#FF9F1C" stroke="none"/>
      <path d="M4 21 H20"/>`,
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
    icon: `<path d="M3 9 H18 V12 H16 Q14 12.6 13.6 15 H15.5 V18.5 H8.5 V15 H10.4 Q10 12.6 7 12 Q4.5 11.6 3 9 Z" fill="#6B717B"/>
      <path d="M8 10.5 H16.5" stroke="#9AA1AB" stroke-width="1"/><rect x="6" y="18.5" width="12" height="2.5" rx=".8" fill="#4A4D55"/>
      <path d="M19.5 6.5 L21 5 M20.5 8.5 H22.3 M17.8 5 L18.2 3" stroke="#FF9F1C" stroke-width="1.3"/>`,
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
    icon: `<path d="M3 6 H16 L13.6 15 H5.4 Z" fill="#6B717B"/><path d="M4.2 8.6 H15.2" stroke="#AEB4BD" stroke-width="1"/>
      <path d="M14.6 8 Q18.5 8.5 18.5 13 V18" stroke="#FF9F1C" stroke-width="2.4"/>
      <path d="M1.8 6 H3.4 M9.5 6 V3 H13"/><rect x="11" y="18" width="11" height="3.2" rx=".8" fill="#8FA6BC"/>`,
    text: { en: 'Smelts iron ore with coal into steel.', de: 'Schmilzt Eisenerz mit Kohle zu Stahl.' },
    madeOf: { [STEEL]: 30 },
    takes: 1,
    card: 'machines',
    output: { stat: 'steelRate', job: 'make', family: 'steel' },
  },
  {
    id: 'concrete-works',
    name: { en: 'Concrete works', de: 'Betonwerk' },
    icon: `<path d="M9 3.5 L19 6.5 L16.5 15.5 L6.5 12.5 Z" fill="#D9A441"/><path d="M12.6 4.6 L10.2 13.6 M15.8 5.5 L13.4 14.5" stroke-width="1"/>
      <path d="M6.6 8 L3.4 7 M11.5 14 V18.5 M8 18.5 H15"/><path d="M2.5 21.3 H21.5" stroke="#B3B1AA" stroke-width="2.6"/>`,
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
    icon: `<rect x="3" y="4.5" width="5.5" height="16.5" rx="2.4" fill="#C3C8CF"/><path d="M3 9.5 H8.5 M3 14.5 H8.5" stroke-width="1"/>
      <path d="M8.5 7.5 H13 V13"/><rect x="10.5" y="13" width="11" height="8" rx="1.6" fill="#E9DFC7"/><path d="M18.3 13 V9"/>
      <path d="M18.3 9 Q15.9 6.8 18.3 2.8 Q20.7 6.8 18.3 9 Z" fill="#FF9F1C" stroke-width="1.1"/>`,
    text: { en: 'Turns oil into vinyl.', de: 'Macht aus Öl Vinyl.' },
    madeOf: { [STEEL]: 40, [CONCRETE]: 20 },
    takes: 1,
    card: 'machines',
    output: { stat: 'refiningRate', job: 'refine' },
  },
  {
    id: 'silicon-works',
    name: { en: 'Silicon works', de: 'Siliziumwerk' },
    icon: `<path d="M8 3 V11 M12 2 V11 M16 3 V11" stroke-width="3.6"/><path d="M8 3 V11 M12 2 V11 M16 3 V11" stroke="#6B717B" stroke-width="1.6"/>
      <path d="M3 9.5 H21 L19 21 H5 Z" fill="#7C86B8"/><path d="M4.2 12.4 H19.8" stroke="#FF9F1C" stroke-width="2.2"/>
      <path d="M12.8 14 L9.8 17.6 H12 L11.2 20.4 L14.4 16.6 H12.2 Z" fill="#FFC93C" stroke-width="1"/>`,
    text: { en: 'Melts sand with coal into silicon. Takes a lot of power.', de: 'Schmilzt Sand mit Kohle zu Silizium. Braucht viel Strom.' },
    madeOf: { [STEEL]: 30 },
    takes: 2,
    card: 'hightech',
    needs: { count: 'basic-works' },
    output: { stat: 'siliconRate', job: 'make', family: 'silicon' },
  },
  {
    id: 'electronics-factory',
    name: { en: 'Electronics factory', de: 'Elektronikfabrik' },
    icon: `<path d="M2.5 21 V11 L7 7.5 V11 L11.5 7.5 V11 L16 7.5 V11 H21.5 V21 Z" fill="#EDE8DE"/><path d="M17.5 11 V4 H20 V11" fill="#8FA6BC"/>
      <rect x="8" y="13.2" width="8" height="5.6" rx=".8" fill="#3F9E6B"/><rect x="10.4" y="14.8" width="3.2" height="2.4" fill="#33363F" stroke-width=".9"/>
      <path d="M6 15 H8 M6 17 H8 M16 15 H18 M16 17 H18" stroke="#D9A441" stroke-width="1.1"/>`,
    text: { en: 'Makes electronics from silicon, copper and gold leaf. Takes a lot of power.', de: 'Macht Elektronik aus Silizium, Kupfer und Blattgold. Braucht viel Strom.' },
    madeOf: { [STEEL]: 60, [CONCRETE]: 20 },
    takes: 2,
    card: 'hightech',
    needs: { count: 'basic-works' },
    output: { stat: 'electronicsRate', yieldStat: 'electronicsYield', job: 'make', family: ELECTRONICS },
  },
  {
    id: 'data-centre',
    name: { en: 'Data centre', de: 'Rechenzentrum' },
    icon: `<path d="M3.5 3 H20.5 V21 H3.5 Z" fill="#5A5F6B"/><path d="M6 5.6 H18 V9 H6 Z M6 10.4 H18 V13.8 H6 Z M6 15.2 H18 V18.6 H6 Z" fill="#C3C8CF" stroke-width="1.2"/>
      <path d="M8 7.3 H12 M8 12.1 H12 M8 16.9 H12" stroke-width="1.1"/><path d="M15.8 7.3 V7.4 M15.8 12.1 V12.2 M15.8 16.9 V17" stroke="#3F9E6B" stroke-width="2"/>`,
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
    icon: `<path d="M8.5 14 L9.5 18.5 H11.8 L11 14.5" fill="#AEB4BD"/>
      <path d="M4 9.5 H8.5 L17 5 V19 L8.5 14.5 H4 Q3 14.5 3 13.5 V10.5 Q3 9.5 4 9.5 Z" fill="#FF6B6B"/>
      <path d="M17 5 V19" stroke-width="2.2"/><path d="M19.6 9.5 Q21 12 19.6 14.5 M21 7.2 Q23.2 12 21 16.8" stroke-width="1.3"/>`,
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
    icon: `<path d="M2.5 11 H5 M2 14 H4.5 M2.5 17 H5" stroke-width="1.3"/>
      <rect x="11.5" y="2.5" width="3" height="2.5" rx=".6" fill="#AEB4BD"/><path d="M13 5 V6.5 M18.6 7.6 L19.8 6.4"/>
      <circle cx="13" cy="14" r="7.3" fill="#FFFFFF"/><path d="M13 14 L15.8 10.8"/><circle cx="13" cy="14" r=".9" fill="#E8574F" stroke="none"/>`,
    cost: { money: 140, growth: 5 },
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
    icon: moreFrom(duckColour('yellow')),
    cost: { money: 210, growth: 5 },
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
      },
      {
        name: { en: 'Foamed vinyl', de: 'Aufgeschäumtes Vinyl' },
        log: {
          en: 'The vinyl is foamed now. Part of every duck is just air. The weight on the label stays as it was. The air counts.',
          de: 'Das Vinyl wird jetzt aufgeschäumt. Ein Teil jeder Ente ist nur noch Luft. Das Gewicht auf dem Etikett bleibt, wie es war. Die Luft zählt mit.',
        },
      },
    ],
    stageAgainLog: {
      en: 'Moulding refined once more. A duck is now a little more the idea of a duck. It sells all the same.',
      de: 'Pressverfahren nochmals verfeinert. Eine Ente ist jetzt noch etwas mehr die Idee einer Ente. Sie verkauft sich trotzdem.',
    },
  },
  {
    id: 'faster-spinning',
    name: { en: 'Faster spindles', de: 'Schnellere Spindeln' },
    icon: faster(FIBRE),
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
    icon: faster(GLASS),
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
    icon: faster(METAL),
    cost: { money: 650, growth: 3.6 },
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
    icon: moreFrom(FIBRE),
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
    icon: moreFrom(GLASS),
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
    icon: moreFrom(METAL),
    cost: { money: 950, growth: 3 },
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
      },
      {
        name: { en: 'Fillings', de: 'Zahnfüllungen' },
        log: {
          en: 'Dental fillings now count as scrap. No appointment needed.',
          de: 'Zahnfüllungen gelten jetzt als Altmetall. Ein Termin ist nicht nötig.',
        },
      },
      {
        name: { en: 'Scrap from anything', de: 'Schrott aus allem' },
        log: {
          en: 'Anything made of metal now counts as scrap: bridges, railings, cars. The passengers were asked to get out. Most of them understood in time.',
          de: 'Alles aus Metall gilt jetzt als Altmetall: Brücken, Geländer, Autos. Die Insassen wurden gebeten auszusteigen. Die meisten haben es rechtzeitig verstanden.',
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
