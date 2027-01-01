// A ready-made game before the last field of the first sector is taken, for developer mode to load.

import { nearWorld } from '../data/near-world.js';
import { readSave } from './save.js';

/** Everything of the first sector but one field, as it came about in a game really played. */
export const gameNearWorld = () => readSave(JSON.stringify(nearWorld)).state;
