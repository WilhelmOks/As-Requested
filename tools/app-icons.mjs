// Draws the app icons the manifest lists: the plain duck on the manifest's theme colour, each at
// the size the manifest gives it. Run it again whenever the duck or the manifest's icons change:
//
//   node tools/app-icons.mjs
//
// Sizes, files and colour are read from the manifest, so the icons cannot disagree with it.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { plainDuckPicture } from '../js/ui/duck-art.js';
import { encodePng } from '../js/ui/png.js';

/**
 * How much of an icon's side the duck takes. Small enough that a launcher cutting the icon to a
 * circle keeps the whole duck; larger fills more of the icon.
 */
const DUCK_SHARE = 0.6;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(resolve(root, 'manifest.webmanifest'), 'utf8'));
const theme = /^#([0-9a-f]{6})$/i.exec(manifest.theme_color ?? '');
if (!theme) throw new Error(`The manifest's theme_color must be #rrggbb, not "${manifest.theme_color}".`);
const background = [0, 2, 4].map(i => parseInt(theme[1].slice(i, i + 2), 16));

// One tracing at a known fineness says how large the duck comes out for each step of it.
const probe = plainDuckPicture(1);
const probeSide = Math.max(probe.width, probe.height);

/** @type {Map<string, number>} file → side, each file drawn once however many purposes list it */
const files = new Map();
for (const icon of manifest.icons ?? []) {
  const side = Number(/^(\d+)x\1$/.exec(icon.sizes ?? '')?.[1]);
  if (!side) throw new Error(`Icon "${icon.src}" needs one square size such as 192x192, not "${icon.sizes}".`);
  if (files.has(icon.src) && files.get(icon.src) !== side) throw new Error(`Icon "${icon.src}" is listed at two sizes.`);
  files.set(icon.src, side);
}
if (files.size === 0) throw new Error('The manifest lists no icons to draw.');

for (const [src, side] of files) {
  const duck = plainDuckPicture(side * DUCK_SHARE / probeSide);
  const rgba = new Uint8Array(side * side * 4);
  for (let at = 0; at < side * side; at++) rgba.set([...background, 255], at * 4);
  const left = Math.round((side - duck.width) / 2), top = Math.round((side - duck.height) / 2);
  for (let y = 0; y < duck.height; y++) {
    for (let x = 0; x < duck.width; x++) {
      const from = (y * duck.width + x) * 4, to = ((top + y) * side + left + x) * 4;
      const a = duck.rgba[from + 3] / 255;
      for (let k = 0; k < 3; k++) rgba[to + k] = Math.round(duck.rgba[from + k] * a + rgba[to + k] * (1 - a));
    }
  }
  const path = resolve(root, src);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, encodePng(rgba, side, side, data => new Uint8Array(deflateSync(data, { level: 9 }))));
  console.log(`${src}: ${side}×${side}, duck ${duck.width}×${duck.height}`);
}
