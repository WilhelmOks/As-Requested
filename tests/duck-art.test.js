import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';

import { styleKinds } from '../js/data/styles.js';
import { plainStyle } from '../js/game/style.js';
import { duckIconHref, duckSvg } from '../js/ui/duck-art.js';
import { NECK, PAINTS, REACH, distance, loopAround, normalAt, paint, restOn } from '../js/ui/duck-shape.js';
import { encodePng } from '../js/ui/png.js';
import { trace } from '../js/ui/raymarch.js';
import { camera, depthMap } from '../js/ui/solid.js';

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

test('a solid\'s depth on the page is where the view meets its front', () => {
  const view = camera(-58, 32);
  const grid = { frame: /** @type {[number, number, number, number]} */ ([-10, -10, 10, 10]), width: 200, height: 200 };
  const depth = depthMap([{ type: 'ellipsoid', c: [0, 0, 0], r: [5, 5, 5], mat: { base: '#000000' } }], view, grid);
  const covered = depth.filter(d => d > -Infinity).length * 0.01;
  assert.ok(Math.abs(covered - Math.PI * 25) < 1, `the sphere covers ${covered} square units`);
  assert.ok(Math.abs(depth[100 * 200 + 100] - 5) < 0.01);
});

test('the duck is drawn again over an extra it lies in front of, and only then', () => {
  const pictures = (/** @type {string} */ svg) => svg.match(/<image /g)?.length ?? 0;
  // The head hides the back of a collar; with nothing worn there is nothing to hide.
  assert.equal(pictures(duckSvg({ ...plainStyle(), accessory: 'bowtie' })), 2);
  assert.equal(pictures(duckSvg(plainStyle())), 1);
  const svg = duckSvg({ ...plainStyle(), accessory: 'bowtie' });
  assert.ok(svg.lastIndexOf('<image ') > svg.lastIndexOf('<ellipse '), 'the duck laid over the bow tie comes after it');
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
