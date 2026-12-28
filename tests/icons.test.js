import { test } from 'node:test';
import assert from 'node:assert/strict';
import { improvements } from '../js/data/improvements.js';
import { machines } from '../js/data/machines.js';
import { materials } from '../js/data/materials.js';
import { requisitions } from '../js/data/requisitions.js';
import { supplies } from '../js/data/supplies.js';
import { works } from '../js/data/works.js';

test('all there is to have, buy and build has an icon of whole shapes', () => {
  for (const def of [...supplies, ...materials, ...machines, ...requisitions, ...improvements, ...works]) {
    assert.ok(def.icon, `${def.id} has no icon`);
    // Every shape of a drawing closes itself, so a quote or a bracket gone astray shows as a count
    // that no longer matches.
    assert.equal(def.icon.split('<').length, def.icon.split('/>').length, `${def.id}'s icon has a shape that does not close`);
  }
});
