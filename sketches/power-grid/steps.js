// How the net grows, step by step: the fields that open, the mine to be supplied, and what there is to
// build with. Every step can be done with what has been handed out up to it.

/**
 * @typedef {object} Step
 * @property {string[]} fields  the names of the fields that open
 * @property {{ field: string, raw: string, needs: number }} mine  the name of its field, and the id of what is dug up there (see ../map/yields.js)
 * @property {number} cables  handed out on top of those there are already
 * @property {number} [plants]  likewise
 */

/** @type {Step[]} */
export const steps = [
  {
    fields: ['Utah', 'Nevada', 'Colorado', 'Yellowstone', 'Wyoming', 'Arizona', 'Mojave-Wüste'],
    mine: { field: 'Wyoming', raw: 'coal', needs: 2 }, cables: 2, plants: 1,
  },
  { fields: [], mine: { field: 'Arizona', raw: 'copper', needs: 2 }, cables: 1 },
  { fields: ['New Mexico', 'El Paso'], mine: { field: 'New Mexico', raw: 'uranium', needs: 2 }, cables: 1 },
  { fields: ['Ost-Oregon', 'Idaho', 'Montana'], mine: { field: 'Montana', raw: 'copper', needs: 2 }, cables: 2, plants: 1 },
  { fields: ['Nebraska', 'Kansas', 'Oklahoma', 'Texas'], mine: { field: 'Texas', raw: 'oil', needs: 4 }, cables: 2 },
  { fields: ['North Dakota', 'Sonora-Wüste'], mine: { field: 'Nevada', raw: 'lithium', needs: 3 }, cables: 2 },
  { fields: ['Iowa', 'Missouri', 'Minnesota'], mine: { field: 'Minnesota', raw: 'iron', needs: 5 }, cables: 3, plants: 1 },
  { fields: ['Osttexas', 'Arkansas'], mine: { field: 'Osttexas', raw: 'oil', needs: 3 }, cables: 2 },
  { fields: ['Wisconsin', 'Illinois', 'Tennessee'], mine: { field: 'Tennessee', raw: 'coal', needs: 5 }, cables: 2, plants: 1 },
  { fields: ['Louisiana', 'Südtexas'], mine: { field: 'Südtexas', raw: 'uranium', needs: 3 }, cables: 2 },
];
