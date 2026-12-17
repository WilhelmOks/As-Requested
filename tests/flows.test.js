import { test } from 'node:test';
import assert from 'node:assert/strict';

import { supplies, VINYL } from '../js/data/supplies.js';
import { materials } from '../js/data/materials.js';
import { machines } from '../js/data/machines.js';
import { requisitions } from '../js/data/requisitions.js';
import { styleKinds } from '../js/data/styles.js';
import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { takeBooked } from '../js/game/ledger.js';
import {
  buyMachine, buyMaterial, buyRequisition, buySupply, pickStyle, research, sellMachine, shipDuck, switchReorder,
} from '../js/game/actions.js';
import { accountPlace, flowRows } from '../js/ui/flows.js';
import { cardTitles, pageMarkup } from '../js/ui/page.js';

test('every bit of money the funds gain or lose is booked against an account', () => {
  const state = createState();
  state.funds = 100000;
  takeBooked(state);
  const before = state.funds;
  /** @type {import('../js/game/ledger.js').Booking[]} */
  const booked = [];
  const take = () => booked.push(...takeBooked(state));

  buySupply(state, VINYL);
  for (let i = 0; i < 3; i++) shipDuck(state);
  // A styled duck too: the first pattern found, worn in the paint it needs.
  research(state);
  const [pattern] = state.patterns;
  const kind = styleKinds.find(k => k.options.some(o => o.id === pattern));
  const paint = kind?.options.find(o => o.id === pattern)?.paint;
  assert.ok(kind && paint, 'the first pattern found is no colour, so no styled duck is sold here');
  buyMaterial(state, paint);
  assert.ok(pickStyle(state, kind.id, pattern));
  shipDuck(state);
  buyMachine(state, 'press');
  buyMachine(state, 'press');
  buyRequisition(state, requisitions[0].id);
  switchReorder(state, VINYL, true);
  take();
  for (let i = 0; i < 600; i++) {
    advance(state, 0.1);
    take();
  }
  sellMachine(state, 'press');
  take();

  const accounts = new Set(booked.map(b => b.kind === 'sale' ? `sale:${b.id}` : b.kind));
  for (const account of ['sale:plain', 'sale:styled', 'resale', 'supply', 'material', 'machine', 'pattern', 'requisition']) {
    assert.ok(accounts.has(account), `nothing was booked as "${account}", so this test does not cover it`);
  }
  const sum = booked.reduce((total, b) => total + b.amount, 0);
  assert.ok(Math.abs(sum - (state.funds - before)) < 1e-6, `booked ${sum}, but the funds moved by ${state.funds - before}`);
});

test('what costs nothing books nothing, and a take leaves nothing behind', () => {
  const state = createState();
  takeBooked(state);
  buyMachine(state, 'press', true);
  buySupply(state, VINYL, true);
  assert.deepEqual(takeBooked(state), []);
  state.funds = 1000;
  assert.ok(buySupply(state, VINYL));
  assert.equal(takeBooked(state).length, 1);
  assert.deepEqual(takeBooked(state), []);
});

test('every account has a place on a card of the page', () => {
  /** @type {import('../js/ui/flows.js').Account[]} */
  const accounts = [
    { kind: 'sale', id: 'plain' }, { kind: 'sale', id: 'styled' },
    ...supplies.map(s => ({ kind: /** @type {const} */ ('supply'), id: s.id })),
    ...materials.map(m => ({ kind: /** @type {const} */ ('material'), id: m.id })),
    ...machines.map(m => ({ kind: /** @type {const} */ ('machine'), id: m.id })),
    ...machines.filter(m => m.output).map(m => ({ kind: /** @type {const} */ ('resale'), id: m.id })),
    ...styleKinds.flatMap(k => k.options).filter(o => o.researchCost).map(o => ({ kind: /** @type {const} */ ('pattern'), id: o.id })),
    ...requisitions.map(r => ({ kind: /** @type {const} */ ('requisition'), id: r.id })),
  ];
  for (const account of accounts) {
    const { card, name } = accountPlace(account);
    assert.ok(cardTitles[card], `${account.kind} "${account.id}" sits on a card "${card}" the page does not have`);
    assert.ok(name, `${account.kind} "${account.id}" has no name`);
  }
});

test('the breakdown sums each card and side, income first, cards in page order', () => {
  const rows = flowRows([
    { account: { kind: 'machine', id: 'press' }, rate: -2 },
    { account: { kind: 'supply', id: VINYL }, rate: -1 },
    { account: { kind: 'sale', id: 'plain' }, rate: 4 },
    { account: { kind: 'resale', id: 'press' }, rate: 3 },
  ]);
  assert.deepEqual(rows.map(r => [r.level, r.depth, r.rate]), [
    ['side', 0, 7], ['card', 1, 4], ['account', 2, 4], ['card', 1, 3], ['account', 2, 3],
    ['side', 0, -3], ['card', 1, -1], ['account', 2, -1], ['card', 1, -2], ['account', 2, -2],
    ['net', 0, 4],
  ]);
});

test('income on one card only lists its accounts right under it', () => {
  const rows = flowRows([
    { account: { kind: 'sale', id: 'plain' }, rate: 1 },
    { account: { kind: 'sale', id: 'styled' }, rate: 2 },
    { account: { kind: 'supply', id: VINYL }, rate: -1 },
  ]);
  assert.deepEqual(rows.map(r => [r.level, r.depth, r.rate]), [
    ['side', 0, 3], ['account', 1, 1], ['account', 1, 2],
    ['side', 0, -1], ['card', 1, -1], ['account', 2, -1],
    ['net', 0, 2],
  ]);
});

test('the card titles are listed in the order the page shows the cards', () => {
  const onPage = [...pageMarkup.matchAll(/data-card="([a-z-]+)"/g)].map(m => m[1]);
  assert.deepEqual(Object.keys(cardTitles), onPage);
});
