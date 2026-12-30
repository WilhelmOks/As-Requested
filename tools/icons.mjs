// Draws the icons of all there is to have, buy and build from their models (see icons/), as a square
// picture each. Run it again whenever a model or the duck changes:
//
//   node tools/icons.mjs [<id> ...]
//
// Without an id it draws them all, sharing the work out among the processor's cores. The pictures are packed
// as WebP by Python's Pillow, as Node cannot write a format that keeps them small.

import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { draw } from './icons/draw.js';
import { improvements } from './icons/improvements.js';
import { machines } from './icons/machines.js';
import { materials } from './icons/materials.js';
import { signs, towns, works, yields } from './icons/plants.js';
import { requisitions } from './icons/requisitions.js';
import { supplies } from './icons/supplies.js';

/** How many pixels a side a picture has, enough for the largest one is shown at on a sharp screen. */
const SIDE = 128;
/** How many of them are left free all round. */
const FREE = 5;
/** How many times finer it is drawn first, so that edges come out smooth. */
const FINER = 2;
/** How much is kept of a picture when it is packed, up to a hundred. */
const QUALITY = 90;

const groups = [supplies, materials, machines, works, yields, towns, signs, requisitions, improvements], models = Object.assign({}, ...groups);
if (Object.keys(models).length < groups.reduce((sum, group) => sum + Object.keys(group).length, 0)) throw new Error('Two icons have the same id, so that one would take the place of the other.');

if (isMainThread) await drawAll();
else parentPort?.on('message', id => parentPort?.postMessage({ id, ...draw(models[id](), SIDE * FINER) }));

async function drawAll() {
  const asked = process.argv.slice(2), unknown = asked.filter(id => !models[id]);
  if (unknown.length > 0) throw new Error(`There is no icon called ${unknown.join(' or ')}.`);
  const ids = asked.length > 0 ? asked : Object.keys(models), left = [...ids];
  /** @type {{ id: string, width: number, height: number, rgba: Uint8ClampedArray }[]} */
  const drawn = [];
  await Promise.all(Array.from({ length: Math.min(ids.length, Math.max(1, Math.floor(availableParallelism() / 2))) }, () => new Promise((done, fail) => {
    const worker = new Worker(fileURLToPath(import.meta.url));
    const next = () => {
      const id = left.pop();
      if (id) return worker.postMessage(id);
      worker.terminate();
      done(undefined);
    };
    worker.on('error', fail);
    worker.on('message', icon => {
      drawn.push(icon);
      next();
    });
    next();
  })));
  await pack(drawn, resolve(dirname(fileURLToPath(import.meta.url)), '../pictures/icons'));
  console.log(`${drawn.length} icons drawn.`);
}

/** Fits every icon into its square and writes it. @param {{ id: string, width: number, height: number, rgba: Uint8ClampedArray }[]} icons @param {string} folder */
function pack(icons, folder) {
  mkdirSync(folder, { recursive: true });
  const packer = spawn('python', ['-I', '-c', `import sys
from PIL import Image
for line in sys.argv[2:]:
    name, wide, high = line.split()
    icon = Image.frombytes('RGBA', (int(wide), int(high)), sys.stdin.buffer.read(int(wide) * int(high) * 4)).convert('RGBa')
    icon = icon.crop(icon.getbbox())
    size = [max(1, round(side * ${SIDE - 2 * FREE} / max(icon.size))) for side in icon.size]
    square = Image.new('RGBa', (${SIDE}, ${SIDE}))
    square.paste(icon.resize(size, Image.LANCZOS), tuple((${SIDE} - side) // 2 for side in size))
    square.convert('RGBA').save(f'{sys.argv[1]}/{name}.webp', quality=${QUALITY}, method=6)`, folder, ...icons.map(({ id, width, height }) => `${id} ${width} ${height}`)], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (const { rgba } of icons) packer.stdin.write(rgba);
  packer.stdin.end();
  return new Promise((done, fail) => {
    packer.on('error', fail);
    packer.on('exit', code => (code === 0 ? done(undefined) : fail(new Error('The icons could not be packed; Python with Pillow is needed for it.'))));
  });
}
