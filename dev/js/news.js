// Who still has to be shown the latest notice (see data/news.js): a player who comes back to a game
// begun without what it tells of. To one who starts with it, it is not news.

import { news } from './data/news.js';

/** Where the latest notice a player needs no more is kept, by its id; it outlives a reset of the test. */
const NEWS_KEY = 'as-requested/news';

/**
 * Whether the latest notice waits for the player. Asked as the game is opened: for one who has no
 * game yet, it is counted as read from then on.
 * @param {import('./game/save.js').SaveStorage} storage
 * @param {boolean} comesBack  whether they have a game from before
 */
export function newsWaits(storage, comesBack) {
  if (!comesBack) noteNewsRead(storage);
  return storage.getItem(NEWS_KEY) !== news.id;
}

/** @param {import('./game/save.js').SaveStorage} storage */
export function noteNewsRead(storage) {
  storage.setItem(NEWS_KEY, news.id);
}
