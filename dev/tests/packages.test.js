import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveObjectURL } from 'node:buffer';

import { packageSets } from '../js/data/packages.js';
import { materials } from '../js/data/materials.js';
import { machines } from '../js/data/machines.js';
import { patterns, styleKinds } from '../js/data/styles.js';
import { requisitions } from '../js/data/requisitions.js';
import { messages } from '../js/data/messages.js';
import { buyMachine, buyRequisition, chooseMachineMode, choosePackage, researchPackage, shipDuck } from '../js/game/actions.js';
import {
  benchLacks, benchPackage, duckPrice, makeCost, materialById, materialsInUse, neededInFamily, openRequisitions, optionNeeds, packageCost,
  packagesHad, shopStock, unfoundPackages,
} from '../js/game/derived.js';
import { packageById, packages } from '../js/game/packages.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { putOnShelf } from '../js/game/shelf.js';
import { plainStyle } from '../js/game/style.js';
import { packagePicture } from '../js/ui/package-art.js';
import { tr } from '../js/lang.js';
import { shelvedDucks } from './shelved.js';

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

/** The same, its crafting robots set to a mode and painting ducks, by the workbench too. Its price keeps buyers away, so that every duck stays to be counted. */
function packingWorkshop(ducks, mode) {
  const state = withEveryPackage();
  state.pricePercent = 1e9;
  state.patterns.push(painted.id);
  for (const need of optionNeeds(painted)) state.supplies[need.supply.id] = need.n * ducks;
  state.stockPlain = ducks;
  for (let i = 0; i < 4; i++) buyMachine(state, robot.id, true);
  state.requisitions.push(...requisitions.filter(r => robot.modes.some(({ flag }) => flag && r.flag === flag)).map(r => r.id));
  chooseMachineMode(state, robot.id, mode);
  state.bench = { ...plainStyle(), colour: painted.id };
  return state;
}

/** Puts on hand what the given number of ducks take to be packed. */
function stockFor(state, pack, count) {
  for (const [id, n] of Object.entries(pack.uses)) state.materials[id] = (state.materials[id] ?? 0) + n * count;
}

const packedIn = (state, pack) => shelvedDucks(state).filter(duck => duck.packedIn === pack?.id).length;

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
  }
  assert.equal(benchPackage(state), null);
});

test('every package found can be chosen, and none before it is found; one at a time, or none at all', () => {
  const state = createState();
  state.requisitions.push(department.id);
  for (;;) {
    for (const set of packageSets) {
      const had = packagesHad(state, set);
      for (const pack of set.packages) {
        assert.equal(choosePackage(state, pack.id), had.includes(pack), pack.id);
        if (had.includes(pack)) assert.equal(benchPackage(state), pack);
      }
    }
    if (!researchPackage(state, true)) break;
  }
  for (const set of packageSets) {
    assert.deepEqual(packagesHad(state, set), set.packages);
    choosePackage(state, set.packages[0].id);
    assert.ok(choosePackage(state, null));
    assert.equal(benchPackage(state), null);
  }
  assert.throws(() => choosePackage(state, 'nothing'));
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

test('a duck made by hand goes into the package chosen, which takes its materials, and cannot be made without them', () => {
  for (const style of [plainStyle(), { ...plainStyle(), colour: painted.id }]) {
    const state = withEveryPackage();
    state.reorderOff = Object.keys(state.supplies);
    for (const id of Object.keys(state.supplies)) state.supplies[id] = 1000;
    state.patterns.push(painted.id);
    state.bench = style;
    const [{ packages: [pack] }] = packageSets;
    choosePackage(state, pack.id);
    assert.equal(shipDuck(state), false, 'packed without the material');
    assert.ok(Object.keys(pack.uses).every(id => benchLacks(state).has(materialById(id))), 'nothing says what the package lacks');
    stockFor(state, pack, 1);
    assert.ok(shipDuck(state));
    assert.deepEqual(state.stockStyled, [{ style, packedIn: pack.id, n: 1 }]);
    for (const id of Object.keys(pack.uses)) assert.equal(state.materials[id], 0);
    assert.equal(state.ducksMade, 1);
  }
});

test('crafting robots that go by the workbench pack in the package chosen there, as long as there is the material', () => {
  for (const set of packageSets) {
    for (const pack of set.packages) {
      const state = packingWorkshop(20, 'bench');
      choosePackage(state, pack.id);
      stockFor(state, pack, 12);
      advance(state, 60);
      assert.equal(shelvedDucks(state).length, 20, 'a duck was left undressed');
      assert.equal(packedIn(state, pack), 12, `not every ${pack.id} there was material for went round a duck`);
      assert.equal(packedIn(state, null), 8, 'the ducks there was nothing left for are not dressed unpacked');
      for (const id of Object.keys(pack.uses)) assert.equal(state.materials[id], 0, `${id} is left over`);
    }
  }
});

test('with no package chosen, crafting robots that go by the workbench pack nothing and leave the materials alone', () => {
  const state = packingWorkshop(20, 'bench');
  for (const pack of packages) stockFor(state, pack, 20);
  const had = { ...state.materials };
  advance(state, 60);
  assert.equal(shelvedDucks(state).length, 20);
  assert.equal(packedIn(state, null), 20);
  assert.deepEqual(state.materials, had);
});

test('a plain duck is packed by crafting robots that go by the workbench where only a package is chosen there', () => {
  const state = packingWorkshop(20, 'bench');
  state.bench = plainStyle();
  const [{ packages: [pack] }] = packageSets;
  choosePackage(state, pack.id);
  stockFor(state, pack, 12);
  advance(state, 60);
  assert.deepEqual(state.stockStyled, [{ style: plainStyle(), packedIn: pack.id, n: 12 }]);
  assert.equal(state.stockPlain, 8);
});

test('crafting robots set to take turns use every package alike, whatever is chosen at the workbench', () => {
  const ducks = 600;
  const state = packingWorkshop(ducks, 'turns');
  choosePackage(state, packages[0].id);
  for (const pack of packages) stockFor(state, pack, ducks);
  advance(state, 3600);
  assert.equal(shelvedDucks(state).length, ducks);
  for (const pack of packages) {
    const share = packedIn(state, pack) / ducks;
    assert.ok(share > 0.5 / packages.length && share < 1.5 / packages.length, `${pack.id} went round ${Math.round(share * 100)} % of the ducks`);
  }
});

test('crafting robots set to the most lucrative take the package that adds the most of those there is the material for', () => {
  const state = packingWorkshop(20, 'best');
  const { packages: set } = packageSets[0];
  const [less, most] = set.slice(-2);
  choosePackage(state, set[0].id);
  stockFor(state, most, 5);
  advance(state, 60);
  assert.deepEqual(shelvedDucks(state).slice(0, 5).map(duck => duck.packedIn), Array(5).fill(most.id));
  assert.ok(less.percent < most.percent);
  const later = packingWorkshop(20, 'best');
  stockFor(later, less, 1);
  advance(later, 60);
  assert.equal(shelvedDucks(later)[0].packedIn, less.id, 'it did without a package for want of a dearer one');
});

test('crafting robots set to the most lucrative take turns with the packages that add the most alike, and use one alone where there is material for no other', () => {
  const ducks = 200;
  const most = Math.max(...packages.map(pack => pack.percent));
  const alike = packages.filter(pack => pack.percent === most);
  assert.ok(alike.length > 1, 'no two packages add the most alike');
  const state = packingWorkshop(ducks, 'best');
  for (const pack of alike) stockFor(state, pack, ducks);
  advance(state, 1800);
  for (const pack of alike) {
    const share = packedIn(state, pack) / ducks;
    assert.ok(share > 0.7 / alike.length && share < 1.3 / alike.length, `${pack.id} went round ${Math.round(share * 100)} % of the ducks`);
  }
  for (const pack of alike) {
    const only = packingWorkshop(20, 'best');
    stockFor(only, pack, 20);
    advance(only, 60);
    assert.equal(packedIn(only, pack), 20, `${pack.id} was not used though there was material for nothing else`);
  }
});

test('the most lucrative ducks use up every material, in one package or another', () => {
  const most = (things, adds) => things.filter(thing => adds(thing) === Math.max(...things.map(adds)));
  const taken = [...styleKinds.flatMap(kind => most(kind.options, option => option.premium)), ...most(packages, pack => pack.percent)];
  const used = new Set(taken.flatMap(thing => Object.keys(thing.uses ?? {})));
  assert.deepEqual(materials.filter(m => m.price !== undefined).map(m => m.id).filter(id => !used.has(id)), [], 'left to pile up');
});

test('what a duck wears comes before what it is packed in', () => {
  const pack = packages.find(p => Object.keys(p.uses).length === 1);
  const [[id, n]] = Object.entries(pack.uses);
  const option = styleKinds.flatMap(kind => kind.options).find(o => o.uses && Object.hasOwn(o.uses, id));
  assert.ok(option, `nothing a duck wears is crafted from ${id}`);
  const state = withEveryPackage();
  state.pricePercent = 1e9;
  state.patterns.push(option.id);
  for (const [used, count] of Object.entries(option.uses)) state.materials[used] = count;
  state.materials[id] += n - 1;
  state.stockPlain = 1;
  buyMachine(state, robot.id, true);
  advance(state, 30);
  assert.equal(shelvedDucks(state).length, 1);
  assert.ok(Object.values(shelvedDucks(state)[0].style).includes(option.id));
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
  putOnShelf(shop.stockStyled, { style, packedIn: packages[0].id });
  const price = duckPrice(shop, style, packages[0].id);
  for (let i = 0; i < 600 && shelvedDucks(shop).length > 0; i++) advance(shop, 1);
  assert.equal(shelvedDucks(shop).length, 0, 'nobody bought the packed duck');
  assert.equal(shop.funds, price);
});

test('once everything is found, research makes what a duck wears and what it is packed in worth twice as much, each by itself', () => {
  const offered = (state, stat) => openRequisitions(state).find(r => r.effects?.some(effect => effect.stat === stat));
  const state = withEveryPackage();
  state.patterns = patterns.map(option => option.id);
  const found = { styleWorth: 'patterns', packageWorth: 'packagesFound' };
  const researches = Object.entries(found).map(([stat, list]) => {
    const research = offered(state, stat);
    assert.ok(research, `nothing raises ${stat}`);
    const last = state[list].pop();
    assert.equal(offered(state, stat), undefined, `${research.id} is on offer with one of the ${list} left to find`);
    state[list].push(last);
    return research;
  });
  const [style, pack] = [{ ...plainStyle(), colour: painted.id }, packages.at(-1)];
  const plain = duckPrice(state, plainStyle());
  const adds = () => ({ worn: duckPrice(state, style) - plain, packed: duckPrice(state, plainStyle(), pack.id) - plain });
  const before = adds();
  buyRequisition(state, researches[0].id, true);
  assert.deepEqual(adds(), { ...before, worn: before.worn * 2 });
  buyRequisition(state, researches[1].id, true);
  assert.deepEqual(adds(), { worn: before.worn * 2, packed: before.packed * 2 });
  assert.equal(duckPrice(state, plainStyle()), plain, 'a plain duck costs more as well');
  advance(state, 1);
  for (const research of researches) assert.ok(state.log.some(entry => entry.id === research.id), `${research.id} wrote nothing to the log`);
});

test('ducks of one look stand together on the shelf only in the same package', () => {
  const state = createState();
  const style = { ...plainStyle(), colour: painted.id };
  const [a, b] = packages;
  for (const packedIn of [b.id, undefined, a.id, b.id]) putOnShelf(state.stockStyled, { style, packedIn });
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

test('every material a package to choose from takes is on offer, and its machine makes it', () => {
  const state = withEveryPackage();
  const taken = materials.filter(({ id }) => packages.some(pack => Object.hasOwn(pack.uses, id)));
  assert.deepEqual(materialsInUse(state), taken);
  for (const material of materials) {
    assert.equal(neededInFamily(state, material.family).includes(material), taken.includes(material), material.id);
  }
});

test('no two packages share an id, nor one with anything a duck wears', () => {
  const ids = [...packages, ...styleKinds.flatMap(kind => kind.options)].map(thing => thing.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.throws(() => packageById('nothing'));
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
