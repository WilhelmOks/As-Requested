import { test } from 'node:test';
import assert from 'node:assert/strict';

import { languages } from '../js/data/languages.js';
import { styleKinds } from '../js/data/styles.js';
import { packageSets } from '../js/data/packages.js';
import { machines } from '../js/data/machines.js';
import { requisitions } from '../js/data/requisitions.js';
import { supplies } from '../js/data/supplies.js';
import { messages } from '../js/data/messages.js';
import { news } from '../js/data/news.js';
import { tuning } from '../js/data/tuning.js';
import { text } from '../js/data/text.js';
import { fields, peopleNames, terrainNames } from '../js/data/fields.js';
import { works } from '../js/data/works.js';
import { yields } from '../js/data/yields.js';
import { materials } from '../js/data/materials.js';
import { counts } from '../js/data/counts.js';
import { improvements } from '../js/data/improvements.js';
import { pickLanguage, setLanguage, tr } from '../js/lang.js';
import { change, count, fullCount, money, priceTag, roughMoney, signedRate, wholeMoney } from '../js/format.js';
import { pageMarkup } from '../js/ui/page.js';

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

const catalogs = { styleKinds, packageSets, machines, requisitions, supplies, messages, news, tuning, text, counts, materials, improvements, land: [...fields.values()], terrainNames, peopleNames, works, yields };
const everyText = Object.entries(catalogs).flatMap(([name, catalog]) => localizedIn(catalog, name));

/**
 * Parameters for any text: every value asked for is a number, which every builder can format,
 * except an `option`, which names a style option by its id, a `pack`, which names a package research
 * finds, a `machine`, which names one with stages, an `improvement`, a `field` of the map, and a `name` or a `fuel`, which is text.
 */
const named = {
  option: styleKinds[0].options[0].id,
  pack: packageSets[0].packages[1].id,
  machine: machines.find(machine => machine.stages)?.id,
  improvement: improvements[0].id,
  field: [...fields.keys()][0],
  name: 'Name',
  fuel: 'Fuel',
};
const anyParams = new Proxy({}, { get: (_, key) => (Object.hasOwn(named, key) ? named[key] : 1) });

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
  const keys = [...pageMarkup.matchAll(/data-(?:text|label)="([^"]+)"/g)].map(m => m[1]);
  assert.ok(keys.length > 0);
  for (const key of keys) assert.ok(Object.hasOwn(text, key), `The page markup asks for missing text "${key}"`);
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
    assert.equal(fullCount(1_060_000.7), '1.060.000');
    assert.equal(money(12), '12,00 $');
    assert.equal(money(1234), '1.234,00 $');
    assert.match(tr(boot.text), /^TESTAUFGABE 001 empfangen: „/);
    setLanguage('en');
    assert.equal(money(1.5), '$1.50');
    assert.equal(count(1234), '1,234');
    assert.equal(money(12), '$12.00');
    assert.equal(wholeMoney(11.49), '$11');
    assert.equal(wholeMoney(11.5), '$12');
    assert.deepEqual([0.5, 0.99, 1, 12.4, 12.5].map(roughMoney), ['$0.50', '$0.99', '$1', '$12', '$13'], 'cents only below a dollar');
    assert.deepEqual([8, 7.5, 7.999].map(priceTag), ['$8', '$7.50', '$8.00'], 'a price is never rounded to look whole');
    assert.deepEqual([1.2, 0.5, 2, 2.5, 155.57].map(change), ['+20%', '−50%', '+100%', '+150%', '+15,457%']);
    assert.deepEqual([2.6, -2.6, 1, 0.4, -0.4, 0.999, 0.004].map(signedRate),
      ['+$3', '−$3', '+$1', '+$0.40', '−$0.40', '+$1.00', '$0.00']);
    assert.match(tr(boot.text), /^TEST TASK 001 received: “/);
  } finally {
    setLanguage(defaultId);
  }
});
