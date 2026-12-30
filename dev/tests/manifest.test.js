import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (/** @type {string} */ path) => readFileSync(new URL(`../${path}`, import.meta.url));
const manifest = JSON.parse(read('manifest.webmanifest').toString('utf8'));
const page = read('index.html').toString('utf8');

test('every icon the manifest lists is there, at the size it says; tools/app-icons.mjs draws them', () => {
  assert.ok(manifest.icons.length > 0);
  for (const icon of manifest.icons) {
    const png = read(icon.src);
    const [width, height] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    assert.equal(`${width}x${height}`, icon.sizes, `${icon.src} is ${width}x${height}`);
  }
});

test('the page links the manifest, and an icon it lists for the home screen of an iPhone or iPad', () => {
  assert.match(page, /<link rel="manifest" href="manifest\.webmanifest">/);
  const touch = /<link rel="apple-touch-icon" href="([^"]+)">/.exec(page)?.[1];
  assert.ok(touch, 'no apple-touch-icon');
  assert.ok(manifest.icons.some((/** @type {{ src: string }} */ icon) => icon.src === touch), `${touch} is not among the manifest's icons`);
});
