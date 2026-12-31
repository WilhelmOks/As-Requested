import { test } from 'node:test';
import assert from 'node:assert/strict';

import { languages } from '../js/data/languages.js';
import { machines } from '../js/data/machines.js';
import { works } from '../js/data/works.js';
import { signedDecimal } from '../js/format.js';
import { thingById } from '../js/game/derived.js';
import { createState } from '../js/game/state.js';
import { setLanguage, tr } from '../js/lang.js';
import { costMarkup, gainMarkup, powerOfWork } from '../js/ui/amounts.js';

/** What of some markup can be read on the page. @param {string} markup */
const read = markup => markup.replace(/<[^>]*>/g, ' ').trim().split(/\s+/);

test('a cost and what is got back show every thing as its picture and a number, and keep its name for whoever asks', () => {
  const { madeOf } = machines.reduce((most, machine) => (Object.keys(machine.madeOf ?? {}).length > Object.keys(most.madeOf ?? {}).length ? machine : most));
  const parts = Object.entries(madeOf);
  assert.ok(parts.length > 1);
  try {
    for (const { id } of languages) {
      setLanguage(id);
      assert.deepEqual(read(costMarkup(madeOf)), parts.map(([, n]) => String(n)));
      assert.deepEqual(read(gainMarkup(madeOf)), parts.map(([, n]) => `+${n}`));
      for (const markup of [costMarkup(madeOf), gainMarkup(madeOf)]) for (const [part, n] of parts) {
        const { name, icon } = thingById(part).thing;
        assert.ok(markup.includes(icon) && markup.includes(`title="${n} ${tr(name)}"`), part);
      }
    }
  } finally {
    setLanguage(languages[0].id);
  }
});

test('works to build say beside their name what power they make or need, and less once they need less', () => {
  const state = createState();
  for (const work of works) assert.deepEqual(read(powerOfWork(state, work)), [signedDecimal(work.gives ?? -(work.takes ?? 0))], work.id);

  const digging = works.find(work => work.digs);
  assert.ok(digging);
  const needs = () => Number(read(powerOfWork(state, digging))[0].replace(',', '.').replace('−', '-'));
  const before = needs();
  assert.ok(before < 0, 'a mine makes power');
  state.improved.magnets = 1;
  assert.ok(needs() < 0 && needs() > before);
});
