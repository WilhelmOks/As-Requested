import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { buyMachine, buySupply, pickStyle, research, shipDuck } from '../js/game/actions.js';
import { shipBlocker, shopOpen, visibleMachines } from '../js/game/derived.js';
import { nextStep } from '../js/game/plan.js';
import { plan } from '../js/data/plan.js';
import { machines } from '../js/data/machines.js';
import { styleKinds } from '../js/data/styles.js';
import { VINYL } from '../js/data/supplies.js';
import { languages } from '../js/data/languages.js';
import { language, setLanguage, tr } from '../js/lang.js';

/** Puts on the bench duck the first pattern found, as a player told to use it would. */
function wearFound(state) {
  for (const kind of styleKinds) {
    const found = kind.options.find(option => state.patterns.includes(option.id));
    if (found) pickStyle(state, kind.id, found.id);
  }
}

/** What a player does who knows nothing but what each step says, and whether what it names is there to be found. */
const follow = {
  make: { do: state => shipDuck(state), there: () => true },
  vinyl: { do: state => buySupply(state, VINYL) || shipDuck(state), there: state => shopOpen(state) && state.cardsShown.includes('supplies') },
  press: { do: state => buyMachine(state, 'press') || shipDuck(state), there: state => visibleMachines(state).some(m => m.id === 'press') },
  research: { do: state => research(state), there: state => state.cardsShown.includes('research') },
  style: {
    do: state => {
      wearFound(state);
      const blocker = shipBlocker(state);
      if (blocker && 'supply' in blocker) buySupply(state, blocker.supply.id);
      else shipDuck(state);
    },
    there: state => state.patterns.length > 0,
  },
};

test('a player who only does what the plan says gets from the first duck to a styled one', () => {
  const state = createState();
  const steps = [];
  while (nextStep(state).id !== 'more' && state.time < 600) {
    const { id } = nextStep(state);
    if (steps.at(-1) !== id) steps.push(id);
    assert.ok(follow[id], `nobody could follow the step "${id}"`);
    assert.ok(follow[id].there(state), `the step "${id}" names something that is not there yet`);
    follow[id].do(state);
    advance(state, 0.5);
  }
  assert.deepEqual(steps, plan.slice(0, -1).map(step => step.id), `by ${Math.round(state.time)} seconds`);
  assert.ok(state.styledMade > 0, `stuck at "${steps.at(-1)}"`);
});

test('a player who has done all the plan explains is told to make more, and after a while nothing', () => {
  const state = createState();
  state.ducksMade = 80;
  state.styledMade = 1;
  state.batchesBought[VINYL] = 2;
  state.owned[machines[0].id] = 1;
  state.patterns = ['red'];
  assert.equal(nextStep(state)?.id, 'more');
  while (nextStep(state) && state.ducksMade < 5000) shipDuck(state, true);
  assert.equal(nextStep(state), null);
  const { ducksMade } = state;
  advance(state, 60);
  assert.ok(state.ducksMade >= ducksMade);
  assert.equal(nextStep(state), null, 'it came back');
});

test('a player who knows the way is told nothing', () => {
  const state = createState();
  state.ducksMade = 5000;
  state.styledMade = 10;
  state.batchesBought[VINYL] = 20;
  state.owned[machines[0].id] = 3;
  state.patterns = ['red'];
  assert.equal(nextStep(state), null);
});

test('every step reads as a whole sentence in every language, with its price and place filled in', () => {
  const before = language();
  try {
    for (const { id } of languages) {
      setLanguage(id);
      for (const step of plan) {
        const line = tr(step.text, createState());
        assert.match(line, /\.$/, `${step.id} in ${id}`);
        assert.doesNotMatch(line, /undefined|NaN|\[object|=>/, `${step.id} in ${id}`);
      }
    }
  } finally {
    setLanguage(before);
  }
});
