import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildWork } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { roomOn, worksFor } from '../js/game/derived.js';
import { ownIn } from '../js/game/land.js';
import { fieldsInReach } from '../js/game/reach.js';
import { createState } from '../js/game/state.js';
import { fieldById, fields, fieldsOf, HOME } from '../js/data/fields.js';
import { FIRST, sectors } from '../js/data/sectors.js';
import { works } from '../js/data/works.js';
import { drawWorks } from '../js/ui/map/built.js';
import { drawEnds, drawPower, drawYields, signScales } from '../js/ui/map/signs.js';
import { Crossing } from '../js/ui/map/crossing.js';
import { extents, FIELD, middle, WORLD } from '../js/ui/map/measure.js';
import { placements } from '../js/ui/map/placements.js';
import { drawNames, drawSectors, isOpen, sectorAt } from '../js/ui/map/world.js';
import { cities, names, outlines } from '../js/ui/map/world-shapes.js';
import { nextPart } from '../js/ui/map/zoom.js';
import { placements as placementsNow } from '../tools/landscape/placements.js';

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

/** Screens from a phone's to a wide one's. */
const screens = [[360, 420], [390, 700], [900, 506], [1500, 844], [2300, 1294]].map(([width, height]) => ({ width, height }));
/** The least scale at which all of the world is seen. @param {{ width: number, height: number }} screen */
const allOfWorld = ({ width, height }) => Math.min(width / extents[WORLD][2], height / extents[WORLD][3]);

test('where the map of every sector lies on that of the world is as the fields and coasts have it now; tools/placements.mjs works it out', () => {
  assert.deepEqual(placements, placementsNow());
});

test('going nearer to a sector turns the world into its map, without a leap and with the place gone to staying where it is, and going farther off turns it back', () => {
  for (const screen of screens) for (const { id, land } of sectors.filter(sector => sector.land)) {
    const crossing = new Crossing(wholeFirst, WORLD), [x, y] = names[id], STEP = 1.02;
    let scale = allOfWorld(screen), place = { x, y }, turned = 0;
    crossing.settle(scale, screen);
    /** @param {number} zoom */
    const go = zoom => {
      const was = crossing.sector && crossing.onSector(place), next = crossing.go(place, scale, scale * zoom, screen);
      const isFarther = next.scale !== scale;
      ({ scale, place } = next);
      crossing.settle(scale, screen);
      if (was && crossing.sector) assert.ok(Math.hypot(crossing.onSector(place).x - was.x, crossing.onSector(place).y - was.y) < 1e-6, `${id} slips away`);
      assert.ok(Math.abs(crossing.turned - turned) < .06, `${id} leaps from ${turned} to ${crossing.turned}`);
      turned = crossing.turned;
      return isFarther;
    };
    assert.equal(crossing.map, WORLD);
    while (go(STEP));
    assert.deepEqual([crossing.map, crossing.turned], [id, 1]);
    // All of it fits on the screen as soon as there is nothing left of the world.
    const near = scale;
    while (go(1 / STEP)) if (crossing.turned < 1) { assert.ok(scale < near); break; }
    while (go(1 / STEP));
    assert.deepEqual([crossing.map, crossing.sector, crossing.turned], [WORLD, null, 0]);
    assert.ok(Math.abs(scale - allOfWorld(screen)) < 1e-9 && land);
    // Turned back, the world lies as it did, so that the place is the one it was.
    assert.ok(Math.hypot(place.x - x, place.y - y) < 1e-6 && crossing.ofWorld.join() === '1,0,0,1,0,0');
  }
});

test('the world turns only into what is open, and there is none to turn back to before a sector is had as a whole', () => {
  const [screen] = screens, closed = sectors.filter(({ id }) => !isOpen(wholeFirst, id));
  assert.ok(closed.length > 0);
  for (const { id } of closed) {
    const crossing = new Crossing(wholeFirst, WORLD), [x, y] = names[id], scale = allOfWorld(screen), next = crossing.go({ x, y }, scale, scale * 100, screen);
    crossing.settle(next.scale, screen);
    assert.ok(next.scale > scale);
    assert.deepEqual([crossing.sector, crossing.meant], [null, null], id);
  }
  const alone = new Crossing(having([]), FIRST), { farthest, nearest } = alone.scales(screen);
  alone.settle(farthest, screen);
  assert.deepEqual([alone.map, alone.turned], [FIRST, 1]);
  assert.ok(new Crossing(wholeFirst, FIRST).scales(screen).farthest < farthest && farthest < nearest);
});

test('gone over to another sector near by, the map turns into that as gently as from far off', () => {
  for (const screen of screens) for (const { id } of nexts) {
    const crossing = new Crossing(wholeFirst, WORLD), [x, y] = names[id], scale = crossing.scales(screen).nearest;
    crossing.settle(scale, screen);
    const next = crossing.go({ x, y }, scale, scale * 1.02, screen);
    crossing.settle(next.scale, screen);
    assert.ok(crossing.turned < .06, `${id} leaps to ${crossing.turned}`);
  }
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
  assert.equal(count(drawEnds(state, now, next.id, null), 'is-resistance'), 2);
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

test('each field of the AI says how many sites it has left, and nothing once it is full', () => {
  const state = structuredClone(wholeFirst), full = state.fieldsTaken[0], begun = state.fieldsTaken[1];
  state.works[full] = { 'coal-plant': roomOn(state, full) };
  state.works[begun] = { 'coal-plant': 1 };
  const said = [...drawEnds(state, circuit(state), FIRST, null).matchAll(/translate\((\S+) (\S+)\)"><g class="end-sign is-room"[^]*?<text[^>]*>([^<]+)<\/text>/g)].map(([, x, y, n]) => [`${x} ${y}`, Number(n)]);
  assert.deepEqual(said, ownIn(state, FIRST).filter(id => id !== full).map(id => [`${middle(id).x} ${middle(id).y}`, roomOn(state, id)]));
  assert.equal(new Map(said).get(`${middle(begun).x} ${middle(begun).y}`), roomOn(state, full) + state.works[full]['coal-plant'] - 1);
});

/** Where the signs on every field of the first sector are, from its middle, on a map of a scale: only those that are seen there. */
function seen(/** @type {any} */ state, /** @type {'yields' | 'power' | null} */ lens, /** @type {number} */ scale) {
  const now = circuit(state), { ends, centre } = signScales(scale), corner = FIELD / Math.sqrt(3);
  /** @type {Map<string, { end: boolean, cut: number, left: number, right: number, top: number, bottom: number }[]>} */
  const on = new Map(ownIn(state, FIRST).map(id => [id, []])), at = (/** @type {string} */ x, /** @type {string} */ y) => ownIn(state, FIRST).find(id => Math.hypot(middle(id).x - Number(x), middle(id).y - Number(y)) < 5);
  for (const [, x, y, way, most, tip, off, fits, wide, high] of drawEnds(state, now, FIRST, lens).matchAll(/translate\((\S+) (\S+)\)"><g class="end-sign[^"]*" style="--way:([^;]+);--at:([^;]+);--tip:([^;]+);--off:([^;]+);--fits:([^"]+)"><rect[^>]*? width="([^"]+)" height="([^"]+)"/g)) {
    // As map.css has it.
    if (Number(fits) <= ends) continue;
    const middleAt = Number(way) * Math.min(Number(most), Number(tip) - Number(off) * ends);
    on.get(at(x, y)).push({ end: true, cut: 0, left: -wide / 2 * ends, right: wide / 2 * ends, top: middleAt - high / 2 * ends, bottom: middleAt + high / 2 * ends });
  }
  if (lens === 'yields') {
    for (const one of drawYields(state, FIRST, new Set()).split('<g class="is-far" transform="translate(').slice(1)) {
      const [, x, y, most] = one.match(/^(\S+) (\S+)\)"><g class="field-yields" style="--most:([\d.]+)"/), id = at(x, y), larger = Math.min(centre, Number(most));
      if (id) for (const [, left, top, wide, high, round] of one.matchAll(/translate\((-?[\d.]+) (-?[\d.]+)\)"><rect width="([\d.]+)" height="([\d.]+)" rx="([\d.]+)"/g)) {
        const down = Number(y) - middle(id).y;
        on.get(id).push({ end: false, cut: Number(round) * (1 - Math.SQRT1_2) * larger, left: left * larger, right: (Number(left) + Number(wide)) * larger, top: down + top * larger, bottom: down + (Number(top) + Number(high)) * larger });
      }
    }
  }
  for (const [id, signs] of on) {
    // A round corner reaches less far than a square one would.
    for (const { cut, left, right, top, bottom } of signs) {
      const out = Math.max(-top, bottom) - cut, half = FIELD / 2 * Math.min(1, (corner - out) / (corner / 2));
      assert.ok(Math.max(-left, right) - cut <= half + .5, `a sign of ${id} sticks out of its field at ${scale}`);
    }
    for (const one of signs.filter(({ end }) => end)) for (const other of signs) {
      assert.ok(one === other || one.right <= other.left || other.right <= one.left || one.bottom <= other.top || other.bottom <= one.top, `two signs of ${id} lie over each other at ${scale}`);
    }
  }
  return on;
}

test('from however far off the map is seen, no sign lies over another or sticks out of its field, and what room there is goes first where it gets tight', () => {
  const state = structuredClone(wholeFirst);
  state.improved['titanium-frames'] = 9;
  for (const id of ownIn(state, FIRST)) state.works[id] = Object.fromEntries(worksFor(state, id).map(work => [work.id, id === HOME ? 5 : 1]));
  const ends = (/** @type {Map<string, { end: boolean }[]>} */ on) => [...on].flatMap(([id, signs]) => signs.filter(({ end }) => end).map(() => id));
  const all = ends(seen(state, null, 1));
  assert.ok(new Set(all).size === ownIn(state, FIRST).length && all.length > new Set(all).size);
  for (const lens of /** @type {const} */ ([null, 'yields', 'power'])) for (let scale = 3; scale > .3; scale *= .97) seen(state, lens, scale);
  // Near by all of it is there, and from farther off it is still there on fields with little or nothing in the middle.
  const near = seen(state, 'yields', 1);
  assert.deepEqual(ends(near), all);
  for (const [id, signs] of near) assert.equal(signs.filter(({ end }) => !end).length, fieldById(id).yields.length, id);
  assert.deepEqual(ends(seen(state, null, .45)), all);
  const left = new Set(ends(seen(state, 'yields', .7)));
  for (const id of ownIn(state, FIRST)) assert.equal(left.has(id), fieldById(id).yields.length <= 2, id);
});
