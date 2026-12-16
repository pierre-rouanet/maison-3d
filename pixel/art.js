// Sprites et decors, tous generes par le code.
import { S, Z, Px, block, rng, hash, noise } from './px.js';
import * as P from './plan.js';

const OUT = '#4a2a2c';
const OAK = ['#f0cb8a', '#dcae6a', '#b98248'];
const WOOD = ['#dba968', '#c68f50', '#a6733e', '#7a4e30'];
const RED = ['#d6543e', '#bb3c31', '#97292b', '#6b1d28'];
const TILE = ['#f6a267', '#e27a45', '#c45a35', '#8f3a2d'];
const WHITE = ['#fffdf2', '#eee6d8', '#c9bdb8'];
const STONE = ['#e3dbc9', '#cdc3b0', '#a89b8d'];
const STEEL = ['#e6edf2', '#b7c3cf', '#7f8da0'];
const BLACK = ['#5a5766', '#3a3745', '#25222f'];
const WALLTOP = ['#8a5a44', '#6e4336', '#4f2d2a'];
const PLASTER = ['#fff4dc', '#f3e2c2', '#d8bf9c'];

export const SEASONS = ['printemps', 'été', 'automne', 'hiver'];
const GRASS = [
  ['#9ad654', '#78bd43', '#5aa03a', '#3f8039'],
  ['#86c849', '#63ac3c', '#489038', '#2f7139'],
  ['#e0b552', '#c79a41', '#a87a37', '#835a33'],
  ['#ffffff', '#e6effa', '#c8d8ee', '#a3b9dc'],
];
const PINE = [
  ['#8ac252', '#5c9f47', '#3d7f44', '#2a5f43', '#1c4340'],
  ['#7bb54a', '#4f9342', '#357440', '#24563f', '#183c3c'],
  ['#93ad4b', '#6a8d41', '#49703c', '#31543b', '#203c38'],
  ['#ffffff', '#cfe0ee', '#5d8f74', '#37685c', '#1f4348'],
];
const ALB = [
  ['#c3ea6e', '#94cf52', '#68ad46', '#458840', '#2f653d'],
  ['#ade35c', '#7cc648', '#55a441', '#377f3d', '#265d3b'],
  ['#ffd768', '#f3ab42', '#d87c36', '#a95332', '#75382f'], null,
];
const TAM = [
  ['#f7c3d6', '#b4cf98', '#7fa97b', '#5a8569', '#3f6258'],
  ['#b6d69a', '#8fb984', '#6a9a72', '#4b7a62', '#345a52'],
  ['#f2d27a', '#d3a552', '#ab7a45', '#7d563d', '#563a36'], null,
];

const at = (c, x, y, base) => ({ c, x: Math.round(x), y: Math.round(y), base, w: c.width, h: c.height });
// pose un sprite : coin gauche x0 (m), bord sud y1 (m)
const put = (p, x0, y1, base = y1 * S) => at(p.canvas(), x0 * S, y1 * S - p.h, base);

/* ============================================================ SOL ============================================================ */
export function ground(season) {
  const { x0, y0, x1, y1 } = P.WORLD, g = GRASS[season], r = rng(5 + season);
  const p = new Px((x1 - x0) * S, (y1 - y0) * S);
  const X = (x) => (x - x0) * S, Y = (y) => (y - y0) * S;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) p.set(x, y, noise(x / 46, y / 34) + hash(x >> 1, y >> 1) * 0.1 > 0.68 ? mix(g[1], g[2], 0.3) : g[1]);
  // touffes
  const tufts = [['d..d', '.dd.'], ['.l..', 'ld.l', '.dd.'], ['d.d', '.d.'], ['l.', 'dl', '.d'], ['..d.', 'd.dd', '.dD.']];
  for (let i = 0; i < p.w * p.h / 95; i++) p.map(Math.floor(r() * p.w), Math.floor(r() * p.h), tufts[Math.floor(r() * 5)], { d: g[2], l: g[0], D: g[3] });
  // aiguilles de pin au pied des arbres
  for (const [tx, ty] of P.PINES) for (let i = 0; i < 150; i++) {
    const a = r() * 7, d = Math.sqrt(r()) * 34;
    const x = X(tx) + Math.cos(a) * d, y = Y(ty) + Math.sin(a) * d * 0.6;
    p.hl(x, y, 1 + r() * 3, season === 3 ? g[2] : ['#b98a4c', '#96693c', g[2]][Math.floor(r() * 3)]);
  }
  // fleurs, feuilles mortes, cailloux
  const fl = [['#ff8fb0', '#fff2a8', '#ffffff', '#b89cf0'], ['#ffe04f', '#ff7d5a', '#ffffff'], ['#e2612e', '#b8402c', '#f0c23e'], ['#ffffff']][season];
  for (let i = 0; i < 620; i++) {
    const x = Math.floor(r() * p.w), y = Math.floor(r() * p.h), c = fl[Math.floor(r() * fl.length)];
    if (season === 2) { p.rect(x, y, 2, 2, c); p.set(x + 2, y + 1, c); } else if (season < 2) {
      p.set(x + 1, y, c); p.set(x, y + 1, c); p.set(x + 2, y + 1, c); p.set(x + 1, y + 2, c); p.set(x + 1, y + 1, '#f6b63c'); p.vl(x + 1, y + 3, 2, g[3]);
    }
  }
  for (let i = 0; i < 90; i++) { const x = r() * p.w, y = r() * p.h; p.ell(x, y, 3, 2, '#8d8794'); p.ell(x - 0.6, y - 0.6, 2, 1.2, '#b9b4bd'); }

  // bande minerale a bords irreguliers
  const strip = (xa, xb, ya, yb, paint) => {
    const L = Math.round(X(xa)), R = Math.round(X(xb)), T = Math.round(Y(ya)), B = Math.round(Y(yb));
    for (let y = T; y < B; y++) {
      const e0 = L + Math.floor(noise(y / 5, 1) * 3), e1 = R - Math.floor(noise(y / 5, 9) * 3);
      for (let x = e0; x < e1; x++) p.set(x, y, x === e0 || x === e1 - 1 ? g[3] : paint(x - L, y - T, x, y));
    }
  };
  const slabs = (w, h, c) => (x, y) => {
    const row = Math.floor(y / h), xx = x + (row % 2) * (w >> 1), k = Math.floor(xx / w), u = ((xx % w) + w) % w, v = y % h;
    if (u === w - 1 || v === h - 1) return c[2];
    if (u === 0 || v === 0) return c[0];
    const n = hash(k, row); return n > 0.7 ? mix(c[1], c[0], 0.4) : n < 0.2 ? mix(c[1], c[2], 0.3) : hash(x, y) > 0.96 ? c[2] : c[1];
  };
  // rue
  const ry0 = Math.round(Y(22)), ry1 = Math.round(Y(26.4));
  for (let x = 0; x < p.w; x++) {
    const a = ry0 + Math.floor(noise(x / 6, 3) * 3), b = ry1 - Math.floor(noise(x / 6, 7) * 3);
    for (let y = a; y < b; y++) {
      const edge = y - a < 3 || b - y <= 3;
      p.set(x, y, y === a || y === b - 1 ? g[3] : edge ? (hash(x >> 1, y >> 1) > 0.5 ? '#b5a88f' : '#9c8f7b') : hash(x, y) > 0.95 ? '#8f8c9c' : hash(x, y) < 0.05 ? '#5f5c70' : '#74718a');
    }
    if (season === 3) for (let y = a + 3; y < b - 3; y++) if (noise(x / 14, y / 5) > 0.62) p.set(x, y, g[2]);
  }
  for (let x = 0; x < p.w; x += 46) p.rect(x, Math.round(Y(24.15)), 22, 2, '#d9d4d6');
  strip(0.2, 3.85, 10.2, 22.1, slabs(22, 14, STONE));
  strip(10.85, 12.15, 10.1, 22.1, slabs(15, 10, STONE));
  strip(-8.2, -3.2, 6.35, 9.85, (x, y) => ['#d8c8a2', '#c9b68f', '#b7a27d'][Math.floor(hash(x >> 1, y) * 3)]);

  // sols de la maison
  const floor = (a, b, c, d, f) => { for (let y = Math.round(Y(c)); y < Math.round(Y(d)); y++) for (let x = Math.round(X(a)); x < Math.round(X(b)); x++) p.set(x, y, f(x - Math.round(X(a)), y - Math.round(Y(c)))); };
  const parquet = (x, y) => {
    const row = Math.floor(y / 6), xx = x + Math.floor(hash(row, 3) * 60), k = Math.floor(xx / 34);
    if (y % 6 === 5) return '#c79757';
    if (xx % 34 === 0) return '#c79757';
    const n = hash(k, row); return y % 6 === 0 ? '#f4d498' : n > 0.66 ? '#edc685' : n < 0.3 ? '#e0b474' : '#e7bd7c';
  };
  const concrete = (x, y) => (x % 40 === 0 || y % 40 === 0 ? '#95909c' : hash(x >> 1, y >> 1) > 0.92 ? '#b7b2ba' : '#a8a3ae');
  floor(4.08, 17.88, 0.45, 7.14, parquet); floor(4.08, 10.51, 6.7, 9.86, parquet);
  floor(0.25, 3.63, 0.25, 6.2, concrete); floor(0, 3.63, 6.2, 10.31, slabs(22, 14, STONE));
  floor(4.08, 6.4, 3.94, 5.6, (x, y) => (x % 6 === 5 || y % 6 === 5 ? '#8fa6bd' : x % 6 === 0 || y % 6 === 0 ? '#4a7cab' : hash(Math.floor(x / 6), Math.floor(y / 6)) > 0.5 ? '#2c5584' : '#34618f'));
  floor(4.08, 6.4, 5.6, 6.71, (x, y) => (x % 20 === 19 || y % 13 === 12 ? '#c9b48e' : '#efe0c0'));
  p.frame(X(5.6), Y(6.2), 5, 4, '#9a927f');
  floor(8.2, 9.95, 4.88, 6.06, (x, y) => (x % 12 === 11 || y % 12 === 11 ? '#c9c0b6' : '#f0eadd'));
  const rug = (a, b, c, d, k) => {
    const x = Math.round(X(a)), y = Math.round(Y(c)), w = Math.round((b - a) * S), h = Math.round((d - c) * S);
    p.rect(x, y, w, h, k[1]); p.frame(x + 2, y + 2, w - 4, h - 4, k[2]); p.frame(x + 4, y + 4, w - 8, h - 8, k[0]);
    for (let j = 8; j < h - 7; j += 6) for (let i = 8 + (j % 12 ? 3 : 0); i < w - 7; i += 6) p.map(x + i, y + j, ['.a.', 'aba', '.a.'], { a: k[2], b: k[0] });
    for (let j = 0; j < h; j += 2) { p.set(x - 1, y + j, k[0]); p.set(x + w, y + j, k[0]); }
    p.hl(x, y + h, w, '#b98a50');
  };
  rug(14.65, 16.95, 3.95, 6.05, ['#fff3d6', '#e9d3ab', '#c98f6a']); rug(5.1, 6.85, 1.05, 2.85, ['#f3efe0', '#cfdcd0', '#7fa39a']);
  rug(4.85, 6.95, 7.25, 9.45, ['#f6e6c6', '#cf8f6a', '#9c5347']); rug(7.8, 9.6, 7.65, 9.6, ['#f3efe0', '#b7c8dc', '#7288b0']);
  p.rect(X(16.81), Y(5.3), 26, 27, '#4b4a5a'); p.frame(X(16.81), Y(5.3), 26, 27, '#34323f');

  // terrasses
  const deck = (a, b, c, d) => {
    const x = Math.round(X(a)), y = Math.round(Y(c)), w = Math.round((b - a) * S), h = Math.round((d - c) * S);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = Math.floor(i / 6), v = (j + Math.floor(hash(k, 8) * 50)) % 52;
      p.set(x + i, y + j, i % 6 === 5 || v === 0 ? '#7d5238' : i % 6 === 0 ? '#d6a26c' : hash(k, Math.floor((j + hash(k, 8) * 50) / 52)) > 0.5 ? '#c48b58' : '#b57d4e');
    }
    p.rect(x, y + h, w, 5, '#8a5a3c'); p.hl(x, y + h, w, '#e3b57f'); p.hl(x, y + h + 4, w, '#5a3630');
    for (let i = 5; i < w; i += 6) p.vl(x + i, y + h + 1, 3, '#6b4234');
    for (let i = -1; i <= w; i++) for (let j = 5; j < 8; j++) p.shade(x + i, y + h + j, 0.72, 0.75, 0.88);
  };
  deck(10.97, 18.33, 7.14, 10.14); deck(-3, 0, 6.2, 10.14);
  if (season === 3) for (let y = Math.round(Y(7.4)); y < Y(10.1); y++) for (let x = Math.round(X(11)); x < X(18.3); x++) if (noise(x / 13, y / 6) > 0.66) p.set(x, y, g[0]);

  // ombres portees
  const shadow = (cx, cy, rx, ry) => { for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) { const q = (x / rx) ** 2 + (y / ry) ** 2; if (q < 1 && (q < 0.8 || (x + y) % 2 === 0)) p.shade(X(cx) + x, Y(cy) + y, 0.66, 0.72, 0.84); } };
  P.PINES.forEach(([x, y]) => shadow(x + 0.5, y + 0.1, 40, 17));
  P.TAMARIS.forEach(([x, y]) => shadow(x + 0.2, y, 34, 14)); shadow(P.ALBIZIA[0] + 0.3, P.ALBIZIA[1] + 0.1, 60, 24);
  for (let y = Y(0); y < Y(7.4); y++) for (let x = 0; x < 20; x++) p.shade(X(18.33) + x, y + x * 0.5, 0.68, 0.74, 0.86);
  for (let x = X(3.63); x < X(10.96); x++) for (let j = 0; j < 4; j++) p.shade(x, Y(10.31) + j, 0.7, 0.74, 0.86);
  return at(p.canvas(), x0 * S, y0 * S, -1e9);
}
function mix(a, b, t) {
  const q = (i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0');
  return '#' + q(1) + q(3) + q(5);
}

/* ============================================================ MAISON, VUE EXTERIEURE ============================================================ */
const HX = 24, HY = 150;
function roofTile(X, Y, west, season) {
  const row = Math.floor(Y / 6), v = ((Y % 6) + 6) % 6, xx = X + (row % 2 ? 5 : 0), k = Math.floor(xx / 10), u = ((xx % 10) + 10) % 10;
  if (season === 3 && noise(X / 17, Y / 11) + noise(X / 5, Y / 4) * 0.25 > 0.42) return v === 5 ? '#b9cbe6' : v === 0 ? '#ffffff' : '#e4edf8';
  let t = v === 0 ? 1 : v === 1 ? 0 : v < 4 ? 1 : v === 4 ? 2 : 3;
  if (u === 0 && v > 0 && v < 4) t = 2;
  const n = hash(k, row);
  if (n > 0.93 && v === 2) t = 0; else if (n < 0.1 && t === 1) t = 2;
  if (!west && v > 1 && v < 4 && t < 2) t++;
  return TILE[t];
}
const woodFace = (X, Y) => {
  const b = Math.floor(X / 5), u = X % 5;
  if (u === 4) return WOOD[3]; if (u === 0) return WOOD[0];
  const n = hash(b, 2); if (hash(X, Math.floor(Y / 5)) > 0.93) return WOOD[2];
  return n > 0.6 ? WOOD[1] : n > 0.25 ? '#d09b5b' : '#b98449';
};
const redFace = (X, Y) => {
  const v = ((Y % 5) + 5) % 5, row = Math.floor(Y / 5);
  if (v === 4) return RED[3]; if (v === 0) return RED[0];
  if ((X + Math.floor(hash(row, 5) * 70)) % 58 === 0) return RED[3];
  return hash(Math.floor(X / 9), row) > 0.75 ? RED[2] : RED[1];
};
function winOutside(p, w, closed, lit) {
  const x = Math.round(w.a * S) + HX, W = Math.round((w.b - w.a) * S);
  const yb = (w.wall === 'S' ? 7.14 : 10.31) * S + HY, t = Math.round(yb - w.z1 * Z), b = Math.round(yb - w.z0 * Z), h = b - t;
  const g = lit ? ['#fff4bd', '#ffdc7a', '#f7b955'] : ['#c9ecf6', '#86c4e6', '#5597c9'];
  p.rect(x - 2, t - 2, W + 4, h + 4, OUT); p.rect(x - 1, t - 1, W + 2, h + 2, WHITE[1]);
  const n = 2, pw = (W - 2) / n;
  for (let i = 0; i < n; i++) {
    const px = Math.round(x + 1 + i * pw), q = Math.round(pw) - 1;
    p.rect(px, t + 1, q, h - 2, g[1]); p.hl(px, t + 1, q, g[2]);
    for (let j = 0; j < h - 2; j++) for (const o of [3, 4, 8]) { const xx = q - o + 6 - Math.floor(j * 0.7) + (w.bay ? 8 : 0); if (xx >= 0 && xx < q) p.set(px + xx, t + 1 + j, g[0]); }
  }
  const s = Math.round((h + 1) * closed);
  for (let j = 0; j < s; j++) p.hl(x - 1, t - 1 + j, W + 2, j % 3 === 2 ? WHITE[2] : j % 3 ? WHITE[1] : WHITE[0]);
  p.rect(x - 3, t - 5, W + 6, 5, WHITE[0]); p.hl(x - 3, t - 1, W + 6, WHITE[2]); p.frame(x - 4, t - 6, W + 8, 6, OUT);
  if (!w.bay) { p.rect(x - 3, b + 1, W + 6, 2, WHITE[0]); p.hl(x - 3, b + 3, W + 6, OUT); }
}
export function houseOutside(st) {
  const main = new Px(19.2 * S + HX, 8.3 * S + HY), wing = new Px(12 * S + HX, 11 * S + HY);
  const roof = (p, xa, xb, ya, yb, f, west) => {
    for (let X = Math.round(xa * S); X < Math.round(xb * S); X++) {
      const z = Math.round((f((X + 0.5) / S) + 0.22) * Z);
      for (let Y = Math.round(ya * S); Y < Math.round(yb * S); Y++) p.set(X + HX, Y - z + HY, roofTile(X, Y, west, st.season));
      const e = Math.round(yb * S) - z + HY;
      p.vl(X + HX, e, 5, RED[2]); p.set(X + HX, e, RED[0]); p.set(X + HX, e + 1, RED[1]); p.set(X + HX, e + 5, RED[3]);
      for (let j = 6; j < 10; j++) p.shade(X + HX, e + j, 0.62, 0.64, 0.78);
      p.set(X + HX, Math.round(ya * S) - z + HY - 1, TILE[3]);
    }
    // rives verticales
    for (const X of [Math.round(xa * S), Math.round(xb * S) - 1]) { const z = Math.round((f(X / S) + 0.22) * Z); p.vl(X + HX, Math.round(ya * S) - z + HY, (yb - ya) * S + 5, RED[3]); }
  };
  const ridge = (p, x, ya, yb, f) => {
    const X = Math.round(x * S) + HX, z = Math.round((f(x) + 0.26) * Z);
    for (let Y = Math.round(ya * S); Y < Math.round(yb * S); Y++) { const v = ((Y % 9) + 9) % 9, c = st.season === 3 ? ['#ffffff', '#e4edf8', '#b9cbe6'] : TILE; p.rect(X - 3, Y - z + HY, 6, 1, v === 8 ? TILE[3] : c[1]); p.set(X - 2, Y - z + HY, v === 8 ? TILE[3] : c[0]); p.set(X + 2, Y - z + HY, c[2]); }
  };
  const wall = (p, xa, xb, y, f, face) => {
    for (let X = Math.round(xa * S); X < Math.round(xb * S); X++) {
      const h = Math.round(f((X + 0.5) / S) * Z), B = y * S;
      for (let j = 0; j < h; j++) p.set(X + HX, Math.round(B) - 1 - j + HY, j < 3 ? STONE[j === 0 ? 2 : j === 2 ? 0 : 1] : face(X, Math.round(B) - 1 - j));
    }
  };
  const ov = 0.45;
  // --- corps principal
  wall(main, P.WING_RIDGE_X, 18.33, 7.14, P.roofMain, woodFace);
  for (const X of [18.33 * S - 1]) main.vl(X + HX, 7.14 * S - 53 + HY, 53, OUT);
  // porte d'entree rouge
  const dx = Math.round(11.1 * S) + HX, dy = Math.round(7.14 * S) + HY, dw = 17, dh = 39;
  main.rect(dx - 2, dy - dh - 2, dw + 4, dh + 2, OUT); main.rect(dx - 1, dy - dh - 1, dw + 2, dh + 1, WHITE[1]);
  if (st.door) { main.rect(dx, dy - dh, dw, dh, st.night && !st.lights.sejour ? '#2d2436' : '#7c5040'); main.rect(dx, dy - 9, dw, 9, '#d9ab6c'); main.rect(dx, dy - dh, 4, dh, RED[1]); main.vl(dx + 4, dy - dh, dh, RED[3]); } else {
    main.rect(dx, dy - dh, dw, dh, RED[1]); main.vl(dx, dy - dh, dh, RED[0]);
    main.frame(dx + 3, dy - dh + 4, dw - 6, 12, RED[3]); main.rect(dx + 4, dy - dh + 5, dw - 8, 10, st.night && st.lights.sejour ? '#ffdc7a' : '#86c4e6'); main.frame(dx + 3, dy - 18, dw - 6, 14, RED[2]);
    main.rect(dx + dw - 4, dy - 20, 2, 2, '#ffd86b');
  }
  // bandeau rouge au-dessus des baies
  for (let X = Math.round(12.4 * S); X < Math.round(17.6 * S); X++) for (let j = 0; j < 9; j++) main.set(X + HX, Math.round(7.14 * S - 2.42 * Z) - j + HY, j === 0 || j === 8 ? RED[3] : redFace(X, j));
  for (const k of ['S_baie1', 'S_baie2']) winOutside(main, P.WINDOWS[k], st.shut[k], st.night && st.lights.sejour);
  roof(main, P.RIDGE_X, 18.7, -0.45, 7.14 + ov, P.roofMain, false);
  roof(main, -0.12, P.RIDGE_X, -0.45, 7.14 + ov, P.roofMain, true);
  ridge(main, P.RIDGE_X, -0.45, 7.14 + ov, P.roofMain);
  // gouttiere + descente est
  main.vl(18.7 * S + HX, -0.45 * S - 53 + HY, 8 * S, STEEL[1]); main.vl(18.7 * S + HX + 1, -0.45 * S - 53 + HY, 8 * S, OUT);
  // conduit du poele
  const cx = Math.round(17.43 * S) + HX, cy = Math.round(5.85 * S - 3.5 * Z) + HY;
  main.rect(cx - 5, cy - 2, 11, 4, STEEL[1]); main.frame(cx - 6, cy - 3, 13, 6, OUT);
  main.rect(cx - 3, cy - 25, 7, 24, BLACK[1]); main.vl(cx - 2, cy - 25, 24, BLACK[0]); main.vl(cx + 4, cy - 25, 24, OUT); main.vl(cx - 4, cy - 25, 24, OUT);
  main.rect(cx - 6, cy - 30, 13, 4, STEEL[1]); main.hl(cx - 5, cy - 30, 11, STEEL[0]); main.frame(cx - 7, cy - 31, 15, 6, OUT);
  // --- aile des chambres + abri
  const xE = 11.02;
  wall(wing, 3.63, 10.96, 10.31, P.roofWing, redFace);
  wing.vl(3.63 * S + HX, 10.31 * S - 52 + HY, 52, OUT); wing.vl(10.96 * S + HX - 1, 10.31 * S - 53 + HY, 53, OUT);
  for (const k of ['S_bureau', 'S_chambre']) winOutside(wing, P.WINDOWS[k], st.shut[k], st.night && st.lights[P.WINDOWS[k].room]);
  for (let X = 0; X < 87; X++) { const h = Math.round(P.roofWing(X / S) * Z); for (let j = 0; j < h; j++) wing.set(X + HX, Math.round(10.31 * S) - 1 - j + HY, j > h * 0.55 ? '#2a1d33cc' : '#2a1d3377'); }
  roof(wing, P.WING_RIDGE_X, xE, 7.0, 10.31 + ov, P.roofWing, false);
  roof(wing, -0.12, P.WING_RIDGE_X, 7.0, 10.31 + ov, P.roofWing, true);
  for (let X = Math.round(-0.12 * S); X < xE * S; X++) wing.set(X + HX, 7 * S - Math.round((P.roofWing((X + 0.5) / S) + 0.22) * Z) + HY - 1, X < P.WING_RIDGE_X * S ? roofTile(X, 7 * S - 1, true, st.season) : TILE[3]);
  ridge(wing, P.WING_RIDGE_X, 7.0, 10.31 + ov, P.roofWing);
  for (const x of [0.02, 3.3]) { const X = Math.round(x * S) + HX, h = Math.round(P.roofWing(x) * Z) - 2; wing.rect(X, 10.31 * S - h + HY, 5, h, RED[1]); wing.vl(X, 10.31 * S - h + HY, h, OUT); wing.vl(X + 1, 10.31 * S - h + HY, h, RED[0]); wing.vl(X + 5, 10.31 * S - h + HY, h, OUT); }
  return { main: at(main.canvas(), -HX, -HY, 7.14 * S), wing: at(wing.canvas(), -HX, -HY, 10.31 * S) };
}

/* ============================================================ MAISON, VUE INTERIEURE ============================================================ */
export function wallsInside(st) {
  const out = [];
  const topOf = (p, w, d) => { p.rect(0, 0, w, d, WALLTOP[1]); p.hl(0, 0, w, WALLTOP[0]); p.vl(0, 0, d, WALLTOP[0]); p.vl(w - 1, 0, d, WALLTOP[2]); };
  const face = (p, d, w, h, deco) => {
    for (let x = 0; x < w; x++) for (let j = 0; j < h; j++) p.set(x, d + j, deco ? deco(x, j) : PLASTER[1]);
    p.hl(0, d, w, PLASTER[2]); if (h > 8) { p.hl(0, d + h - 4, w, PLASTER[0]); p.rect(0, d + h - 3, w, 3, '#c79a68'); } p.hl(0, d + h - 1, w, OUT);
  };
  for (const [x0, x1, y0, y1, h] of P.WALLS) {
    const w = Math.round((x1 - x0) * S), hh = Math.max(3, Math.round(h * Z)), y0p = Math.round(y0 * S), y1p = Math.round(y1 * S);
    const red = y1 > 10, bord = x0 === 4.97;
    for (let y = y0p; y < y1p;) {
      const e = y1p - y > 20 && y1p - y0p > 24 ? y + 10 : y1p, d = e - y, p = new Px(w, d + hh);
      topOf(p, w, d); p.hl(0, 0, w, y === y0p ? WALLTOP[0] : WALLTOP[1]); p.set(0, 0, WALLTOP[0]); p.set(w - 1, 0, WALLTOP[2]);
      face(p, d, w, hh, red ? (x, j) => redFace(x, j) : bord ? (x) => (x % 3 === 2 ? '#f0e2c4' : '#efe0c0') : null);
      p.vl(0, d, hh, PLASTER[2]);
      out.push(at(p.canvas(), x0 * S, y - hh, e)); y = e;
    }
  }
  // grand mur nord : garage puis habitation
  const gar = new Px(3.63 * S + 1, 6 + 32);
  topOf(gar, gar.w, 6); face(gar, 6, gar.w, 32, (x, j) => (j % 8 === 7 || (x + (Math.floor(j / 8) % 2) * 8) % 16 === 0 ? '#b9aaa2' : '#cfc2b6'));
  out.push(at(gar.canvas(), 0, 6 - 38, 6));
  const X0 = 3.63, W = Math.round((18.33 - X0) * S), D = 11, H = 45, n = new Px(W, D + H);
  topOf(n, W, D);
  const room = (x) => (x < 7.94 ? 0 : 1);
  face(n, D, W, H, (x, j) => { const m = X0 + x / S; return room(m) === 0 ? (x % 8 < 4 ? '#dfe8d8' : '#d3dfce') : m < 11.4 && j > 18 && j < H - 14 ? ((x + (j >> 2) % 2 * 4) % 8 === 0 || j % 4 === 0 ? '#d9d3c6' : '#fbf7ec') : PLASTER[1]; });
  for (const k of ['N_amis', 'N_cuisine', 'N_sejour']) {
    const w = P.WINDOWS[k], x = Math.round((w.a - X0) * S), ww = Math.round((w.b - w.a) * S), b = D + H - Math.round(w.z0 * Z), t = D + H - Math.round(w.z1 * Z), h = b - t;
    n.rect(x - 2, t - 2, ww + 4, h + 5, OUT); n.rect(x - 1, t - 1, ww + 2, h + 3, WHITE[0]);
    for (let j = 0; j < h; j++) for (let i = 0; i < ww; i++) {
      const sky = st.night ? ['#1d2350', '#2b3570', '#3c4a86'] : ['#8fd0f0', '#b4e2f4', '#d8f0f2'];
      const tree = noise((x + i) / 6, 4) * 9 + 4 > h - j;
      n.set(x + i, t + j, tree ? (st.night ? '#1b3146' : PINE[st.season === 3 ? 1 : st.season][(i + j) % 5 ? 2 : 1]) : st.night && hash(i + x, j) > 0.97 ? '#ffffff' : sky[Math.min(2, Math.floor(j / h * 3.4))]);
    }
    n.vl(x + (ww >> 1), t, h, WHITE[0]); n.vl(x + (ww >> 1) + 1, t, h, WHITE[2]);
    const s = Math.round(h * st.shut[k]); for (let j = 0; j < s; j++) n.hl(x, t + j, ww, j % 3 === 2 ? '#a9a3ad' : '#d5cfd2');
    n.rect(x - 3, b + 1, ww + 6, 2, WHITE[1]); n.hl(x - 3, b + 3, ww + 6, OUT);
    if (k !== 'N_cuisine') for (const s2 of [-9, ww + 3]) { const c = k === 'N_amis' ? ['#8fb3a8', '#6f958d'] : ['#e7b24d', '#c98d35']; n.rect(x + s2, t - 4, 6, h + 12, c[0]); n.vl(x + s2 + 2, t - 4, h + 12, c[1]); n.vl(x + s2 + 4, t - 4, h + 12, c[1]); n.frame(x + s2 - 1, t - 5, 8, h + 14, OUT); }
  }
  // hotte
  const hx = Math.round((10.42 - X0) * S); n.rect(hx + 4, D + 1, 8, 13, STEEL[1]); n.vl(hx + 5, D + 1, 13, STEEL[0]); n.frame(hx + 3, D, 10, 15, OUT); n.rect(hx, D + 14, 16, 4, STEEL[1]); n.hl(hx, D + 14, 16, STEEL[0]); n.frame(hx - 1, D + 13, 18, 6, OUT);
  // etagere bocaux + plante
  const ex = Math.round((8.14 - X0) * S);
  for (const j of [10, 21]) { n.rect(ex, D + j, 20, 2, OAK[1]); n.hl(ex, D + j + 2, 20, OAK[2]); }
  ['#c45a35', '#8fb36a', '#e7b24d', '#f4ecd8', '#7aa6c4'].forEach((c, i) => { n.rect(ex + 1 + i * 4, D + 16, 3, 5, c); n.hl(ex + 1 + i * 4, D + 16, 3, OUT); });
  n.ell(ex + 5, D + 6, 4, 3, '#4f9342'); n.ell(ex + 4, D + 5, 2, 1.5, '#8ac252'); n.rect(ex + 3, D + 8, 4, 2, '#c45a35'); for (let i = 0; i < 5; i++) n.rect(ex + 11 + i * 2, D + 4 + (i % 2), 2, 6 - (i % 2), ['#4a7cab', '#bb3c31', '#e7b24d', '#5aa03a', '#7a4e8a'][i]);
  // cadres au sejour
  const pic = (m, j, w, h, f) => { const x = Math.round((m - X0) * S); n.rect(x, D + j, w, h, WOOD[2]); n.frame(x - 1, D + j - 1, w + 2, h + 2, OUT); f(x + 2, D + j + 2, w - 4, h - 4); };
  pic(15.0, 9, 24, 17, (x, y, w, h) => { n.rect(x, y, w, h, '#f6c98a'); n.rect(x, y + 7, w, h - 7, '#4f93b8'); n.ell(x + 13, y + 6, 3, 3, '#fff0b0'); n.rect(x, y + 10, w, 3, '#e8c98a'); });
  pic(17.0, 11, 13, 14, (x, y, w, h) => { n.rect(x, y, w, h, '#fbf3df'); n.ell(x + 4.5, y + 5, 3, 3, '#bb3c31'); });
  out.push(at(n.canvas(), X0 * S, 0.45 * S - D - H, 0.45 * S));
  return out;
}

const leafy = (p, cx, cy, r, c, seed, n = 14) => { const q = rng(seed); for (let i = 0; i < n; i++) { const a = q() * 6.3, d = q() * r; const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.9; p.map(Math.floor(x), Math.floor(y), ['.a.', 'aab', '.b.'], { a: c[i > n * 0.6 ? 0 : 1], b: c[2] }); } };
const LEAF = ['#8fd05a', '#57a045', '#2f7340'];
function potPlant(h, r, seed) { const p = new Px(22, h + 12); leafy(p, 10, h * 0.5, r, LEAF, seed, 22); p.vl(10, h * 0.6, h * 0.5, LEAF[2]); p.rect(6, h + 1, 10, 8, TILE[2]); p.rect(5, h, 12, 3, TILE[1]); p.hl(6, h, 10, TILE[0]); p.outline(OUT); return p; }

export function furniture() {
  const out = [], add = (p, x0, y1, base) => { const s = put(p, x0, y1, base); out.push(s); return s; };
  const M = (m) => Math.round(m * S), QUARTZ = ['#ffffff', '#efe9de', '#d3cabf'];
  const solid = [];
  const box = (x0, x1, y0, y1, h, top, face, deco, sol = true) => {
    const p = block(M(x1 - x0), M(y1 - y0), h, top, face); if (deco) deco(p, M(x1 - x0), M(y1 - y0), h); if (sol) solid.push([x0, x1, y0, y1]); add(p, x0, y1); return p;
  };
  const doors = (p, w, d, h, n, c = OAK[2]) => { for (let i = 0; i < n; i++) { const x = Math.round(i * w / n); if (i) p.vl(x, d + 1, h - 2, OUT); p.hl(x + Math.round(w / n / 2) - 2, d + 3, 4, STEEL[2]); p.hl(x + 2, d + h - 4, w / n - 3, c); } };
  // --- cuisine
  box(8.04, 11.4, 0.45, 1.1, 16, QUARTZ, OAK, (p, w, d, h) => {
    doors(p, w, d, h, 6);
    p.rect(15, 3, 12, 8, STEEL[2]); p.frame(14, 2, 14, 10, STEEL[0]); p.vl(20, 0, 5, STEEL[1]); p.set(20, 5, OUT);
    p.rect(57, 2, 15, 11, BLACK[2]); for (const [x, y] of [[61, 5], [68, 5], [61, 10], [68, 10]]) { p.ell(x, y, 2.5, 2, BLACK[0]); p.set(x, y, BLACK[2]); }
    p.ell(65, 3, 4, 3, '#bb3c31'); p.ell(65, 2, 3, 1.5, '#e98a5a'); p.frame(59, 1, 1, 2, OUT);
    p.rect(38, 4, 9, 6, OAK[1]); p.frame(38, 4, 9, 6, OAK[2]); p.ell(42, 7, 3, 1.6, '#e8a24a');
  });
  box(8.04, 8.63, 1.1, 3.17, 0, QUARTZ, OAK, (p, w) => { p.vl(w - 2, 1, 47, OAK[1]); p.vl(w - 3, 1, 47, OAK[2]); for (const y of [9, 18, 27]) { p.ell(5, y, 2.5, 2.5, ['#e7b24d', '#f4ecd8', '#8fb36a'][y % 3]); p.frame(3, y - 3, 5, 1, OUT); } });
  box(8.04, 10.54, 3.17, 3.9, 14, OAK, PLASTER, (p, w, d) => {
    for (const x of [13, 27, 42]) p.vl(x, 1, d - 2, OUT);
    p.rect(43, 1, w - 44, d - 2, STEEL[1]); p.hl(43, 1, w - 44, STEEL[0]); p.vl(w - 4, 3, 5, STEEL[2]);
    p.rect(29, 2, 12, 5, BLACK[1]); p.hl(30, 3, 10, '#e8772e'); p.hl(30, 1, 10, STEEL[0]);
  });
  box(11.35, 12.35, 0.45, 2.42, 16, QUARTZ, OAK, (p, w, d, h) => {
    doors(p, w, d, h, 1); p.ell(14, 27, 7, 4.5, STEEL[2]); p.ell(14, 26, 6, 3.5, STEEL[0]);
    for (const [x, y, c] of [[11, 24, '#f09a2e'], [15, 23, '#d8452f'], [17, 26, '#a5c93a'], [13, 27, '#f0c23e']]) { p.ell(x, y, 2.4, 2.4, c); p.set(x - 1, y - 2, '#fff3c4'); }
    p.rect(17, 9, 4, 6, '#7aa6c4'); p.frame(16, 8, 6, 8, OUT); leafy(p, 18, 4, 4, ['#ff9ab5', '#e0607f', '#57a045'], 4, 9);
  });
  const stool = () => { const p = new Px(13, 19); p.vl(2, 6, 12, STEEL[2]); p.vl(10, 6, 12, STEEL[2]); p.vl(6, 8, 10, STEEL[1]); p.ell(6.5, 5, 6, 4, '#a5714a'); p.ell(6, 4, 4, 2, '#cf9a66'); return p.outline(OUT); };
  for (const y of [1.25, 1.85]) { add(stool(), 12.4, y + 0.25); solid.push([12.48, 12.82, y - 0.1, y + 0.2]); }
  // --- repas
  const bench = () => block(34, 9, 8, OAK, OAK);
  add(bench(), 14.55, 0.95); add(bench(), 14.55, 2.68); solid.push([14.55, 15.95, 0.5, 1.0], [14.55, 15.95, 2.3, 2.68]);
  box(14.45, 16.05, 1.12, 2.07, 11, OAK, OAK, (p, w, d, h) => {
    for (let x = 1; x < w - 1; x++) for (let j = 5; j < h - 0; j++) if (x > 4 && x < w - 5) p.clear(x, d + j);
    p.hl(4, d + 4, w - 8, OUT); p.rect(13, 3, 12, 15, '#f3ead6'); p.frame(13, 3, 12, 15, '#dcc9a5');
    for (const [x, y] of [[6, 6], [32, 6], [6, 16], [32, 16]]) { p.ell(x, y, 3.4, 2.6, '#ffffff'); p.ell(x, y, 2, 1.4, '#cfdce4'); }
    p.ell(19, 10, 4, 3, '#4a7cab'); p.ell(19, 9, 3, 2, '#d8452f'); p.set(18, 8, '#ffb07a');
  });
  const greta = (dir) => {
    const p = new Px(13, 23), Y = ['#f8d260', '#e0a92f', '#b07a24'];
    for (const x of [2, 10]) p.vl(x, 13, 9, OAK[2]);
    if (dir === 's') { p.rect(1, 2, 11, 10, Y[1]); p.hl(2, 2, 9, Y[0]); p.rect(1, 10, 11, 5, Y[0]); p.hl(1, 14, 11, Y[2]); } else {
      const e = dir === 'e'; p.rect(1, 10, 11, 5, Y[0]); p.hl(1, 14, 11, Y[2]); p.rect(e ? 1 : 8, 1, 4, 12, Y[1]); p.vl(e ? 1 : 11, 2, 10, Y[2]);
    } return p.outline(OUT);
  };
  for (const [d, x, y] of [['e', 14.12, 1.85], ['w', 16.38, 1.85], ['s', 16.62, 0.95], ['s', 17.3, 0.95]]) { add(greta(d), x - 0.27, y); solid.push([x - 0.2, x + 0.2, y - 0.35, y]); }
  // --- salon
  const SF = ['#cdbfa6', '#ac9c86', '#857566'], cush = (p, x, y, w, h) => { p.rect(x, y, w, h, SF[0]); p.frame(x, y, w, h, SF[2]); };
  {
    const w = M(16.55 - 13.9), a = new Px(w, 23 + 10); // retour, dossier au nord
    a.rect(0, 0, w, 33, SF[1]); a.hl(1, 1, w - 2, SF[0]); a.hl(1, 2, w - 2, SF[0]); a.hl(1, 6, w - 2, SF[2]);
    for (let i = 0; i < 3; i++) cush(a, 8 + i * 17, 7, 17, 17);
    a.rect(w - 6, 4, 6, 29, SF[1]); a.vl(w - 6, 4, 29, SF[2]); a.hl(w - 5, 4, 5, SF[0]); a.frame(0, 0, w, 33, OUT); a.hl(1, 25, w - 2, SF[2]);
    a.rect(w - 20, 8, 11, 9, TILE[2]); a.hl(w - 19, 8, 9, TILE[0]); a.frame(w - 21, 7, 13, 11, OUT);
    add(a, 13.9, 4.25); solid.push([13.9, 16.55, 3.35, 4.25]);
    const L = M(5.85 - 4.2), b = new Px(23, L + 9);
    b.rect(0, 0, 23, L + 9, SF[1]); b.vl(1, 0, L, SF[0]); b.vl(2, 0, L, SF[0]); b.vl(6, 0, L, SF[2]);
    cush(b, 7, 0, 16, 18); cush(b, 7, 17, 16, 17); b.rect(1, L - 6, 21, 6, SF[0]); b.hl(1, L - 7, 21, SF[2]); b.hl(1, L, 21, SF[2]);
    b.rect(9, 20, 10, 9, '#e7b24d'); b.hl(10, 20, 8, '#ffe08a'); b.frame(8, 19, 12, 11, OUT); b.vl(0, 0, L + 9, OUT); b.vl(22, 0, L + 9, OUT); b.hl(0, L + 8, 23, OUT);
    add(b, 13.9, 5.85); solid.push([13.9, 14.85, 4.2, 5.85]);
  }
  box(15.2, 16.3, 4.6, 5.25, 7, OAK, OAK, (p, w, d) => { p.rect(4, 3, 8, 5, '#34618f'); p.frame(4, 3, 8, 5, OUT); p.rect(5, 5, 7, 5, '#e7b24d'); p.frame(5, 5, 7, 5, OUT); p.ell(19, 7, 3.5, 2.6, WHITE[0]); p.ell(19, 7, 2, 1.3, '#8a5a3c'); p.rect(3, d + 3, w - 6, 3, '#8a5a3c'); });
  box(17.44, 17.86, 4.62, 5.02, 7, BLACK, BLACK, (p) => { for (let i = 0; i < 3; i++) { p.ell(2.5 + i * 2.8, 4, 1.8, 2.4, '#a9714a'); p.set(2 + i * 3, 3, '#e3b57f'); } });
  // --- salle de bain
  box(4.1, 4.88, 3.98, 4.28, 13, OAK, ['#f4d9a0', '#e6c283', '#c79a58'], (p, w, d, h) => { p.vl(w >> 1, d, h, OUT); p.set((w >> 1) - 3, d + 5, OUT); p.set((w >> 1) + 3, d + 5, OUT); p.rect(3, 1, 5, 4, '#b9d3d8'); p.rect(11, 1, 4, 4, '#97292b'); });
  box(4.97, 6.3, 5.05, 5.5, 0, ['#e08a5e', '#c8663f', '#97452f'], OAK, (p) => { p.ell(7, 5, 5, 3.6, '#97452f'); p.ell(7, 5.4, 4, 2.6, '#e8f1f2'); p.vl(7, 1, 3, STEEL[0]); p.rect(16, 2, 2, 4, '#6b3a24'); p.rect(19, 3, 2, 3, WHITE[0]); leafy(p, 25, 3, 3, LEAF, 5, 8); });
  { const p = new Px(8, 17); p.hl(0, 1, 8, STEEL[1]); p.rect(1, 2, 6, 13, '#e6c9b2'); p.vl(3, 2, 13, '#c9a58e'); p.frame(0, 1, 8, 15, OUT); add(p, 4.08, 4.98); }
  { const p = new Px(13, 30); p.vl(10, 3, 22, STEEL[1]); p.vl(11, 3, 22, STEEL[2]); p.hl(3, 3, 8, STEEL[1]); p.ell(3.5, 5, 3.5, 1.6, STEEL[0]); p.rect(8, 19, 4, 2, STEEL[0]); for (let i = 0; i < 3; i++) p.vl(1 + i * 2, 8 + i, 3, '#a9d8ee'); add(p.outline('#5a5a70'), 5.8, 6.42); }
  // --- WC
  { const p = new Px(12, 19); p.rect(1, 0, 10, 7, WHITE[0]); p.hl(1, 6, 10, WHITE[2]); p.ell(6, 11, 4.5, 5, WHITE[0]); p.ell(6, 11, 2.6, 3, '#b9d3e4'); p.rect(3, 15, 6, 3, WHITE[2]); add(p.outline(OUT), 9.0, 5.96); solid.push([9.05, 9.45, 5.6, 6]); }
  // --- chambre d'amis
  box(4.08, 4.7, 0.45, 3.82, 10, WHITE, WHITE, (p, w, d) => { for (let i = 1; i < 5; i++) p.hl(1, Math.round(i * d / 5), w - 2, WHITE[2]); p.vl(w - 3, 1, d - 1, WHITE[2]); });
  { const G = ['#9db08e', '#7b9072', '#5b6f5b'], w = 23, L = 48, p = new Px(w, L + 8); p.rect(0, 0, w, L + 8, G[1]); p.rect(w - 6, 1, 5, L - 1, G[0]); p.vl(w - 7, 0, L, G[2]);
    for (const y of [6, 23]) { p.rect(1, y, w - 8, 17, G[0]); p.frame(0, y, w - 6, 18, G[2]); } p.rect(1, 1, w - 2, 5, G[0]); p.rect(1, L - 7, w - 2, 6, G[0]); p.hl(1, L - 1, w - 2, G[2]);
    p.rect(1, 28, w - 8, 10, '#c9d8e2'); for (let y = 29; y < 38; y += 3) p.hl(1, y, w - 8, '#7a9cb5'); p.frame(0, 0, w, L + 8, OUT); add(p, 6.9, 2.95); solid.push([6.9, 7.85, 0.98, 2.95]); }
  const night = (x, y) => { box(x - 0.22, x + 0.22, y - 0.2, y + 0.2, 8, OAK, OAK, (p, w, d) => { p.hl(4, d + 3, 3, OUT); }); const l = new Px(11, 14); l.rect(5, 7, 2, 5, STEEL[1]); l.rect(1, 1, 9, 6, '#ffeec2'); l.hl(2, 1, 7, '#ffffff'); l.hl(1, 6, 9, '#e3bd84'); add(l.outline(OUT), x - 0.22, y - 0.2, y * S + 6); };
  night(7.6, 0.75); add(potPlant(22, 8, 9), 4.85, 1.0); solid.push([5.0, 5.5, 0.7, 1.0]);
  // --- bureau
  box(4.08, 4.48, 6.85, 9.84, 12, OAK, OAK, (p, w, d) => {
    for (let i = 1; i < 4; i++) p.hl(1, Math.round(i * d / 4), w - 2, OUT);
    const q = rng(3), C = ['#bb3c31', '#34618f', '#e7b24d', '#5aa03a', '#7a4e8a', '#f4ecd8', '#e2763c', '#2f7f86'];
    for (let y = 2; y < d * 0.74; y++) if (y % Math.round(d / 4) > 1) p.hl(3, y, 5, C[Math.floor(q() * 8)]);
    p.rect(1, d - 16, w - 2, 14, '#a9714a'); p.ell(5, d - 9, 3.8, 4.4, BLACK[2]); p.ell(5, d - 9, 1.4, 1.6, '#e2612e'); p.vl(8, d - 14, 6, STEEL[0]);
  });
  box(5.25, 6.05, 7.5, 9.15, 11, OAK, OAK, (p, w, d, h) => {
    for (let x = 3; x < w - 3; x++) for (let j = 4; j < h; j++) p.clear(x, d + j); p.hl(2, d + 3, w - 4, OUT);
    p.rect(3, 8, 3, 20, BLACK[2]); p.vl(6, 9, 18, '#7fd0f0'); p.vl(7, 10, 16, '#cdeffc'); p.rect(11, 12, 4, 12, WHITE[1]); p.frame(11, 12, 4, 12, WHITE[2]); p.rect(12, 27, 3, 3, '#5a5766');
    leafy(p, 5, 35, 3, LEAF, 12, 8); p.rect(3, 2, 2, 4, BLACK[1]); p.rect(4, 2, 5, 2, '#e7b24d');
  });
  { const p = new Px(15, 24); p.rect(6, 15, 3, 5, STEEL[2]); p.hl(2, 20, 11, BLACK[1]); p.set(2, 21, BLACK[2]); p.set(12, 21, BLACK[2]); p.ell(7, 13, 6, 4, BLACK[1]); p.ell(6.5, 12, 5, 2.6, BLACK[0]); p.rect(10, 2, 4, 12, BLACK[1]); p.vl(10, 3, 10, BLACK[0]); add(p.outline(OUT), 6.15, 8.65); solid.push([6.25, 6.65, 8.3, 8.6]); }
  // --- chambre
  box(8.22, 10.48, 6.85, 7.38, 16, OAK, OAK, (p, w, d, h) => doors(p, w, d, h, 5));
  {
    const w = M(10.42 - 8.5), L = M(9.82 - 7.5), p = new Px(w, L + 4); p.rect(0, 0, w, L + 4, OAK[1]); p.hl(1, 1, w - 2, OAK[0]); p.hl(1, L, w - 2, OAK[2]); p.hl(1, L + 1, w - 2, OAK[2]); p.frame(0, 0, w, L + 4, OUT);
    const t = 9, f = L - 18; p.rect(2, t, w - 4, f, WHITE[0]); p.frame(1, t - 1, w - 2, f + 2, OUT); const B = ['#a9c4dc', '#7f9fc4', '#5f7da8'];
    p.rect(2, t, w - 19, f, B[1]); p.rect(2, t, w - 19, 2, B[0]); p.vl(w - 18, t, f, B[2]); p.rect(w - 22, t, 4, f, WHITE[1]); for (let y = t + 5; y < t + f - 2; y += 7) for (let x = 5; x < w - 25; x += 7) p.map(x, y, ['.a.', 'a.a', '.a.'], { a: B[0] });
    p.hl(2, t + f - 2, w - 19, B[2]);
    for (const y of [t + 2, t + (f >> 1) + 1]) { p.rect(w - 14, y, 11, (f >> 1) - 4, '#ffffff'); p.frame(w - 14, y, 11, (f >> 1) - 4, WHITE[2]); }
    add(p, 8.5, 9.84, 9.6 * S); solid.push([8.5, 10.5, 7.5, 9.86]);
    for (const y of [7.78, 9.8]) { const l = new Px(11, 13); l.rect(4, 8, 4, 4, '#d9c5ae'); l.rect(1, 1, 9, 7, '#ffeec2'); l.hl(2, 1, 7, '#ffffff'); l.hl(1, 7, 9, '#e3bd84'); add(l.outline(OUT), 9.85, y, 9.7 * S); }
  }
  // --- garage
  box(0.35, 1.9, 0.3, 0.85, 13, WOOD, WOOD, (p, w, d, h) => { p.rect(4, 3, 8, 3, STEEL[1]); p.rect(12, 4, 5, 1, '#8a5a3c'); p.rect(22, 3, 9, 6, '#bb3c31'); p.frame(22, 3, 9, 6, OUT); p.hl(3, d + 6, w - 6, WOOD[3]); p.rect(6, d + 7, 8, 4, '#5f7da8'); p.rect(20, d + 7, 7, 4, '#e7b24d'); });
  { const p = new Px(42, 28), wheel = (x) => { p.ell(x, 19, 8, 8, BLACK[2]); p.ell(x, 19, 6, 6, '#a8a3ae'); p.line(x - 5, 19, x + 5, 19, STEEL[0]); p.line(x, 14, x, 24, STEEL[0]); }; wheel(9); wheel(32); p.line(9, 19, 15, 8, '#34618f', 2); p.line(15, 8, 27, 8, '#4a7cab', 2); p.line(27, 8, 21, 19, '#34618f', 2); p.line(9, 19, 21, 19, '#34618f', 2); p.line(15, 8, 21, 19, '#34618f', 2); p.line(27, 5, 32, 19, '#4a7cab', 2); p.rect(12, 4, 7, 2, BLACK[1]); p.rect(25, 3, 6, 2, BLACK[1]); add(p.outline(OUT), 0.5, 3.1); solid.push([0.55, 2.1, 2.7, 3.05]); }
  box(2.7, 3.5, 0.35, 0.95, 12, ['#e3b57f', '#cf9a62', '#a9744a'], ['#e3b57f', '#cf9a62', '#a9744a'], (p, w, d) => { p.rect((w >> 1) - 1, 0, 3, d + 5, '#f0d9a8'); });
  return { sprites: out, solid };
}

// poele : flamme animee si allume
export function stove(lit, f) {
  const p = new Px(15, 46); p.rect(6, 1, 4, 26, BLACK[1]); p.vl(6, 1, 26, BLACK[0]); p.ell(7.5, 27, 7, 4, BLACK[1]); p.ell(7, 26, 5, 2.4, BLACK[0]); p.rect(1, 27, 13, 15, BLACK[1]); p.vl(2, 28, 14, BLACK[0]); p.rect(3, 42, 2, 3, BLACK[2]); p.rect(10, 42, 2, 3, BLACK[2]);
  p.rect(3, 30, 9, 9, OUT); p.rect(4, 31, 7, 7, lit ? '#7a1f1d' : '#2c2833');
  p.hl(4, 37, 7, '#6b4234');
  if (lit) p.map(4, 31, [['...o...', '..oo...', '.ooyo..', '.oyyoo.', 'ooywyo.', 'oyywyoo'], ['....o..', '.o.oo..', '.ooyoo.', 'ooyyyo.', '.oywyoo', 'ooywyyo'], ['..o....', '..oo.o.', '.oyooo.', '.oyyyo.', 'oyywyoo', 'ooywwyo']][f % 3], { o: '#f07a28', y: '#ffc53d', w: '#fff6c9' });
  return put(p.outline(OUT), 17.1, 6.15);
}

/* ============================================================ JARDIN ============================================================ */
function canopy(p, blobs, ramp, seed, dens = 1) {
  const r = rng(seed); blobs.sort((a, b) => a[1] - b[1]);
  for (const [cx, cy, rx, ry] of blobs) {
    p.ell(cx, cy, rx, ry, ramp[4]); const n = Math.round(rx * ry * 0.42 * dens), dabs = [];
    for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()); dabs.push([cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry, Math.sin(a) * d * 0.95 + Math.cos(a) * d * 0.45 + (r() - 0.5) * 0.65]); }
    dabs.sort((a, b) => b[2] - a[2]);
    for (const [x, y, t] of dabs) { const k = t > 0.62 ? 4 : t > 0.22 ? 3 : t > -0.22 ? 2 : t > -0.72 ? 1 : 0; p.map(Math.floor(x) - 2, Math.floor(y) - 1, r() > 0.5 ? ['.aa.', 'aaab', '.bb.'] : ['.aaa', 'aab.', 'b...'], { a: ramp[k], b: ramp[Math.min(4, k + 1)] }); }
  }
}
export function pine(season, seed) {
  const r = rng(seed * 77 + 3), w = 104, h = 158, p = new Px(w, h), cx = 52, lean = (r() - 0.5) * 12, B = ['#c98a5c', '#a5683f', '#7d4832', '#553030'];
  for (let y = 40; y < h - 2; y++) {
    const t = (h - y) / h, x = cx + lean * t, half = 3.2 + (1 - t) * 2 + Math.max(0, y - h + 8) * 0.5;
    for (let i = -Math.ceil(half); i <= half; i++) { const u = i / half, n = hash(Math.floor((i + 20) / 2), Math.floor(y / 5 + i * 0.3)); p.set(x + i, y, n > 0.8 ? B[3] : u < -0.4 ? B[0] : u > 0.45 ? B[2] : B[1]); }
  }
  const tx = cx + lean * 0.72; p.line(tx, 62, tx - 22, 44, B[2], 3); p.line(tx, 56, tx + 22, 40, B[1], 3);
  const bl = [[tx, 22, 30, 14], [tx - 24, 33, 22, 11], [tx + 24, 31, 23, 11], [tx - 4, 39, 25, 11]]; for (const b of bl) { b[0] += (r() - 0.5) * 8; b[1] += (r() - 0.5) * 5; }
  canopy(p, bl, PINE[season], seed); p.outline('#1b2236');
  return { p, ax: cx, ay: h - 3 };
}
function branches(p, cx, base, tips, B, th) { for (const [x, y, kx, ky] of tips) { p.line(cx, base, kx, ky, B[1], th); p.line(kx, ky, x, y, B[1], th - 2); p.line(cx - 1, base, kx - 1, ky, B[0], 1); } }
export function albizia(season) {
  const p = new Px(170, 122), cx = 85, B = ['#b3a596', '#8b7d74', '#5f545a'];
  p.rect(cx - 5, 84, 10, 35, B[1]); p.vl(cx - 4, 84, 35, B[0]); p.vl(cx + 4, 84, 35, B[2]); p.hl(cx - 7, 118, 14, B[2]);
  branches(p, cx, 88, [[28, 46, 62, 66], [66, 34, 76, 60], [110, 36, 94, 62], [142, 48, 108, 68]], B, 6);
  if (ALB[season]) {
    canopy(p, [[85, 30, 46, 20], [42, 42, 34, 16], [128, 42, 34, 16], [85, 48, 44, 15]], ALB[season], 31);
    if (season === 1) { const r = rng(8); for (let i = 0; i < 80; i++) { const x = 14 + r() * 140, y = 12 + r() * 44; if (p.has(x | 0, y | 0)) p.map(x | 0, y | 0, ['p.p', '.w.', 'pPp'], { p: '#ff9cc0', P: '#e5618f', w: '#ffe6ef' }); } }
  } else for (const [x, y] of [[28, 46], [66, 34], [110, 36], [142, 48]]) { for (const d of [-14, -5, 6, 15]) { p.line(x, y, x + d, y - 14, B[1]); p.line(x - 1, y - 1, x + d, y - 15, '#ffffff'); } }
  p.outline(season === 3 ? '#4a4458' : '#1f2c38'); return { p, ax: cx, ay: 118 };
}
export function tamaris(season, seed) {
  const p = new Px(92, 96), cx = 46, B = ['#8f6a52', '#694839', '#47302f'];
  branches(p, cx, 93, [[20, 46, 34, 70], [44, 34, 44, 64], [70, 44, 58, 68]], B, 5);
  if (TAM[season]) {
    canopy(p, [[24, 44, 19, 18], [46, 28, 24, 21], [69, 42, 19, 18], [47, 50, 22, 15]], TAM[season], seed);
    const r = rng(seed); if (season === 0) for (let i = 0; i < 130; i++) { const x = 6 + r() * 80, y = 8 + r() * 52; if (p.has(x | 0, y | 0)) p.map(x | 0, y | 0, ['.p', 'pw', 'P.'], { p: '#ff9ec4', P: '#dd6a9b', w: '#ffdbe8' }); }
  } else for (const [x, y] of [[20, 46], [44, 34], [70, 44]]) for (const d of [-10, -3, 5, 11]) { p.line(x, y, x + d, y - 18, B[1]); p.set(x + d, y - 19, '#ffffff'); p.line(x + d * 0.5 - 1, y - 9, x + d - 1, y - 18, '#ffffff'); }
  p.outline('#262a3c'); return { p, ax: cx, ay: 93 };
}
export const stand = (t, x, y) => at(t.p.canvas(), x * S - t.ax, y * S - t.ay, y * S);

export function fence(gates, season) {
  const out = [], solid = [], WD = ['#d29a66', '#ad7548', '#7f5038'], WL = ['#f3e2bd', '#d9c49b', '#b39b79'], snow = season === 3;
  const panel = (w, gate) => { // panneau est-ouest
    const p = new Px(w, gate ? 26 : 29), o = gate ? 2 : 1;
    if (!gate) { p.rect(0, 20, w, 9, WL[1]); p.rect(0, 18, w, 3, WL[0]); p.hl(0, 21, w, WL[2]); p.hl(0, 28, w, '#8a755f'); for (let x = 7; x < w; x += 15) p.vl(x, 22, 6, WL[2]); }
    for (const y of gate ? [2, 7, 12, 17] : [2, 7, 12]) { p.rect(0, y, w, 4, WD[1]); p.hl(0, y, w, WD[0]); p.hl(0, y + 4, w, OUT); p.hl(0, y - 1, w, OUT); if (snow && y === 2) p.rect(0, 0, w, 2, '#ffffff'); }
    for (const x of gate ? [0, w - 5] : [0, w - 5]) { p.rect(x, 0, 5, gate ? 25 : 19, WD[1]); p.vl(x + 1, 0, gate ? 25 : 19, WD[0]); p.frame(x, 0, 5, gate ? 26 : 20, OUT); if (snow) p.hl(x, 0, 5, '#ffffff'); }
    return p;
  };
  const slice = (d, post) => { // tranche nord-sud
    const p = new Px(6, d + 25); p.rect(1, 0, 4, d, WD[1]); p.vl(1, 0, d, WD[0]); p.vl(0, 0, d, OUT); p.vl(5, 0, d, OUT); p.rect(0, d, 6, 17, WD[2]); p.vl(0, d, 17, OUT); p.vl(5, d, 17, OUT); p.hl(0, d + 5, 6, OUT); p.hl(0, d + 10, 6, OUT); p.rect(0, d + 16, 6, 9, WL[1]); p.hl(0, d + 16, 6, WL[0]);
    if (post) { p.rect(1, 0, 4, 4, WD[0]); p.frame(0, 0, 6, 5, OUT); } if (snow) p.rect(1, 0, 4, d, '#ffffff'); return p;
  };
  for (let k = 0; k < P.FENCE.length - 1; k++) {
    const [ax, ay] = P.FENCE[k], [bx, by] = P.FENCE[k + 1];
    if (ay === by) {
      let runs = [[Math.min(ax, bx), Math.max(ax, bx)]];
      if (ay > 0) for (const g of Object.values(P.GATES)) runs = runs.flatMap(([a, b]) => (g.a > a && g.b < b ? [[a, g.a], [g.b, b]] : [[a, b]]));
      for (const [a, b] of runs) { const n = Math.max(1, Math.round((b - a) / 2)); for (let i = 0; i < n; i++) { const x0 = Math.round((a + (b - a) * i / n) * S), x1 = Math.round((a + (b - a) * (i + 1) / n) * S); const s = panel(x1 - x0 + 4); out.push(at(s.canvas(), x0, ay * S - s.h + 3, ay * S)); } solid.push([a, b, ay - 0.12, ay + 0.12]); }
    } else {
      const y0 = Math.min(ay, by), y1 = Math.max(ay, by), n = Math.round((y1 - y0) * S / 8);
      for (let i = 0; i < n; i++) { const t = (i + 1) / n, ya = y0 + (y1 - y0) * i / n, yb = y0 + (y1 - y0) * t, x = ay < by ? ax + (bx - ax) * t : bx + (ax - bx) * t; const s = slice(Math.round(yb * S) - Math.round(ya * S), i % 6 === 0); out.push(at(s.canvas(), x * S - 3, yb * S - s.h, yb * S)); solid.push([x - 0.12, x + 0.12, ya, yb]); }
    }
  }
  for (const [k, g] of Object.entries(P.GATES)) {
    const y = 21.25, w = Math.round((g.b - g.a) * S);
    if (!gates[k]) { const s = panel(w, true); out.push(at(s.canvas(), g.a * S, y * S - 24, y * S)); solid.push([g.a, g.b, y - 0.1, y + 0.1]); } else {
      for (const x of k === 'portail' ? [g.a, g.b - 0.2] : [g.a]) { const d = k === 'portail' ? 40 : 28; for (let i = 0; i < d; i += 7) { const p = new Px(5, 7 + 21); p.rect(0, 0, 5, 7, WD[1]); p.vl(1, 0, 7, WD[0]); p.rect(0, 7, 5, 21, WD[2]); p.hl(0, 12, 5, OUT); p.hl(0, 17, 5, OUT); p.hl(0, 27, 5, OUT); p.vl(0, 0, 28, OUT); p.vl(4, 0, 28, OUT); out.push(at(p.canvas(), x * S, y * S - d + i - 21, y * S - d + i + 7)); } }
    }
  }
  return { sprites: out, solid };
}

export function garden(season) {
  const out = [], solid = [], M = (m) => Math.round(m * S);
  const add = (p, x0, y1, base) => out.push(put(p, x0, y1, base));
  for (const [x, y] of P.BEDS) {
    const p = block(26, 64, 8, WOOD, WOOD), SO = ['#8a5a3e', '#6b4030', '#4b2b28']; p.rect(3, 3, 20, 58, SO[1]); p.frame(2, 2, 22, 60, OUT); p.hl(3, 3, 20, SO[2]); p.hl(3, 4, 20, SO[2]);
    for (let i = 0; i < 90; i++) p.set(3 + hash(i, 1) * 20, 5 + hash(i, 2) * 55, hash(i, 3) > 0.5 ? SO[0] : SO[2]); if (season === 3) for (let j = 5; j < 60; j++) for (let i = 3; i < 23; i++) if (noise((i + x * 9) / 5, j / 5) > 0.55) p.set(i, j, '#ffffff');
    add(p, x - 0.04, y + P.BED_L + 0.06, y * S); solid.push([x, x + P.BED_W, y + 0.05, y + P.BED_L]);
  }
  // recuperateur d'eau, boite aux lettres
  { const p = new Px(18, 28), G = ['#8fb083', '#62876a', '#425f54']; p.rect(1, 5, 16, 20, G[1]); p.vl(3, 6, 19, G[0]); p.vl(4, 6, 19, G[0]); p.rect(13, 6, 4, 19, G[2]); p.ell(9, 5, 8, 4, G[0]); p.ell(9, 5, 6, 2.6, '#6fb7dc'); p.hl(5, 4, 4, '#c9ecf6'); p.hl(1, 12, 16, G[2]); p.hl(1, 20, 16, G[2]); p.rect(8, 21, 3, 3, '#e7b24d'); add(p.outline(OUT), -4.2, 6.75); solid.push([-4.15, -3.55, 6.4, 6.75]); }
  { const p = new Px(16, 30); p.rect(7, 12, 3, 17, WOOD[2]); p.rect(1, 2, 14, 11, RED[1]); p.hl(2, 2, 12, RED[0]); p.rect(3, 6, 10, 2, RED[3]); p.rect(13, 0, 2, 6, '#ffd86b'); p.hl(1, 12, 14, RED[3]); add(p.outline(OUT), 12.45, 21.75); solid.push([12.65, 13, 21.5, 21.72]); }
  // pergola
  const post = (x, y) => { const p = new Px(5, 37); p.rect(0, 0, 5, 37, RED[1]); p.vl(1, 0, 37, RED[0]); p.frame(0, 0, 5, 38, OUT); add(p, x, y); solid.push([x, x + 0.18, y - 0.15, y]); };
  for (const x of [-3, -0.98]) for (const y of [6.36, 10.14]) post(x, y);
  { const w = M(2.4), d = M(4.3), p = new Px(w + 4, d + 6); for (let x = 2; x < w; x += 8) { p.rect(x, 0, 3, d, RED[1]); p.vl(x, 0, d, RED[0]); p.vl(x + 3, 0, d, RED[3]); p.rect(x, d, 3, 3, RED[2]); p.hl(x, d + 3, 3, OUT); } for (const y of [5, d - 6]) { p.rect(0, y, w + 2, 4, RED[2]); p.hl(0, y, w + 2, RED[0]); p.hl(0, y + 4, w + 2, OUT); } const s = put(p, -3.15, 10.34 - 2.1 * Z / S, 10.34 * S); s.roof = [-3.2, -0.75, 6.1, 10.4]; out.push(s); }
  // banc, douche, claustra
  { const p = block(10, 52, 8, RED, RED); for (const x of [3, 6]) p.vl(x, 1, 50, RED[3]); add(p, -0.5, 9.75); solid.push([-0.5, -0.08, 7.6, 9.75]); }
  { const p = new Px(13, 42); p.vl(10, 2, 38, STEEL[1]); p.vl(11, 2, 38, STEEL[2]); p.hl(3, 2, 8, STEEL[1]); p.ell(3.5, 4, 3.5, 1.6, STEEL[0]); p.rect(8, 20, 4, 3, STEEL[0]); add(p.outline('#4a4a60'), -0.6, 6.85); }
  for (let y = 6.2; y < 10.2; y += 0.41) { const d = 10, h = 26, p = new Px(4, d + h); p.rect(0, 0, 4, d, RED[1]); p.vl(0, 0, d, RED[0]); for (let j = 0; j < h; j++) if (j % 4 < 3) p.hl(0, d + j, 4, RED[2]); else p.hl(0, d + j, 4, RED[3]); add(p, -0.06, y + 0.41); } solid.push([-0.06, 0.1, 6.2, 10.31]);
  return { sprites: out, solid };
}
export function wateringCan() { const p = new Px(18, 15), c = STEEL; p.rect(4, 5, 8, 8, c[1]); p.vl(5, 5, 8, c[0]); p.vl(11, 5, 8, c[2]); p.hl(5, 4, 6, c[2]); p.line(12, 10, 16, 4, c[1], 2); p.rect(15, 3, 2, 2, c[0]); p.line(5, 3, 8, 1, c[2]); p.line(8, 1, 11, 3, c[2]); p.line(3, 6, 2, 10, c[2]); return p.outline(OUT); }

const VEG = {
  salade: ['...aab...', '.baaaab..', 'bacaacab.', 'aaacaaab.', 'bacaacabd', '.baaaabd.', '..ddddd..'],
  chou: ['..eeff...', '.eggegf..', 'egeeegef.', 'eeggeeef.', 'fegeegff.', '.ffeeff..', '..hhhh...'],
  fraise: ['..a.a....', '.aabaa...', 'aababab..', '.rabar...', 'rwrarwr..', '.r...r...'],
  poireau: ['a..a..a..', 'ba.b.ab..', '.babab...', '..bbb....', '..bwb....', '..www....', '..www....'],
};
const VPAL = { a: '#a5dc55', b: '#6cb544', c: '#d8f291', d: '#3f7d33', e: '#8fc2a0', f: '#4f8a78', g: '#c4e6cb', h: '#336158', r: '#e23c35', w: '#fff0e0' };
export function plant(kind, ripe) {
  const p = new Px(16, 34);
  if (!ripe) { p.map(4, 26, ['a..a.', '.ab.a', '..b..', '..b..'], VPAL); p.hl(3, 30, 8, '#4b2b28'); p.outline('#2b3a2c'); return p; }
  if (kind === 'tomate') {
    p.vl(8, 4, 27, OAK[1]); const r = rng(6); for (let i = 0; i < 24; i++) p.map(3 + Math.floor(r() * 7), 8 + Math.floor(r() * 18), ['.a.', 'aab', '.b.'], { a: i > 13 ? '#7cc648' : '#4f9342', b: '#2f7340' });
    for (const [x, y] of [[4, 13], [10, 17], [6, 22], [10, 25], [8, 10]]) { p.rect(x, y, 3, 3, '#e23c35'); p.set(x, y, '#ff9a7a'); p.hl(x, y + 3, 3, '#8f1f2b'); }
  } else p.map(4, 31 - VEG[kind].length, VEG[kind], VPAL);
  return p.outline('#2b3a2c');
}
export const veg = (kind, ripe, x, y) => { const s = put(plant(kind, ripe), x - 0.34, y, y * S + 1); s.y -= 6; return s; };
export function icon(kind) {
  if (kind === 'arrosoir') return wateringCan().canvas();
  const p = VEG[kind] && kind !== 'fraise' ? new Px(11, 11) : new Px(16, 16);
  if (kind === 'tomate') { p.ell(8, 9, 6, 5.5, '#d8342f'); p.ell(6.5, 7.5, 3, 2.4, '#f2654a'); p.rect(5, 6, 2, 1, '#ffd0b0'); p.map(5, 2, ['..a...', 'ab.ba.', '.abab.'], { a: '#6cb544', b: '#3f7d33' }); } else if (kind === 'fraise') { p.ell(8, 8, 5.5, 4.5, '#e23c35'); p.ell(8, 11, 3, 3.5, '#e23c35'); p.ell(6.5, 7.5, 2.5, 2, '#f76b58'); for (const [x, y] of [[6, 9], [9, 8], [8, 11], [10, 11]]) p.set(x, y, '#ffe08a'); p.map(4, 2, ['.a.a.a.', '.babab.'], { a: '#6cb544', b: '#3f7d33' }); } else p.map(1, 2, VEG[kind], VPAL);
  return p.outline(OUT).canvas();
}

/* ============================================================ PERSONNAGES ============================================================ */
const HEAD = {
  s: ['.....kkkkkk.....', '...kkHyyHHHkk...', '..kHyyyHHHHHHk..', '.kHHyHHHHHHHHHk.', '.kHHHHHHHHHHHHk.', '.kHHhHHHhHHhHHk.', '.khHhshhsshHhHk.', '.khhssssssssshk.', '.khssessssesshk.', '.kSssessssessSk.', '..kssssSSssssk..', '...kSssssssSk...', '....kkSSSSkk....'],
  n: ['.....kkkkkk.....', '...kkHyyHHHkk...', '..kHyyyHHHHHHk..', '.kHHyHHHHHHHHHk.', '.kHHHHHHHHHHHHk.', '.kHHHHHHHHHHHHk.', '.kHHHHHHHHHHHHk.', '.khHHHHHHHHHHhk.', '.khHhHHHhHHhHhk.', '.khhHhHHHhHHhhk.', '..khhhHhhHhhhk..', '...khhhhhhhhk...', '....kkSSSSkk....'],
  e: ['.....kkkkkk.....', '...kkHHyyHHkk...', '..kHHHyyyHHHHk..', '.kHHHHHyHHHHHHk.', '.kHHHHHHHHHHHHk.', '.kHHhHHHHhHHHHk.', '.kHhHHHhhshHsk..', '.khHHhhsssssSk..', '.khhHhssssessk..', '.khhhhSsssessk..', '..khhhssssssk...', '...khhSsssSk....', '....kkkSSkk.....'],
};
const BODY = {
  s: ['...kbbbSSbbbk...', '..kbbcbbbbcbbk..', '..kbBbbbbbbBbk..', '..kbBbbbbbbBbk..', '..kbBbbbbbbBbk..', '..ksBbbbbbbBsk..', '..kskBBBBBBksk..', '...kkppppppkk...'],
  n: ['...kbbbbbbbbk...', '..kbbbbbbbbbbk..', '..kbBbbbbbbBbk..', '..kbBbbbbbbBbk..', '..kbBbbbbbbBbk..', '..ksBbbbbbbBsk..', '..kskBBBBBBksk..', '...kkppppppkk...'],
  e: ['....kbbbbbk.....', '....kbbbbbbk....', '....kbBBbbbk....', '....kbBBbbbk....', '....kbBBbbbk....', '....kbBsbbbk....', '....kBkskBBk....', '....kppppppk....'],
};
const FRONTLEG = [
  ['....kppPPppk....', '....kppkkppk....', '....kppkkppk....', '....kppkkppk....', '....kookkook....', '....kkkkkkkk....'],
  ['....kppPPppk....', '....kppkkppk....', '....kookkppk....', '....kkkkkppk....', '.......kkook....', '........kkkk....'],
];
const SIDELEG = [
  ['....kpppppk.....', '.....kpPppk.....', '.....kpPppk.....', '.....kpPppk.....', '.....kooook.....', '.....kkkkkk.....'],
  ['....kpppppk.....', '...kppPkppk.....', '..kppPk.kppk....', '..kPPk..kppk....', '..kook..kooook..', '..kkkk..kkkkkk..'],
];
const PAL = { k: '#3a2130', h: '#5c3222', H: '#8c4f2c', y: '#c07a3e', s: '#f7cda0', S: '#dd9d76', e: '#3a2130', b: '#3f86b8', B: '#2c5f8e', c: '#f3e2bd', p: '#56618f', P: '#3d4670', o: '#7a4a30' };
export function hero() {
  const out = {};
  for (const d of ['s', 'n', 'e', 'w']) out[d] = [0, 1, 2, 3].map((f) => {
    const p = new Px(16, 28), k = d === 'w' ? 'e' : d, step = f % 2, bob = step ? 1 : 0, side = k === 'e', fl = d === 'w';
    const legs = (side ? SIDELEG : FRONTLEG)[step]; p.map(0, 22, legs, PAL, fl !== (!side && f === 3));
    p.map(0, 14 - bob, BODY[k], PAL, fl); p.map(0, 1 - bob, HEAD[k], PAL, fl); return p.canvas();
  });
  return out;
}
const CATP = { k: '#3a2130', o: '#f0a04b', O: '#c9702f', w: '#fff3df', g: '#3f7d33', p: '#f28b8b' };
export function cat() {
  const walk = [['.kk........k..k..', 'kOk.......kokkok.', 'kok.......koooook', '.kokkkkkkkkogowk.', '.kooOooOoooowwpk.', '..koOooOooookkk..', '..kooooooowok....', '..kokkkkkkkok....', '..kwk.....kwk....', '..kkk.....kkk....'],
    ['.kk........k..k..', 'kOk.......kokkok.', 'kok.......koooook', '.kokkkkkkkkogowk.', '.kooOooOoooowwpk.', '..koOooOooookkk..', '..kooooooowok....', '...kokkkkkok.....', '...kwkk.kkwk.....', '...kkk..kkk......']];
  const sit = ['.....k...k....', '....kokkkok...', '....koooook...', '....kgoogok...', '....kowwpok...', '.....kwwwk....', '....koowok....', '...koOoowok...', '...koOoowok.kk', '...kooowwokkok', '...kwwkwwkook.', '...kkkkkkkkk..'];
  const mk = (r, fl) => { const p = new Px(17, r.length); p.map(0, 0, r, CATP, fl); return p.canvas(); };
  return { e: walk.map((r) => mk(r)), w: walk.map((r) => mk(r, true)), sit: mk(sit) };
}
