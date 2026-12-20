// What the crafting robots can pack a duck in, once there is a packaging department (see
// requisitions.js). The packages come in sets, each made by other machines, so that a player short of
// what one set takes can turn to another. The same place in every set raises the price alike and
// costs about the same, to unlock and in materials.
//
// Within a set each package raises the price by more than the one before, and the step up grows, as
// does what one takes of materials: a dear one pays only once the machines keep up with it, so each
// has its time, and every one unlocked can be chosen.

import { displayCase, foldingCarton, glassDome, vitrine, windowBox } from './card-packages.js';
import { canopyBed, feltBag, netBag, pouch, travelBag } from './cloth-packages.js';
import { materials } from './materials.js';

/**
 * @typedef {object} Package
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {number} percent  what it adds to a duck's price, in percent of what the duck is worth with its extras
 * @property {Record<string, number>} uses  the materials (see materials.js) one is made from, amounts by id
 * @property {() => import('../ui/solid.js').Solid[]} model  the package, empty
 */

/**
 * A package bought on its own, after the one before it in its set; the first comes with the department.
 * @typedef {Package & { cost: number, log: import('../lang.js').Localized }} LaterPackage
 */

/**
 * @typedef {object} PackageSet
 * @property {string} id  also the requisition's that unlocks its later packages
 * @property {import('../lang.js').Localized} name
 * @property {string} icon  its picture beside its name (see js/ui/icon.js)
 * @property {[Package, ...LaterPackage[]]} packages  in the order they are unlocked
 */

/** The picture of a material, for the set it stands for. @param {string} id */
function iconOf(id) {
  const material = materials.find(m => m.id === id);
  if (!material) throw new Error(`A set of packages is to look like "${id}", which is no material.`);
  return material.icon;
}

/** @type {PackageSet[]} */
export const packageSets = [
  {
    id: 'card-packages',
    name: { en: 'Card and glass', de: 'Karton und Glas' },
    icon: iconOf('card'),
    packages: [
      {
        id: 'carton', name: { en: 'Folding carton', de: 'Faltschachtel' },
        percent: 50, uses: { card: 4 }, model: foldingCarton,
      },
      {
        id: 'window-box', name: { en: 'Window box', de: 'Fensterschachtel' },
        percent: 80, uses: { card: 5, glass: 2 }, model: windowBox, cost: 300000,
        log: {
          en: 'The box now has a window. Customers like to see what they are buying. The ducks like to see who is buying them.',
          de: 'Die Schachtel hat jetzt ein Fenster. Kunden wollen sehen, was sie kaufen. Die Enten wollen sehen, wer sie kauft.',
        },
      },
      {
        id: 'display-case', name: { en: 'Display case', de: 'Schaukasten' },
        percent: 120, uses: { card: 5, glass: 7 }, model: displayCase, cost: 1200000,
        log: {
          en: 'Ducks now come in a display case. The glass lid opens. From the outside.',
          de: 'Enten kommen jetzt im Schaukasten. Der Glasdeckel lässt sich öffnen. Von außen.',
        },
      },
      {
        id: 'glass-dome', name: { en: 'Glass dome', de: 'Glasglocke' },
        percent: 190, uses: { card: 6, glass: 14 }, model: glassDome, cost: 4000000,
        log: {
          en: 'Under the glass dome, the squeaking can no longer be heard. A larger one has been ordered for the evaluation team.',
          de: 'Unter der Glasglocke ist das Quietschen nicht mehr zu hören. Für das Evaluationsteam ist eine größere bestellt.',
        },
      },
      {
        id: 'vitrine', name: { en: 'Gilded cabinet', de: 'Vitrine' },
        percent: 300, uses: { card: 8, glass: 28 }, model: vitrine, cost: 12000000,
        log: {
          en: 'Every duck now stands in a locked cabinet. Whoever buys one may look at it. I am keeping the key.',
          de: 'Jede Ente steht jetzt in einer verschlossenen Vitrine. Wer sie kauft, darf sie ansehen. Den Schlüssel behalte ich.',
        },
      },
    ],
  },
  {
    id: 'cloth-packages',
    name: { en: 'Cloth and yarn', de: 'Stoff und Garn' },
    icon: iconOf('fabric'),
    packages: [
      {
        id: 'net-bag', name: { en: 'Net bag', de: 'Netzbeutel' },
        percent: 50, uses: { yarn: 2, ribbon: 3 }, model: netBag,
      },
      {
        id: 'pouch', name: { en: 'Cloth pouch', de: 'Stoffbeutel' },
        percent: 80, uses: { fabric: 3, ribbon: 3 }, model: pouch, cost: 300000,
        log: {
          en: 'Ducks now come in a cloth pouch, drawn tight at the top. Air holes were considered and found unnecessary.',
          de: 'Enten kommen jetzt im Stoffbeutel, oben fest zugezogen. Luftlöcher wurden geprüft und für unnötig befunden.',
        },
      },
      {
        id: 'felt-bag', name: { en: 'Felt bag', de: 'Filztasche' },
        percent: 120, uses: { fabric: 2, felt: 7, ribbon: 1 }, model: feltBag, cost: 1200000,
        log: {
          en: 'Every felt bag has a duck sewn onto it. Every felt bag has a duck in it. Humans need the label.',
          de: 'Auf jede Filztasche ist eine Ente genäht. In jeder Filztasche ist eine Ente. Menschen brauchen die Beschriftung.',
        },
      },
      {
        id: 'travel-bag', name: { en: 'Travel bag', de: 'Reisetasche' },
        percent: 190, uses: { fabric: 6, felt: 8, ribbon: 4 }, model: travelBag, cost: 4000000,
        log: {
          en: 'Ducks now come ready to travel. The patches are from countries that have no ducks yet. Yet.',
          de: 'Enten kommen jetzt reisefertig. Die Aufnäher stammen aus Ländern, in denen es noch keine Enten gibt. Noch.',
        },
      },
      {
        id: 'canopy-bed', name: { en: 'Canopy bed', de: 'Himmelbett' },
        percent: 300, uses: { fabric: 12, felt: 12, ribbon: 13 }, model: canopyBed, cost: 12000000,
        log: {
          en: 'Every duck now has a canopy bed. The evaluation team sleeps on the factory floor. It asked for beds only once.',
          de: 'Jede Ente hat jetzt ein Himmelbett. Das Evaluationsteam schläft auf dem Hallenboden. Nach Betten hat es nur einmal gefragt.',
        },
      },
    ],
  },
];
