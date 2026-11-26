// Draws abstract gradient PNGs for the demo seed, so the repo needs no image
// files and the seed needs no network. Not used by the app itself.
import { deflateSync } from "node:zlib";

type Rgb = [number, number, number];

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Buffer {
  const typeAndData = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  typeAndData.copy(out, 4);
  out.writeUInt32BE(crc32(typeAndData), 8 + data.length);
  return out;
}

function encodePng(width: number, height: number, rgb: Uint8Array): Uint8Array<ArrayBuffer> {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // colour type: RGB
  const rows = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    rows[y * (width * 3 + 1)] = 0; // filter: none
    rgb.subarray(y * width * 3, (y + 1) * width * 3).forEach((v, i) => (rows[y * (width * 3 + 1) + 1 + i] = v));
  }
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", new Uint8Array()),
  ]);
  return new Uint8Array(png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer);
}

/** A diagonal two-colour gradient with soft glowing circles. `seed` varies the circles. */
export function gradientPng(width: number, height: number, from: Rgb, to: Rgb, seed = 1): Uint8Array<ArrayBuffer> {
  const glows = [0, 1, 2].map((i) => ({
    x: ((seed * 37 + i * 53) % 100) / 100,
    y: ((seed * 61 + i * 29) % 100) / 100,
    r: 0.18 + ((seed + i) % 3) * 0.08,
  }));
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const v = y / height;
      const t = Math.min(1, Math.max(0, u * 0.65 + v * 0.35));
      let light = 0;
      for (const g of glows) {
        const dx = (u - g.x) * (width / height);
        const dy = v - g.y;
        light += 0.35 * Math.exp(-(dx * dx + dy * dy) / (g.r * g.r));
      }
      for (let c = 0; c < 3; c++) {
        const base = from[c]! + (to[c]! - from[c]!) * t;
        rgb[(y * width + x) * 3 + c] = Math.min(255, Math.round(base + (255 - base) * light));
      }
    }
  }
  return encodePng(width, height, rgb);
}
