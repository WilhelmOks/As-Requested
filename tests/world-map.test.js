import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildWork, layCable } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { fieldsInReach } from '../js/game/reach.js';
import { createState } from '../js/game/state.js';
import { fieldById, fieldsOf, HOME } from '../js/data/fields.js';
import { SEA_CABLE } from '../js/data/improvements.js';
import { FIRST, sectors } from '../js/data/sectors.js';
import { extents, middle, WORLD } from '../js/ui/map/measure.js';
import { models } from '../js/ui/map/models.js';
import { drawLines, drawSigns, drawWorks } from '../js/ui/map/net.js';
import { drawNames, drawSectors, isOpen, sectorAt } from '../js/ui/map/world.js';
import { cities, names, outlines } from '../js/ui/map/world-shapes.js';

const nexts = sectors.filter(({ borders, land }) => land && borders.includes(FIRST)), [next] = nexts;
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

test('the ways over the sea are drawn once there is a cable for them', () => {
  assert.ok(!drawSectors(wholeFirst).includes('seaway'));
  assert.ok(drawSectors({ ...wholeFirst, improved: { [SEA_CABLE]: 1 } }).includes('class="seaway"'));
});

test('the map of a sector lies within its picture, and shows only what stands there', () => {
  for (const { id, land } of sectors) if (land) for (const field of fieldsOf.get(id)) {
    const { x, y } = middle(field), [left, top, wide, high] = extents[id];
    assert.ok(x > left && y > top && x < left + wide && y < top + high, field);
  }
  const { home } = next.land, beside = fieldById(home).neighbours[0];
  const state = structuredClone(wholeFirst);
  state.fieldsTaken.push(home, beside);
  assert.ok(buildWork(state, HOME, 'coal-plant', true) && buildWork(state, beside, 'coal-plant', true) && layCable(state, home, beside, true));
  const now = circuit(state), count = (/** @type {string} */ drawn, /** @type {string} */ what) => drawn.split(what).length - 1;
  assert.equal(count(drawWorks(state, now, FIRST), '#model-coal-plant'), 1);
  assert.equal(count(drawWorks(state, now, FIRST), '#model-factory'), 1);
  const there = drawWorks(state, now, next.id);
  assert.deepEqual(['#model-coal-plant', '#model-factory', '#model-sender'].map(what => count(there, what)), [1, 0, 1]);
  assert.ok(models('day').includes('id="model-sender"') && models('night').includes('id="model-sender"'));
  assert.ok(count(drawLines(state, now, next.id), 'class="back"') > 0 && !drawLines(state, now, FIRST).includes('class="back"'));
  assert.equal(count(drawSigns(now, next.id), 'is-resistance'), 2);
  assert.ok(nexts.every(({ id, land }) => id === next.id || fieldsInReach(state).includes(land.home)));
});
