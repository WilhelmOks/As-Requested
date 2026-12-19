// Noticing that a newer version of the game has been put up while this one runs. The page now and
// then asks for the file that holds the build number, and compares the number in it with its own.
// The time the host stamps on its files would not do: it changes whenever anything on the site is
// put up, the game or not. Reloading then fetches the page's files past the browser's cache first,
// or the reload could bring back the old version from it.

import { tuning } from '../data/tuning.js';
import { build } from '../data/version.js';

const versionUrl = new URL('../data/version.js', import.meta.url).href;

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
  await Promise.allSettled([...new Set([pageUrl(), ...own])].map(url => fetch(url, { cache: 'reload' })));
  location.reload();
}

async function check() {
  if (newerUp || document.visibilityState !== 'visible') return;
  let source;
  try {
    const response = await fetch(versionUrl, { cache: 'no-store' });
    if (!response.ok) return; // the host is having trouble: there is simply nothing to know yet
    source = await response.text();
  } catch {
    return; // offline, or the host out of reach: the same
  }
  const up = buildIn(source);
  if (up === null) {
    if (!warned) console.warn(`${versionUrl} holds no build number, so a newer version of the game cannot be noticed.`);
    warned = true;
    return;
  }
  if (up > build) newerUp = true;
}

/** The build number in the text of js/data/version.js; null when there is none. @param {string} source */
export function buildIn(source) {
  const found = /^export const build = (\d+);/m.exec(source);
  return found ? Number(found[1]) : null;
}

function pageUrl() {
  return location.href.split('#')[0];
}
