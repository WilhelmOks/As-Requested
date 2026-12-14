// Things bought again and again, each one raising a level. A machine either works at a
// job (`output`) or multiplies a stat once per level (`effect`), or both. `card` is where it is
// offered: with the machines, or with research.

/**
 * What the next level of a machine costs: `money` for the first, `growth` times more for each
 * level owned.
 * @typedef {{ money: number, growth: number }} MachineCost
 */

/**
 * A machine's job: each level does it as many times per second as `stat` holds. One that moulds
 * makes a plain duck from vinyl; one that dresses puts what the storeroom holds on a plain duck
 * from the shop; one that makes turns raw supplies into a material of its `family`; one that
 * crafts turns materials into found paints, hats and accessories for the storeroom.
 * @typedef {{ stat: string, job: 'mould' | 'craft' | 'dress' } | { stat: string, job: 'make', family: string }} MachineOutput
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
 * @typedef {object} Machine
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {import('../lang.js').Localized} text
 * @property {MachineCost} cost
 * @property {'machines' | 'research'} card
 * @property {(state: import('../game/state.js').GameState) => boolean} reveal  must only ever turn true, never back
 * @property {MachineOutput} [output]  a machine at a job can be switched off, and sold
 * @property {MachineMode[]} [modes]  the ways a machine at a job can work, where it has more than
 *   simply running; until one is chosen, it works in the first available
 * @property {{ stat: string, mul: number }} [effect]
 */

/** @type {Machine[]} */
export const machines = [
  {
    id: 'press',
    name: { en: 'Moulding press', de: 'Formpresse' },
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
    text: {
      en: 'Takes plain ducks from the shop and dresses them in whatever the storeroom holds.',
      de: 'Nimmt einfache Enten aus dem Laden und kleidet sie in das, was das Lager hergibt.',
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
    text: {
      en: 'Crafts found paints, hats and accessories from materials, for the storeroom.',
      de: 'Bastelt aus Materialien gefundene Anstriche, Hüte und Accessoires fürs Lager.',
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
    text: { en: 'Mixes paint from raw supplies.', de: 'Mischt Farben aus Rohstoffen.' },
    cost: { money: 40, growth: 1.2 },
    card: 'machines',
    reveal: s => s.requisitions.includes('workshop'),
    output: { stat: 'makingRate', job: 'make', family: 'paint' },
  },
  {
    id: 'mill',
    name: { en: 'Spinning mill', de: 'Spinnerei' },
    text: { en: 'Spins, weaves and felts raw wool.', de: 'Spinnt, webt und filzt Rohwolle.' },
    cost: { money: 60, growth: 1.2 },
    card: 'machines',
    reveal: s => s.requisitions.includes('workshop'),
    output: { stat: 'makingRate', job: 'make', family: 'fibre' },
  },
  {
    id: 'glassworks',
    name: { en: 'Glass and paper works', de: 'Glas- und Papierwerk' },
    text: { en: 'Melts glass and presses card.', de: 'Schmilzt Glas und presst Karton.' },
    cost: { money: 40, growth: 1.2 },
    card: 'machines',
    reveal: s => s.requisitions.includes('workshop'),
    output: { stat: 'makingRate', job: 'make', family: 'glass-paper' },
  },
  {
    id: 'metalworks',
    name: { en: 'Metal workshop', de: 'Metallwerkstatt' },
    text: { en: 'Draws wire and beats gold leaf.', de: 'Zieht Draht und schlägt Blattgold.' },
    cost: { money: 300, growth: 1.2 },
    card: 'machines',
    reveal: s => s.requisitions.includes('workshop'),
    output: { stat: 'makingRate', job: 'make', family: 'metal' },
  },
  {
    id: 'marketing',
    name: { en: 'Advertising', de: 'Werbung' },
    text: {
      en: 'A campaign in the trade press. Each one compounds on the last.',
      de: 'Eine Kampagne in der Fachpresse. Jede baut auf der letzten auf.',
    },
    cost: { money: 35, growth: 2 },
    card: 'research',
    reveal: s => s.ducksSold >= 25,
    effect: { stat: 'demand', mul: 1.4 },
  },
];
