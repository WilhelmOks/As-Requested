import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveObjectURL } from 'node:buffer';

import { packageSets } from '../js/data/packages.js';
import { materials } from '../js/data/materials.js';
import { machines } from '../js/data/machines.js';
import { patterns, styleKinds } from '../js/data/styles.js';
import { requisitions } from '../js/data/requisitions.js';
import { messages } from '../js/data/messages.js';
import { buyMachine, buyRequisition, choosePackage, researchPackage } from '../js/game/actions.js';
import {
  chosenPackage, duckPrice, makeCost, materialById, materialsInUse, neededInFamily, openRequisitions, optionNeeds, packageCost, packagesHad, shopStock,
  unfoundPackages,
} from '../js/game/derived.js';
import { packageById, packages } from '../js/game/packages.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { isPlain, plainStyle } from '../js/game/style.js';
import { packagePicture } from '../js/ui/package-art.js';
import { tr } from '../js/lang.js';

const department = requisitions.find(r => r.flag === 'packaging');
const robot = machines.find(m => m.output?.job === 'dress');
const painted = styleKinds.flatMap(kind => kind.options).find(option => option.paint);

/** A game with the packaging department, every package bought, and money to spare. */
function withEveryPackage() {
  const state = createState();
  state.requisitions.push(department.id);
  state.packagesFound = unfoundPackages(state).map(pack => pack.id);
  return state;
}

/** The same, its crafting robots painting ducks. Its price keeps buyers away, so that every duck stays to be counted. */
function packingWorkshop(ducks) {
  const state = withEveryPackage();
  state.pricePercent = 1e9;
  state.patterns.push(painted.id);
  for (const need of optionNeeds(painted)) state.supplies[need.supply.id] = need.n * ducks;
  state.stockPlain = ducks;
  for (let i = 0; i < 4; i++) buyMachine(state, robot.id, true);
  return state;
}

/** Puts on hand what the given number of ducks take to be packed. */
function stockFor(state, pack, count) {
  for (const [id, n] of Object.entries(pack.uses)) state.materials[id] = (state.materials[id] ?? 0) + n * count;
}

const packedIn = (state, pack) => state.stockStyled.filter(duck => duck.packedIn === pack?.id).length;

test('the packaging department is on offer once half of the patterns are found, and brings the first package of every set, none of them chosen', () => {
  const state = createState();
  state.funds = department.cost;
  const offered = () => openRequisitions(state).includes(department);
  for (const option of patterns) {
    assert.equal(offered(), state.patterns.length * 2 >= patterns.length, `with ${state.patterns.length} of ${patterns.length} patterns`);
    state.patterns.push(option.id);
  }
  for (const set of packageSets) {
    assert.deepEqual(packagesHad(state, set), [], 'a package without a department');
  }
  assert.equal(packageCost(state), null, 'a package can be found before there is a department to use it');
  assert.equal(researchPackage(state, true), false);
  assert.ok(buyRequisition(state, department.id));
  for (const set of packageSets) {
    assert.deepEqual(packagesHad(state, set), [set.packages[0]]);
    assert.equal(chosenPackage(state, set), null);
  }
});

test('every package found can be chosen, and none before it is found; or none at all', () => {
  const state = createState();
  state.requisitions.push(department.id);
  for (;;) {
    for (const set of packageSets) {
      const had = packagesHad(state, set);
      for (const pack of set.packages) {
        assert.equal(choosePackage(state, set.id, pack.id), had.includes(pack), pack.id);
        if (had.includes(pack)) assert.equal(chosenPackage(state, set), pack);
      }
    }
    if (!researchPackage(state, true)) break;
  }
  for (const set of packageSets) {
    assert.deepEqual(packagesHad(state, set), set.packages);
    assert.ok(choosePackage(state, set.id, null));
    assert.equal(chosenPackage(state, set), null);
    assert.throws(() => choosePackage(state, set.id, 'nothing'));
  }
  assert.throws(() => choosePackage(createState(), 'nothing', null));
});

test('finding a package costs money, the same whichever it is, and the log says what was found', () => {
  const state = createState();
  state.requisitions.push(department.id);
  const cost = packageCost(state);
  state.funds = cost - 1;
  assert.equal(researchPackage(state), false);
  state.funds = cost;
  assert.ok(researchPackage(state));
  assert.equal(state.funds, 0);
  const pack = packageById(state.packagesFound[0]);
  const line = messages.find(message => message.id === state.log[0].id);
  assert.ok(tr(line.text, state.log[0].params).includes(tr(pack.name)));
});

test('the crafting robots pack the ducks they dress in the package chosen, as long as there is the material', () => {
  for (const set of packageSets) {
    for (const pack of set.packages) {
      const state = packingWorkshop(20);
      choosePackage(state, set.id, pack.id);
      stockFor(state, pack, 12);
      advance(state, 60);
      assert.equal(state.stockStyled.length, 20, 'a duck was left undressed');
      assert.equal(packedIn(state, pack), 12, `not every ${pack.id} there was material for went round a duck`);
      assert.equal(packedIn(state, null), 8, 'the ducks there was nothing left for are not dressed unpacked');
      for (const id of Object.keys(pack.uses)) assert.equal(state.materials[id], 0, `${id} is left over`);
    }
  }
});

test('with no package chosen the crafting robots pack nothing and leave the materials alone', () => {
  const state = packingWorkshop(20);
  for (const pack of packages) stockFor(state, pack, 20);
  const had = { ...state.materials };
  advance(state, 60);
  assert.equal(state.stockStyled.length, 20);
  assert.equal(packedIn(state, null), 20);
  assert.deepEqual(state.materials, had);
});

test('with a package chosen from each set the crafting robots use both up, the one there is more for first', () => {
  const [a, b] = packageSets.map(set => set.packages[0]);
  for (const [more, less] of [[a, b], [b, a]]) {
    const state = packingWorkshop(20);
    for (const set of packageSets) choosePackage(state, set.id, set.packages[0].id);
    stockFor(state, more, 12);
    stockFor(state, less, 5);
    advance(state, 60);
    assert.deepEqual(state.stockStyled.slice(0, 7).map(duck => duck.packedIn), Array(7).fill(more.id));
    assert.equal(packedIn(state, more), 12);
    assert.equal(packedIn(state, less), 5);
  }
});

test('what a duck wears comes before what it is packed in', () => {
  const pack = packages.find(p => Object.keys(p.uses).length === 1);
  const [[id, n]] = Object.entries(pack.uses);
  const option = styleKinds.flatMap(kind => kind.options).find(o => o.uses && Object.hasOwn(o.uses, id));
  assert.ok(option, `nothing a duck wears is crafted from ${id}`);
  const state = withEveryPackage();
  state.pricePercent = 1e9;
  state.patterns.push(option.id);
  choosePackage(state, packageSets.find(set => set.packages.includes(pack)).id, pack.id);
  for (const [used, count] of Object.entries(option.uses)) state.materials[used] = count;
  state.materials[id] += n - 1;
  state.stockPlain = 1;
  buyMachine(state, robot.id, true);
  advance(state, 30);
  assert.equal(state.stockStyled.length, 1);
  assert.ok(Object.values(state.stockStyled[0].style).includes(option.id));
  assert.equal(packedIn(state, null), 1, `${id} was promised twice`);
});

test('a package raises the price of the whole duck, its extras included, and buyers pay it', () => {
  const state = createState();
  const style = { ...plainStyle(), colour: painted.id };
  for (const pack of packages) {
    const raised = duckPrice(state, style) * (1 + pack.percent / 100);
    assert.ok(Math.abs(duckPrice(state, style, pack.id) - raised) < 0.01, `${pack.id} makes ${duckPrice(state, style)} to ${duckPrice(state, style, pack.id)}`);
  }
  const shop = createState();
  shop.ducksMade = 1e6;
  shop.funds = 0;
  shop.stockStyled = [{ style, packedIn: packages[0].id }];
  const price = duckPrice(shop, style, packages[0].id);
  for (let i = 0; i < 600 && shop.stockStyled.length > 0; i++) advance(shop, 1);
  assert.equal(shop.stockStyled.length, 0, 'nobody bought the packed duck');
  assert.equal(shop.funds, price);
});

test('ducks of one look stand together on the shelf only in the same package', () => {
  const state = createState();
  const style = { ...plainStyle(), colour: painted.id };
  const [a, b] = packages;
  state.stockStyled = [{ style, packedIn: b.id }, { style }, { style, packedIn: a.id }, { style, packedIn: b.id }];
  assert.deepEqual(shopStock(state).map(look => [look.packedIn, look.n]), [[undefined, 1], [a.id, 1], [b.id, 2]]);
});

test('the same place in every set raises the price alike and takes materials worth about the same, and each place raises it by more than the last', () => {
  const [first, ...others] = packageSets;
  const state = createState();
  const worth = pack => Object.entries(pack.uses).reduce((sum, [id, n]) => sum + n * makeCost(state, materialById(id)), 0);
  for (const set of others) {
    assert.equal(set.packages.length, first.packages.length);
    set.packages.forEach((pack, i) => {
      const same = first.packages[i];
      assert.equal(pack.percent, same.percent, `${pack.id} and ${same.id}`);
      assert.ok(Math.abs(worth(pack) / worth(same) - 1) < 0.05, `${pack.id} takes ${worth(pack)} of materials, ${same.id} ${worth(same)}`);
    });
  }
  const steps = first.packages.map((pack, i) => pack.percent - (first.packages[i - 1]?.percent ?? 0)).slice(1);
  assert.ok(steps.every((step, i) => step > (steps[i - 1] ?? 0)), `the steps ${steps} do not grow`);
});

test('every material an unlocked package takes is on offer, and its machine makes it once the package is chosen', () => {
  const state = withEveryPackage();
  const taken = new Set(packages.flatMap(pack => Object.keys(pack.uses)));
  assert.deepEqual(materialsInUse(state), materials.filter(material => taken.has(material.id)));
  for (const set of packageSets) {
    for (const pack of set.packages) {
      choosePackage(state, set.id, pack.id);
      for (const id of Object.keys(pack.uses)) {
        const { family } = materialById(id);
        assert.ok(neededInFamily(state, family).some(material => material.id === id), `no machine makes ${id} for ${pack.id}`);
      }
    }
    choosePackage(state, set.id, null);
  }
  assert.ok(materials.every(({ family }) => neededInFamily(state, family).length === 0), 'a machine makes what nothing takes');
});

test('no two packages share an id, nor one with anything a duck wears', () => {
  const ids = [...packages, ...styleKinds.flatMap(kind => kind.options)].map(thing => thing.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.throws(() => packageById('nothing'));
});

test('a plain duck is never packed', () => {
  const state = withEveryPackage();
  state.pricePercent = 1e9;
  for (const set of packageSets) choosePackage(state, set.id, set.packages[0].id);
  for (const pack of packages) stockFor(state, pack, 10);
  for (const material of Object.keys(state.materials)) state.materials[material] = 100;
  state.stockPlain = 10;
  buyMachine(state, robot.id, true);
  advance(state, 30);
  assert.equal(state.stockPlain, 10);
  assert.ok(state.stockStyled.every(duck => !isPlain(duck.style)));
});

test('every package is drawn as a square picture of its own, once', async () => {
  const pictures = new Set();
  for (const pack of packages) {
    const href = packagePicture(pack);
    assert.equal(packagePicture(pack), href, `${pack.id} is drawn anew each time`);
    const blob = resolveObjectURL(href);
    assert.equal(blob.type, 'image/svg+xml');
    const svg = await blob.text();
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/, `${pack.id} is drawn with something that is no number`);
    const [, , width, height] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    assert.ok(width > 0 && Math.abs(width - height) < 0.2, `${pack.id} is ${width} by ${height}`);
    pictures.add(svg);
  }
  assert.equal(pictures.size, packages.length);
});
