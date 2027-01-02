import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildWork } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { roomIn, roomOn, worksFor } from '../js/game/derived.js';
import { ownIn, townsToJoin } from '../js/game/land.js';
import { fieldsInReach, isInReach } from '../js/game/reach.js';
import { createState } from '../js/game/state.js';
import { text } from '../js/data/text.js';
import { fieldById, fields, fieldsOf, HOME } from '../js/data/fields.js';
import { improvementById } from '../js/data/improvements.js';
import { FIRST, sectors } from '../js/data/sectors.js';
import { plantLivingOn, workById, works } from '../js/data/works.js';
import { yieldById } from '../js/data/yields.js';
import { drawWorks } from '../js/ui/map/built.js';
import { fieldMarkup, worldMarkup } from '../js/ui/map/card.js';
import { drawSigns, signScales, switched } from '../js/ui/map/signs.js';
import { Crossing, meetingAt, wholeOf } from '../js/ui/map/crossing.js';
import { extents, FIELD, middle, WORLD } from '../js/ui/map/measure.js';
import { placements } from '../js/ui/map/placements.js';
import { drawNames, sectorAt } from '../js/ui/map/world.js';
import { cities, names, outlines } from '../js/ui/map/world-shapes.js';
import { isPast, nextPart } from '../js/ui/map/zoom.js';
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

test('the buttons of the sectors lie as those do on the map: each row from the west, and each column from the north', () => {
  /** @type {import('../js/data/sectors.js').Sector[][]} */
  const rows = [];
  for (const sector of sectors) {
    const row = rows.at(-1);
    if (row && row.at(-1).column < sector.column) row.push(sector);
    else rows.push([sector]);
  }
  for (const row of rows) for (const [i, { id }] of row.entries()) if (i) assert.ok(names[row[i - 1].id][0] < names[id][0], `${id} is east of ${row[i - 1].id}`);
  for (const { id, column } of sectors) {
    const above = rows.flat().filter(other => other.column === column), i = above.findIndex(other => other.id === id);
    if (i) assert.ok(names[above[i - 1].id][1] < names[id][1], `${id} is south of ${above[i - 1].id}`);
  }
});

test('the button of a sector says how many sites are left on all fields there, also none, but nothing without a field', () => {
  const state = structuredClone(wholeFirst), said = () => Object.fromEntries(sectors.map(({ id }) => {
    const button = worldMarkup(state).split('<button').find(part => part.includes(`data-id="${id}"`));
    return [id, button.match(/title="(?:one site|([\d,]+) sites) free"/)?.[1] ?? null];
  }));
  const before = said(), [field] = state.fieldsTaken;
  assert.equal(before[FIRST], String(roomIn(state, FIRST)));
  assert.deepEqual(Object.entries(before).filter(([, n]) => n !== null).map(([id]) => id), [FIRST]);
  state.works[field] = { 'coal-plant': 1 };
  assert.equal(said()[FIRST], String(Number(before[FIRST]) - 1));
  for (const id of ownIn(state, FIRST)) state.works[id] = { 'coal-plant': roomOn(state, id) + (state.works[id]?.['coal-plant'] ?? 0) };
  assert.equal(said()[FIRST], '0');
});

test('a double click or tap is told of where it takes a field over, and nowhere else', () => {
  const state = having([]), open = fieldsInReach(state), far = fieldsOf.get(FIRST).find(id => id !== HOME && !open.includes(id));
  const tells = (/** @type {string} */ id) => [text.takeByClicks, text.takeByTaps].map(({ en }) => fieldMarkup(state, id).includes(en));
  for (const id of open) assert.deepEqual(tells(id), [true, true], id);
  for (const id of [HOME, far]) assert.deepEqual(tells(id), [false, false], id);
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

test('where the map of every sector lies on that of the world is as the fields and coasts have it now; tools/placements.mjs works it out', () => {
  assert.deepEqual(placements, placementsNow());
});

test('on the way between two maps their land lies on each other all along, and one of them is always there in full', () => {
  for (const { id } of [...nexts, { id: FIRST }]) {
    const crossing = new Crossing(WORLD), spots = fieldsOf.get(id).map(middle);
    /** Where a matrix takes a place. @param {number[]} matrix @param {{ x: number, y: number }} place */
    const taken = ([a, b, c, d, e, f], { x, y }) => ({ x: a * x + c * y + e, y: b * x + d * y + f });
    /** Where a field lies on the map of the world. @param {{ x: number, y: number }} spot */
    const onWorld = spot => taken(placements[id].bent, spot);
    const wayThere = Array.from({ length: 21 }, (_, i) => i / 20);
    /** @param {number} part */
    const check = part => {
      crossing.turn(part);
      const { sector, world } = crossing.seen;
      assert.ok(sector === 1 || world === 1, `the sea shows through ${id}`);
      if (!crossing.sector || crossing.turned === 0) return;
      for (const spot of spots) {
        const own = taken(crossing.ofSector, spot), there = taken(crossing.ofWorld, onWorld(spot));
        assert.ok(Math.hypot(own.x - there.x, own.y - there.y) < 1e-6, `${id} lies beside itself`);
        assert.ok(Math.hypot(crossing.onSector(own).x - spot.x, crossing.onSector(own).y - spot.y) < 1e-6);
      }
    };
    crossing.begin(id);
    wayThere.forEach(check);
    assert.deepEqual([crossing.map, crossing.sector, crossing.isUnderWay, crossing.seen], [id, id, false, { sector: 1, world: 0 }]);
    crossing.begin(WORLD);
    wayThere.forEach(check);
    assert.deepEqual([crossing.map, crossing.sector, crossing.isUnderWay, crossing.ofWorld], [WORLD, null, false, [1, 0, 0, 1, 0, 0]]);
  }
});

test('the world turns into the map of a sector from farther off than where all of that is seen, with the same place in the middle', () => {
  for (const { id } of [...nexts, { id: FIRST }]) {
    const [left, top, wide, high] = wholeOf(id), [l, t, w, h] = meetingAt(id);
    assert.ok(w > wide && h > high);
    assert.ok(Math.abs(l + w / 2 - left - wide / 2) < 1e-9 && Math.abs(t + h / 2 - top - high / 2) < 1e-9);
  }
});

test('only who firmly wants to go on past the end of a map comes to the next', () => {
  // Coming nearer: from before the end, from right at it, and from past it already.
  assert.ok(isPast(1, 2, 1.5) && !isPast(1, 1.5, 1.5));
  assert.ok(isPast(1.5, 1.7, 1.5) && !isPast(1.5, 1.51, 1.5));
  assert.ok(isPast(2, 2.3, 1.5) && !isPast(2, 2.01, 1.5));
  // And going farther off.
  assert.ok(isPast(2, 1, 1.5) && !isPast(2, 1.5, 1.5) && !isPast(1.5, 1.49, 1.5));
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

test('only what is had or can be had now is open', () => {
  const none = having([]);
  assert.deepEqual(sectors.filter(({ id }) => isInReach(none, id)).map(({ id }) => id), [FIRST]);
  assert.deepEqual(sectors.filter(({ id }) => isInReach(wholeFirst, id)).map(({ id }) => id).sort(), [FIRST, ...nexts.map(({ id }) => id)].sort());
  assert.equal(drawNames(none).match(/is-far/g).length, nexts.length);
  assert.ok(!drawNames(wholeFirst).includes('is-far'));
});

test('the name of a sector is yellow from the first field there on', () => {
  const begun = structuredClone(wholeFirst), yellow = (/** @type {any} */ state) => drawNames(state).match(/is-begun/g).length;
  begun.fieldsTaken.push(next.land.home);
  assert.deepEqual([yellow(wholeFirst), yellow(begun)], [1, 2]);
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
  for (const what of ['class="field-sign"', 'class="resisted"']) assert.equal(count(drawSigns(state, now, next.id, ['resistance']), what), 2, what);
  assert.ok(nexts.every(({ id, land }) => id === next.id || fieldsInReach(state).includes(land.home)));
});

/** What the signs say on every field of a sector that has any, by where that is: the picture of each and the number by it, if there is one. */
function said(/** @type {any} */ state, /** @type {string} */ sector, /** @type {import('../js/ui/map/signs.js').Lens[]} */ lenses) {
  const at = new Map(fieldsOf.get(sector).map(id => [id, middle(id)]));
  return new Map(drawSigns(state, circuit(state), sector, lenses).split(/<g transform="translate\((?=[^"]*"><g class="field-signs")/).slice(1).map(drawn => {
    const [, x, y] = drawn.match(/^(\S+) (\S+)\)/), [id] = [...at].find(([, place]) => Math.abs(place.x - Number(x)) < 1 && Math.abs(place.y - Number(y)) < FIELD / 4);
    return [id, [...drawn.matchAll(/class="field-sign"[^]*?scale\([^)]*\)">([^]*?)<\/g>(?:<text[^>]*>([^<]*)<\/text>)?<\/g>/g)].map(([, icon, n]) => [icon, n])];
  }));
}

/** How many sites are said to be free on the fields of a sector, by field. */
const sitesSaid = (/** @type {any} */ state, /** @type {string} */ sector, /** @type {import('../js/ui/map/signs.js').Lens[]} */ lenses) =>
  [...drawSigns(state, circuit(state), sector, lenses).matchAll(/translate\((\S+) (\S+)\)"><g class="sites-sign"[^]*?<text[^>]*>([^<]+)<\/text>/g)]
    .map(([, x, y, n]) => [fieldsOf.get(sector).find(id => middle(id).x === Number(x) && middle(id).y === Number(y)), Number(n)]);

test('resources and power can be looked at together, resistance only by itself, and each can be left out again', () => {
  assert.deepEqual(switched([], 'power'), ['power']);
  assert.deepEqual(switched(['power'], 'yields').sort(), ['power', 'yields']);
  assert.deepEqual(switched(['power', 'yields'], 'power'), ['yields']);
  assert.deepEqual(switched(['power', 'yields'], 'resistance'), ['resistance']);
  assert.deepEqual(switched(['resistance'], 'yields'), ['yields']);
  assert.deepEqual(switched(['resistance'], 'resistance'), []);
  assert.equal(drawSigns(wholeFirst, circuit(wholeFirst), FIRST, []), '', 'there is something over the land though nothing is looked at');
});

test('the look at the power shows every plant that stands on a field and how many of it there are, and the same picture where one could live but none does', () => {
  const state = structuredClone(wholeFirst), plants = works.filter(({ gives }) => gives);
  const [id, other] = ownIn(state, FIRST).filter(field => fieldById(field).yields.some(found => plantLivingOn.has(found)));
  const livingOn = (/** @type {string} */ field) => fieldById(field).yields.flatMap(found => plantLivingOn.get(found) ?? []);
  state.works[id] = { 'mine-coal': 3, ...Object.fromEntries(plants.map((work, i) => [work.id, i + 2])) };
  const shown = said(state, FIRST, ['power']), fires = plants.filter(({ burns }) => burns);
  assert.deepEqual(shown.get(other), livingOn(other).map(({ icon }) => [icon, undefined]));
  assert.deepEqual(shown.get(id), [...livingOn(id), ...fires].map(work => [work.icon, String(plants.indexOf(work) + 2)]));
  assert.ok(fires.length > 0 && plantLivingOn.size > 0 && plants.length === fires.length + plantLivingOn.size);
});

test('data centres are shown by the resources and by the power, once by both together, and where it is cold also while there are none', () => {
  const state = structuredClone(wholeFirst), ordinary = workById('data-centre'), cold = workById('ice-centre');
  const [id, without] = ownIn(state, FIRST), { id: icy, sector } = [...fields.values()].find(({ yields }) => yields.includes(cold.standsBy));
  state.fieldsTaken.push(icy);
  Object.assign(state.works, { [id]: { [ordinary.id]: 2 }, [icy]: { [cold.id]: 3 } });
  const signs = (/** @type {string} */ on, /** @type {string} */ field, /** @type {any} */ lenses) => (said(state, on, lenses).get(field) ?? []).filter(([icon]) => [ordinary.icon, cold.icon, yieldById(cold.standsBy).icon].includes(icon));
  const empty = fieldsOf.get(sector).find(field => field !== icy && fieldById(field).yields.includes(cold.standsBy));
  for (const lenses of [['yields'], ['power'], ['yields', 'power']]) {
    assert.deepEqual([signs(FIRST, id, lenses), signs(FIRST, without, lenses)], [[[ordinary.icon, '2']], []], lenses.join());
    assert.deepEqual([signs(sector, icy, lenses), signs(sector, empty, lenses)], [[[cold.icon, '3']], [[cold.icon, undefined]]], lenses.join());
  }
  assert.deepEqual(signs(FIRST, id, ['resistance']), []);
});

test('resources and power looked at together show both, the resources first, and nothing twice', () => {
  const state = structuredClone(wholeFirst), id = ownIn(state, FIRST).find(field => fieldById(field).yields.some(found => !plantLivingOn.has(found)));
  state.works[id] = { 'coal-plant': 1, 'oil-plant': 2, 'data-centre': 1 };
  const [yields, power, both] = [['yields'], ['power'], ['power', 'yields']].map(lenses => said(state, FIRST, /** @type {any} */ (lenses)));
  const isCentre = ([icon]) => icon === workById('data-centre').icon;
  for (const field of fieldsOf.get(FIRST)) assert.deepEqual(both.get(field) ?? [], [...(yields.get(field) ?? []).filter(sign => !isCentre(sign)), ...power.get(field) ?? []], field);
  for (const [field, signs] of both) assert.equal(new Set(signs.map(([icon]) => icon)).size, signs.length, field);
});

test('by the resources and the power each field of the AI says how many sites it has left, and nothing once it is full', () => {
  const state = structuredClone(wholeFirst), [full, begun] = state.fieldsTaken;
  state.works[full] = { 'coal-plant': roomOn(state, full) };
  state.works[begun] = { 'coal-plant': 1 };
  for (const lenses of /** @type {import('../js/ui/map/signs.js').Lens[][]} */ ([['yields'], ['power'], ['yields', 'power']])) {
    const sites = sitesSaid(state, FIRST, lenses);
    assert.deepEqual(sites, ownIn(state, FIRST).filter(id => id !== full).map(id => [id, roomOn(state, id)]));
    assert.equal(new Map(sites).get(begun), state.works[full]['coal-plant'] - 1);
  }
  assert.deepEqual(sitesSaid(state, FIRST, ['resistance']), []);
});

/** Where the signs on every field of the first sector are, from its middle, on a map of a scale, and how much larger than made. */
function seen(/** @type {any} */ state, /** @type {import('../js/ui/map/signs.js').Lens[]} */ lenses, /** @type {number} */ scale) {
  const { sites, signs: wanted } = signScales(scale), corner = FIELD / Math.sqrt(3), drawn = drawSigns(state, circuit(state), FIRST, lenses);
  /** @type {Map<string, { isSites: boolean, larger: number, cut: number, left: number, right: number, top: number, bottom: number }[]>} */
  const on = new Map(fieldsOf.get(FIRST).map(id => [id, []]));
  const fieldAt = (/** @type {string} */ x, /** @type {string} */ y) => fieldsOf.get(FIRST).find(id => Math.abs(middle(id).x - Number(x)) < 1 && Math.abs(middle(id).y - Number(y)) < FIELD / 4);
  // Both as map.css has it.
  for (const [, x, y, at, tip, off, most, wide, high, round] of drawn.matchAll(/translate\((\S+) (\S+)\)"><g class="sites-sign" style="--at:([^;]+);--tip:([^;]+);--off:([^;]+);--most:([^"]+)"><rect[^>]*? width="([^"]+)" height="([^"]+)" rx="([^"]+)"/g)) {
    const larger = Math.min(sites, Number(most)), up = Math.min(Number(at), Number(tip) - Number(off) * larger);
    on.get(fieldAt(x, y)).push({ isSites: true, larger, cut: Number(round) * (1 - Math.SQRT1_2) * larger, left: -wide / 2 * larger, right: wide / 2 * larger, top: -up - high / 2 * larger, bottom: -up + high / 2 * larger });
  }
  for (const one of drawn.split(/<g transform="translate\((?=[^"]*"><g class="field-signs")/).slice(1)) {
    const [, x, y, most] = one.match(/^(\S+) (\S+)\)"><g class="field-signs" style="--most:([\d.]+)"/), id = fieldAt(x, y), larger = Math.min(wanted, Number(most)), down = Number(y) - middle(id).y;
    for (const [, left, top, wide, high, round] of one.matchAll(/translate\((-?[\d.]+) (-?[\d.]+)\)"><rect width="([\d.]+)" height="([\d.]+)" rx="([\d.]+)"/g)) {
      on.get(id).push({ isSites: false, larger, cut: Number(round) * (1 - Math.SQRT1_2) * larger, left: left * larger, right: (Number(left) + Number(wide)) * larger, top: down + top * larger, bottom: down + (Number(top) + Number(high)) * larger });
    }
  }
  for (const [id, signs] of on) {
    // A round corner reaches less far than a square one would.
    for (const { cut, left, right, top, bottom } of signs) {
      const out = Math.max(-top, bottom) - cut, half = FIELD / 2 * Math.min(1, (corner - out) / (corner / 2));
      assert.ok(Math.max(-left, right) - cut <= half + .5, `a sign of ${id} sticks out of its field at ${scale}`);
    }
    for (const one of signs) for (const other of signs) {
      assert.ok(one === other || one.right <= other.left || other.right <= one.left || one.bottom <= other.top || other.bottom <= one.top, `two signs of ${id} lie over each other at ${scale}`);
    }
  }
  // None looks as if it mattered more than another of its kind.
  for (const isSites of [true, false]) assert.ok(new Set([...on.values()].flat().filter(sign => sign.isSites === isSites).map(({ larger }) => larger)).size <= 1);
  return on;
}

test('from however far off the map is seen and however much stands there, no sign lies over another or sticks out of its field, and none is left out', () => {
  const few = structuredClone(wholeFirst), many = structuredClone(wholeFirst), most = structuredClone(wholeFirst);
  for (const state of [many, most]) state.improved['denser-building'] = improvementById('denser-building').stages.length;
  for (const id of ownIn(many, FIRST)) many.works[id] = Object.fromEntries(worksFor(many, id).map(work => [work.id, 1]));
  for (const id of ownIn(most, FIRST)) most.works[id] = Object.fromEntries(works.map(work => [work.id, 1234]));
  // Short of power, a town on the net has two signs in the look at the resistance.
  const dark = structuredClone(many);
  dark.townsOnNet = townsToJoin(dark);
  dark.supplies = Object.fromEntries(Object.keys(dark.supplies).map(id => [id, 0]));
  assert.ok([...seen(dark, ['resistance'], 1).values()].some(signs => signs.length === 2));
  for (const state of [few, many, most, dark]) for (const lenses of /** @type {import('../js/ui/map/signs.js').Lens[][]} */ ([['yields'], ['power'], ['yields', 'power'], ['resistance']])) {
    const there = [...seen(state, lenses, 1)].map(([id, signs]) => [id, signs.length]);
    assert.ok(there.some(([, n]) => n > 0) || (state === few && lenses[0] === 'resistance'), lenses.join());
    for (let scale = 3; scale > .3; scale *= .97) assert.deepEqual([...seen(state, lenses, scale)].map(([id, signs]) => [id, signs.length]), there);
  }
});
