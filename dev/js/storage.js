// Which names the game keeps its things under in the browser's storage.

/** The folder the version in development is put up in, beside the released one (see tools/publish.mjs). */
export const DEV_FOLDER = 'dev';

/** Whether the page at a path is the version in development. @param {string} pathname */
export function inDevelopment(pathname) {
  return pathname.split('/').at(-2) === DEV_FOLDER;
}

/**
 * The storage for a game whose page is at a path. A browser gives all pages of a host one storage
 * between them, so the version in development keeps everything under names of its own: otherwise it
 * would play on in the released game's save, and leave it in a form that one cannot read.
 * @param {import('./game/save.js').SaveStorage} storage @param {string} pathname
 * @returns {import('./game/save.js').SaveStorage}
 */
export function storageFor(storage, pathname) {
  if (!inDevelopment(pathname)) return storage;
  const own = (/** @type {string} */ key) => `${DEV_FOLDER}/${key}`;
  return {
    getItem: key => storage.getItem(own(key)),
    setItem: (key, value) => storage.setItem(own(key), value),
    removeItem: key => storage.removeItem(own(key)),
  };
}
