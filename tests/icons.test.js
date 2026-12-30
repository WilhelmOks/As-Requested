import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { pictured } from '../js/data/icons.js';
import { machines } from '../js/data/machines.js';
import { materials } from '../js/data/materials.js';
import { requisitions } from '../js/data/requisitions.js';
import { supplies } from '../js/data/supplies.js';

test('all there is to have and buy has its picture, and no picture is left over; tools/icons.mjs draws them', () => {
  const things = [...supplies, ...materials, ...machines, ...requisitions];
  for (const { id, icon } of things) assert.ok(icon, `${id} has no icon`);
  const drawn = readdirSync(new URL('../pictures/icons/', import.meta.url)).map(file => file.replace('.webp', ''));
  assert.deepEqual([...new Set(things.map(({ icon }) => icon))].sort(), drawn.map(pictured).sort());
});
