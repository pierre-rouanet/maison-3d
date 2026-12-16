import { S, Z, Px, block } from './px.js';
import * as P from './plan.js';
import * as A from './art.js';
import { sfx, music, setMuted } from './sound.js';

const $ = (id) => document.getElementById(id);
const cv = $('game'), ctx = cv.getContext('2d');
const lightCv = document.createElement('canvas'), lx = lightCv.getContext('2d');
const VEGS = ['tomate', 'salade', 'chou', 'poireau', 'fraise'];
const VEG_NAME = { tomate: 'tomate', salade: 'salade', chou: 'chou', poireau: 'poireau', fraise: 'fraise' };

const st = {
  started: false, season: 0, day: 1, min: 9 * 60, night: false, muted: false, roofOff: false, stove: true, door: false, garage: false,
  shut: Object.fromEntries(Object.keys(P.WINDOWS).map((k) => [k, 0])), shutGoal: Object.fromEntries(Object.keys(P.WINDOWS).map((k) => [k, 0])),
  lights: Object.fromEntries(Object.keys(P.ROOMS).map((k) => [k, false])), gates: { portail: false, portillon: false },
  can: false, water: 0, inv: Object.fromEntries(VEGS.map((k) => [k, 0])), record: false,
};
const pl = { x: 11.5, y: 22.6, dir: 'n', t: 0, moving: false };
const kitty = { x: 13.5, y: 11.2, dir: 'e', mode: 'sit', wait: 3, tx: 13.5, ty: 11.2, t: 0 };
const plants = P.plants();
let roofA = 1, dialog = null, target = null, sleeping = false, time = 0, flame = 0;

/* ------------------------------------------------------------ construction des sprites ------------------------------------------------------------ */
const spr = {};
const furn = A.furniture(), heroF = A.hero(), catF = A.cat();
const buildHouse = () => { spr.house = A.houseOutside(st); };
const buildWalls = () => { spr.walls = A.wallsInside(st).concat(doorSprites()); };
const buildFence = () => { spr.fence = A.fence(st.gates, st.season); };
const buildVeg = () => { spr.veg = plants.map((p) => A.veg(p.kind, p.ripe, p.x, p.y)); };
function buildSeason() {
  spr.ground = A.ground(st.season);
  const pines = [0, 1, 2].map((i) => { const t = A.pine(st.season, i + 1); return { c: t.p.canvas(), ax: t.ax, ay: t.ay }; });
  const pose = (t, x, y) => ({ c: t.c, x: Math.round(x * S - t.ax), y: Math.round(y * S - t.ay), base: y * S, w: t.c.width, h: t.c.height, tree: true });
  spr.trees = P.PINES.map(([x, y], i) => pose(pines[i % 3], x, y));
  P.TAMARIS.forEach(([x, y], i) => spr.trees.push({ ...A.stand(A.tamaris(st.season, 3 + i * 5), x, y), tree: true }));
  spr.trees.push({ ...A.stand(A.albizia(st.season), ...P.ALBIZIA), tree: true });
  spr.garden = A.garden(st.season);
  buildHouse(); buildWalls(); buildFence(); buildVeg();
}
function doorSprites() {
  const out = [], R = ['#d6543e', '#bb3c31', '#97292b'], at = (p, x, y1) => ({ c: p.canvas(), x: Math.round(x * S), y: Math.round(y1 * S) - p.h, base: y1 * S, w: p.w, h: p.h });
  out.push(st.door ? at(block(4, 17, 20, R, R), 11.0, 6.72) : at(block(19, 5, 8, R, R), 11.0, 7.1));
  if (!st.garage) out.push(at(block(58, 6, 20, R, R), 0.88, 6.2));
  return out;
}
const spCan = (() => { const c = A.wateringCan().canvas(); return { c, x: -4.35 * S, y: 9.6 * S - c.height, base: 9.6 * S, w: c.width, h: c.height }; })();
const stoves = [0, 1, 2].map((f) => A.stove(true, f)).concat(A.stove(false, 0));

/* ------------------------------------------------------------ collisions ------------------------------------------------------------ */
const fixed = [[0, 3.63, 0, 0.25], [3.63, 18.33, 0, 0.45], ...P.WALLS.map((w) => w.slice(0, 4)), ...furn.solid, [17.15, 17.88, 5.5, 6.1],
  ...P.PINES.map(([x, y]) => [x - 0.22, x + 0.22, y - 0.2, y + 0.05]), ...P.TAMARIS.map(([x, y]) => [x - 0.2, x + 0.2, y - 0.2, y + 0.05]),
  [P.ALBIZIA[0] - 0.22, P.ALBIZIA[0] + 0.22, P.ALBIZIA[1] - 0.2, P.ALBIZIA[1] + 0.05]];
function blocked(x, y) {
  if (x < P.WORLD.x0 + 0.6 || x > P.WORLD.x1 - 0.6 || y < P.WORLD.y0 + 2 || y > P.WORLD.y1 - 0.6) return true;
  const hit = (r) => x + 0.19 > r[0] && x - 0.19 < r[1] && y + 0.02 > r[2] && y - 0.2 < r[3];
  if (fixed.some(hit) || spr.fence.solid.some(hit) || spr.garden.solid.some(hit)) return true;
  if (!st.door && hit([11, 11.79, 6.9, 7.14])) return true;
  if (!st.garage && hit([0.88, 3.28, 5.95, 6.2])) return true;
  return ['S_baie1', 'S_baie2'].some((k) => st.shutGoal[k] > 0.5 && hit([P.WINDOWS[k].a, P.WINDOWS[k].b, 6.9, 7.14]));
}

/* ------------------------------------------------------------ objets a examiner ------------------------------------------------------------ */
const things = [];
const thing = (r, label, act, opt = {}) => things.push({ r, label, act: typeof act === 'function' ? act : () => say(label, act), ...opt });
const toggle = (k) => { const g = st.shutGoal[k] > 0.5 ? 0 : 1; st.shutGoal[k] = g; sfx.shutter(); };
thing([11, 11.79, 6.75, 7.2], 'Porte d’entrée', () => { st.door = !st.door; sfx.door(); if (blocked(pl.x, pl.y)) { st.door = true; } buildHouse(); buildWalls(); }, { verb: () => (st.door ? 'Fermer' : 'Ouvrir') });
thing([0.88, 3.28, 5.95, 6.25], 'Porte du garage', () => { st.garage = !st.garage; sfx.shutter(); if (blocked(pl.x, pl.y)) st.garage = true; buildWalls(); }, { verb: () => (st.garage ? 'Fermer' : 'Ouvrir') });
for (const [k, g] of Object.entries(P.GATES)) thing([g.a, g.b, 21.1, 21.35], g.label, () => { st.gates[k] = !st.gates[k]; sfx.door(); buildFence(); if (blocked(pl.x, pl.y)) { st.gates[k] = true; buildFence(); } }, { verb: () => (st.gates[k] ? 'Fermer' : 'Ouvrir') });
for (const [k, w] of Object.entries(P.WINDOWS)) {
  const y = k === 'N_cuisine' ? [0.4, 1.1] : w.wall === 'N' ? [0.4, 0.5] : w.wall === 'S' ? [7.05, 7.16] : [9.86, 10.32];
  const r = w.bay ? [w.a, w.a + 0.35, ...y] : [w.a, w.b, ...y];
  thing(r, w.label + ' (volet)', () => toggle(k), { verb: () => (st.shutGoal[k] > 0.5 ? 'Ouvrir' : 'Fermer') });
  if (w.bay) thing([w.b - 0.35, w.b, ...y], w.label + ' (volet)', () => toggle(k), { verb: () => (st.shutGoal[k] > 0.5 ? 'Ouvrir' : 'Fermer') });
}
thing([17.15, 17.88, 5.5, 6.15], 'Poêle à bois', () => { st.stove = !st.stove; sfx.fire(); say('Poêle à bois', st.stove ? 'Le feu repart et ronronne doucement. Le conduit traverse la toiture juste au-dessus.' : 'Le feu s’éteint. Les braises rougeoient encore un peu.'); }, { verb: () => (st.stove ? 'Éteindre' : 'Allumer') });
thing([4.08, 4.5, 9.0, 9.85], 'Platine vinyle', () => { st.record = !st.record; if (st.record && st.muted) { st.muted = false; setMuted(false); syncMenu(); } music(st.record); if (st.record) say('Coin vinyles', 'Le diamant se pose sur le sillon… La maison a sa propre bande-son.'); }, { verb: () => (st.record ? 'Arrêter' : 'Écouter') });
thing([4.08, 4.5, 6.85, 8.95], 'Bibliothèque', 'Toute la hauteur du mur, côté garage. Les disques occupent les étagères du bas, les livres tout le reste.');
thing([8.5, 10.5, 7.45, 9.86], 'Lit', sleep, { verb: () => 'Dormir' });
thing([8.22, 10.5, 6.85, 7.4], 'Dressing', 'Façades en chêne clair, adossé au mur du WC. Tout est plié. Pour l’instant.');
thing([8.1, 9.05, 0.5, 1.1], 'Évier', () => { sfx.water(); say('Évier', 'Cuve inox sous plan et mitigeur col de cygne. L’eau est bien fraîche.'); });
thing([10.35, 11.35, 0.5, 1.1], 'Plaque de cuisson', () => {
  const n = VEGS.reduce((a, k) => a + st.inv[k], 0), kinds = VEGS.filter((k) => st.inv[k]);
  if (kinds.length < 3) return say('Plaque de cuisson', 'Cuisine en U et presqu’île, plan de travail blanc. Avec trois sortes de légumes du potager, il y aurait de quoi faire une belle poêlée.');
  kinds.forEach((k) => st.inv[k]--); syncBar(); sfx.harvest(); hearts(pl.x, pl.y - 1.2, 4);
  say('À table !', `Une poêlée du jardin : ${kinds.map((k) => VEG_NAME[k]).join(', ')}. ${n > 8 ? 'Il en reste pour demain.' : 'Un délice.'}`);
}, { verb: () => 'Cuisiner' });
thing([8.04, 8.63, 1.1, 3.1], 'Plan de travail', 'Plan quartz blanc. Au-dessus, les étagères en chêne : bocaux, livres et plantes.');
thing([9.83, 10.54, 3.15, 3.9], 'Frigo', 'Frigo en pose libre, finition inox. Il reste du fromage, c’est l’essentiel.');
thing([8.04, 9.8, 3.15, 3.9], 'Colonne four', 'Deux fours encastrés noirs, entourés de rangements toute hauteur en chêne clair.');
thing([11.35, 12.35, 0.5, 2.42], 'Presqu’île', 'La presqu’île et son coin repas, avec deux tabourets. La corbeille de fruits est toujours pleine.');
thing([14.45, 16.05, 0.5, 2.68], 'Table et bancs Rachele', 'Table extensible 160 (225) × 90 cm et deux bancs extensibles, en chêne clair.');
for (const x of [14.12, 16.38, 16.62, 17.3]) thing([x - 0.2, x + 0.2, x > 16.5 ? 0.6 : 1.5, x > 16.5 ? 0.95 : 1.85], 'Chaise Greta', 'Chaise scandinave jaune moutarde. Elles sont quatre ; deux attendent les invités près du mur.');
thing([13.9, 16.55, 3.3, 4.25], 'Canapé d’angle', 'Canapé en L, tourné vers le poêle et les baies. Très difficile à quitter.');
thing([13.9, 14.85, 4.2, 5.85], 'Canapé d’angle', 'Canapé en L, tourné vers le poêle et les baies. Très difficile à quitter.');
thing([15.2, 16.3, 4.6, 5.25], 'Table basse', 'Chêne, 110 × 60 cm. Deux livres et une tasse de café encore chaude.');
thing([17.44, 17.86, 4.62, 5.02], 'Panier à bûches', 'Du pin bien sec, à portée de main du poêle.');
thing([4.97, 6.3, 5.0, 5.5], 'Plan vasque', 'Plan terracotta et vasque unique de 42 cm. Au mur, la faïence bordeaux est posée à la verticale.');
thing([4.1, 4.88, 3.98, 4.3], 'Meuble IVAR', '80 × 83 cm, profondeur 30 cm, dans sa niche peinte en bordeaux.');
thing([5.7, 6.3, 5.95, 6.45], 'Douche à l’italienne', 'Grands carreaux ivoire au sol et aux murs. Attention, ça glisse.');
thing([9, 9.5, 5.5, 6], 'WC', 'Occupé. Enfin, maintenant.');
thing([4.08, 4.7, 0.45, 3.8], 'Placard toute hauteur', 'Il occupe tout le mur ouest de la chambre d’amis.');
thing([6.9, 7.85, 1, 2.95], 'Canapé-lit', 'La chambre d’amis est prête. Qui vient ce week-end ?');
thing([5.25, 6.05, 7.5, 9.15], 'Bureau assis-debout', 'Plateau de 160 × 80 cm. L’écran affiche un plan de maison, vu de dessus…');
thing([0.35, 1.9, 0.3, 0.9], 'Établi', 'Marteau, vis, une boîte à outils rouge. Le prochain chantier attend.');
thing([0.5, 2.1, 2.7, 3.1], 'Vélo', 'Les pneus sont gonflés. La forêt commence juste derrière le portail.');
thing([-4.2, -3.5, 6.3, 6.8], 'Récupérateur d’eau', () => { if (!st.can) return say('Récupérateur d’eau', 'Plein à ras bord. Il manque juste un arrosoir ; il y en a un au bout du potager.'); st.water = 10; sfx.water(); syncBar(); toast('Arrosoir rempli'); }, { verb: () => (st.can ? 'Remplir l’arrosoir' : 'Voir') });
thing([-4.4, -3.7, 9.2, 9.65], 'Arrosoir', () => { st.can = true; st.water = 10; sfx.harvest(); syncBar(); say('Arrosoir', 'Tu prends l’arrosoir, déjà plein. Arrose les jeunes pousses : elles seront mûres après une nuit de sommeil.'); }, { verb: () => 'Prendre', when: () => !st.can });
thing([12.6, 13.05, 21.4, 21.75], 'Boîte aux lettres', () => say('Boîte aux lettres', ['« Bienvenue ! La porte d’entrée est au bout de l’allée. Le potager est derrière la pergola, à l’ouest. Servez-vous ! »', 'Une carte postale de la mer, et une publicité pour des volets roulants.'][st.day % 2 ? 0 : 1]));
thing([-0.5, -0.05, 7.6, 9.75], 'Banc', 'Bois rouge basque, à l’ombre de la pergola. La meilleure place pour l’apéritif.');
thing([-0.6, -0.05, 6.4, 6.85], 'Douche extérieure', () => { sfx.water(); for (let i = 0; i < 14; i++) parts.push({ k: 'drop', x: -0.5 + Math.random() * 0.3, y: 6.8, z: 1.8, vz: -1, life: 1 }); }, { verb: () => 'Ouvrir' });
P.PINES.slice(0, 12).forEach(([x, y]) => thing([x - 0.3, x + 0.3, y - 0.3, y + 0.1], 'Pin maritime', 'Un pin conservé sur le terrain. Ça sent bon la résine.'));
P.TAMARIS.forEach(([x, y]) => thing([x - 0.3, x + 0.3, y - 0.3, y + 0.1], 'Tamaris', 'Deux tamaris au sud, face aux baies vitrées. Ils fleurissent rose au printemps.'));
thing([P.ALBIZIA[0] - 0.3, P.ALBIZIA[0] + 0.3, P.ALBIZIA[1] - 0.3, P.ALBIZIA[1] + 0.1], 'Albizia', 'L’arbre à soie. Ses pompons roses s’ouvrent en été.');
plants.forEach((p, i) => thing([p.x - 0.1, p.x + 0.1, p.y - 0.15, p.y + 0.1], p.kind, () => {
  if (p.ripe) { p.ripe = false; p.wet = false; st.inv[p.kind]++; sfx.harvest(); parts.push({ k: 'pop', kind: p.kind, x: p.x, y: p.y, z: 0.8, life: 1 }); spr.veg[i] = A.veg(p.kind, false, p.x, p.y); syncBar(); return; }
  if (p.wet) return toast('Déjà arrosé, à demain !');
  if (!st.can) return say('Jeune pousse', 'Elle a soif. L’arrosoir est posé au bout du potager.');
  if (!st.water) return toast('L’arrosoir est vide');
  st.water--; p.wet = true; sfx.water(); syncBar(); for (let k = 0; k < 8; k++) parts.push({ k: 'drop', x: p.x + (Math.random() - 0.5) * 0.4, y: p.y, z: 0.9, vz: 0, life: 1 });
}, { verb: () => (p.ripe ? 'Récolter' : p.wet ? 'Déjà arrosé' : 'Arroser'), name: VEG_NAME[p.kind], tight: true }));
const catThing = { r: [0, 0, 0, 0], label: 'Chat', verb: () => 'Caresser', act: () => { hearts(kitty.x, kitty.y - 0.6, 3); sfx.meow(); kitty.mode = 'sit'; kitty.wait = 4; } };
things.push(catThing);

function findTarget() {
  const d = { n: [0, -0.5], s: [0, 0.45], e: [0.5, -0.05], w: [-0.5, -0.05] }[pl.dir], px = pl.x + d[0], py = pl.y - 0.08 + d[1];
  catThing.r = [kitty.x - 0.2, kitty.x + 0.2, kitty.y - 0.25, kitty.y];
  const inside = P.underRoof(pl.x, pl.y); let best = null, bd = 9;
  for (const t of things) {
    if (t.when && !t.when()) continue;
    const dist = Math.hypot(Math.max(t.r[0] - px, 0, px - t.r[1]), Math.max(t.r[2] - py, 0, py - t.r[3]));
    // pas d'interaction a travers le mur nord ou les cloisons
    if (dist > (t.tight ? 0.42 : 0.3) || dist >= bd) continue;
    const cx = (t.r[0] + t.r[1]) / 2, cy = (t.r[2] + t.r[3]) / 2;
    if (!inside && P.underRoof(cx, cy) && cy < 6.5 && pl.y < 7.1) continue;
    best = t; bd = dist;
  }
  return best;
}

/* ------------------------------------------------------------ dialogue, menu, HUD ------------------------------------------------------------ */
let typing = 0;
function say(title, text) { dialog = { text, n: 0 }; $('dTitle').textContent = title; $('dText').textContent = ''; $('dialog').hidden = false; document.body.classList.add('talking'); typing = 0; }
function advance() { if (dialog.n < dialog.text.length) { dialog.n = dialog.text.length; $('dText').textContent = dialog.text; } else { dialog = null; $('dialog').hidden = true; document.body.classList.remove('talking'); } }
let toastT = 0;
function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); toastT = 2; }
function act() { if (sleeping || !st.started || menuOpen()) return; if (dialog) return advance(); if (target) target.act(); }
function sleep() {
  sleeping = true; $('fade').classList.add('on'); sfx.sleep();
  setTimeout(() => {
    st.day++; st.min = 6 * 60 + 40; if (st.day > 28) { st.day = 1; st.season = (st.season + 1) % 4; }
    let n = 0; plants.forEach((p) => { if (!p.ripe && p.wet) { p.ripe = true; n++; } p.wet = false; });
    for (const k in st.lights) st.lights[k] = false;
    st.night = isNight(); buildSeason(); syncMenu(); hud();
    $('fade').classList.remove('on'); sleeping = false;
    say(`Jour ${st.day}`, n ? `Bien dormi ! Au potager, ${n} plant${n > 1 ? 's sont mûrs' : ' est mûr'}.` : 'Bien dormi ! Une nouvelle journée commence.');
  }, 900);
}
const isNight = () => st.min >= 20 * 60 || st.min < 6 * 60;
function hud() {
  const m = Math.floor(st.min / 10) * 10, t = `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  if ($('hour').textContent !== t) { $('hour').textContent = t; $('hand').style.transform = `rotate(${((st.min / 60 - 6 + 24) % 24) / 24 * 360}deg)`; if (menuOpen()) { $('time').value = st.min; $('timeV').textContent = t; } }
  const d = `${A.SEASONS[st.season]} ${st.day}`; if ($('date').textContent !== d) $('date').textContent = d;
}
const bar = {};
for (const k of ['arrosoir', ...VEGS]) { const b = document.createElement('div'); b.className = 'slot'; b.title = k; const c = A.icon(k); b.append(c); const n = document.createElement('span'); b.append(n); $('bar').append(b); bar[k] = { b, n }; }
function syncBar() { bar.arrosoir.b.classList.toggle('off', !st.can); bar.arrosoir.n.textContent = st.can ? st.water : ''; for (const k of VEGS) { bar[k].b.classList.toggle('off', !st.inv[k]); bar[k].n.textContent = st.inv[k] || ''; } }
const menuOpen = () => !$('menu').hidden;
function openMenu(on) { $('menu').hidden = !on; keys.clear(); if (on) { syncMenu(); $('resume').focus(); } else document.activeElement?.blur(); }
const anyOpen = () => Object.values(st.shutGoal).some((v) => v < 0.5), anyDark = () => Object.values(st.lights).some((v) => !v);
function syncMenu() {
  $('resume').textContent = st.started ? 'Reprendre' : 'Commencer';
  [...$('seasons').children].forEach((b, i) => b.setAttribute('aria-pressed', i === st.season));
  $('mShut').textContent = anyOpen() ? 'Fermer les volets' : 'Ouvrir les volets'; $('mLight').textContent = anyDark() ? 'Tout allumer' : 'Tout éteindre';
  $('mRoof').textContent = st.roofOff ? 'Remettre le toit' : 'Retirer le toit'; $('mMute').textContent = st.muted ? 'Activer le son' : 'Couper le son';
  $('time').value = st.min; $('timeV').textContent = $('hour').textContent;
}
A.SEASONS.forEach((s, i) => { const b = document.createElement('button'); b.textContent = s; b.onclick = () => { st.season = i; buildSeason(); hud(); syncMenu(); }; $('seasons').append(b); });
const PLACES = [['Portillon', 11.5, 20.6, 'n'], ['Terrasse', 14.8, 9.4, 'n'], ['Pièce à vivre', 13.2, 5.6, 'e'], ['Cuisine', 10.3, 2.2, 'n'], ['Chambre', 7.9, 9.3, 'e'], ['Bureau', 6.85, 8.4, 'w'], ['Salle de bain', 5.6, 4.7, 's'], ['Potager', -5.0, 10.1, 'n']];
for (const [n, x, y, d] of PLACES) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { Object.assign(pl, { x, y, dir: d }); st.started = true; document.body.classList.add('playing'); openMenu(false); snapCam(); }; $('places').append(b); }
$('resume').onclick = () => { st.started = true; document.body.classList.add('playing'); sfx.door(); openMenu(false); };
$('mShut').onclick = () => { const g = anyOpen() ? 1 : 0; for (const k in st.shutGoal) st.shutGoal[k] = g; sfx.shutter(); if (g && blocked(pl.x, pl.y)) pl.y = 7.6; syncMenu(); };
$('mLight').onclick = () => { const g = anyDark(); for (const k in st.lights) st.lights[k] = g; buildHouse(); syncMenu(); };
$('mRoof').onclick = () => { st.roofOff = !st.roofOff; syncMenu(); };
$('mMute').onclick = () => { st.muted = !st.muted; setMuted(st.muted); syncMenu(); };
$('time').oninput = (e) => { st.min = +e.target.value; nightCheck(); hud(); };
$('menuBtn').onclick = () => openMenu(!menuOpen()); $('actBtn').onclick = act; $('dialog').onclick = act;
function light() { const r = P.roomAt(pl.x, pl.y - 0.1); if (!r) return toast('Pas de lumière ici'); st.lights[r] = !st.lights[r]; sfx.click(); buildHouse(); }
$('lightBtn').onclick = light;
function nightCheck() { const n = isNight(); if (n !== st.night) { st.night = n; buildHouse(); buildWalls(); } }

/* ------------------------------------------------------------ commandes ------------------------------------------------------------ */
const keys = new Set(), DIRS = { KeyW: 'n', ArrowUp: 'n', KeyS: 's', ArrowDown: 's', KeyA: 'w', ArrowLeft: 'w', KeyD: 'e', ArrowRight: 'e' };
addEventListener('keydown', (e) => {
  if (e.code === 'Escape') { e.preventDefault(); if (dialog) advance(); else if (st.started) openMenu(!menuOpen()); return; }
  if (menuOpen()) return;
  if (DIRS[e.code] || e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (['KeyE', 'Space', 'Enter'].includes(e.code)) { e.preventDefault(); act(); } if (e.code === 'KeyL') light();
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const joy = { id: null, x: 0, y: 0, dx: 0, dy: 0 };
cv.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') return act();
  document.body.classList.add('touch'); if (dialog) return advance();
  if (joy.id === null) { Object.assign(joy, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); cv.setPointerCapture(e.pointerId); const s = $('stick'); s.hidden = false; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; }
});
cv.addEventListener('pointermove', (e) => { if (e.pointerId !== joy.id) return; const dx = e.clientX - joy.x, dy = e.clientY - joy.y, l = Math.hypot(dx, dy), k = Math.min(1, l / 42) / (l || 1); joy.dx = dx * k; joy.dy = dy * k; $('knob').style.transform = `translate(${joy.dx * 30}px,${joy.dy * 30}px)`; });
const endJoy = (e) => { if (e.pointerId === joy.id) { joy.id = null; joy.dx = joy.dy = 0; $('stick').hidden = true; $('knob').style.transform = ''; } };
cv.addEventListener('pointerup', endJoy); cv.addEventListener('pointercancel', endJoy);
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
const padPrev = {};
function pad() {
  const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!g) return [0, 0, false];
  const hit = (i) => { const b = !!g.buttons[i]?.pressed, h = b && !padPrev[i]; padPrev[i] = b; return h; };
  if (hit(0)) { if (menuOpen()) $('resume').click(); else act(); } if (hit(3) && !menuOpen()) light(); if (hit(9) && st.started) openMenu(!menuOpen());
  const z = (v) => (Math.abs(v) > 0.25 ? v : 0), b = (i) => (g.buttons[i]?.pressed ? 1 : 0);
  return [z(g.axes[0] || 0) + b(15) - b(14), z(g.axes[1] || 0) + b(13) - b(12), b(1) || b(7)];
}

/* ------------------------------------------------------------ vue ------------------------------------------------------------ */
let VW = 480, VH = 270; const cam = { x: 0, y: 0 };
function resize() {
  const d = devicePixelRatio || 1, W = innerWidth * d, H = innerHeight * d, k = Math.max(1, Math.floor(Math.min(H / 250, W / 210)));
  VW = Math.ceil(W / k); VH = Math.ceil(H / k); cv.width = lightCv.width = VW; cv.height = lightCv.height = VH;
  cv.style.width = VW * k / d + 'px'; cv.style.height = VH * k / d + 'px'; ctx.imageSmoothingEnabled = false; snapCam();
}
const camGoal = () => {
  const f = st.started ? [pl.x * S, pl.y * S - 20] : [11 * S + Math.sin(time / 9) * 60, 9 * S], w = P.WORLD, c = (v, a, b) => Math.max(a, Math.min(b, v));
  return [c(f[0] - VW / 2, w.x0 * S, w.x1 * S - VW), c(f[1] - VH / 2, w.y0 * S, w.y1 * S - VH)];
};
function snapCam() { [cam.x, cam.y] = camGoal(); }
addEventListener('resize', resize);

const parts = [];
function hearts(x, y, n) { for (let i = 0; i < n; i++) parts.push({ k: 'heart', x: x + (i - n / 2) * 0.2, y, z: 0.2 + i * 0.15, life: 1.2 }); }
const heartC = (() => { const p = new Px(9, 8); p.map(0, 0, ['.kk.kk.', 'krrkrrk', 'krwrrrk', 'krrrrrk', '.krrrk.', '..krk..', '...k...'], { k: '#6b1d28', r: '#ef4f5f', w: '#ffd0d0' }); return p.canvas(); })();
const icons = Object.fromEntries(VEGS.map((k) => [k, A.icon(k)]));
const weather = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random(), p: Math.random() * 6 }));

const KEY = [[0, 66, 74, 138], [4.8, 70, 78, 145], [6.3, 226, 170, 168], [7.6, 255, 236, 208], [10, 255, 255, 250], [16.5, 255, 252, 240], [18.6, 255, 206, 150], [19.8, 190, 136, 168], [21, 92, 92, 160], [24, 66, 74, 138]];
function ambient() { const h = st.min / 60; for (let i = 0; i < KEY.length - 1; i++) { const a = KEY[i], b = KEY[i + 1]; if (h >= a[0] && h <= b[0]) { const t = (h - a[0]) / (b[0] - a[0]); return [1, 2, 3].map((k) => Math.round(a[k] + (b[k] - a[k]) * t)); } } return [255, 255, 255]; }
function glow(x, y, r, c, a = 1) { // halo en anneaux francs, plus pixel qu'un degrade lisse
  for (let i = 5; i > 0; i--) { lx.fillStyle = `rgba(${c},${(a * 0.24).toFixed(3)})`; lx.beginPath(); lx.ellipse(Math.round(x - cam.x), Math.round(y - cam.y), r * i / 5, r * i / 5 * 0.82, 0, 0, 7); lx.fill(); }
}
function drawLights() {
  const a = ambient(), dark = 1 - (a[0] + a[1] + a[2]) / 765; lx.globalCompositeOperation = 'source-over'; lx.fillStyle = `rgb(${a})`; lx.fillRect(0, 0, VW, VH);
  if (dark > 0.04) {
    lx.globalCompositeOperation = 'lighter'; const k = Math.min(1, dark * 1.9), warm = '255,196,96';
    for (const r in P.ROOMS) if (st.lights[r] && roofA < 0.95) {
      lx.save(); lx.beginPath(); for (const q of P.ROOMS[r].rects) { const up = q[2] < 0.5 ? 46 : 12; lx.rect(Math.round(q[0] * S - cam.x), Math.round(q[2] * S - up - cam.y), (q[1] - q[0]) * S, (q[3] - q[2]) * S + up); } lx.clip();
      lx.fillStyle = `rgba(${warm},${0.5 * k * (1 - roofA)})`; lx.fillRect(0, 0, VW, VH); for (const l of P.ROOMS[r].lamps) glow(l[0] * S, l[1] * S - 8, 78, warm, 0.22 * k * (1 - roofA)); lx.restore();
    }
    for (const [n, w] of Object.entries(P.WINDOWS)) if (w.room && st.lights[w.room] && st.shut[n] < 0.9) { const o = 1 - st.shut[n], y = w.wall === 'S' ? 7.14 : 10.31, x = (w.a + w.b) / 2 * S; glow(x, (y - 0.5) * S, w.bay ? 40 : 24, warm, k * o * roofA); glow(x, (y + 0.7) * S, w.bay ? 54 : 34, warm, 0.6 * k * o); }
    if (st.stove && roofA < 0.95) { lx.save(); lx.beginPath(); lx.rect(Math.round(10.5 * S - cam.x), 0, 7.38 * S, Math.round(7.14 * S - cam.y)); lx.clip(); glow(17.3 * S, 5.7 * S, 58 + Math.sin(time * 9) * 2, '255,120,50', (st.lights.sejour ? 0.25 : 0.8) * k * (1 - roofA)); lx.restore(); }
    if (st.started) glow(pl.x * S, pl.y * S - 14, 46, '150,130,110', 0.5 * k);
  }
  ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(lightCv, 0, 0); ctx.globalCompositeOperation = 'source-over';
}

function draw() {
  ctx.fillStyle = '#2b1d33'; ctx.fillRect(0, 0, VW, VH);
  const cx = Math.round(cam.x), cy = Math.round(cam.y), hx = Math.round(pl.x * S), hy = Math.round(pl.y * S);
  cam.x = cx; cam.y = cy;
  const vis = (s) => s.x < cx + VW && s.y < cy + VH && s.x + s.w > cx && s.y + s.h > cy;
  const g = spr.ground; ctx.drawImage(g.c, cx - g.x, cy - g.y, VW, VH, 0, 0, VW, VH);
  const list = [...spr.trees, ...spr.fence.sprites, ...spr.garden.sprites, ...spr.veg]; if (!st.can) list.push(spCan);
  if (roofA < 0.99) list.push(...spr.walls, ...furn.sprites, stoves[st.stove ? flame : 3]);
  if (roofA > 0.01) { const b = !P.underRoof(pl.x, pl.y) && pl.y < 0.3 && pl.y > -5 && pl.x > -0.6 && pl.x < 19 ? 0.5 : 1; list.push({ ...spr.house.main, a: roofA * b }, { ...spr.house.wing, a: roofA * b }); }
  const f = pl.moving ? Math.floor(pl.t * 7) % 4 : 0;
  if (st.started) list.push({ c: heroF[pl.dir][f], x: hx - 8, y: hy - 27, w: 16, h: 28, base: pl.y * S, sh: 6 });
  const cf = kitty.mode === 'sit' ? catF.sit : catF[kitty.dir][Math.floor(kitty.t * 7) % 2]; list.push({ c: cf, x: Math.round(kitty.x * S) - 8, y: Math.round(kitty.y * S) - cf.height + 1, w: cf.width, h: cf.height, base: kitty.y * S, sh: 6 });
  for (const s of list.filter(vis).sort((a, b) => a.base - b.base)) {
    let a = s.a ?? 1;
    if (s.tree && st.started && s.base > pl.y * S && hx > s.x + 8 && hx < s.x + s.w - 8 && hy > s.y + 6 && hy - 26 < s.y + s.h - 40) a = 0.4;
    if (s.roof && pl.x > s.roof[0] && pl.x < s.roof[1] && pl.y > s.roof[2] - 0.2 && pl.y < s.roof[3]) a = 0.35;
    if (s.sh) { ctx.fillStyle = 'rgba(42,29,51,.3)'; const y = Math.round(s.base) - cy; ctx.fillRect(s.x + 8 - s.sh - cx, y - 2, s.sh * 2, 3); ctx.fillRect(s.x + 9 - s.sh - cx, y - 3, s.sh * 2 - 2, 5); }
    ctx.globalAlpha = a; ctx.drawImage(s.c, Math.round(s.x) - cx, Math.round(s.y) - cy); ctx.globalAlpha = 1;
  }
  for (const p of parts) {
    const x = Math.round(p.x * S) - cx, y = Math.round(p.y * S - p.z * Z) - cy;
    if (p.k === 'heart') ctx.drawImage(heartC, x - 4, y); else if (p.k === 'pop') ctx.drawImage(icons[p.kind], x - 8, y - 10);
    else if (p.k === 'smoke') { if (roofA > 0.3) { ctx.globalAlpha = Math.min(0.75, p.life * 0.4) * roofA; ctx.fillStyle = '#f1edf2'; const r = Math.round(5 - p.life); ctx.fillRect(x - r, y - r + 1, r * 2, r * 2 - 2); ctx.fillRect(x - r + 1, y - r, r * 2 - 2, r * 2); ctx.globalAlpha = 1; } } else if (p.k === 'drop') { ctx.fillStyle = '#8fd4f5'; ctx.fillRect(x, y, 1, 3); }
    else if (p.k === 'note') { ctx.fillStyle = '#3a2130'; ctx.fillRect(x, y, 2, 2); ctx.fillRect(x + 2, y - 5, 1, 7); ctx.fillRect(x + 2, y - 5, 3, 2); }
  }
  drawLights();
  if (roofA > 0.5) for (const w of weather) { // petales, lucioles, feuilles, neige
    const x = ((w.x * VW * 1.2 + (st.season === 1 ? Math.sin(time * 0.4 + w.p) * 26 : -time * 16 * w.s) - cx) % VW + VW) % VW, y = ((w.y * VH + (st.season === 1 ? Math.cos(time * 0.5 + w.p * 2) * 16 : time * (st.season === 3 ? 24 : 17) * w.s) - cy) % VH + VH) % VH;
    const X = Math.round(x + Math.sin(time * 1.6 + w.p) * 4), Y = Math.round(y);
    if (st.season === 1) { if (!st.night || Math.sin(time * 2 + w.p * 3) < 0.1) continue; ctx.fillStyle = 'rgba(214,255,110,.3)'; ctx.fillRect(X - 1, Y - 1, 4, 4); ctx.fillStyle = '#f0ffb0'; ctx.fillRect(X, Y, 2, 2); } else if (w.s > 0.75 || st.season === 3) { ctx.fillStyle = ['#ffc4d8', '', ['#e2612e', '#f0c23e', '#b8402c'][Math.floor(w.p) % 3], '#ffffff'][st.season]; ctx.fillRect(X, Y, st.season === 3 && w.s < 0.9 ? 1 : 2, Math.sin(time * 4 + w.p) > 0 ? 2 : 1); }
  }
}

/* ------------------------------------------------------------ boucle ------------------------------------------------------------ */
let lastRoom = null, smokeT = 0, noteT = 0, stepT = 0;
function moveCat(dt) {
  kitty.t += dt; kitty.wait -= dt;
  if (kitty.mode === 'sit') { if (kitty.wait < 0) { const a = Math.random() * 7, d = 1 + Math.random() * 3; kitty.tx = Math.max(-2, Math.min(21, kitty.x + Math.cos(a) * d)); kitty.ty = Math.max(7.6, Math.min(19, kitty.y + Math.sin(a) * d)); kitty.mode = 'walk'; kitty.wait = 5; } return; }
  const dx = kitty.tx - kitty.x, dy = kitty.ty - kitty.y, l = Math.hypot(dx, dy), v = 1.1 * dt;
  const nx = kitty.x + dx / (l || 1) * v, ny = kitty.y + dy / (l || 1) * v;
  if (l < 0.1 || kitty.wait < 0 || blocked(nx, ny) || P.underRoof(nx, ny - 0.1)) { kitty.mode = 'sit'; kitty.wait = 2 + Math.random() * 5; return; }
  if (Math.abs(dx) > 0.05) kitty.dir = dx > 0 ? 'e' : 'w'; kitty.x = nx; kitty.y = ny;
}
function update(dt) {
  time += dt; flame = Math.floor(time * 7) % 3; const [gx, gy, run2] = pad(), busy = menuOpen() || dialog || sleeping;
  if (st.started && !menuOpen() && !sleeping) { st.min += dt * 1.2; if (st.min >= 1440) { st.min -= 1440; st.day = st.day % 28 + 1; } nightCheck(); hud(); }
  if (dialog && dialog.n < dialog.text.length) { typing += dt * 55; dialog.n = Math.min(dialog.text.length, Math.floor(typing)); $('dText').textContent = dialog.text.slice(0, dialog.n); }
  let vx = gx + joy.dx, vy = gy + joy.dy; for (const k of keys) { const d = DIRS[k]; if (d === 'n') vy--; if (d === 's') vy++; if (d === 'e') vx++; if (d === 'w') vx--; }
  const l = Math.hypot(vx, vy); pl.moving = false;
  if (st.started && !busy && l > 0.15) {
    const run = run2 || keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(joy.dx, joy.dy) > 0.95, sp = (run ? 5.6 : 3.4) * dt * Math.min(1, l) / l;
    if (Math.abs(vx) > Math.abs(vy) * 1.02) pl.dir = vx > 0 ? 'e' : 'w'; else if (Math.abs(vy) > Math.abs(vx) * 0.98) pl.dir = vy > 0 ? 's' : 'n';
    let ok = false; const nx = pl.x + vx * sp, ny = pl.y + vy * sp;
    if (!blocked(nx, pl.y)) { if (vx) { pl.x = nx; ok = true; } } else if (!vy) for (const o of [0.06, -0.06]) if (!blocked(nx, pl.y + o * 5)) { pl.y += o * 0.8; ok = true; break; } // glisse aux angles de porte
    if (!blocked(pl.x, ny)) { if (vy) { pl.y = ny; ok = true; } } else if (!vx) for (const o of [0.06, -0.06]) if (!blocked(pl.x + o * 5, ny)) { pl.x += o * 0.8; ok = true; break; }
    pl.moving = ok; pl.t += dt * (run ? 1.5 : 1); stepT -= dt * (run ? 1.5 : 1); if (ok && stepT < 0) { stepT = 0.29; sfx.step(P.underRoof(pl.x, pl.y) || (pl.y > 7.1 && pl.y < 10.1 && pl.x > 10.9 && pl.x < 18.4)); }
  }
  if (!pl.moving) pl.t = 0;
  moveCat(dt);
  let dirty = false; for (const k in st.shut) { const d = st.shutGoal[k] - st.shut[k]; if (d) { st.shut[k] = Math.abs(d) < dt * 1.6 ? st.shutGoal[k] : st.shut[k] + Math.sign(d) * dt * 1.6; dirty = true; } } if (dirty) { buildHouse(); buildWalls(); }
  const goal = st.roofOff || (st.started && P.underRoof(pl.x, pl.y)) ? 0 : 1; roofA += Math.sign(goal - roofA) * Math.min(Math.abs(goal - roofA), dt * 4);
  if (st.stove && (smokeT -= dt) < 0) { smokeT = 0.45; parts.push({ k: 'smoke', x: 17.43, y: 5.85, z: 5.2, life: 3.4 }); }
  if (st.record && (noteT -= dt) < 0) { noteT = 0.8; parts.push({ k: 'note', x: 4.3 + Math.random() * 0.4, y: 9.4, z: 1, life: 1.3 }); }
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; if (p.k === 'smoke') { p.z += dt * 0.9; p.x += dt * (0.25 + Math.sin(time + p.life) * 0.12); } else if (p.k === 'drop') { p.vz -= dt * 9; p.z += p.vz * dt; if (p.z < 0) p.life = 0; } else p.z += dt * 0.8; if (p.life <= 0) parts.splice(i, 1); }
  target = st.started && !busy ? findTarget() : null; const pr = $('prompt');
  pr.hidden = !target; if (target) { const t = `${target.verb ? target.verb() : 'Voir'} : ${lower(target.name || target.label)}`; if ($('promptT').textContent !== t) $('promptT').textContent = t; }
  const r = st.started ? P.roomAt(pl.x, pl.y - 0.1) : null, name = r === 'sejour' && pl.x < 12.6 && pl.y < 4 ? 'Cuisine' : r && P.ROOMS[r].name; if (name !== lastRoom) { if (name) toast(name); lastRoom = name; }
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
  const [qx, qy] = camGoal(), k = 1 - Math.exp(-dt * 9); camF.x += (qx - camF.x) * k; camF.y += (qy - camF.y) * k; if (Math.abs(qx - camF.x) > VW) { camF.x = qx; camF.y = qy; } cam.x = camF.x; cam.y = camF.y;
}
const lower = (s) => (/^(WC|IVAR)/.test(s) ? s : s[0].toLowerCase() + s.slice(1));
const camF = { x: 0, y: 0 };
let last = 0;
function frame(t) { const dt = Math.min(0.05, (t - last) / 1000); last = t; update(dt); draw(); requestAnimationFrame(frame); }

setTimeout(() => { buildSeason(); syncBar(); hud(); syncMenu(); resize(); camF.x = cam.x; camF.y = cam.y; $('loading').remove(); openMenu(true); requestAnimationFrame((t) => { last = t; frame(t); }); }, 30);
window.maison = { things, plants, findTarget, st, pl, kitty, act, openMenu, buildSeason, blocked, nightCheck, get target() { return target; }, get dialog() { return dialog; } };
