// Everything a duck can be styled with. Each option carries its own look (`art`, or `body` and
// `shade` for colours) so the renderer only composes layers and never knows an option by name.
//
// premium    — added to the duck's sale price
// unlockCost — price of the pattern; zero means available from the start
// material   — what one is made of, in units of craft supplies: what the workshop uses to make
//              it, and what its ready-made price is reckoned from. Colours are moulded into the
//              vinyl and take none.
//
// Art is drawn in the duck's own coordinates (see ui/duck-art.js): the head is a circle centred
// at (80, 38), its top at y = 15, the eye at (88, 31), the neck front around (88, 60).

/**
 * @typedef {object} StyleOption
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {number} premium
 * @property {number} unlockCost
 * @property {number} material
 * @property {string} [body]   colour options: main fill
 * @property {string} [shade]  colour options: wing and shadow fill
 * @property {string} [art]    hats and accessories: SVG fragment
 */

/**
 * @typedef {object} StyleKind
 * @property {string} id         key of this kind in a duck's style
 * @property {import('../lang.js').Localized} label
 * @property {boolean} optional  whether a duck may have none of this kind
 * @property {import('../lang.js').Localized | null} noneLabel  name of "none", for optional kinds
 * @property {string} iconView   SVG viewBox that frames this kind on a picker button
 * @property {StyleOption[]} options  the first option of a non-optional kind is the plain default
 */

/** @type {StyleOption[]} */
const colours = [
  { id: 'yellow', name: { en: 'Classic yellow', de: 'Klassisch gelb' }, premium: 0, unlockCost: 0, material: 0, body: '#FFD23F', shade: '#F2B705' },
  { id: 'red', name: { en: 'Cherry red', de: 'Kirschrot' }, premium: 0.3, unlockCost: 0, material: 0, body: '#FF6B6B', shade: '#E04848' },
  { id: 'blue', name: { en: 'Sky blue', de: 'Himmelblau' }, premium: 0.3, unlockCost: 0, material: 0, body: '#5DB8FF', shade: '#2F93E6' },
  { id: 'mint', name: { en: 'Mint', de: 'Mintgrün' }, premium: 0.4, unlockCost: 12, material: 0, body: '#62D9A6', shade: '#2FB67F' },
  { id: 'pink', name: { en: 'Bubblegum', de: 'Kaugummirosa' }, premium: 0.5, unlockCost: 25, material: 0, body: '#FF94C8', shade: '#EC69A8' },
  { id: 'lavender', name: { en: 'Lavender', de: 'Lavendel' }, premium: 0.6, unlockCost: 50, material: 0, body: '#B9A0FF', shade: '#9275F2' },
  { id: 'midnight', name: { en: 'Midnight', de: 'Mitternachtsblau' }, premium: 0.9, unlockCost: 120, material: 0, body: '#41466A', shade: '#2B2F4D' },
  { id: 'gold', name: { en: 'Solid gold', de: 'Massives Gold' }, premium: 1.8, unlockCost: 400, material: 0, body: '#E6B23C', shade: '#B5821F' },
];

/** @type {StyleOption[]} */
const hats = [
  {
    id: 'party', name: { en: 'Party hat', de: 'Partyhut' }, premium: 0.5, unlockCost: 0, material: 2,
    art: `<path d="M67 21 L82 -14 L95 19 Z" fill="#7B5CFF"/>
      <circle cx="78" cy="9" r="2.3" fill="#FFD23F"/><circle cx="87" cy="12" r="2.3" fill="#FF5C8A"/>
      <circle cx="83" cy="-1" r="2" fill="#62D9A6"/><circle cx="74" cy="17" r="2" fill="#5DB8FF"/>
      <path d="M66.5 21 Q81 25 95.5 19" stroke="#5A3FE0" stroke-width="3" fill="none" stroke-linecap="round"/>
      <circle cx="82" cy="-15" r="4.6" fill="#FF5C8A"/>`,
  },
  {
    id: 'beanie', name: { en: 'Beanie', de: 'Strickmütze' }, premium: 0.6, unlockCost: 15, material: 2,
    art: `<path d="M58 21 C58 -4 102 -4 102 21 Z" fill="#2E86DE"/>
      <path d="M68 4 V20 M76 1 V20 M84 1 V20 M92 4 V20" stroke="#2470BE" stroke-width="1.6" opacity=".7"/>
      <rect x="55" y="17" width="50" height="8.5" rx="4.25" fill="#1F6FBF"/>
      <circle cx="80" cy="-3" r="6.5" fill="#F3F4F6" stroke="#C3C8D2" stroke-width="1.3"/>`,
  },
  {
    id: 'chef', name: { en: 'Chef’s toque', de: 'Kochmütze' }, premium: 0.8, unlockCost: 40, material: 3,
    art: `<g fill="#CDCFD8"><circle cx="69" cy="2.5" r="10.3"/><circle cx="80" cy="-3.5" r="11.8"/><circle cx="91" cy="2.5" r="10.3"/>
      <rect x="65.7" y="4.7" width="28.6" height="17.6" rx="3"/></g>
      <rect x="67" y="6" width="26" height="15" rx="2" fill="#F1F1F4"/>
      <g fill="#FFFFFF"><circle cx="69" cy="2.5" r="9"/><circle cx="80" cy="-3.5" r="10.5"/><circle cx="91" cy="2.5" r="9"/></g>
      <path d="M67.5 15 H92.5" stroke="#DCDCE2" stroke-width="1.5"/>`,
  },
  {
    id: 'tophat', name: { en: 'Top hat', de: 'Zylinder' }, premium: 1.1, unlockCost: 80, material: 4,
    art: `<g transform="rotate(-8 80 18)">
      <rect x="67" y="-14" width="26" height="31" rx="2.5" fill="#25262B"/>
      <rect x="67" y="8" width="26" height="5.5" fill="#D7263D"/>
      <ellipse cx="80" cy="17.5" rx="21" ry="4.5" fill="#25262B"/>
      <rect x="70" y="-11" width="3.5" height="17" rx="1.75" fill="#FFFFFF" opacity=".14"/></g>`,
  },
  {
    id: 'mortarboard', name: { en: 'Mortarboard', de: 'Doktorhut' }, premium: 1.4, unlockCost: 160, material: 5,
    art: `<path d="M66 19 C66 10 94 10 94 19 V21 H66 Z" fill="#25262B"/>
      <path d="M80 2 L106 9 L80 16 L54 9 Z" fill="#383A42"/>
      <path d="M80 9 L100 12 V24" stroke="#F5B800" stroke-width="1.6" fill="none"/>
      <circle cx="80" cy="9" r="1.9" fill="#F5B800"/>
      <rect x="98.5" y="23" width="3" height="7" rx="1" fill="#F5B800"/>`,
  },
  {
    id: 'crown', name: { en: 'Crown', de: 'Krone' }, premium: 2.5, unlockCost: 500, material: 8,
    art: `<path d="M65 21 L63 3 L72 11 L80 -4 L88 11 L97 3 L95 21 Z" fill="#F5B800"/>
      <rect x="64" y="16" width="32" height="5.5" rx="1.5" fill="#DE9E00"/>
      <circle cx="80" cy="11.5" r="2.7" fill="#D7263D"/>
      <circle cx="71.5" cy="14" r="1.8" fill="#2E86DE"/><circle cx="88.5" cy="14" r="1.8" fill="#2FB67F"/>
      <circle cx="63" cy="3" r="2" fill="#F5B800"/><circle cx="80" cy="-4" r="2.3" fill="#F5B800"/><circle cx="97" cy="3" r="2" fill="#F5B800"/>`,
  },
];

/** @type {StyleOption[]} */
const accessories = [
  {
    id: 'bowtie', name: { en: 'Bow tie', de: 'Fliege' }, premium: 0.4, unlockCost: 0, material: 1,
    art: `<path d="M88 61 L78.5 54.5 L79.5 67.5 Z" fill="#D7263D"/>
      <path d="M88 61 L97.5 54.5 L96.5 67.5 Z" fill="#D7263D"/>
      <circle cx="88" cy="61" r="3.4" fill="#A81C2F"/>`,
  },
  {
    id: 'scarf', name: { en: 'Scarf', de: 'Schal' }, premium: 0.5, unlockCost: 20, material: 2,
    art: `<path d="M64 52 C74 61 92 61 101 53 L102 62 C92 70 74 70 63 61 Z" fill="#14A8A3"/>
      <path d="M71 62 L65 85 L74 86 L78 64 Z" fill="#0E8A86"/>
      <path d="M66.5 80.5 L73.5 81.5 M67.5 76 L74.5 77" stroke="#FFFFFF" stroke-width="1.6" opacity=".6"/>
      <path d="M80 60.5 V67.5 M90 59.5 V66.5" stroke="#FFFFFF" stroke-width="1.8" opacity=".5"/>`,
  },
  {
    id: 'sunglasses', name: { en: 'Sunglasses', de: 'Sonnenbrille' }, premium: 0.9, unlockCost: 60, material: 3,
    art: `<path d="M66 28 L83 29" stroke="#1C1C1F" stroke-width="2.2" stroke-linecap="round"/>
      <rect x="81" y="25.5" width="17" height="11" rx="4.5" fill="#1C1C1F"/>
      <path d="M85 28.5 H89.5" stroke="#FFFFFF" stroke-width="1.4" opacity=".55" stroke-linecap="round"/>`,
  },
  {
    id: 'monocle', name: { en: 'Monocle', de: 'Monokel' }, premium: 1.2, unlockCost: 140, material: 4,
    art: `<circle cx="88" cy="31" r="7.5" fill="#FFFFFF" fill-opacity=".18" stroke="#C9A227" stroke-width="2"/>
      <path d="M84 38 C80 48 78 56 70 64" stroke="#C9A227" stroke-width="1.2" fill="none"/>`,
  },
  {
    id: 'goldchain', name: { en: 'Gold chain', de: 'Goldkette' }, premium: 2, unlockCost: 350, material: 7,
    art: `<path d="M66 55 C74 66 92 66 100 56" stroke="#E8B923" stroke-width="2.6" fill="none" stroke-dasharray="3 1.4"/>
      <circle cx="83" cy="67" r="5.2" fill="#F5C518" stroke="#C99A0E" stroke-width="1.2"/>
      <circle cx="83" cy="67" r="2" fill="#C99A0E"/>`,
  },
];

/** @type {StyleKind[]} */
export const styleKinds = [
  { id: 'colour', label: { en: 'Colour', de: 'Farbe' }, optional: false, noneLabel: null, iconView: '4 -20 122 134', options: colours },
  { id: 'hat', label: { en: 'Hat', de: 'Hut' }, optional: true, noneLabel: { en: 'No hat', de: 'Kein Hut' }, iconView: '48 -22 66 66', options: hats },
  { id: 'accessory', label: { en: 'Accessory', de: 'Accessoire' }, optional: true, noneLabel: { en: 'Nothing', de: 'Nichts' }, iconView: '52 14 70 70', options: accessories },
];
