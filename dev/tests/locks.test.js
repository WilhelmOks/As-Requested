import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { isForLand, openRequisitions, shopNeeds, visibleMachines } from '../js/game/derived.js';
import { hasCome, waitingCards } from '../js/game/cards.js';
import { improvementCost, openImprovements } from '../js/game/improvements.js';
import { nextLocks } from '../js/game/locks.js';
import { neededAmount } from '../js/game/unlocks.js';
import { counts, fieldWith } from '../js/data/counts.js';
import { fields, fieldsOf, HOME } from '../js/data/fields.js';
import { improvements, rawFor } from '../js/data/improvements.js';
import { machines as allMachines, machinesSold as machines } from '../js/data/machines.js';
import { ELECTRONICS } from '../js/data/materials.js';
import { packageSets } from '../js/data/packages.js';
import { patternResearch } from '../js/data/research.js';
import { LAND, requisitions } from '../js/data/requisitions.js';
import { FIRST } from '../js/data/sectors.js';
import { patterns } from '../js/data/styles.js';
import { VINYL } from '../js/data/supplies.js';
import { pageMarkup } from '../js/ui/page.js';

const things = [...machines, ...requisitions];
const lockOn = (state, count) => nextLocks(state).find(lock => lock.count.id === count);
const offered = state => [...visibleMachines(state), ...openRequisitions(state)].map(({ id }) => id);

/** Gives a game an amount of one of the counts, whatever it is. */
function gather(state, count, n) {
  const how = {
    'ducks-made': () => { state.ducksMade = n; },
    'ducks-sold': () => { state.ducksSold = n; },
    'vinyl-batches': () => { state.batchesBought[VINYL] = n; },
    'styled-made': () => { state.styledMade = n; },
    patterns: () => { state.patterns = patterns.slice(0, n).map(({ id }) => id); },
    packages: () => { state.packagesFound = packageSets.flatMap(({ packages: [, ...found] }) => found).slice(0, n).map(({ id }) => id); },
    'workshop-machines': () => { state.owned.stylist = n; },
    'fields-taken': () => { state.fieldsTaken = fieldsOf.get(FIRST).filter(id => id !== HOME).slice(0, n); },
    'basic-works': () => { for (const id of ['steelworks', 'concrete-works'].slice(0, n)) state.owned[id] = 1; },
    // Kept as when it was, so any time at all says there was some.
    'electronics-made': () => { if (n > 0) state.madeAt[ELECTRONICS] = n; },
    'value-upgrades': () => { state.requisitions = ['collector-value', 'unboxing'].slice(0, n); },
  }[count];
  if (how) return how();
  const sought = [...fields.values()].filter(({ yields }) => yields.some(found => fieldWith(found) === count));
  if (sought.length > 0) return void (state.fieldsTaken = [...state.fieldsTaken, ...sought.slice(0, n).map(({ id }) => id)]);
  if (machines.some(({ id }) => id === count)) state.owned[count] = n;
  else if (requisitions.some(({ id }) => id === count)) state.requisitions = Array(n).fill(count);
  else throw new Error(`The test does not know how to come by "${count}".`);
}

test('a fresh test tells of nothing but the ducks the shop opens after', () => {
  const locks = nextLocks(createState());
  assert.deepEqual(locks.map(({ count, have, goal }) => [count.id, have, goal]), [[shopNeeds.count, 0, neededAmount(shopNeeds)]]);
});

test('what a lock says is what it takes: one short of it a thing is not on offer, and with it, it is', () => {
  for (const { id, needs } of things) {
    const state = createState();
    // Every pattern, as the machines that make materials are only offered for those that take them.
    if (needs.count !== 'patterns') gather(state, 'patterns', Infinity);
    const goal = neededAmount(needs);
    gather(state, needs.count, goal - 1);
    assert.ok(!offered(state).includes(id), `${id} is on offer before ${goal} of ${needs.count}`);
    gather(state, needs.count, goal);
    assert.ok(offered(state).includes(id), `${id} is not on offer with ${goal} of ${needs.count}`);
  }
});

test('a lock stands in the card that has something new once it is reached', () => {
  for (const { needs } of things) {
    const state = createState();
    if (needs.count !== 'patterns') gather(state, 'patterns', Infinity);
    const goal = neededAmount(needs);
    gather(state, needs.count, goal - 1);
    const lock = lockOn(state, needs.count);
    if (!lock) continue; // another of the same resource is nearer, or the player has not met it
    const before = offered(state);
    gather(state, needs.count, goal);
    const come = things.filter(({ id }) => offered(state).includes(id) && !before.includes(id)).map(({ card }) => card);
    assert.ok(come.includes(lock.card), `${needs.count} ${goal} is told of in ${lock.card}, but unlocks something in ${come}`);
  }
});

test('the shop, before it has come, shows what it waits for in its own card', () => {
  const state = createState();
  assert.equal(lockOn(state, shopNeeds.count)?.card, 'shop');
  assert.equal(hasCome(state, 'shop'), false);
  gather(state, shopNeeds.count, neededAmount(shopNeeds));
  advance(state, 0.1);
  assert.equal(hasCome(state, 'shop'), true);
  assert.notEqual(lockOn(state, shopNeeds.count)?.card, 'shop');
});

test('the machines have come once one is on offer, and before that only what is locked there shows', () => {
  const state = createState();
  gather(state, 'ducks-made', neededAmount(shopNeeds));
  assert.equal(lockOn(state, 'ducks-made')?.card, 'machines');
  assert.equal(hasCome(state, 'machines'), false);
  gather(state, 'ducks-made', neededAmount(machines[0].needs));
  assert.equal(hasCome(state, 'machines'), true);
});

test('every card something can be locked in has a list for it on the page', () => {
  const lockedIn = new Set([...waitingCards, ...[...things, ...allMachines].map(({ card }) => card)]);
  const sections = pageMarkup.split('<section class="card ').slice(1);
  for (const card of lockedIn) {
    const section = sections.find(markup => markup.includes(`data-card="${card}"`));
    assert.ok(section?.split('</section>\n')[0].includes('data-locks'), `${card} has no list of what is locked in it`);
  }
});

test('of all that wait for the same thing only the next is told of, with as much as it takes', () => {
  // Patterns are listed with the furthest first, ducks with the nearest.
  for (const count of ['ducks-made', 'patterns']) {
    const goals = [shopNeeds, ...things.map(({ needs }) => needs)].filter(needs => needs.count === count).map(neededAmount);
    assert.ok(new Set(goals).size > 1, `too little waits for ${count} to tell`);
    for (let have = 1; have < Math.max(...goals); have++) {
      const state = createState();
      gather(state, count, have);
      const locks = nextLocks(state).filter(lock => lock.count.id === count);
      assert.deepEqual(locks.map(lock => [lock.have, lock.goal]), [[have, Math.min(...goals.filter(goal => goal > have))]]);
    }
  }
});

test('no resource is told of twice, not even machines of two kinds', () => {
  const state = createState();
  gather(state, 'patterns', Infinity);
  gather(state, 'workshop', 1);
  gather(state, 'ducks-made', 40);
  const kinds = machines.filter(({ id }) => things.some(({ needs }) => needs.count === id) && offered(state).includes(id));
  assert.ok(kinds.length > 1, 'there is only one kind of machine something waits for');
  const told = nextLocks(state).map(({ count }) => count.resource ?? count.id);
  assert.ok(told.includes('machines'));
  assert.deepEqual(told, [...new Set(told)]);
});

test('a lock never names what the player has not met, and does once they have', () => {
  const state = createState();
  state.ducksMade = 1000;
  const told = () => nextLocks(state).map(({ count }) => count.id);
  for (const count of ['patterns', 'styled-made', 'packages', 'workshop', 'stylist']) {
    assert.ok(things.some(({ needs }) => needs.count === count), `nothing waits for ${count}`);
    assert.ok(!told().includes(count), `${count} is given away`);
  }
  gather(state, 'patterns', 1);
  assert.ok(told().includes('patterns'));
  gather(state, 'styled-made', 1);
  assert.ok(told().includes('styled-made'));
  // The press stands first among the machines until it has unlocked what waits for it.
  gather(state, 'press', 2);
  gather(state, 'workshop', 1);
  assert.ok(told().includes('stylist'));
});

test('the money for research is told of from the first sale until research is there, also while there is none', () => {
  const state = createState();
  gather(state, 'ducks-made', neededAmount(shopNeeds));
  advance(state, 1);
  assert.equal(lockOn(state, 'funds'), undefined);

  state.ducksSold = 1;
  state.totalEarned = 1;
  assert.equal(lockOn(state, 'funds')?.goal, patternResearch.costs[0]);

  state.funds = patternResearch.costs[0];
  advance(state, 0.1);
  state.funds = 0;
  assert.equal(lockOn(state, 'funds'), undefined);
});

test('once everything is unlocked, nothing is locked any more', () => {
  const state = createState();
  for (const { id, all } of counts) if (id !== 'funds' && !requisitions.some(req => req.id === id)) gather(state, id, all ?? 1000);
  state.requisitions = requisitions.filter(req => req.id !== LAND).flatMap(req => Array(req.stages?.length ?? 1).fill(req.id));
  state.cardsShown = [...waitingCards];
  assert.ok(openRequisitions(state).some(req => req.id === LAND), 'the land is not on offer');
  assert.deepEqual(nextLocks(state), []);
});

/** A game on the AI's own land, with nothing made there yet. */
function onLand() {
  const state = createState();
  state.requisitions = [LAND];
  return state;
}

test('once the money is gone, the upgrades come back with the first field and what they are made of and research with the first electronics, and each shows so', () => {
  const state = onLand(), told = (/** @type {string} */ wanted) => nextLocks(state).filter(({ card }) => card === wanted).map(({ count, have }) => [count.id, have]);
  const takesElectronics = (/** @type {typeof improvements[number]} */ improvement) => Object.hasOwn(improvementCost(state, improvement), ELECTRONICS);
  assert.deepEqual(told('research'), [['fields-taken', 0], ['electronics-made', 0]]);
  assert.deepEqual(told('requisitions'), [['fields-taken', 0], ['basic-works', 0], ['electronics-made', 0]]);
  for (const card of ['research', 'requisitions']) assert.equal(hasCome(state, card), false, `${card} shows more than its locks`);
  gather(state, 'fields-taken', 1);
  assert.deepEqual([hasCome(state, 'requisitions'), told('requisitions')], [true, [['basic-works', 0], ['electronics-made', 0]]]);
  const atOnce = openImprovements(state);
  assert.ok(atOnce.length > 0 && atOnce.every(({ needs }) => needs?.count === 'fields-taken'), atOnce.map(({ id }) => id).join());
  gather(state, 'basic-works', Infinity);
  const open = openImprovements(state);
  assert.ok(open.length > atOnce.length && open.every(improvement => improvement.card === 'requisitions' && !takesElectronics(improvement)), open.map(({ id }) => id).join());
  assert.deepEqual([told('research'), told('requisitions')], [[['fields-taken', 1], ['electronics-made', 0]], [['electronics-made', 0]]]);
  gather(state, 'electronics-made', 1);
  const come = openImprovements(state).filter(improvement => !open.includes(improvement));
  assert.ok(come.every(takesElectronics) && new Set(come.map(({ card }) => card)).size === 2, come.map(({ id }) => id).join());
  assert.deepEqual([told('research'), told('requisitions')], [[['fields-taken', 1]], []], 'something from abroad is given away');
  // The planning waits for a good part of the first sector, but not for all of it.
  assert.ok(nextLocks(state)[0].goal < fieldsOf.get(FIRST).length - 1);
  gather(state, 'fields-taken', nextLocks(state)[0].goal);
  assert.ok(!told('research').some(([id]) => id === 'fields-taken') && openImprovements(state).some(({ id }) => id === 'planned-economy'));
});

test('on the land the machines show what the rest of them wait for, and each is there to be built once that is reached', () => {
  const state = onLand(), theirs = new Set(allMachines.filter(machine => isForLand(state, machine)).map(({ card }) => card));
  const told = () => nextLocks(state).filter(({ card }) => theirs.has(card));
  const goals = new Map(told().map(({ count, goal }) => [count.id, goal])), cardOf = new Map(told().map(({ count, card }) => [count.id, card]));
  assert.ok(goals.size > 1, 'too little is waited for to tell');
  for (const [id, goal] of goals) {
    const before = offered(state);
    gather(state, id, goal - 1);
    assert.ok(told().some(({ count, have }) => count.id === id && have === goal - 1), `${id} is not told of one short of it`);
    assert.deepEqual(offered(state), before);
    gather(state, id, goal);
    assert.ok(!told().some(({ count }) => count.id === id), `${id} is still told of`);
    const come = allMachines.filter(machine => offered(state).includes(machine.id) && !before.includes(machine.id));
    assert.ok(come.length > 0 && come.every(({ needs, card }) => needs.count === id && cardOf.get(id) === card), `${id} unlocks ${come.map(machine => machine.id)}`);
  }
  assert.deepEqual(allMachines.filter(machine => isForLand(state, machine) && !offered(state).includes(machine.id)), []);
});

test('with the way abroad, every improvement that takes land there is told of by it in its own card, and is on offer with the first such field', () => {
  const state = onLand();
  gather(state, 'basic-works', Infinity);
  gather(state, 'electronics-made', 1);
  state.fieldsTaken = fieldsOf.get(FIRST).filter(id => id !== HOME);
  const waiting = improvements.filter(improvement => !openImprovements(state).includes(improvement));
  assert.ok(new Set(waiting.map(({ card }) => card)).size > 1, 'too little waits for land to tell');
  assert.deepEqual(new Set(nextLocks(state).map(({ card, count }) => `${card} ${count.id}`)),
    new Set(waiting.map(improvement => `${improvement.card} ${fieldWith(improvement.yields ?? rawFor(improvement)[0])}`)));
  for (let locks = nextLocks(state); locks.length > 0; locks = nextLocks(state)) {
    const [{ card, count }] = locks, before = openImprovements(state);
    gather(state, count.id, 1);
    const come = openImprovements(state).filter(improvement => !before.includes(improvement));
    assert.ok(come.length > 0 && come.every(improvement => improvement.card === card), `${count.id} is told of in ${card}, but unlocks ${come.map(({ id }) => id)}`);
    assert.equal(nextLocks(state).length, locks.length - 1);
  }
  assert.deepEqual(improvements.filter(improvement => !openImprovements(state).includes(improvement)), []);
});
