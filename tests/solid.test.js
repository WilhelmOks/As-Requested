import { test } from 'node:test';
import assert from 'node:assert/strict';

import { camera, render } from '../js/ui/solid.js';
import { dot } from '../js/vec3.js';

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
  const halves = { near: [], far: [] };
  for (let j = 0; j < count; j++) {
    const k = (j + 1) % count, corners = [rings[0][j], rings[0][k], rings[1][k], rings[1][j]];
    const drawnAt = body.indexOf(`M${corners.map(onPage).join('L')}Z`);
    assert.ok(drawnAt >= 0, `face ${j + 1} is not drawn`);
    const ahead = corners.reduce((sum, [x, y]) => sum + x * view.toward[0] + y * view.toward[1], 0);
    halves[ahead > 0 ? 'near' : 'far'].push(drawnAt);
  }
  assert.ok(Math.max(...halves.far) < Math.min(...halves.near), 'a face of the far half covers the near half');
});
