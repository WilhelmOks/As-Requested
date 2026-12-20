import { test } from 'node:test';
import assert from 'node:assert/strict';

import { camera, render } from '../js/ui/solid.js';
import { dot } from '../js/vec3.js';

test('a shell lies on one shape of all its faces, so that nothing behind shines through between them', () => {
  const view = camera(-58, 32);
  // A cup, seen from outside and inside at once.
  const rings = [10, 14, 18].map((r, i) => Array.from({ length: 12 }, (_, k) => [r * Math.cos(k * Math.PI / 6), r * Math.sin(k * Math.PI / 6), i * 8]));
  const { body } = render([{ type: 'shell', rings, mat: { base: '#35A56F' }, inside: { base: '#23784F' } }], view);
  const halves = body.split(/(?=<path d="[^"]*" fill="[^"]*"[/]>)/);
  assert.equal(halves.length, 2, 'a far half and a near one, each on a shape of its own');
  for (const half of halves) {
    const [ground, ...shapes] = [...half.matchAll(/ d="([^"]+)"/g)].map(m => m[1]);
    const faces = ground.split('Z').filter(Boolean);
    assert.deepEqual([...faces].sort(), shapes.join('').split('Z').filter(Boolean).sort());
    // All going round the same way, or two that overlap would leave a hole.
    const ways = new Set(faces.map(face => {
      const points = face.slice(1).split('L').map(p => p.split(' ').map(Number));
      return Math.sign(points.reduce((sum, [x, y], i) => {
        const [u, v] = points[(i + 1) % points.length];
        return sum + x * v - u * y;
      }, 0));
    }));
    assert.equal(ways.size, 1);
  }
});

test('the far half of a folded shell is drawn before all of its near half, whichever way its folds face', () => {
  const view = camera(-58, 32), count = 60;
  // Folds deep enough that on both halves some faces show their outside and some their inside.
  const ring = (z, r) => Array.from({ length: count }, (_, i) => {
    const t = i / count * 2 * Math.PI, reach = r * (1 + 0.3 * Math.cos(10 * t));
    return [reach * Math.cos(t), reach * Math.sin(t), z];
  });
  const rings = [ring(0, 20), ring(15, 26)];
  const { body } = render([{ type: 'shell', rings, mat: { base: '#35A56F' }, inside: { base: '#23784F' } }], view);

  const onPage = p => [dot(p, view.right), -dot(p, view.up)].map(x => Math.round(x * 100) / 100).join(' ');
  // Each face is drawn going round one way or the other, in the shape under its half and again on it.
  const halves = { near: [], far: [] };
  for (let j = 0; j < count; j++) {
    const k = (j + 1) % count, corners = [rings[0][j], rings[0][k], rings[1][k], rings[1][j]];
    const face = [corners, [...corners].reverse()].map(way => `M${way.map(onPage).join('L')}Z`).find(d => body.includes(d));
    assert.ok(face, `face ${j + 1} is not drawn`);
    const ahead = corners.reduce((sum, [x, y]) => sum + x * view.toward[0] + y * view.toward[1], 0);
    halves[ahead > 0 ? 'near' : 'far'].push(body.indexOf(face), body.lastIndexOf(face));
  }
  assert.ok(Math.max(...halves.far) < Math.min(...halves.near), 'a face of the far half covers the near half');
});
