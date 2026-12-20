import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveObjectURL } from 'node:buffer';
import { inflateSync } from 'node:zlib';

import { styleKinds } from '../js/data/styles.js';
import { plainStyle } from '../js/game/style.js';
import { duckIconHref, duckSvg } from '../js/ui/duck-art.js';
import { NECK, PAINTS, REACH, distance, loopAround, normalAt, paint, restOn } from '../js/ui/duck-shape.js';
import { encodePng } from '../js/ui/png.js';
import { trace } from '../js/ui/raymarch.js';
import { camera, depthMap } from '../js/ui/solid.js';
import { dot } from '../js/vec3.js';

test('a loop round the neck lies on the duck, or stands as far off it as asked', () => {
  const on = loopAround(NECK.at, NECK.normal);
  for (const p of on) assert.ok(Math.abs(distance(...p)) < 0.01, `a point ${distance(...p)} from the surface`);
  // It goes all the way round: as many points on the duck's left as on its right.
  assert.equal(on.filter(p => p[1] > 0).length, on.filter(p => p[1] < 0).length);
  const off = loopAround(NECK.at, NECK.normal, 3);
  off.forEach((p, i) => {
    assert.ok(distance(...p) > 0, 'a point inside the duck');
    assert.ok(Math.abs(Math.hypot(...p.map((x, k) => x - on[i][k])) - 3) < 1e-6);
  });
});

test('a loop cannot start outside the duck', () => {
  assert.throws(() => loopAround([0, 0, 200], [0, 0, 1]), /inside/);
});

test('something placed near the duck comes to rest on its surface', () => {
  for (const near of [[60, -40, 30], [10, 5, 40], [-30, 0, 80]]) {
    const { at } = restOn(near);
    assert.ok(Math.abs(distance(...at)) < 0.01, `came to rest ${distance(...at)} from the surface`);
  }
});

test('a PNG holds the pixels it was given, behind valid checksums', () => {
  const width = 3, height = 2;
  const rgba = Uint8Array.from({ length: width * height * 4 }, (_, i) => (i * 37) & 255);
  const png = encodePng(rgba, width, height);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const view = new DataView(png.buffer);
  let at = 8;
  /** @type {Uint8Array[]} */
  const data = [];
  while (at < png.length) {
    const size = view.getUint32(at);
    const type = String.fromCharCode(...png.subarray(at + 4, at + 8));
    if (type === 'IDAT') data.push(png.subarray(at + 8, at + 8 + size));
    at += 12 + size;
  }
  assert.equal(at, png.length);
  const raw = inflateSync(Buffer.concat(data));
  const rows = [];
  for (let y = 0; y < height; y++) rows.push(...raw.subarray(y * (width * 4 + 1) + 1, (y + 1) * (width * 4 + 1)));
  assert.deepEqual(rows, [...rgba]);
});

test('the duck\'s outline is softened against what lies behind it', () => {
  const tr = trace({ distance, normalAt, paints: PAINTS.length, paint, reach: REACH }, camera(-58, 32), 3);
  // Of the covered pixels on the outline, nearly all are only partly covered.
  let outline = 0, soft = 0;
  for (let j = 1; j < tr.height - 1; j++) {
    for (let i = 1; i < tr.width - 1; i++) {
      const at = j * tr.width + i;
      if (tr.cover[at] === 0 || ![at - 1, at + 1, at - tr.width, at + tr.width].some(n => tr.cover[n] === 0)) continue;
      outline++;
      if (tr.cover[at] < 1) soft++;
    }
  }
  assert.ok(soft / outline > 0.8, `only ${soft} of ${outline} outline pixels are softened`);
});

test('the duck has no gaps: where its picture shows none of it, the view meets none of it', () => {
  const view = camera(-58, 32);
  const tr = trace({ distance, normalAt, paints: PAINTS.length, paint, reach: REACH }, view, 3);
  const [left, top, right] = tr.frame, px = (right - left) / tr.width;
  const far = Math.max(...REACH.map(({ centre, radius }) => Math.hypot(...centre) + radius));
  let lost = 0;
  for (let at = 0; at < tr.cover.length; at++) {
    if (tr.cover[at] > 0) continue;
    const u = left + (at % tr.width + 0.5) * px, v = top + (Math.floor(at / tr.width) + 0.5) * px;
    // Down the whole line of sight, never slower than a short stride, so it always gets to the end.
    for (let s = far, d = 0; s > -far; s -= Math.max(d * 0.9, 0.2)) {
      const [x, y, z] = [0, 1, 2].map(k => u * view.right[k] - v * view.up[k] + view.toward[k] * s);
      d = distance(x, y, z);
      if (d < -0.05) { lost++; break; }
    }
  }
  assert.equal(lost, 0, `${lost} pixels show the background though the duck is there`);
});

test('a solid\'s depth on the page is where the view meets its front', () => {
  const view = camera(-58, 32);
  const grid = { frame: /** @type {[number, number, number, number]} */ ([-10, -10, 10, 10]), width: 200, height: 200 };
  const depth = depthMap([{ type: 'ellipsoid', c: [0, 0, 0], r: [5, 5, 5], mat: { base: '#000000' } }], view, grid);
  const covered = depth.filter(d => d > -Infinity).length * 0.01;
  assert.ok(Math.abs(covered - Math.PI * 25) < 1, `the sphere covers ${covered} square units`);
  assert.ok(Math.abs(depth[100 * 200 + 100] - 5) < 0.01);
});

test('a sheet of cloth covers what it spans and no more, as near as it is at each point', () => {
  const view = camera(-58, 32);
  const grid = { frame: /** @type {[number, number, number, number]} */ ([-10, -10, 10, 10]), width: 200, height: 200 };
  // Upright on the page, its left edge this far behind its right one.
  const deep = 6;
  const at = (right, up) => [0, 1, 2].map(k => right * view.right[k] + up * view.up[k] + (right / 8) * deep * view.toward[k]);
  const rings = [-5, 0, 5].map(up => [-4, 0, 4].map(right => at(right, up)));
  const depth = depthMap([{ type: 'shell', rings, open: true, mat: { base: '#000000' } }], view, grid);
  const covered = depth.filter(d => d > -Infinity).length * 0.01;
  assert.ok(Math.abs(covered - 80) < 1, `the sheet covers ${covered} square units`);
  for (const right of [-3, 0, 3]) {
    const found = depth[100 * 200 + 100 + right * 10];
    assert.ok(Math.abs(found - right / 8 * deep) < 0.1, `${found} near at ${right}`);
  }
});

test('every duck in a cape shares one picture of its cloth', () => {
  const cloth = style => [...duckSvg({ ...plainStyle(), accessory: 'cape', ...style }).replace(/<mask.*?<\/mask>/, '').matchAll(/<g mask.*?<image href="([^"]+)"/g)].map(m => m[1]);
  const [first] = cloth({});
  assert.ok(first, 'the cloth is no picture');
  for (const style of [{ colour: 'red' }, { hat: 'crown' }, { colour: 'gold', hat: 'beanie' }]) assert.deepEqual(cloth(style), [first]);
});

test('the duck hides the back of a collar and not its front', async () => {
  const svg = duckSvg({ ...plainStyle(), accessory: 'bowtie' });
  const found = svg.match(/<mask [^>]*>.*?<image href="(blob:[^"]+)" x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/);
  assert.ok(found, 'the extras are masked');
  const [x, y, w, h] = found.slice(2).map(Number);
  const png = Buffer.from(await /** @type {Blob} */ (resolveObjectURL(found[1])).arrayBuffer());
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  const data = [];
  for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) {
    if (png.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
  }
  const raw = inflateSync(Buffer.concat(data));
  const view = camera(-58, 32);
  /** How much the mask hides at a point of the model; nothing outside its picture. @param {number[]} p */
  const hiddenAt = p => {
    const i = Math.floor((dot(p, view.right) - x) / w * width), j = Math.floor((-dot(p, view.up) - y) / h * height);
    return i < 0 || j < 0 || i >= width || j >= height ? 0 : raw[j * (width * 4 + 1) + 1 + i * 4 + 3] / 255;
  };
  // The collar's points furthest from the viewer and nearest to it.
  const band = loopAround(NECK.at, NECK.normal, 1.2).sort((a, b) => dot(a, view.toward) - dot(b, view.toward));
  assert.equal(hiddenAt(band[0]), 1);
  assert.equal(hiddenAt(band[band.length - 1]), 0);
  // And well past the edge of what is hidden, or it shines through as a line where the duck is drawn small.
  assert.equal(hiddenAt(band[0].map((x, k) => x + 5 * view.up[k])), 1);
  // With nothing worn there is nothing to hide.
  assert.ok(!duckSvg(plainStyle()).includes('<mask '));
});

test('every hat and accessory draws onto the duck', () => {
  for (const kind of styleKinds) {
    for (const option of kind.options) {
      const svg = duckSvg({ ...plainStyle(), [kind.id]: option.id }, { frame: kind.iconFrame });
      assert.match(svg, /<image href="blob:/, `${option.id} lost the duck`);
    }
  }
  assert.match(duckIconHref(), /^data:image\/png;base64,/);
});
