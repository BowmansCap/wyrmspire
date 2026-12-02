// A tiny pixel-drawing kit. Sprites are built in code on a 16x16 grid of single-letter colour keys,
// shaded and outlined automatically, then painted to a canvas once and cached.
//
// Colour keys:  a = the sprite's main colour     d = its second colour
//               b / c and e / f are made by shade(): the dark and light tones of a and d
//               w bone, g stone, h pale stone, k near-black, r red, y gold, n brown, m dark brown,
//               l leaf green, u blue, p violet, o outline, . empty
// Every colour comes from PALETTE: twelve ramps of three tones, so the whole game shares 37 colours.
export const SIZE = 16;

export const RAMPS = {
  ember:   ['#7a2e1e', '#c4583c', '#f0905a'],
  red:     ['#6a1e2a', '#c44a4a', '#f08080'],
  gold:    ['#8a6a1e', '#e0b040', '#f8e08a'],
  moss:    ['#2e5a2e', '#6fae4a', '#b0e07a'],
  teal:    ['#1e5a56', '#3cb090', '#8ae0c8'],
  cyan:    ['#2a5a7a', '#6ac4e0', '#c0f0f8'],
  blue:    ['#2a3a8a', '#5a7af0', '#a0b8f8'],
  violet:  ['#3c2a6a', '#9a7af0', '#c8b0f8'],
  magenta: ['#6a2a5a', '#c45a9a', '#f0a0d0'],
  brown:   ['#4a3424', '#8a6a4a', '#c4a078'],
  bone:    ['#8a8070', '#d8d0b8', '#f4f0e0'],
  stone:   ['#3a3350', '#7a7490', '#b8b4c8'],
};
export const OUTLINE = '#14101f';
const FIXED = {
  o: OUTLINE, k: '#14101f', w: RAMPS.bone[2], g: RAMPS.stone[1], h: RAMPS.stone[2], r: RAMPS.red[1], y: RAMPS.gold[1],
  n: RAMPS.brown[1], m: RAMPS.brown[0], l: RAMPS.moss[1], u: RAMPS.blue[1], p: RAMPS.violet[1],
};

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
// The ramp whose tones sit closest to any colour (so data files can keep using free hex colours)
export function rampFor(hex) {
  if (RAMPS[hex]) return RAMPS[hex];
  const [r, g, b] = rgb(hex);
  let best = null, bestD = Infinity;
  for (const ramp of Object.values(RAMPS)) {
    for (const tone of ramp) {
      const [x, y, z] = rgb(tone), d = (r - x) ** 2 + (g - y) ** 2 + (b - z) ** 2;
      if (d < bestD) { bestD = d; best = ramp; }
    }
  }
  return best;
}

export class Px {
  constructor() { this.g = Array.from({ length: SIZE }, () => Array(SIZE).fill('.')); }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) this.g[y][x] = c; return this; }
  get(x, y) { return x >= 0 && y >= 0 && x < SIZE && y < SIZE ? this.g[y][x] : '.'; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  // Rows of given widths, centred on column cx (default the middle). The quickest way to draw a symmetric shape.
  rows(y, widths, c, cx = 8) { widths.forEach((w, i) => { if (w > 0) this.rect(Math.round(cx - w / 2), y + i, w, 1, c); }); return this; }
  disc(cx, cy, r, c) { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) this.set(cx + x, cy + y, c); return this; }
  line(x0, y0, x1, y1, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
    for (let i = 0; i <= n; i++) this.set(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c);
    return this;
  }
  // Left half of a symmetric drawing: strings up to 8 wide, mirrored onto the right half.
  half(y, lines) {
    lines.forEach((row, j) => { for (let i = 0; i < row.length && i < 8; i++) if (row[i] !== '.') { this.set(i, y + j, row[i]); this.set(15 - i, y + j, row[i]); } });
    return this;
  }
  // Light from the top left: edges of 'a' and 'd' areas pick up their light and dark tones.
  shade() {
    const src = this.g.map(r => [...r]), at = (x, y) => (x >= 0 && y >= 0 && x < SIZE && y < SIZE ? src[y][x] : '.');
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const c = src[y][x];
      if (c !== 'a' && c !== 'd') continue;
      const dark = at(x + 1, y) === '.' || at(x, y + 1) === '.', light = at(x - 1, y) === '.' || at(x, y - 1) === '.';
      if (dark) this.g[y][x] = c === 'a' ? 'b' : 'e'; else if (light) this.g[y][x] = c === 'a' ? 'c' : 'f';
    }
    return this;
  }
  outline() {
    const src = this.g.map(r => [...r]);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      if (src[y][x] !== '.') continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => { const v = src[y + j]?.[x + i]; return v && v !== '.'; })) this.g[y][x] = 'o';
    }
    return this;
  }
  finish() { return this.shade().outline(); }
  // Second animation frame: everything above the feet sinks one pixel, like a breath.
  bob(feet = 3) {
    const f = new Px();
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) f.g[y][x] = y >= SIZE - feet ? this.g[y][x] : (y > 0 ? this.g[y - 1][x] : '.');
    return f;
  }
  text() { return this.g.map(r => r.join('')).join('\n'); }
}

// The colour of every key for a sprite with these two ramps
export function colours(main, second = 'stone') {
  const A = rampFor(main), D = rampFor(second);
  return { ...FIXED, a: A[1], b: A[0], c: A[2], d: D[1], e: D[0], f: D[2] };
}

// Paint frames side by side and return a data URL. Colours: main ramp for a/b/c, second ramp for d/e/f.
const cache = new Map();
export function paint(frames, main, second = 'stone') {
  const key = frames.map(f => f.text()).join('|') + main + second;
  if (cache.has(key)) return cache.get(key);
  const key2 = colours(main, second);
  const cv = document.createElement('canvas');
  cv.width = SIZE * frames.length; cv.height = SIZE;
  const ctx = cv.getContext('2d');
  frames.forEach((f, n) => {
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const c = f.g[y][x];
      if (c === '.') continue;
      ctx.fillStyle = key2[c] || '#ff00ff';
      ctx.fillRect(n * SIZE + x, y, 1, 1);
    }
  });
  const url = cv.toDataURL();
  cache.set(key, url);
  return url;
}
