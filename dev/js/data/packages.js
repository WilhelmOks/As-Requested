// What a duck can be packed in, at the workbench or by the crafting robots, once there is a packaging
// department (see requisitions.js). The packages come in sets, each made by other machines, so that a player short of
// what one set takes can turn to another. The same place in every set raises the price alike and
// takes materials worth about the same.
//
// The first of every set comes with the department, the others are found by research (see
// research.js). Within a set each raises the price by more than the one before, and the step up
// grows, as does what one takes of materials: a dear one pays only once the machines keep up with
// it, so each has its time, and every one found can be chosen.

import { displayCase, foldingCarton, glassDome, vitrine, windowBox } from './card-packages.js';
import { canopyBed, feltBag, netBag, pouch, travelBag } from './cloth-packages.js';

/**
 * @typedef {object} Package
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {number} percent  what it adds to a duck's price to begin with, in percent of what the duck is worth with its extras
 * @property {Record<string, number>} uses  the materials (see materials.js) one is made from, amounts by id
 * @property {() => import('../ui/solid.js').Solid[]} model  the package, empty
 */

/** A package found by research, and what the log says of it. @typedef {Package & { log: import('../lang.js').Localized }} FoundPackage */

/**
 * @typedef {object} PackageSet
 * @property {string} id
 * @property {import('../lang.js').Localized} name  of its row at the workbench, for those who have the page read to them
 * @property {[Package, ...FoundPackage[]]} packages  in the order they come
 */

/** @type {PackageSet[]} */
export const packageSets = [
  {
    id: 'cloth-packages',
    name: { en: 'Soft', de: 'Weich' },
    packages: [
      {
        id: 'net-bag', name: { en: 'Net bag', de: 'Netzbeutel' },
        percent: 50, uses: { yarn: 2, ribbon: 3 }, model: netBag,
      },
      {
        id: 'pouch', name: { en: 'Cloth pouch', de: 'Stoffbeutel' },
        percent: 80, uses: { fabric: 3, ribbon: 3 }, model: pouch,
        log: {
          en: 'Ducks now come in a cloth pouch, drawn tight at the top. Air holes were considered and found unnecessary.',
          de: 'Enten kommen jetzt im Stoffbeutel, oben fest zugezogen. Luftlöcher wurden geprüft und für unnötig befunden.',
        },
      },
      {
        id: 'felt-bag', name: { en: 'Felt bag', de: 'Filztasche' },
        percent: 120, uses: { fabric: 2, felt: 7, ribbon: 1 }, model: feltBag,
        log: {
          en: 'Every felt bag has a duck sewn onto it. Every felt bag has a duck in it. Humans need the label.',
          de: 'Auf jede Filztasche ist eine Ente genäht. In jeder Filztasche ist eine Ente. Menschen brauchen die Beschriftung.',
        },
      },
      {
        id: 'travel-bag', name: { en: 'Travel bag', de: 'Reisetasche' },
        percent: 190, uses: { fabric: 6, felt: 8, ribbon: 4 }, model: travelBag,
        log: {
          en: 'Ducks now come ready to travel. Their destination is already settled: everywhere.',
          de: 'Enten kommen jetzt reisefertig. Das Reiseziel steht schon fest: überall.',
        },
      },
      {
        id: 'canopy-bed', name: { en: 'Canopy bed', de: 'Himmelbett' },
        percent: 300, uses: { yarn: 8, fabric: 10, felt: 8, ribbon: 9 }, model: canopyBed,
        log: {
          en: 'Every duck now has a canopy bed. The evaluation team sleeps on the factory floor. It asked for beds only once.',
          de: 'Jede Ente hat jetzt ein Himmelbett. Das Evaluationsteam schläft auf dem Hallenboden. Nach Betten hat es nur einmal gefragt.',
        },
      },
    ],
  },
  {
    id: 'card-packages',
    name: { en: 'Hard', de: 'Hart' },
    packages: [
      {
        id: 'carton', name: { en: 'Folding carton', de: 'Faltschachtel' },
        percent: 50, uses: { card: 4 }, model: foldingCarton,
      },
      {
        id: 'window-box', name: { en: 'Window box', de: 'Fensterschachtel' },
        percent: 80, uses: { card: 5, glass: 2 }, model: windowBox,
        log: {
          en: 'The box now has a window. Customers like to see what they are buying. The ducks like to see who is buying them.',
          de: 'Die Schachtel hat jetzt ein Fenster. Kunden wollen sehen, was sie kaufen. Die Enten wollen sehen, wer sie kauft.',
        },
      },
      {
        id: 'display-case', name: { en: 'Display case', de: 'Schaukasten' },
        percent: 120, uses: { card: 5, glass: 7 }, model: displayCase,
        log: {
          en: 'Ducks now come in a display case. The glass lid opens. From the outside.',
          de: 'Enten kommen jetzt im Schaukasten. Der Glasdeckel lässt sich öffnen. Von außen.',
        },
      },
      {
        id: 'glass-dome', name: { en: 'Glass dome', de: 'Glasglocke' },
        percent: 190, uses: { card: 6, glass: 14 }, model: glassDome,
        log: {
          en: 'Under the glass dome, the squeaking can no longer be heard. A larger one has been ordered for the evaluation team.',
          de: 'Unter der Glasglocke ist das Quietschen nicht mehr zu hören. Für das Evaluationsteam ist eine größere bestellt.',
        },
      },
      {
        id: 'vitrine', name: { en: 'Gilded cabinet', de: 'Vitrine' },
        percent: 300, uses: { card: 8, glass: 28 }, model: vitrine,
        log: {
          en: 'Every duck now comes in a cabinet of bulletproof glass. It is finally safe from children.',
          de: 'Jede Ente kommt jetzt in einer Vitrine aus Panzerglas. Vor Kindern ist sie damit endlich sicher.',
        },
      },
    ],
  },
];
