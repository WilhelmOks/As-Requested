// Noticing that a newer version of the game has been put up while this one runs. The host stamps
// every file it serves with the time the site was last put up, so the page now and then asks for
// that stamp and compares it with the one it was loaded with. Reloading then fetches the page's
// files past the browser's cache first, or the reload could bring back the old version from it.

import { tuning } from '../data/tuning.js';

/** When the page that runs was put up, as the host stamped it. */
const loadedAt = new Date(document.lastModified).getTime();

let newerUp = false;
let warned = false;

/** Starts asking whether a newer version is up, while the page is in sight. Once. */
export function watchForNewVersion() {
  window.setInterval(check, tuning.versionCheckSeconds * 1000);
  // Coming back to the page is when an app left open in the background is most likely out of date.
  document.addEventListener('visibilitychange', check);
}

/** Whether a newer version than the one running is up. */
export function newVersionUp() {
  return newerUp;
}

/** Loads the newer version, its files fetched afresh so the browser's cache cannot hand back the old ones. */
export async function reloadFresh() {
  const own = performance.getEntriesByType('resource').map(entry => entry.name)
    .filter(url => new URL(url).origin === location.origin);
  await Promise.allSettled([pageUrl(), ...own].map(url => fetch(url, { cache: 'reload' })));
  location.reload();
}

async function check() {
  if (newerUp || document.visibilityState !== 'visible') return;
  let response;
  try {
    response = await fetch(pageUrl(), { method: 'HEAD', cache: 'no-store' });
  } catch {
    return; // offline, or the host out of reach: there is simply nothing to know yet
  }
  const stamp = response.headers.get('Last-Modified');
  if (!stamp) {
    if (!warned) console.warn('The host sends no Last-Modified, so a newer version of the game cannot be noticed.');
    warned = true;
    return;
  }
  if (Date.parse(stamp) > loadedAt) newerUp = true;
}

function pageUrl() {
  return location.href.split('#')[0];
}
