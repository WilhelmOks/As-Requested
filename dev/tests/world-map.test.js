import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildWork } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { fieldsInReach } from '../js/game/reach.js';
import { createState } from '../js/game/state.js';
import { fieldById, fields, fieldsOf, HOME } from '../js/data/fields.js';
import { FIRST, sectors } from '../js/data/sectors.js';
import { works } from '../js/data/works.js';
import { drawPower, drawResistance, drawWorks, drawYields } from '../js/ui/map/built.js';
import { extents, FIELD, middle, WORLD } from '../js/ui/map/measure.js';
import { drawNames, drawSectors, isOpen, sectorAt } from '../js/ui/map/world.js';
import { cities, names, outlines } from '../js/ui/map/world-shapes.js';
import { nextPart } from '../js/ui/map/zoom.js';

const nexts = sectors.filter(({ id, land }) => land && id !== FIRST), [next] = nexts;
/** @param {string[]} fieldsTaken */
const having = fieldsTaken => Object.assign(createState(), { requisitions: ['utah-land'], fieldsTaken });
const wholeFirst = having(fieldsOf.get(FIRST).filter(id => id !== HOME));

test('a tap on the name of a sector means that sector, and one out at sea none', () => {
  for (const { id } of sectors) {
    const [x, y] = names[id];
    assert.equal(sectorAt({ x, y }), id);
  }
  const [left, top] = extents[WORLD];
  assert.equal(sectorAt({ x: left, y: top }), null);
});

test('a zoom button goes on to the next part from wherever the map was left, and never to one that looks the same', () => {
  const parts = { near: 2, whole: .5 };
  /** @param {number} scale */
  const from = scale => [nextPart(parts, scale, 'in'), nextPart(parts, scale, 'out')];
  assert.deepEqual(from(.5), ['near', null]);
  assert.deepEqual(from(1), ['near', 'whole']);
  assert.deepEqual(from(2), [null, 'whole']);
  assert.deepEqual(from(3), [null, 'near']);
  // Once all of a sector is the AI's, its land is as large as the map.
  for (const way of /** @type {const} */ (['in', 'out'])) assert.equal(nextPart({ near: .505, whole: .5 }, .5, way), null, way);
});

test('every name lies on the map, and every city on a sector', () => {
  const [left, top, wide, high] = extents[WORLD];
  for (const { id } of sectors) {
    const [x, y] = names[id];
    assert.ok(x > left && y > top && x < left + wide && y < top + high, id);
  }
  for (const [x, y] of cities) assert.ok(sectorAt({ x, y }), `the city at ${x}, ${y}`);
  assert.deepEqual(Object.keys(outlines).sort(), sectors.map(({ id }) => id).sort());
});

test('only what is had or can be had now is open, and what is had as a whole has a ring', () => {
  const none = having([]);
  assert.deepEqual(sectors.filter(({ id }) => isOpen(none, id)).map(({ id }) => id), [FIRST]);
  assert.ok(!drawSectors(none).includes('ring'));
  assert.deepEqual(sectors.filter(({ id }) => isOpen(wholeFirst, id)).map(({ id }) => id).sort(), [FIRST, ...nexts.map(({ id }) => id)].sort());
  assert.ok(drawSectors(wholeFirst).includes('class="ring"'));
  assert.equal(drawNames(wholeFirst).match(/is-far/g).length, sectors.length - 1 - nexts.length);
});

test('the map of a sector lies within its picture, and shows only what stands there', () => {
  for (const { id, land } of sectors) if (land) for (const field of fieldsOf.get(id)) {
    const { x, y } = middle(field), [left, top, wide, high] = extents[id];
    assert.ok(x > left && y > top && x < left + wide && y < top + high, field);
  }
  const { home } = next.land, beside = fieldById(home).neighbours[0];
  const state = structuredClone(wholeFirst);
  state.fieldsTaken.push(home, beside);
  assert.ok(buildWork(state, HOME, 'coal-plant', true) && buildWork(state, beside, 'coal-plant', true));
  const now = circuit(state), count = (/** @type {string} */ drawn, /** @type {string} */ what) => drawn.split(what).length - 1;
  assert.equal(count(drawWorks(state, now, FIRST), '#model-coal-plant'), 1);
  assert.equal(count(drawWorks(state, now, FIRST), '#model-factory'), 1);
  const there = drawWorks(state, now, next.id);
  assert.deepEqual(['#model-coal-plant', '#model-factory'].map(what => count(there, what)), [1, 0]);
  assert.equal(count(drawResistance(now, next.id), 'resistance-sign'), 2);
  assert.ok(nexts.every(({ id, land }) => id === next.id || fieldsInReach(state).includes(land.home)));
});

test('the look at the power shows what every field of a sector makes more than it uses, or the other way round, and nothing where there is neither', () => {
  const state = structuredClone(wholeFirst), [mined, plain] = state.fieldsTaken, { home } = next.land;
  state.fieldsTaken.push(home);
  state.supplies.coal = 1e6;
  assert.ok(buildWork(state, home, 'coal-plant', true));
  for (let i = 0; i < 2; i++) assert.ok(buildWork(state, HOME, 'mine-coal', true));
  state.works[mined] = { 'mine-coal': 3 };
  const now = circuit(state), balance = (/** @type {string} */ id) => { const { made, used } = now.fields.get(id) ?? { made: 0, used: 0 }; return made - used; };
  const shown = (/** @type {string} */ sector) => [...drawPower(state, now, sector).matchAll(/field-power( is-\w+)?"[^]*?--most:([\d.]+)[^]*?width="([\d.]+)"[^]*?<text[^>]*>([^<]+)<\/text>/g)];
  assert.ok(balance(home) > 0 && balance(mined) < 0 && !now.fields.has(plain));
  assert.deepEqual(shown(next.id).map(([, kind, , , sign]) => [kind, sign[0]]), [[' is-made', '+']]);
  assert.ok(shown(FIRST).some(([, kind, , , sign]) => kind === ' is-used' && sign.startsWith('−')));
  assert.equal(shown(FIRST).length, [...now.fields].filter(([id, { made, used }]) => fieldById(id).sector === FIRST && made + used > 0).length);
  // However far off the map is, no sign gets wider than its field, so that no two can touch.
  for (const [, , most, wide] of [...shown(FIRST), ...shown(next.id)]) assert.ok(most * wide <= FIELD, `${most * wide} wide`);
});

test('however far off the map is and however many works there are, what a field yields is shown within that field', () => {
  const state = structuredClone(wholeFirst);
  for (const { id, sector } of fields.values()) if (sector === FIRST) state.works[id] = Object.fromEntries(works.map(work => [work.id, 1234]));
  const drawn = drawYields(state, FIRST, new Set()).split('style="--most:').slice(1);
  assert.ok(drawn.length > 0);
  for (const one of drawn) {
    const most = Number.parseFloat(one), signs = [...one.matchAll(/translate\((-?[\d.]+) (-?[\d.]+)\)"><rect width="([\d.]+)" height="([\d.]+)"/g)].map(([, ...n]) => n.map(Number));
    assert.ok(signs.length > 0);
    for (const [x, y, wide, high] of signs) {
      assert.ok(Math.max(-x, x + wide) * most <= FIELD / 2, `${x} to ${x + wide}, ${most} times as large`);
      assert.ok(Math.max(-y, y + high) * most <= FIELD / 2, `${y} to ${y + high}, ${most} times as large`);
    }
  }
});
