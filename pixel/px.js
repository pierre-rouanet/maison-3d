// Petite boite a outils pixel art : tout est peint au pixel, aucune image externe.
export const S = 24;            // pixels par metre au sol
export const Z = 18;            // pixels par metre en hauteur (vue 3/4)

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(x, y = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// bruit de valeur lisse, 0..1
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), f = x - xi, g = y - yi;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const cache = new Map();
function col(h) {
  let v = cache.get(h);
  if (v === undefined) {
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    v = ((h.length > 7 ? n(7) : 255) << 24 | n(5) << 16 | n(3) << 8 | n(1)) >>> 0;
    cache.set(h, v);
  }
  return v;
}

export class Px {
  constructor(w, h) { this.w = Math.ceil(w); this.h = Math.ceil(h); this.d = new Uint32Array(this.w * this.h); }
  set(x, y, c) {
    x = Math.floor(x); y = Math.floor(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = col(c);
  }
  has(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[y * this.w + x] !== 0; }
  clear(x, y) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = 0; }
  rect(x, y, w, h, c) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c);
  }
  hl(x, y, w, c) { this.rect(x, y, w, 1, c); }
  vl(x, y, h, c) { this.rect(x, y, 1, h, c); }
  frame(x, y, w, h, c) { this.hl(x, y, w, c); this.hl(x, y + h - 1, w, c); this.vl(x, y, h, c); this.vl(x + w - 1, y, h, c); }
  ell(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
      if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) this.set(x, y, c);
  }
  line(x0, y0, x1, y1, c, t = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.rect(x0 + (x1 - x0) * i / n - (t - 1) / 2, y0 + (y1 - y0) * i / n, t, 1, c);
  }
  map(x, y, rows, pal, flip = false) {
    rows.forEach((r, j) => {
      for (let i = 0; i < r.length; i++) {
        const c = pal[r[i]];
        if (c) this.set(x + (flip ? this.w - 1 - i - 2 * x : i), y + j, c);
      }
    });
  }
  // assombrit (ombre portee bleutee) ou eclaircit un pixel deja peint
  shade(x, y, r, g = r, b = r) {
    x = Math.floor(x); y = Math.floor(y);
    if (!this.has(x, y)) return;
    const i = y * this.w + x, v = this.d[i];
    const q = (n, k) => Math.min(255, Math.round(n * k));
    this.d[i] = ((v >>> 24) << 24 | q(v >> 16 & 255, b) << 16 | q(v >> 8 & 255, g) << 8 | q(v & 255, r)) >>> 0;
  }
  outline(c) {
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++)
      if (!this.has(x, y) && (this.has(x - 1, y) || this.has(x + 1, y) || this.has(x, y - 1) || this.has(x, y + 1))) add.push(x, y);
    for (let i = 0; i < add.length; i += 2) this.set(add[i], add[i + 1], c);
    return this;
  }
  canvas() {
    const c = document.createElement('canvas');
    c.width = this.w; c.height = this.h;
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(this.d.buffer), this.w, this.h), 0, 0);
    return c;
  }
}

// meuble generique : dessus (profondeur d) + face avant (hauteur h), contour, arete claire
export function block(w, d, h, top, face, out = '#4a2a2c') {
  w = Math.round(w); d = Math.round(d); h = Math.round(h);
  const p = new Px(w, d + h);
  p.rect(0, 0, w, d, top[1]); p.hl(1, 1, w - 2, top[0]); p.vl(1, 1, d - 1, top[0]);
  if (h > 0) {
    p.rect(0, d, w, h, face[1]); p.hl(1, d, w - 2, face[0]); p.hl(1, d + h - 2, w - 2, face[2]);
  }
  p.frame(0, 0, w, d + h, out);
  for (const [x, y] of [[0, 0], [w - 1, 0]]) p.clear(x, y);
  return p;
}
