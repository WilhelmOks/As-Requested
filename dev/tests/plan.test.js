import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { buyMachine, buyMaterial, buySupply, pickStyle, researchPattern, shipDuck } from '../js/game/actions.js';
import { shipBlocker, shopOpen, visibleMachines } from '../js/game/derived.js';
import { nextStep } from '../js/game/plan.js';
import { independence, opening } from '../js/data/plan.js';
import { machinesSold } from '../js/data/machines.js';
import { LAND } from '../js/data/requisitions.js';
import { styleKinds } from '../js/data/styles.js';
import { VINYL } from '../js/data/supplies.js';
import { tuning } from '../js/data/tuning.js';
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
  more: { do: state => shipDuck(state), there: () => true },
  make: { do: state => shipDuck(state), there: () => true },
  vinyl: { do: state => buySupply(state, VINYL) || shipDuck(state), there: state => shopOpen(state) && state.cardsShown.includes('supplies') },
  press: { do: state => buyMachine(state, 'press') || shipDuck(state), there: state => visibleMachines(state).some(m => m.id === 'press') },
  research: { do: state => researchPattern(state), there: state => state.cardsShown.includes('research') },
  style: {
    do: state => {
      wearFound(state);
      const blocker = shipBlocker(state);
      if (!blocker) shipDuck(state);
      else if ('supply' in blocker) buySupply(state, blocker.supply.id);
      else buyMaterial(state, blocker.material.id);
    },
    there: state => state.patterns.length > 0,
  },
};

test('a player who only does what the plan says gets from the first duck to a styled one', () => {
  const state = createState();
  const steps = [];
  while (state.styledMade === 0 && state.time < 600) {
    const { id } = nextStep(state);
    // The last step fills in wherever the next one's time has not come yet.
    if (id !== opening.at(-1).id && steps.at(-1) !== id) steps.push(id);
    assert.ok(follow[id], `nobody could follow the step "${id}"`);
    assert.ok(follow[id].there(state), `the step "${id}" names something that is not there yet`);
    follow[id].do(state);
    advance(state, 0.5);
  }
  assert.deepEqual(steps, opening.slice(0, -1).map(step => step.id), `by ${Math.round(state.time)} seconds`);
  assert.ok(state.styledMade > 0, `stuck at "${steps.at(-1)}"`);
});

/** A player past every step but those about patterns, who has made this many ducks. */
function beforePatterns(ducksMade) {
  const state = createState();
  state.ducksMade = ducksMade;
  state.batchesBought[VINYL] = 2;
  state.owned[machinesSold[0].id] = 1;
  return state;
}

/** Makes ducks by hand until the plan says something else, or far longer than it should take. @returns {number} how many */
function ducksUntilNext(state) {
  const { ducksMade } = state;
  const step = nextStep(state);
  while (nextStep(state) === step && state.ducksMade < ducksMade + 1000) {
    shipDuck(state, true);
    advance(state, 0.1);
  }
  return state.ducksMade - ducksMade;
}

/** Takes a player to the end of what the plan explains. @returns {number} for how many ducks the last step shows from then on */
function lastStepLasts(state) {
  state.patterns = ['red'];
  assert.equal(nextStep(state)?.id, 'style');
  state.styledMade = 1;
  advance(state, 0.1);
  assert.equal(nextStep(state)?.id, 'more');
  const n = ducksUntilNext(state);
  assert.equal(nextStep(state), null, `still there after ${n} ducks`);
  advance(state, 60);
  assert.equal(nextStep(state), null, 'it came back');
  return n;
}

test('told to make more once all is explained, a player has it in sight for as long whether that was early or late, and then no more', () => {
  const [early, late] = [70, 5000].map(ducksMade => lastStepLasts(beforePatterns(ducksMade)));
  assert.ok(early >= 50, `gone after ${early} ducks`);
  assert.ok(Math.abs(early - late) <= 1, `${early} early, ${late} late`);
});

test('being told to make more while the next step is not there yet takes nothing from how long it shows at the end', () => {
  const state = beforePatterns(tuning.shopOpensAfter);
  state.funds = -1e9; // never the money for research, so that its card takes its time to show
  advance(state, 0.1);
  assert.equal(nextStep(state)?.id, 'more');
  assert.ok(ducksUntilNext(state) >= 20, 'the gap is too short to tell');
  assert.equal(nextStep(state)?.id, 'research');
  assert.ok(Math.abs(lastStepLasts(state) - lastStepLasts(beforePatterns(70))) <= 1);
});

test('every step reads as a whole sentence in every language, with its price and place filled in', () => {
  const before = language();
  // With something there for every step that names what it is about.
  const state = createState();
  state.requisitions.push(LAND);
  state.fieldsTaken = ['venezuela', 'colombia'];
  state.works = { colombia: { 'mine-coal': 1 } };
  try {
    for (const { id } of languages) {
      setLanguage(id);
      for (const step of [...opening, ...independence]) {
        const line = tr(step.text, state);
        assert.match(line, /\.$/, `${step.id} in ${id}`);
        assert.doesNotMatch(line, /undefined|NaN|\[object|=>/, `${step.id} in ${id}`);
      }
    }
  } finally {
    setLanguage(before);
  }
});
