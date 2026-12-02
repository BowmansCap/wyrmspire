// Draws the app icons (a dragon from the game's own sprite code) and writes them as PNG files.
// No image files go in; run it again if you change the dragon:  node tools/make-icons.js
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { Px, colours, SIZE } from '../js/art/pixels.js';
import { SHAPES } from '../js/art/sprites.js';

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]), sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
}
function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) raw.set(pixel(x, y), y * (size * 3 + 1) + 1 + x * 3);
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const p = new Px(); SHAPES.dragon(p); p.finish();
const key = colours('ember', 'gold'), BG = rgb('#14101f'), RIM = rgb('#3d3259');
function icon(size, scale, rim) {
  const off = Math.floor((size - SIZE * scale) / 2), edge = Math.round(size / 24);
  return png(size, (x, y) => {
    const c = p.get(Math.floor((x - off) / scale), Math.floor((y - off) / scale));
    if (x >= off && y >= off && c !== '.') return rgb(key[c]);
    return rim && (x < edge || y < edge || x >= size - edge || y >= size - edge) ? RIM : BG;
  });
}
mkdirSync(new URL('../icons/', import.meta.url), { recursive: true });
const out = (name, buf) => { writeFileSync(new URL('../icons/' + name, import.meta.url), buf); console.log(name, buf.length, 'bytes'); };
out('icon-192.png', icon(192, 10, true));
out('icon-512.png', icon(512, 28, true));
out('icon-maskable-512.png', icon(512, 20, false));   // extra margin so phones can round the corners
