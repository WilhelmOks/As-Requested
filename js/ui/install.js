// Offering the game as an app of its own. Chrome, Edge and their kin say they could install it
// with an event, which is held here until a button in the settings answers it. Safari on an iPhone
// or iPad says nothing and installs only from the Share menu, so there the offer is a hint where to
// look. Running as an app already, there is nothing to offer.

/**
 * The event a browser sends when it could install the page.
 * @typedef {Event & { prompt(): Promise<void> }} InstallPrompt
 */

/** The browser's offer, held until it is taken up; null while there is none. @type {InstallPrompt | null} */
let held = null;

/** Starts listening for the browser's offer. Once, and early, since the offer comes soon after loading. */
export function listenForInstall() {
  window.addEventListener('beforeinstallprompt', event => {
    // The browser's own banner stays away; the settings make the offer instead.
    event.preventDefault();
    held = /** @type {InstallPrompt} */ (event);
  });
  window.addEventListener('appinstalled', () => { held = null; });
}

/**
 * How the game can be installed here: 'prompt' by the browser's own dialog, 'share' from the Share
 * menu; null where it cannot be, or already runs as an app.
 * @returns {'prompt' | 'share' | null}
 */
export function installWay() {
  if (runsAsApp()) return null;
  if (held) return 'prompt';
  return onAppleMobile() ? 'share' : null;
}

/** Opens the browser's install dialog. An offer answers once, so it is gone afterwards either way. */
export function install() {
  if (!held) throw new Error('No install offer is held: the install button must show only while installWay() says "prompt".');
  const offer = held;
  held = null;
  offer.prompt().catch(problem => console.warn('The install dialog did not open:', problem));
}

function runsAsApp() {
  return matchMedia('(display-mode: standalone)').matches
    || /** @type {Navigator & { standalone?: boolean }} */ (navigator).standalone === true;
}

/** An iPhone or iPad, in any browser: an iPad asks for pages as a Mac does, but has a touch screen. */
function onAppleMobile() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
}
