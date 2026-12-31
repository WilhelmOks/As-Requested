import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { settle } from '../js/ui/dom.js';

const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '');

test('no line of a list that is written anew as a whole is animated, as all of them would be whenever one goes', () => {
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selectors, body]) => ({ selectors: selectors.split(',').map(one => one.trim()), body }));
  for (const line of ['.row', '.req', '.lock']) {
    const own = rules.filter(({ selectors }) => selectors.includes(line));
    assert.ok(own.length > 0, `the page has no ${line}`);
    assert.ok(own.every(({ body }) => !/\banimation/.test(body)), line);
  }
});

test('what comes back into sight has every animation in it over at once, however deep that is', () => {
  let left = 3;
  const animation = { finish: () => { left -= 1; } };
  settle(/** @type {any} */ ({ getAnimations: (/** @type {any} */ { subtree }) => (subtree ? [animation, animation, animation] : []) }));
  assert.equal(left, 0);
});
