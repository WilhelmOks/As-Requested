// Packs RGBA pixels into a PNG file. By default the pixels are stored, not compressed, which keeps
// this small and the same everywhere it runs, for pictures that stay in memory and never travel.
// A file that is to travel can bring its own compressor.

/**
 * @param {Uint8ClampedArray | Uint8Array} rgba  a row after another, four bytes to a pixel
 * @param {number} width @param {number} height
 * @param {(data: Uint8Array) => Uint8Array} [pack]  packs the filtered rows into a zlib stream
 * @returns {Uint8Array}
 */
export function encodePng(rgba, width, height, pack = stored) {
  if (rgba.length !== width * height * 4) throw new Error(`${width}×${height} pixels need ${width * height * 4} bytes, not ${rgba.length}.`);
  const row = width * 4 + 1;
  // Each row starts with its filter type: none.
  const raw = new Uint8Array(row * height);
  for (let y = 0; y < height; y++) raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), y * row + 1);

  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header[8] = 8; // bits per channel
  header[9] = 6; // red, green, blue, alpha

  return concat([
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    chunk('IHDR', header),
    chunk('IDAT', pack(raw)),
    chunk('IEND', new Uint8Array(0)),
  ]);
}

/** The largest block a stored deflate stream may hold. */
const BLOCK = 65535;

/** A zlib stream that stores `data` as it is. @param {Uint8Array} data */
function stored(data) {
  const blocks = Math.max(1, Math.ceil(data.length / BLOCK));
  const out = new Uint8Array(2 + data.length + blocks * 5 + 4);
  out[0] = 0x78; out[1] = 0x01;
  let at = 2;
  for (let b = 0; b < blocks; b++) {
    const piece = data.subarray(b * BLOCK, (b + 1) * BLOCK);
    out[at] = b === blocks - 1 ? 1 : 0;
    out[at + 1] = piece.length & 255; out[at + 2] = piece.length >> 8;
    out[at + 3] = ~piece.length & 255; out[at + 4] = (~piece.length >> 8) & 255;
    out.set(piece, at + 5);
    at += 5 + piece.length;
  }
  new DataView(out.buffer).setUint32(at, adler32(data));
  return out;
}

/** @param {string} type @param {Uint8Array} data */
function chunk(type, data) {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/** @param {Uint8Array[]} parts */
function concat(parts) {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

/** @param {Uint8Array} data */
function crc32(data) {
  let c = 0xFFFFFFFF;
  for (const byte of data) c = CRC_TABLE[(c ^ byte) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

/** @param {Uint8Array} data */
function adler32(data) {
  let a = 1, b = 0;
  for (const byte of data) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}
