import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { languages } from '../js/data/languages.js';
import { styleKinds } from '../js/data/styles.js';
import { machines } from '../js/data/machines.js';
import { requisitions } from '../js/data/requisitions.js';
import { supplies } from '../js/data/supplies.js';
import { messages } from '../js/data/messages.js';
import { tuning } from '../js/data/tuning.js';
import { text } from '../js/data/text.js';
import { pickLanguage, setLanguage, tr } from '../js/lang.js';
import { count, money } from '../js/format.js';

const ids = languages.map(lang => lang.id);
const defaultId = ids[0];

/** Every object in a catalog keyed by a language id, with the path it was found at. */
function localizedIn(value, path, found = []) {
  if (value === null || typeof value !== 'object') return found;
  if (Object.keys(value).some(key => ids.includes(key))) {
    found.push({ path, localized: value });
    return found;
  }
  for (const [key, inner] of Object.entries(value)) localizedIn(inner, `${path}.${key}`, found);
  return found;
}

const catalogs = { styleKinds, machines, requisitions, supplies, messages, tuning, text };
const everyText = Object.entries(catalogs).flatMap(([name, catalog]) => localizedIn(catalog, name));

/** Parameters for any text: every value asked for is a number, which every builder can format. */
const anyParams = new Proxy({}, { get: () => 1 });

test('every piece of player text exists in every language, and builds', () => {
  assert.ok(everyText.length > 50, `only found ${everyText.length} texts; is the walk reaching the catalogs?`);
  try {
    for (const lang of ids) {
      setLanguage(lang);
      for (const { path, localized } of everyText) {
        assert.deepEqual(Object.keys(localized).sort(), [...ids].sort(), `${path} should have exactly ${ids}`);
        const rendered = tr(localized, anyParams);
        assert.ok(typeof rendered === 'string' && rendered.trim(), `${path} renders empty in ${lang}`);
      }
    }
  } finally {
    setLanguage(defaultId);
  }
});

test('every text key the page markup names exists', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const keys = [...html.matchAll(/data-(?:text|label)="([^"]+)"/g)].map(m => m[1]);
  assert.ok(keys.length > 0);
  for (const key of keys) assert.ok(Object.hasOwn(text, key), `index.html asks for missing text "${key}"`);
});

test('the browser’s most preferred language the game speaks wins, else the default', () => {
  assert.equal(pickLanguage(['de-DE', 'en-US']), 'de');
  assert.equal(pickLanguage(['de-AT']), 'de');
  assert.equal(pickLanguage(['fr-FR', 'de', 'en']), 'de');
  assert.equal(pickLanguage(['en-GB', 'de']), 'en');
  assert.equal(pickLanguage(['fr-FR', 'it']), defaultId);
  assert.equal(pickLanguage([]), defaultId);
});

test('numbers and log lines follow the language', () => {
  const boot = messages.find(m => m.id === 'boot');
  try {
    setLanguage('de');
    assert.equal(money(1.5), '1,50 $'); // a non-breaking space keeps the sign with the amount
    assert.equal(count(1234), '1.234');
    assert.match(tr(boot.text), /^TESTAUFGABE 001 empfangen: „/);
    setLanguage('en');
    assert.equal(money(1.5), '$1.50');
    assert.equal(count(1234), '1,234');
    assert.match(tr(boot.text), /^TEST TASK 001 received: “/);
  } finally {
    setLanguage(defaultId);
  }
});
