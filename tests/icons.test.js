import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { pictured } from '../js/data/icons.js';
import { improvements } from '../js/data/improvements.js';
import { machines } from '../js/data/machines.js';
import { materials } from '../js/data/materials.js';
import { requisitions } from '../js/data/requisitions.js';
import { timeIcon } from '../js/data/planning.js';
import { resistanceIcon } from '../js/data/resistance.js';
import { supplies } from '../js/data/supplies.js';
import { townIcon } from '../js/data/towns.js';
import { generator, powerIcon, works } from '../js/data/works.js';
import { yields } from '../js/data/yields.js';

test('all there is to have, buy and build has its picture, and no picture is left over; tools/icons.mjs draws them', () => {
  const things = [...supplies, ...materials, ...machines, ...requisitions, ...improvements, ...works, ...yields, generator];
  for (const { id, icon } of things) assert.ok(icon, `${id} has no icon`);
  const drawn = readdirSync(new URL('../pictures/icons/', import.meta.url)).map(file => file.replace('.webp', ''));
  assert.deepEqual([...new Set([...things.map(({ icon }) => icon), townIcon, powerIcon, resistanceIcon, timeIcon])].sort(), drawn.map(pictured).sort());
});
