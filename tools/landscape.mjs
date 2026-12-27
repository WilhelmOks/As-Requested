// Draws the land of the map sketch by day and by night (see sketches/map/landscape/relief.js). Run it
// again whenever the fields, the towns, the geography or the relief change:
//
//   node tools/landscape.mjs
//
// The work is shared out among the processor's cores. The pictures are packed as WebP by Python's Pillow,
// as Node cannot write a format that keeps them small.

import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { mountainsAt, renderPiece, shoreOf } from '../sketches/map/landscape/relief.js';
import { EXTENT } from '../sketches/map/measure.js';
import { towns } from '../sketches/map/towns.js';

/** How many pixels a unit of the map gets in the picture. */
const DETAIL = 3;
/** How many times finer it is drawn first, so that edges come out smooth. */
const FINER = 2;
/** How large the pieces are that are drawn at once, in pixels of the picture. */
const PIECE = 520;
/** How much is kept of the picture when it is packed, up to a hundred. */
const QUALITY = 82;

const [left, top, width, height] = EXTENT;

if (isMainThread) await draw();
else parentPort?.on('message', ({ i, j, wide, high }) => {
  const fine = DETAIL * FINER;
  const { day, night } = renderPiece({ x: left + i / DETAIL, y: top + j / DETAIL, wide: wide * FINER, high: high * FINER, fine });
  parentPort?.postMessage({ i, j, wide, high, day: shrunk(day, wide, high), night: shrunk(night, wide, high) });
});

/** @param {Uint8ClampedArray} from @param {number} wide @param {number} high */
function shrunk(from, wide, high) {
  const out = new Uint8Array(wide * high * 3);
  for (let j = 0; j < high; j++) for (let i = 0; i < wide; i++) for (let c = 0; c < 3; c++) {
    let sum = 0;
    for (let v = 0; v < FINER; v++) for (let u = 0; u < FINER; u++) sum += from[((j * FINER + v) * wide * FINER + i * FINER + u) * 3 + c];
    out[(j * wide + i) * 3 + c] = Math.round(sum / (FINER * FINER));
  }
  return out;
}

async function draw() {
  checkTowns();
  const wide = width * DETAIL, high = height * DETAIL;
  /** @type {Record<string, Uint8Array>} */
  const pictures = { day: new Uint8Array(wide * high * 3), night: new Uint8Array(wide * high * 3) };
  /** @type {{ i: number, j: number, wide: number, high: number }[]} */
  const pieces = [];
  for (let j = 0; j < high; j += PIECE) for (let i = 0; i < wide; i += PIECE) pieces.push({ i, j, wide: Math.min(PIECE, wide - i), high: Math.min(PIECE, high - j) });

  await Promise.all(Array.from({ length: Math.max(1, Math.floor(availableParallelism() / 2)) }, () => new Promise((done, fail) => {
    const worker = new Worker(fileURLToPath(import.meta.url));
    const next = () => {
      const piece = pieces.pop();
      if (piece) return worker.postMessage(piece);
      worker.terminate();
      done(undefined);
    };
    worker.on('error', fail);
    worker.on('message', piece => {
      for (const [look, picture] of Object.entries(pictures)) for (let row = 0; row < piece.high; row++) {
        picture.set(piece[look].subarray(row * piece.wide * 3, (row + 1) * piece.wide * 3), ((piece.j + row) * wide + piece.i) * 3);
      }
      next();
    });
    next();
  })));

  await Promise.all(Object.entries(pictures).map(async ([look, picture]) => {
    await pack(picture, wide, high, resolve(dirname(fileURLToPath(import.meta.url)), `../sketches/map/landscape/${look}.webp`));
    const corner = [...picture.subarray(0, 3)].map(value => value.toString(16).padStart(2, '0')).join('');
    console.log(`${look}.webp, ${wide} x ${high}. The sea at its edge is #${corner}.`);
  }));
}

/** @param {Uint8Array} picture @param {number} wide @param {number} high @param {string} file */
function pack(picture, wide, high, file) {
  const packer = spawn('python', ['-I', '-c', `import sys
from PIL import Image
Image.frombytes('RGB', (${wide}, ${high}), sys.stdin.buffer.read()).save(sys.argv[1], quality=${QUALITY}, method=6)`, file], { stdio: ['pipe', 'inherit', 'inherit'] });
  packer.stdin.end(picture);
  return new Promise((done, fail) => {
    packer.on('error', fail);
    packer.on('exit', code => (code === 0 ? done(undefined) : fail(new Error(`${file} could not be packed; Python with Pillow is needed for it.`))));
  });
}

/** Sees to it that every town stands on dry and level ground. */
function checkTowns() {
  for (const { id, x, y, reach } of towns) {
    const shore = shoreOf(x - reach - 2, y - reach - 2, 2 * reach + 4, 2 * reach + 4);
    if (shore(x, y) < reach * .4) throw new Error(`The town in field ${id} stands in water; move it in sketches/map/towns.js.`);
    if (mountainsAt(x, y) > .9) throw new Error(`The town in field ${id} stands on a mountain; move it in sketches/map/towns.js.`);
  }
}
