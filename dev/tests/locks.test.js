import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { openRequisitions, shopNeeds, visibleMachines } from '../js/game/derived.js';
import { hasCome, waitingCards } from '../js/game/cards.js';
import { nextLocks } from '../js/game/locks.js';
import { neededAmount } from '../js/game/unlocks.js';
import { counts } from '../js/data/counts.js';
import { machinesSold as machines } from '../js/data/machines.js';
import { ELECTRONICS } from '../js/data/materials.js';
import { packageSets } from '../js/data/packages.js';
import { patternResearch } from '../js/data/research.js';
import { LAND, requisitions } from '../js/data/requisitions.js';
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
    'basic-works': () => { for (const id of ['steelworks', 'concrete-works'].slice(0, n)) state.owned[id] = 1; },
    'electronics-made': () => { state.madeAt[ELECTRONICS] = n; },
    'value-upgrades': () => { state.requisitions = ['collector-value', 'unboxing'].slice(0, n); },
  }[count];
  if (how) return how();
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
  const lockedIn = new Set([...waitingCards, ...things.map(({ card }) => card)]);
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
