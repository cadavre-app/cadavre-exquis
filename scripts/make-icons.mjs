// Renders the app icon (same shapes as apps/web/public/icon.svg) to PNG files
// without external dependencies. Usage: node scripts/make-icons.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const PURPLE = [0x6b, 0x2f, 0xd6];
const WHITE = [255, 255, 255];

// Shapes in a 512 coordinate space: [x, y, w, h, radius, color, opacity]
const SHAPES = [
  [112, 128, 288, 56, 20, WHITE, 0.35],
  [112, 208, 288, 56, 20, WHITE, 0.55],
  [112, 288, 288, 96, 24, WHITE, 1],
  [148, 322, 150, 14, 7, PURPLE, 1],
  [148, 346, 96, 14, 7, PURPLE, 0.6],
];

function inRoundRect(px, py, x, y, w, h, r) {
  if (px < x || py < y || px > x + w || py > y + h) return false;
  const cx = Math.min(Math.max(px, x + r), x + w - r);
  const cy = Math.min(Math.max(py, y + r), y + h - r);
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
}

function render(size, { maskable = false } = {}) {
  const s = size / 512;
  const px = Buffer.alloc(size * size * 4);
  const SS = 4; // supersampling
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let acc = [0, 0, 0, 0];
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = (i + (sx + 0.5) / SS) / s;
          const y = (j + (sy + 0.5) / SS) / s;
          // Background: full square for maskable icons, rounded otherwise.
          const bg = maskable || inRoundRect(x, y, 0, 0, 512, 512, 112);
          if (!bg) continue;
          let c = [...PURPLE];
          for (const [rx, ry, rw, rh, rr, col, op] of SHAPES) {
            if (inRoundRect(x, y, rx, ry, rw, rh, rr)) c = c.map((v, k) => v * (1 - op) + col[k] * op);
          }
          acc[0] += c[0];
          acc[1] += c[1];
          acc[2] += c[2];
          acc[3] += 255;
        }
      }
      const n = SS * SS;
      const o = (j * size + i) * 4;
      const a = acc[3] / n;
      px[o] = a ? Math.round(acc[0] / (acc[3] / 255)) : 0;
      px[o + 1] = a ? Math.round(acc[1] / (acc[3] / 255)) : 0;
      px[o + 2] = a ? Math.round(acc[2] / (acc[3] / 255)) : 0;
      px[o + 3] = Math.round(a);
    }
  }
  return encodePng(size, size, px);
}

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const out = new URL('../apps/web/public/', import.meta.url);
writeFileSync(new URL('icon-192.png', out), render(192, { maskable: true }));
writeFileSync(new URL('icon-512.png', out), render(512, { maskable: true }));
writeFileSync(new URL('badge-96.png', out), render(96));
console.log('Icons written.');
