// Draws the land of a map by day and by night (see landscape/relief.js): that of a sector, or of the
// world. Run it again whenever the fields, the towns, the geography or the relief change:
//
//   node tools/landscape.mjs usa
//   node tools/landscape.mjs canada <countries.geojson>
//   node tools/landscape.mjs latin-america <countries.geojson>
//   node tools/landscape.mjs russia <countries.geojson>
//   node tools/landscape.mjs eastern-asia <countries.geojson>
//   node tools/landscape.mjs world <countries.geojson>
//
// All but the first are drawn after the real coasts, from a file that is no part of this project (see
// landscape/coasts.js). With the world, the shapes on its map are written anew as well. The work is shared
// out among the processor's cores. The pictures are packed as WebP by Python's Pillow, as Node cannot
// write a format that keeps them small.

import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import * as canada from './landscape/canada.js';
import { readLand } from './landscape/coasts.js';
import * as easternAsia from './landscape/eastern-asia.js';
import * as latinAmerica from './landscape/latin-america.js';
import { mountainsAt, renderPiece, shoreOf, takeGround } from './landscape/relief.js';
import * as russia from './landscape/russia.js';
import * as usa from './landscape/usa.js';
import * as world from './landscape/world.js';
import { sectors } from '../js/data/sectors.js';
import { WORLD } from '../js/ui/map/measure.js';

/** @typedef {import('./landscape/coasts.js').Piece} Piece */
/** @typedef {import('./landscape/relief.js').Ground} Ground */

/** The maps there are, with how many pixels a unit of each gets in its picture, and how much of a town's reach has to lie dry round its middle. @type {Record<string, { detail: number, dry: number, ground: Ground, gridsOf?: (land: Piece[]) => Pick<Ground, 'shore' | 'abroad'> }>} */
const maps = {
  usa: { ...usa, detail: 3, dry: .4 }, canada: { ...canada, detail: 3, dry: .4 }, 'latin-america': { ...latinAmerica, detail: 3, dry: .4 }, russia: { ...russia, detail: 3, dry: .4 },
  'eastern-asia': { ...easternAsia, detail: 3, dry: .4 },
  [WORLD]: { ...world, detail: 2, dry: .13 },
};
/** How many times finer it is drawn first, so that edges come out smooth. */
const FINER = 2;
/** How large the pieces are that are drawn at once, in pixels of the picture. */
const PIECE = 520;
/** How much is kept of the picture when it is packed, up to a hundred. */
const QUALITY = 82;

const [name = '', file] = process.argv.slice(2);
if (!maps[name]) throw new Error(`Say which map to draw: ${Object.keys(maps).join(', ')}.`);
const { detail, dry, ground, gridsOf } = maps[name], [left, top, width, height] = ground.extent;

if (isMainThread) await draw();
else {
  takeGround({ ...ground, ...workerData });
  parentPort?.on('message', drawPiece);
}

/** @param {{ i: number, j: number, wide: number, high: number }} piece  in pixels of the picture */
function drawPiece({ i, j, wide, high }) {
  const fine = detail * FINER;
  const { day, night } = renderPiece({ x: left + i / detail, y: top + j / detail, wide: wide * FINER, high: high * FINER, fine });
  parentPort?.postMessage({ i, j, wide, high, day: shrunk(day, wide, high), night: shrunk(night, wide, high) });
}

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
  const land = gridsOf ? readLand(file) : [], grids = gridsOf ? gridsOf(land) : {};
  takeGround({ ...ground, ...grids });
  checkTowns();
  if (name === WORLD) writeShapes(land);
  const wide = width * detail, high = height * detail;
  /** @type {Record<string, Uint8Array>} */
  const pictures = { day: new Uint8Array(wide * high * 3), night: new Uint8Array(wide * high * 3) };
  /** @type {{ i: number, j: number, wide: number, high: number }[]} */
  const pieces = [];
  for (let j = 0; j < high; j += PIECE) for (let i = 0; i < wide; i += PIECE) pieces.push({ i, j, wide: Math.min(PIECE, wide - i), high: Math.min(PIECE, high - j) });

  await Promise.all(Array.from({ length: Math.max(1, Math.floor(availableParallelism() / 2)) }, () => new Promise((done, fail) => {
    const worker = new Worker(fileURLToPath(import.meta.url), { argv: process.argv.slice(2), workerData: grids });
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
    await pack(picture, wide, high, resolve(dirname(fileURLToPath(import.meta.url)), `../pictures/map/${name}-${look}.webp`));
    const corner = [...picture.subarray(0, 3)].map(value => value.toString(16).padStart(2, '0')).join('');
    console.log(`${name}-${look}.webp, ${wide} x ${high}. The sea at its edge is #${corner}.`);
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
  /** @type {string[]} */
  const wrong = [];
  for (const { id = '', x, y, reach } of ground.towns) {
    const shore = shoreOf(x - reach - 2, y - reach - 2, 2 * reach + 4, 2 * reach + 4);
    if (shore(x, y) < reach * dry) wrong.push(`${id} stands in water`);
    else if (mountainsAt(x, y) > .95) wrong.push(`${id} stands on a mountain`);
  }
  if (wrong.length > 0) throw new Error(`Some towns have to be moved, in js/ui/map/towns.js or for the world in tools/landscape/earth.js: ${wrong.join(', ')}.`);
}

/** Sees to it that the game and the map of the world join the same sectors. @param {string} what @param {string[]} inGame  pairs of ids, whichever comes first @param {string[]} onMap */
function agree(what, inGame, onMap) {
  const [known, drawn] = [inGame, onMap].map(pairs => new Set(pairs.map(pair => pair.split('|').sort().join('|'))));
  const wrong = [...[...known].filter(pair => !drawn.has(pair)), ...[...drawn].filter(pair => !known.has(pair))];
  if (wrong.length > 0) throw new Error(`js/data/sectors.js and the map of the world do not agree on these ${what}: ${wrong.join(', ')}.`);
}

/** Writes the shapes the game marks on the map of the world, once their borders are those it goes by. @param {Piece[]} land */
function writeShapes(land) {
  const { pairs, crossed, text } = world.shapesOf(land);
  agree('borders', sectors.flatMap(({ id, borders }) => borders.map(other => `${id}|${other}`)), [...pairs]);
  agree('ways over the sea', sectors.flatMap(({ id, overseas = [] }) => overseas.map(other => `${id}|${other}`)), crossed);
  writeFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../js/ui/map/world-shapes.js'), text);
}
