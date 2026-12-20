// Draws each package (see data/packages.js) as a picture of its own, empty, seen the way the ducks
// are. The cloth ones are made of thousands of little faces, so each is drawn once, as an image every
// place on the page that shows it shares; as an image of shapes it stays crisp at any size.

import { squareAround, VIEW } from './duck-art.js';
import { render } from './solid.js';

/** The picture of each package drawn so far, as an image the page holds in memory, by its id. @type {Map<string, string>} */
const pictures = new Map();

/** The sign for no package, as markup: the outline of a box, struck through. */
export const noPackageSign = `<svg class="no-package" viewBox="-3 -3 30 30" aria-hidden="true">
  <path d="M3 8 L12 3.5 L21 8 V17 L12 21.5 L3 17 Z M3 8 L12 12.5 L21 8 M12 12.5 V21.5"/><path class="strike" d="M1.5 22.5 L22.5 2.5"/></svg>`;

/**
 * The address of a package's picture: square, the package filling it.
 * @param {import('../data/packages.js').Package} pack
 */
export function packagePicture(pack) {
  let href = pictures.get(pack.id);
  if (!href) {
    const { defs, body, bounds } = render(pack.model(), VIEW);
    const [x0, y0, x1, y1] = squareAround(bounds);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[x0, y0, x1 - x0, y1 - y0].map(x => x.toFixed(1)).join(' ')}"><defs>${defs}</defs>${body}</svg>`;
    href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    pictures.set(pack.id, href);
  }
  return href;
}

/**
 * A package's picture as markup, for a place that says its name in words or a tooltip of its own.
 * @param {import('../data/packages.js').Package} pack
 */
export function packageImage(pack) {
  return `<img class="package" src="${packagePicture(pack)}" alt="">`;
}
