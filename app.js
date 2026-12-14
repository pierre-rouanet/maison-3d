// Visite 3D interactive de la maison (three.js)
// Repere : X = Est, Y = haut, Z = Sud (= y des plans), unites en metres, Y=0 = sol fini RDC.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches;
if (isTouch) document.body.classList.add('touch');
const P = (x, y, z) => new THREE.Vector3(x, z, y);   // coordonnees plan (x, y sud, z) -> three

// ------------------------------------------------------------------ rendu
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 600);
camera.position.copy(P(-12, 26, 7));

// ------------------------------------------------------------------ ciel + soleil
const sky = new Sky();
sky.scale.setScalar(4000);
scene.add(sky);
const su = sky.material.uniforms;
su.turbidity.value = 4; su.rayleigh.value = 1.2; su.mieCoefficient.value = 0.004; su.mieDirectionalG.value = 0.8;

const sun = new THREE.DirectionalLight(0xffffff, 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(isTouch ? 2048 : 4096, isTouch ? 2048 : 4096);
const sc = sun.shadow.camera;
sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 120;
sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.025;
sun.target.position.copy(P(9, 5, 0));
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xf4eee4, 0x8a7a5a, 0.6);
scene.add(hemi);

const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
const envSky = new Sky(); envSky.scale.setScalar(1000); envScene.add(envSky);
let envRT = null;

function setTime(h) {
  // course du soleil approximative (ete) : lever 6h, coucher 22h, azimut de l'est vers l'ouest
  const t = (h - 6) / 16;                       // 0..1
  const elev = Math.max(-0.05, Math.sin(Math.PI * t)) * 62;   // degres
  const az = -90 + 180 * t;                     // -90 = est, 0 = sud, 90 = ouest
  const phi = THREE.MathUtils.degToRad(90 - elev), theta = THREE.MathUtils.degToRad(az);
  // X = est : az = -90 (matin) -> soleil a l'est (+X) ; az = 0 -> plein sud (+Z)
  const dir = new THREE.Vector3(); dir.set(-Math.sin(theta) * Math.sin(phi), Math.cos(phi), Math.cos(theta) * Math.sin(phi));
  su.sunPosition.value.copy(dir);
  envSky.material.uniforms.sunPosition.value.copy(dir);
  for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG'])
    envSky.material.uniforms[k].value = su[k].value;
  sun.position.copy(sun.target.position).addScaledVector(dir, 60);
  const day = THREE.MathUtils.clamp(elev / 25, 0, 1);
  sun.intensity = 2.6 * day;
  sun.color.setHSL(0.09, 0.6 * (1 - day) + 0.15, 0.5 + 0.35 * day);
  hemi.intensity = 0.15 + 0.55 * day;
  renderer.toneMappingExposure = 0.6 + 0.3 * day;
  if (envRT) envRT.dispose();
  envRT = pmrem.fromScene(envScene, 0, 0.1, 1000);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.12 + 0.22 * day;
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  $('tVal').textContent = `${hh}:${String(mm).padStart(2, '0')}`;
  if (!lightsForced) setLights(elev < 8);
}

// ------------------------------------------------------------------ textures procedurales (canvas)
const TEX = {};
function canvasTex(size, draw, metersU, metersV, srgb = true) {
  const c = document.createElement('canvas');
  c.width = size[0]; c.height = size[1];
  const g = c.getContext('2d');
  draw(g, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / metersU, 1 / metersV);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const rnd = (() => { let s = 12345; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
function grain(g, w, h, base, dark, vertical, lines = 260, alpha = 0.18) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < lines; i++) {
    g.strokeStyle = dark; g.globalAlpha = alpha * rnd(); g.lineWidth = 0.5 + 2.5 * rnd();
    g.beginPath();
    const p = rnd() * (vertical ? w : h);
    for (let k = 0; k <= 20; k++) {
      const q = (k / 20) * (vertical ? h : w);
      const off = p + Math.sin(q * 0.02 + i) * 3 * rnd();
      vertical ? g.lineTo(off, q) : g.lineTo(q, off);
    }
    g.stroke();
  }
  g.globalAlpha = 1;
}
function tiles(g, w, h, nu, nv, colors, grout, gw = 2, bevel = 0) {
  g.fillStyle = grout; g.fillRect(0, 0, w, h);
  const cw = w / nu, ch = h / nv;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    g.fillStyle = colors[Math.floor(rnd() * colors.length)];
    g.fillRect(i * cw + gw / 2, j * ch + gw / 2, cw - gw, ch - gw);
    if (bevel) {
      const gr = g.createLinearGradient(i * cw, 0, (i + 1) * cw, 0);
      gr.addColorStop(0, 'rgba(0,0,0,.28)'); gr.addColorStop(0.25, 'rgba(255,255,255,.10)');
      gr.addColorStop(0.5, 'rgba(255,255,255,.0)'); gr.addColorStop(1, 'rgba(0,0,0,.30)');
      g.fillStyle = gr; g.fillRect(i * cw + gw / 2, j * ch + gw / 2, cw - gw, ch - gw);
    }
  }
}
function planks(g, w, h, n, vertical, base, dark, gap = 'rgba(0,0,0,.45)') {
  const step = (vertical ? w : h) / n;
  for (let i = 0; i < n; i++) {
    const k = 0.8 + 0.35 * rnd();
    const c = new THREE.Color(base).multiplyScalar(k);
    g.fillStyle = '#' + c.getHexString();
    vertical ? g.fillRect(i * step, 0, step, h) : g.fillRect(0, i * step, w, step);
  }
  g.globalCompositeOperation = 'multiply';
  const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
  grain(tmp.getContext('2d'), w, h, '#ffffff', dark, !vertical ? false : true, 300, 0.25);
  g.drawImage(tmp, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = gap;
  for (let i = 0; i <= n; i++) vertical ? g.fillRect(i * step - 1, 0, 2, h) : g.fillRect(0, i * step - 1, w, 2);
}
function noiseFill(g, w, h, base, spots, n = 4000, r = 3) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    g.fillStyle = spots[Math.floor(rnd() * spots.length)];
    g.globalAlpha = 0.15 + 0.35 * rnd();
    g.beginPath(); g.arc(rnd() * w, rnd() * h, r * rnd() + 0.5, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}

function buildTextures() {
  TEX.wood = canvasTex([512, 1024], (g, w, h) => grain(g, w, h, '#b88a5c', '#5d3d22', true, 220, 0.22), 0.8, 1.6);
  TEX.redH = canvasTex([1024, 1024], (g, w, h) => planks(g, w, h, 8, false, '#8e1f16', '#3a0904'), 2.0, 1.16);
  TEX.roof = canvasTex([512, 512], (g, w, h) => {
    // tuiles canal : canaux selon la pente (axe X du toit = u), rangs tous les 40 cm
    const n = 5;
    for (let j = 0; j < n; j++) {
      const y0 = (j / n) * h, hh = h / n;
      const gr = g.createLinearGradient(0, y0, 0, y0 + hh);
      gr.addColorStop(0, '#6e2a14'); gr.addColorStop(0.35, '#c2683e'); gr.addColorStop(0.6, '#d47a4b'); gr.addColorStop(1, '#5a200e');
      g.fillStyle = gr; g.fillRect(0, y0, w, hh);
    }
    g.globalCompositeOperation = 'multiply';
    for (let i = 0; i < 4; i++) for (let j = 0; j < n; j++) {
      const x = (i / 4) * w + ((j % 2) * w / 8);
      g.fillStyle = `rgba(${200 + 55 * rnd()},${170 + 60 * rnd()},${150 + 60 * rnd()},1)`;
      g.fillRect(x, (j / n) * h, w / 4, h / n);
      g.fillStyle = 'rgba(60,20,10,0.55)';
      g.fillRect(x, (j / n) * h, 3, h / n);
    }
    g.globalCompositeOperation = 'source-over';
  }, 1.6, 1.0);
  TEX.deck = canvasTex([1024, 512], (g, w, h) => planks(g, w, h, 7, true, '#9a6c45', '#4a2f1a'), 1.015, 2.0);
  TEX.parquet = canvasTex([1024, 1024], (g, w, h) => planks(g, w, h, 6, false, '#e6cda6', '#b09070', 'rgba(0,0,0,.18)'), 2.2, 1.08);
  TEX.oak = canvasTex([512, 1024], (g, w, h) => grain(g, w, h, '#c79d70', '#8a6440', true, 200, 0.2), 0.6, 1.2);
  TEX.oakH = canvasTex([1024, 512], (g, w, h) => grain(g, w, h, '#c79d70', '#8a6440', false, 200, 0.2), 1.2, 0.6);
  TEX.ivar = canvasTex([512, 1024], (g, w, h) => grain(g, w, h, '#e0bf8f', '#b38a5a', true, 160, 0.2), 0.6, 1.2);
  TEX.fence = canvasTex([1024, 256], (g, w, h) => grain(g, w, h, '#8a6a4b', '#4b3420', false, 120, 0.25), 2, 0.5);
  TEX.tile60 = canvasTex([512, 512], (g, w, h) => tiles(g, w, h, 2, 2, ['#e6e2db', '#e9e5de', '#e3dfd7'], '#bdb7ad', 2), 1.2, 1.2);
  TEX.blue = canvasTex([512, 512], (g, w, h) => tiles(g, w, h, 5, 5, ['#1d3b5e', '#23466d', '#1a3553', '#2a5079', '#203f63'], '#c8c0b0', 3), 1.0, 1.0);
  TEX.blueP = canvasTex([512, 256], (g, w, h) => tiles(g, w, h, 5, 1, ['#1d3b5e', '#23466d', '#1a3553'], '#c8c0b0', 3), 1.0, 0.1);
  TEX.biscuit = canvasTex([1024, 1024], (g, w, h) => tiles(g, w, h, 20, 5, ['#5c0d16', '#65111a', '#560b13', '#6b1520'], '#8a6e66', 2, 1), 1.0, 1.05);
  TEX.ivory = canvasTex([512, 1024], (g, w, h) => {
    tiles(g, w, h, 1, 1, ['#d8ccb4'], '#bcae96', 3);
    const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
    noiseFill(tmp.getContext('2d'), w, h, 'rgba(0,0,0,0)', ['#b9a98d', '#efe6d4', '#a89880'], 5000, 2.5);
    g.drawImage(tmp, 0, 0);
  }, 0.6, 1.2);
  TEX.grass = canvasTex([1024, 1024], (g, w, h) => noiseFill(g, w, h, '#5d6b33', ['#7a8442', '#45512a', '#8c7a4e', '#a08b5a', '#3b4625'], 26000, 3.5), 4, 4);
  TEX.asphalt = canvasTex([512, 512], (g, w, h) => noiseFill(g, w, h, '#3b3b3d', ['#555558', '#2a2a2c', '#666'], 9000, 1.5), 2, 2);
  TEX.pave = canvasTex([512, 512], (g, w, h) => {
    g.fillStyle = '#8f8a82'; g.fillRect(0, 0, w, h);
    const nu = 5, nv = 10;
    for (let j = 0; j < nv; j++) for (let i = -1; i < nu; i++) {
      const x = (i + (j % 2) * 0.5) * (w / nu);
      g.fillStyle = ['#b9b3a8', '#c4beb3', '#aea89c'][Math.floor(rnd() * 3)];
      g.fillRect(x + 2, j * (h / nv) + 2, w / nu - 4, h / nv - 4);
    }
  }, 1.0, 1.0);
  TEX.bahut = canvasTex([512, 512], (g, w, h) => noiseFill(g, w, h, '#cdbb98', ['#b9a682', '#e0d2b4'], 5000, 2), 1, 1);
  TEX.plaster = canvasTex([256, 256], (g, w, h) => noiseFill(g, w, h, '#f2efe9', ['#e7e3dc', '#f8f6f2'], 1500, 2), 1, 1);
}

// materiau glTF (nom) -> texture et reglages
function dressMaterial(m) {
  const n = m.name;
  const set = (tex, opts = {}) => { m.map = tex; m.color.set(0xffffff); Object.assign(m, opts); m.needsUpdate = true; };
  if (/^Bardage_bois_naturel|^Bardage_couvre_joints/.test(n)) set(TEX.wood, { roughness: 0.85 });
  else if (/^Bardage_rouge_basque/.test(n)) set(TEX.redH, { roughness: 0.7 });
  else if (/^Tuiles_canal/.test(n)) set(TEX.roof, { roughness: 0.8 });
  else if (/^Terrasse_bois/.test(n)) set(TEX.deck, { roughness: 0.85 });
  else if (/^Parquet/.test(n)) set(TEX.parquet, { roughness: 0.5 });
  else if (/^Chene_clair_facades/.test(n)) set(TEX.oak, { roughness: 0.55 });
  else if (/^Chene_clair_Rachele|^Chene_table_basse|^Potager_bois/.test(n)) set(TEX.oakH, { roughness: 0.5 });
  else if (/^Chene_clair_horizontal/.test(n)) set(TEX.oakH, { roughness: 0.55 });
  else if (/^Pin_IVAR/.test(n)) set(TEX.ivar, { roughness: 0.6 });
  else if (/^Lames_cloture|^Tronc_pin/.test(n)) set(TEX.fence, { roughness: 0.9 });
  else if (/^Carrelage_sejour/.test(n)) set(TEX.tile60, { roughness: 0.18 });
  else if (/^Carrelage_sol_bleu/.test(n)) set(TEX.blue, { roughness: 0.35 });
  else if (/^Plinthe_bleue/.test(n)) set(TEX.blueP, { roughness: 0.3 });
  else if (/^Biscuit_bordeaux/.test(n)) set(TEX.biscuit, { roughness: 0.08 });
  else if (/^Boost_Balance/.test(n)) set(TEX.ivory, { roughness: 0.45 });
  else if (/^Terrain/.test(n)) set(TEX.grass, { roughness: 1, side: THREE.DoubleSide });
  else if (/^Enrobe/.test(n)) set(TEX.asphalt, { roughness: 0.95, side: THREE.DoubleSide });
  else if (/^Pave/.test(n)) set(TEX.pave, { roughness: 0.9 });
  else if (/^Mur_bahut/.test(n)) set(TEX.bahut, { roughness: 0.95 });
  else if (/^Cloisons_platre|^Peinture_blanc/.test(n)) { m.map = TEX.plaster; m.needsUpdate = true; }
  if (/^Vitrage/.test(n)) {
    const g = new THREE.MeshPhysicalMaterial({ name: n, color: 0xdfeef5, roughness: 0.02, metalness: 0, transmission: 0.0,
      transparent: true, opacity: 0.18, envMapIntensity: 1.5, depthWrite: false });
    return g;
  }
  if (/^Miroir$/.test(n)) { m.metalness = 1; m.roughness = 0.02; m.color.set(0xffffff); }
  if (/^Diffuseur/.test(n)) { m.emissive = new THREE.Color(0xffd9a0); m.emissiveIntensity = 0; }
  return m;
}

// ------------------------------------------------------------------ infos (clic)
const INFO = [
  [/^Bardage_bois_naturel|^Bardage_couvre_joints/, 'Bardage bois à couvre-joints', 'Lames verticales 20 cm + couvre-joints, teinte naturelle, posé sur isolation par l\'extérieur (ITE).'],
  [/^Bardage_rouge_basque/, 'Bardage à mi-bois rouge basque', 'Lames horizontales teinte rouge basque, colombage rouge basque (ITE) — aile des chambres.'],
  [/^Tuiles_canal/, 'Couverture tuiles canal', 'Pente 33 %, gouttières et descentes EP en zinc naturel.'],
  [/^Rouge_basque_bandeaux/, 'Avant-toits / pergola', 'Sous-faces, bandeaux et pergola ajourée bois, teinte rouge basque.'],
  [/^Zinc/, 'Zinguerie', 'Gouttières et descentes en zinc naturel.'],
  [/^Menuiseries_alu/, 'Porte d\'entrée alu', 'Cliquer pour ouvrir / fermer.'],
  [/^Menuiseries_blanches/, 'Menuiserie blanche', 'Fenêtres et baies coulissantes blanches. Cliquer pour ouvrir / fermer le volet roulant.'],
  [/^Volet_roulant/, 'Volet roulant', 'Coffre intégré sous le bardage. Cliquer pour ouvrir / fermer.'],
  [/^Porte_rouge/, 'Porte', 'Teinte rouge basque. Porte d\'entrée : cliquer pour ouvrir / fermer.'],
  [/^Terrasse_bois/, 'Terrasse bois', 'Terrasse séjour 7,34 × 3,00 m (−0,12) et terrasse pergola 3,00 × 3,94 m.'],
  [/^Carrelage_sejour/, 'Carrelage 60 × 60', 'WC.'],
  [/^Chene_clair_facades|^Plan_quartz|^Caisson/, 'Cuisine chêne clair', 'Cuisine en U + presqu\'île, colonne four, frigo pose libre.'],
  [/^Carrelage_sol_bleu|^Plinthe_bleue/, 'Carrelage bleu Marazzi 20 × 20', 'Sol salle de bain et plinthe carrelée h 10 cm.'],
  [/^Biscuit_bordeaux/, 'Faïence Biscuit Bordeaux 5 × 21', 'Pose verticale, 8 mm, finition bombée — mur vasque et mur douche.'],
  [/^Boost_Balance/, 'Boost Balance Ivory 60 × 120', 'Carrelage murs et sol de la douche à l\'italienne.'],
  [/^Plan_vasque/, 'Plan vasque Infinity', 'Slate, vasque unique 42 cm, couleur terracotta ; robinetterie Ondyna Delta inox brossé.'],
  [/^Chene_clair_horizontal/, 'Meubles suspendus chêne', 'Meuble sous vasque × 2, chêne modèle D Motion.'],
  [/^Pin_IVAR/, 'Meuble IVAR (IKEA)', '80 × 83 cm, profondeur 30 cm.'],
  [/^Peinture_niche/, 'Niche peinte bordeaux', 'Étagères bois fixations invisibles, épaisseur 30 mm.'],
  [/^Applique_EVOA|^Diffuseur/, 'Applique murale EVOA (Korten)', 'Cliquer pour allumer / éteindre.'],
  [/^Inox_brosse/, 'Inox brossé', 'Robinetterie, colonne de douche, électroménager.'],
  [/^Lames_cloture|^Mur_bahut/, 'Clôture', 'Mur bahut beige + lames horizontales bois, hauteur totale 1,20 m.'],
  [/^Pave/, 'Rampe d\'accès', 'Allée garage et rampe piétonne vers le portillon.'],
  [/^Chene_clair_Rachele/, 'Table et bancs Rachele', 'Table extensible 160 (225) × 90 cm et 2 bancs extensibles 140 (192,5) × 45 cm, chêne clair.'],
  [/^Greta/, 'Chaises Greta', 'Chaises scandinaves, lot de 4, jaune moutarde.'],
  [/^Tissu_canape_lin|^Tissu_coussins/, 'Canapé d\'angle', 'Canapé en L tourné vers le poêle et les baies.'],
  [/^Chene_table_basse/, 'Table basse', 'Chêne, 110 × 60 cm, h 38 cm.'],
  [/^Pochette_|^Vinyle_noir|^Etiquette_disque|^Alu_brosse_hifi|^Enceinte_noyer|^Grille_enceinte|^Vumetre/, 'Coin vinyles', 'Disques, platine, ampli et enceintes dans la bibliothèque du bureau.'],
  [/^Livre_|^Livres/, 'Bibliothèque', 'Toute la hauteur du mur, côté garage.'],
  [/^Laque_blanche_placards/, 'Placard toute hauteur', 'Chambre d\'amis : tout le mur ouest.'],
  [/^Tissu_canape_lit/, 'Canapé-lit', 'Chambre d\'amis.'],
  [/^Potager_bois|^Terre_potager|^Salade|^Chou|^Poireau|^Tomate|^Feuillage_potager/, 'Potager', '3 carrés potagers 100 × 260 cm en face de la pergola.'],
  [/^Parquet/, 'Parquet chêne clair', 'Dans toute la maison, sauf la salle de bain et le WC (carrelés).'],
  [/^Acier_noir_poele|^Plaque_sol_ardoise|^Feu_poele/, 'Poêle à bois', 'Angle nord-est du séjour, sur plaque de sol ; conduit de fumée à travers la toiture.'],
  [/^Feuillage_pin|^Tronc_pin/, 'Pin maritime', 'Arbres conservés, positions du plan de masse.'],
  [/^Feuillage_tamaris|^Fleurs_tamaris|^Ecorce_tamaris/, 'Tamaris', 'Deux tamaris au sud, près de la murette, face aux baies vitrées.'],
  [/^Feuillage_albizia|^Fleurs_albizia|^Ecorce_albizia/, 'Albizia', 'Arbre à soie, au nord de la pergola.'],
];
function showInfo(mesh) {
  const mname = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material).name || '';
  const hit = INFO.find(([re]) => re.test(mname));
  if (!hit) { $('info').style.display = 'none'; return; }
  $('infoT').textContent = hit[1]; $('infoD').textContent = hit[2];
  $('info').style.display = 'block';
}
$('infoClose').onclick = () => ($('info').style.display = 'none');

// ------------------------------------------------------------------ chargement
const groups = { roof: [], ceil: [], shutters: {}, lamps: [] };
let house, door, doorOpen = true, doorAnim = null;
const colliders = [];
const floorMeshes = [];
const interiorLights = [];
let lightsForced = false;

buildTextures();
const loader = new GLTFLoader();
loader.load('./maison.glb', (gltf) => {
  house = gltf.scene;
  const matCache = new Map();
  house.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const out = mats.map((m) => {
      const key = m.name + (o.geometry.attributes.color ? '#vc' : '');
      if (!matCache.has(key)) {
        let mm = dressMaterial(m.clone());
        if (o.geometry.attributes.color) { mm = mm.clone(); mm.vertexColors = true; }
        matCache.set(key, mm);
      }
      return matCache.get(key);
    });
    o.material = Array.isArray(o.material) ? out : out[0];
    const n = o.name;
    const glass = /Vitrage/.test(out[0].name);
    o.castShadow = !glass && !/^Terrain|^Sol_|^Dalle|^Plafond/.test(n);
    o.receiveShadow = !glass;
    if (/^(Toit|Faitage|Gouttiere|Descente|Conduit|Chapeau)/.test(n)) groups.roof.push(o);
    if (/^Plafond/.test(n)) groups.ceil.push(o);
    if (/^Applique_.*_diffuseur/.test(n)) groups.lamps.push(o);
    const vr = n.match(/^VR_(.+?)_tablier/);
    if (vr) groups.shutters[vr[1]] = { mesh: o, value: o.scale.y, target: o.scale.y };
    if (/^P_entree_vantail/.test(n)) door = o;
    if (!/^(Pin_\d+_houppier|Faitage|Gouttiere|Descente|Label|Plafond|Toit)|_feuillage|_fleurs/.test(n)) {
      o.geometry.computeBoundsTree();
      colliders.push(o);
    }
  });
  scene.add(house);
  house.updateMatrixWorld(true);
  setupDoor();
  setupInteriorLights();
  setTime(+$('time').value);
  applyShutters(+$('shut').value, true);
  $('loader').style.display = 'none';
  setMode('walk');
  goView(SPAWN);
  updateUI();
}, (e) => { if (e.total) $('fill').style.width = `${(100 * e.loaded) / e.total}%`; },
(err) => { $('loader').firstChild.textContent = 'Erreur de chargement : ' + err.message; });

function setupDoor() {
  if (!door) return;
  // charniere : x 11.06, y 6.69 (plan) ; vantail ouvert vers l'interieur (vers le nord)
  const hinge = new THREE.Group();
  hinge.position.copy(P(11.085, 6.70, 0));
  door.parent.add(hinge);
  hinge.attach(door);
  door.userData.hinge = hinge;
}
function toggleDoor() {
  if (!door) return;
  doorOpen = !doorOpen;
  doorAnim = { from: door.userData.hinge.rotation.y, to: doorOpen ? 0 : -Math.PI / 2, t: 0 };
}

const LIGHTS_POS = [[13.3, 3.0], [16.3, 3.6], [10.0, 2.0], [7.3, 4.6], [5.9, 2.2], [5.6, 8.3], [8.9, 8.3], [5.3, 4.8], [9.1, 5.5]];
function setupInteriorLights() {
  for (const [x, y] of LIGHTS_POS) {
    const l = new THREE.PointLight(0xffd7a8, 0, 9, 2);
    l.position.copy(P(x, y, 2.35));
    scene.add(l); interiorLights.push(l);
  }
}
let lightsOn = false;
function setLights(on) {
  lightsOn = on;
  for (const l of interiorLights) l.intensity = on ? 9 : 0;
  for (const m of groups.lamps) { m.material.emissiveIntensity = on ? 6 : 0; }
  $('bLights').classList.toggle('on', on);
}

function applyShutters(v, immediate = false) {
  for (const s of Object.values(groups.shutters)) { s.target = Math.max(0.02, v); if (immediate) s.value = s.target; }
  $('vVal').textContent = `${Math.round(v * 100)} %`;
}
function toggleShutter(key) {
  const s = groups.shutters[key];
  if (!s) return;
  s.target = s.target > 0.5 ? 0.02 : 1.0;
}

// ------------------------------------------------------------------ controles
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.target.copy(P(8.5, 5.5, 1));
orbit.enableDamping = true;
orbit.maxPolarAngle = Math.PI * 0.495;
orbit.minDistance = 2; orbit.maxDistance = 90;
orbit.enabled = false;

// mode 'walk' (pieton, FPS, par defaut) ou 'orbit' (vue d'ensemble)
let mode = 'walk';
const walk = { yaw: 0, pitch: 0, feet: 0, vy: 0, keys: {}, locked: false, target: null, eye: 1.62, bob: 0,
               grounded: true, joy: { x: 0, y: 0 }, pad: { x: 0, y: 0, run: false, crouch: false } };
let padPlaying = false, lastInput = 'kb';
const EYE = 1.62, EYE_CROUCH = 1.05, RADIUS = 0.25, STEP = 0.45, GRAV = 9.81, JUMP = 3.4;
let started = false;

function setMode(m) {
  mode = m;
  $('bOrbit').classList.toggle('on', m === 'orbit');
  $('bWalk').classList.toggle('on', m === 'walk');
  orbit.enabled = m === 'orbit';
  document.body.classList.toggle('orbit', m === 'orbit');
  if (m === 'walk') {
    const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    walk.yaw = e.y; walk.pitch = THREE.MathUtils.clamp(e.x, -1.2, 1.2);
  } else {
    if (document.pointerLockElement) document.exitPointerLock();
    camera.position.copy(P(-12, 26, 7)); orbit.target.copy(P(8.5, 5.5, 1));
  }
  updateUI();
}
$('bOrbit').onclick = () => setMode('orbit');
$('bWalk').onclick = () => { if (mode !== 'walk') { setMode('walk'); goView(SPAWN); } play(); };
$('toggleSide').onclick = () => $('side').classList.toggle('open');

// etat de l'interface : en jeu (souris capturee) -> rien a l'ecran sauf viseur / HUD ; en pause -> menu + reglages
function updateUI() {
  const playing = mode === 'walk' && (walk.locked || padPlaying || (isTouch && started));
  document.body.classList.toggle('playing', playing);
  $('start').style.display = mode === 'walk' && !playing ? 'flex' : 'none';
  $('startTitle').textContent = started ? 'Pause' : 'Visite de la maison';
  document.body.classList.toggle('started', started);
  $('startGo').textContent = started ? 'Reprendre' : 'Entrer';
  $('cross').style.display = playing && !isTouch ? 'block' : 'none';
  $('touchUI').style.display = playing && isTouch ? 'block' : 'none';
  const h = $('help');
  h.style.display = mode === 'orbit' && !isTouch ? 'block' : 'none';
  h.innerHTML = '<b>Vue d\'ensemble</b> — glisser pour tourner, molette pour zoomer, clic droit pour se déplacer. ' +
    '<b>Clic</b> sur un élément pour l\'info. <b>Tab</b> ou « Jouer » pour revenir à pied.';
}
function play() {
  if (mode !== 'walk') setMode('walk');
  started = true;
  if (isTouch) { updateUI(); return; }
  renderer.domElement.requestPointerLock();
}
$('startGo').onclick = (e) => { e.stopPropagation(); play(); };
$('start').onclick = (e) => { if (e.target === $('start')) play(); };

const VIEWS = [
  ['Portillon', [11.55, 19.6], [11.4, 6.7, 1.4]],
  ['Entrée', [12.6, 11.2], [11.4, 6.7, 1.2]],
  ['Séjour', [12.8, 5.9], [17.0, 3.0, 0.9]],
  ['Salle à manger', [12.9, 3.7], [15.6, 1.2, 0.6]],
  ['Cuisine', [14.3, 3.55], [9.6, 1.4, 1.05]],
  ['Salle de bain', [6.05, 4.12], [5.25, 5.53, 1.15]],
  ['Chambre d\'amis', [7.6, 3.5], [4.6, 0.9, 1.0]],
  ['Chambre', [7.6, 9.6], [10.3, 7.4, 0.8]],
  ['Bureau', [7.0, 9.6], [4.4, 7.6, 1.0]],
  ['Potager', [-5.6, 11.8], [-5.6, 7.5, -0.3]],
  ['Pergola', [-4.6, 11.6], [-0.5, 7.6, 0.4]],
  ['Jardin sud', [9.0, 19.0], [9.0, 5.0, 1.8]],
];
const SPAWN = VIEWS[0];
for (const v of VIEWS) {
  const b = document.createElement('button');
  b.textContent = v[0];
  b.onclick = () => { if (mode !== 'walk') setMode('walk'); goView(v); $('side').classList.remove('open'); play(); };
  $('views').appendChild(b);
}
function goView([, [x, y], [tx, ty, tz]]) {
  const p = P(x, y, 0);
  const g = groundAt(p, 2.3) ?? groundAt(p, 30) ?? 0;     // depart sous les plafonds
  walk.feet = g; walk.vy = 0; walk.target = null;
  camera.position.set(p.x, g + walk.eye, p.z);
  const t = P(tx, ty, tz);
  const d = t.sub(camera.position);
  walk.yaw = Math.atan2(-d.x, -d.z);
  walk.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
}

// pieces (plan) pour le HUD
const ROOMS = [
  ['WC', 8.26, 9.88, 4.92, 6.10], ['Salle de bain', 4.08, 6.32, 3.94, 6.71], ['Chambre d\'amis', 4.08, 7.90, 0.45, 3.86],
  ['Bureau', 4.08, 7.30, 6.79, 9.86], ['Chambre', 7.38, 10.51, 6.79, 9.86], ['Dégagement', 6.40, 10.47, 3.94, 6.71],
  ['Cuisine', 7.98, 12.40, 0.45, 3.94], ['Séjour', 12.40, 17.88, 0.45, 6.69], ['Séjour', 10.55, 12.40, 3.94, 6.69],
  ['Garage', 0.0, 3.63, 0.0, 6.20], ['Pergola', -3.0, 0.0, 6.20, 10.14], ['Potager', -8.1, -3.4, 6.3, 9.9],
  ['Terrasse', 10.99, 18.33, 7.14, 10.14],
];
function roomAt(pos) {
  const x = pos.x, y = pos.z;
  for (const [n, x0, x1, y0, y1] of ROOMS) if (x >= x0 && x <= x1 && y >= y0 && y <= y1) return n;
  return 'Jardin';
}

// --- regard a la souris (pointer lock) ou au doigt (glisser)
let downAt = null;
renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('click', (e) => {
  if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;   // c'etait un glisser
  if (mode === 'walk' && !isTouch && !document.pointerLockElement) { play(); return; }
  pick(e);
});
document.addEventListener('pointerlockchange', () => {
  walk.locked = !!document.pointerLockElement; walk.keys = {};
  if (walk.locked) lastInput = 'kb';
  updateUI();
});
document.addEventListener('mousemove', (e) => {
  if (mode === 'walk' && walk.locked) look(e.movementX, e.movementY);
});
let drag = null;
renderer.domElement.addEventListener('pointerdown', (e) => { if (mode === 'walk' && !walk.locked) drag = { x: e.clientX, y: e.clientY, moved: 0 }; });
addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  look(-dx * 1.6, -dy * 1.6);
  drag.x = e.clientX; drag.y = e.clientY;
});
addEventListener('pointerup', (e) => {
  if (drag && drag.moved < 6 && isTouch) tapWalk(e);
  drag = null;
});
renderer.domElement.addEventListener('dblclick', (e) => { if (mode === 'walk' && !walk.locked) tapWalk(e); });
function look(dx, dy) {
  walk.yaw -= dx * 0.0022;
  walk.pitch = THREE.MathUtils.clamp(walk.pitch - dy * 0.0022, -1.45, 1.45);
}
addEventListener('keydown', (e) => {
  if (e.code === 'Tab') { e.preventDefault(); if (mode === 'walk') setMode('orbit'); else { setMode('walk'); goView(SPAWN); play(); } return; }
  if (mode !== 'walk') return;
  walk.keys[e.code] = true; lastInput = 'kb';
  if (e.code === 'Space') { e.preventDefault(); jump(); }
  if (e.code === 'KeyE' || e.code === 'KeyF') interact();
});
addEventListener('keyup', (e) => { walk.keys[e.code] = false; });
function jump() { if (walk.grounded) { walk.vy = JUMP; walk.grounded = false; } }

// --- commandes tactiles : joystick a gauche, boutons sauter / agir a droite
(() => {
  const pad = $('joy'), knob = $('joyKnob');
  let id = null, cx = 0, cy = 0;
  pad.addEventListener('pointerdown', (e) => {
    id = e.pointerId; pad.setPointerCapture(id);
    const r = pad.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
    e.stopPropagation();
  });
  pad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    let dx = (e.clientX - cx) / 50, dy = (e.clientY - cy) / 50;
    const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    walk.joy.x = dx; walk.joy.y = dy;
    knob.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
  });
  const end = () => { id = null; walk.joy.x = walk.joy.y = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
  $('tJump').onpointerdown = (e) => { e.stopPropagation(); jump(); };
  $('tAct').onpointerdown = (e) => { e.stopPropagation(); interact(); };
  $('tMenu').onpointerdown = (e) => { e.stopPropagation(); started = true; document.body.classList.remove('playing');
    $('start').style.display = 'flex'; $('startTitle').textContent = 'Pause'; $('startGo').textContent = 'Reprendre';
    $('touchUI').style.display = 'none'; };
  $('startGo').addEventListener('click', () => { if (isTouch) updateUI(); });
})();

// --- raycasts
const ray = new THREE.Raycaster();
ray.firstHitOnly = true;
const DOWN = new THREE.Vector3(0, -1, 0);
function groundHit(pos, fromY) {
  ray.set(new THREE.Vector3(pos.x, fromY, pos.z), DOWN);
  ray.far = 40;
  const hits = ray.intersectObjects(colliders.concat(terrainList()), false);
  // surfaces horizontales, quel que soit le sens de la face (le terrain exporte a ses normales vers le bas)
  for (const h of hits) if (h.face && (h.face.normal.y > -0.2 || /^Terrain/.test(h.object.name)) && visible(h.object)) return h;
  return null;
}
function groundAt(pos, fromY) { const h = groundHit(pos, fromY); return h ? h.point.y : null; }
// sols "marchables" (on peut y monter une marche jusqu'a 45 cm) ; ailleurs (meubles) 20 cm max
const WALKABLE = /^(Terrain|Terrasse|Dalle|Sol|Rampe|Seuil|Marche|Soubassement|Socle|Allee|Rue|Enrobe|Sdb_sol|Plinthe|Tapis|Carrelage)/;
const UP = new THREE.Vector3(0, 1, 0);
function ceilingAt(pos, fromY) {
  ray.set(new THREE.Vector3(pos.x, fromY, pos.z), UP);
  ray.far = 3;
  const hits = ray.intersectObjects(colliders, false);
  for (const h of hits) if (visible(h.object)) return h.point.y;
  return null;
}
let _terrain = null;
function terrainList() { return []; }   // le terrain (Group multi-materiaux) est deja dans colliders via ses Mesh
function visible(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }
function blocked(from, dir, dist) {
  ray.set(from, dir); ray.far = dist;
  const hits = ray.intersectObjects(colliders, false);
  return hits.some((h) => visible(h.object));
}

const _np = new THREE.Vector3();
function canStand(x, z) {
  // sol sous les pieds a la nouvelle position : marche limitee, place pour la tete
  _np.set(x, 0, z);
  const g = groundHit(_np, walk.feet + STEP);
  if (!g) return walk.vy !== 0;                 // en l'air : rien en dessous, on laisse passer
  const rise = g.point.y - walk.feet;
  if (rise > 0.2 && !WALKABLE.test(g.object.name)) return false;
  const c = ceilingAt(_np, g.point.y + 0.3);
  if (c !== null && c - g.point.y < (walk.keys.KeyC || walk.pad.crouch ? 1.0 : 1.3)) return false;
  return true;
}
function tryMove(dx, dz) {
  const pos = camera.position;
  for (const [mx, mz] of [[dx, dz], [dx, 0], [0, dz]]) {
    const len = Math.hypot(mx, mz);
    if (len < 1e-5) continue;
    const dir = new THREE.Vector3(mx / len, 0, mz / len);
    const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(RADIUS * 0.7);
    let free = true;
    outer: for (const h of [0.5, 0.8, walk.eye - 0.15]) {
      for (const o of [0, 1, -1]) {
        const from = new THREE.Vector3(pos.x + side.x * o, walk.feet + h, pos.z + side.z * o);
        if (blocked(from, dir, len + RADIUS * (o ? 0.75 : 1))) { free = false; break outer; }
      }
    }
    if (free && canStand(pos.x + mx + dir.x * 0.1, pos.z + mz + dir.z * 0.1)) { pos.x += mx; pos.z += mz; return true; }
  }
  return false;
}

function tapWalk(e) {
  const hit = pickHit(e);
  if (hit && hit.face) {
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    if (n.y > 0.6) walk.target = hit.point.clone();
  }
}

// --- clic / touche E : info + interaction (au centre de l'ecran en jeu)
const mouse = new THREE.Vector2();
function pickHit(e) {
  if (mode === 'walk' && (walk.locked || !e)) mouse.set(0, 0);
  else mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(mouse, camera); ray.far = 200;
  const hits = ray.intersectObjects(house ? [house] : [], true).filter((h) => visible(h.object));
  return hits[0];
}
// action possible sur un objet : [libelle, fonction]
function actionFor(o) {
  const n = o.name;
  let m;
  if ((m = n.match(/^VR_(.+?)_(tablier|coulisse|lame)/)) && groups.shutters[m[1]])
    return [groups.shutters[m[1]].target > 0.5 ? 'Ouvrir le volet' : 'Fermer le volet', () => toggleShutter(m[1])];
  if ((m = n.match(/^F_(N_chambre1|N_cuisine|N_sejour|E_sejour|S_chambre2|S_chambre3)_/)) && groups.shutters[m[1]])
    return [groups.shutters[m[1]].target > 0.5 ? 'Ouvrir le volet' : 'Fermer le volet', () => toggleShutter(m[1])];
  if ((m = n.match(/^Baie_(\d)_/)) && groups.shutters['S_baie' + m[1]])
    return [groups.shutters['S_baie' + m[1]].target > 0.5 ? 'Ouvrir le volet' : 'Fermer le volet',
      () => toggleShutter('S_baie' + m[1])];
  if (/^P_entree/.test(n)) return [doorOpen ? 'Fermer la porte' : 'Ouvrir la porte', toggleDoor];
  if (/^Applique_|^Interrupteur/.test(n)) return [lightsOn ? 'Éteindre' : 'Allumer', () => { lightsForced = true; setLights(!lightsOn); }];
  return null;
}
let infoTimer = null;
function pick(e) {
  const h = pickHit(e);
  if (!h) return;
  if (mode === 'walk' && h.distance > 4) return;
  const a = actionFor(h.object);
  if (a) a[1]();
  showInfo(h.object);
  clearTimeout(infoTimer);
  if (mode === 'walk') infoTimer = setTimeout(() => ($('info').style.display = 'none'), 5000);
}
function interact() { pick(null); }
// indication "E · ..." quand on vise un objet utilisable
let hintT = 0;
function updateHint(dt) {
  hintT += dt;
  if (hintT < 0.1) return;
  hintT = 0;
  const el = $('hint');
  if (mode !== 'walk' || !document.body.classList.contains('playing') || !house) { el.style.display = 'none'; return; }
  const h = pickHit(null);
  const a = h && h.distance < 4 ? actionFor(h.object) : null;
  if (a) { el.textContent = (lastInput === 'pad' ? 'X · ' : isTouch ? '✋ ' : 'E · ') + a[0]; el.style.display = 'block'; }
  else el.style.display = 'none';
  $('hud').textContent = roomAt(camera.position);
}

// --- boutons
$('bRoof').onclick = (e) => { const on = !e.target.classList.contains('on'); e.target.classList.toggle('on', on); groups.roof.forEach((o) => (o.visible = on)); };
$('bCeil').onclick = (e) => { const on = !e.target.classList.contains('on'); e.target.classList.toggle('on', on); groups.ceil.forEach((o) => (o.visible = on)); };
$('bLights').onclick = () => { lightsForced = true; setLights(!lightsOn); };
$('bAO').onclick = (e) => { const on = !e.target.classList.contains('on'); e.target.classList.toggle('on', on); aoPass.enabled = on; };
$('bDoor').onclick = toggleDoor;
$('time').oninput = (e) => setTime(+e.target.value);
$('shut').oninput = (e) => applyShutters(+e.target.value);

// ------------------------------------------------------------------ post-traitement (occlusion ambiante)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const aoPass = new GTAOPass(scene, camera, innerWidth, innerHeight);
aoPass.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1, scale: 1.2, samples: 16 });
aoPass.blendIntensity = 0.85;
composer.addPass(aoPass);
composer.addPass(new OutputPass());
if (isTouch) { aoPass.enabled = false; $('bAO').classList.remove('on'); }

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});

// ------------------------------------------------------------------ boucle
const clock = new THREE.Clock();
const fwd = new THREE.Vector3(), right = new THREE.Vector3();
// --- manette (API Gamepad)
// Disposition "standard" (Xbox / PlayStation reconnues par le navigateur) par defaut ; pour les autres manettes,
// un assistant demande d'appuyer sur chaque commande et memorise la configuration (localStorage, par modele).
// Une commande = { b: index_bouton } ou { a: index_axe, r: repos, s: signe } (gachettes vues comme des axes).
const STD = { jump: { b: 0 }, act: { b: 2 }, act2: { b: 7 }, crouch: { b: 1 }, run: { b: 10 }, run2: { b: 6 },
  start: { b: 9 }, select: { b: 8 }, lx: { a: 0, r: 0, s: 1 }, ly: { a: 1, r: 0, s: 1 }, rx: { a: 2, r: 0, s: 1 },
  ry: { a: 3, r: 0, s: 1 } };
const padKey = (gp) => 'maison3d.pad.' + gp.id;
// manette non standard sans reglage : on garde les boutons standard mais on devine le stick droit
// (axes centres au repos ; les gachettes reposent a -1, la croix vers 1.3)
const padRest = {}, padGuess = {};
function guessMap(gp) {
  if (padGuess[gp.index]) return padGuess[gp.index];
  const rest = padRest[gp.index] || (padRest[gp.index] = gp.axes.slice());
  const cand = [];
  for (let i = 2; i < rest.length; i++) if (Math.abs(rest[i]) < 0.3) cand.push(i);
  const m = Object.assign({}, STD);
  if (cand.length) m.rx = { a: cand[0], r: 0, s: 1 };
  const others = cand.slice(1);
  if (others.length) {
    const ry = others.includes(5) ? 5 : others.includes(3) ? 3 : others[0];
    m.ry = { a: ry, r: 0, s: 1 };
  } else m.ry = null;
  return (padGuess[gp.index] = m);
}
function padMap(gp) {
  try { const m = JSON.parse(localStorage.getItem(padKey(gp)) || 'null'); if (m) return m; } catch (e) { /* rien */ }
  return gp.mapping === 'standard' ? STD : guessMap(gp);
}
const bindVal = (gp, c) => {
  if (!c) return 0;
  if (c.b !== undefined) { const x = gp.buttons[c.b]; return x ? (x.pressed ? 1 : x.value) : 0; }
  const v = gp.axes[c.a]; return v === undefined ? 0 : (v - c.r) * c.s;
};
const bindOn = (gp, c) => bindVal(gp, c) > 0.5;

// assistant de configuration
const WIZ = [
  ['jump', 'Appuie sur le bouton pour <b>sauter</b> (A / ✕)', 'btn'],
  ['act', 'Appuie sur le bouton pour <b>agir</b> : volets, porte… (X / □)', 'btn'],
  ['crouch', 'Appuie sur le bouton pour <b>s\'accroupir</b> (B / ○)', 'btn'],
  ['run', 'Appuie sur le bouton pour <b>courir</b> (gâchette gauche ou clic du stick gauche)', 'btn'],
  ['start', 'Appuie sur <b>Start / Options</b> (pause)', 'btn'],
  ['select', 'Appuie sur <b>Select / View</b> (vue d\'ensemble)', 'btn'],
  ['ly', 'Pousse le <b>stick gauche vers le haut</b>', 'up'],
  ['lx', 'Pousse le <b>stick gauche vers la droite</b>', 'right'],
  ['ry', 'Pousse le <b>stick droit vers le haut</b>', 'up'],
  ['rx', 'Pousse le <b>stick droit vers la droite</b>', 'right'],
];
let wiz = null;      // { gp index, step, map, snapB, snapA, waitRelease }
function wizStart() {
  const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find((g) => g && g.connected);
  if (!gp) { $('wizText').innerHTML = 'Branche la manette et appuie sur un bouton, puis réessaie.'; $('wiz').style.display = 'block'; return; }
  wiz = { idx: gp.index, step: 0, map: {}, snap: null, waitRelease: true };
  $('wiz').style.display = 'block';
  wizShow();
}
function wizShow() {
  $('wizText').innerHTML = wiz ? `${wiz.step + 1}/${WIZ.length} — ${WIZ[wiz.step][1]}` : '';
}
function wizEnd(save) {
  const gps = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = wiz && gps[wiz.idx];
  if (save && gp) {
    const m = Object.assign({}, STD, wiz.map, { act2: null, run2: null });
    localStorage.setItem(padKey(gp), JSON.stringify(m));
    $('wizText').innerHTML = '✔ Manette configurée.';
  } else $('wizText').innerHTML = '';
  wiz = null;
  setTimeout(() => { if (!wiz) $('wiz').style.display = 'none'; }, save ? 1500 : 0);
}
function wizPoll(gp) {
  const ax = gp.axes, bt = gp.buttons.map((x) => x.pressed || x.value > 0.5);
  if (!wiz.snap) { wiz.snap = { a: ax.slice(), b: bt.slice() }; }
  // attendre que tout soit relache avant chaque etape
  const idle = !bt.some((x) => x) && ax.every((v, i) => Math.abs(v - wiz.snap.a[i]) < 0.35);
  if (wiz.waitRelease) { if (idle) { wiz.waitRelease = false; wiz.snap = { a: ax.slice(), b: bt.slice() }; } return; }
  const [key, , kind] = WIZ[wiz.step];
  let found = null;
  if (kind === 'btn') {
    const i = bt.findIndex((x, k) => x && !wiz.snap.b[k]);
    if (i >= 0) found = { b: i };
  }
  if (!found) {                                  // un axe qui bouge franchement (stick, ou gachette analogique)
    let best = -1, bd = 0.6;
    ax.forEach((v, i) => { const d = Math.abs(v - wiz.snap.a[i]); if (d > bd) { bd = d; best = i; } });
    if (best >= 0) {
      const d = ax[best] - wiz.snap.a[best];
      const r = kind === 'btn' ? wiz.snap.a[best] : 0;
      // convention : haut = negatif, droite = positif, bouton/gachette = positif
      const sgn = kind === 'up' ? -Math.sign(d) : Math.sign(d);
      found = { a: best, r, s: kind === 'btn' ? sgn / Math.max(0.5, Math.abs(d)) : sgn };
    }
  }
  if (found) {
    wiz.map[key] = found; wiz.step++; wiz.waitRelease = true;
    if (wiz.step >= WIZ.length) wizEnd(true); else wizShow();
  }
}
$('padCfg').onclick = (e) => { e.stopPropagation(); wizStart(); };
$('wizSkip').onclick = (e) => { e.stopPropagation(); if (!wiz) return; wiz.step++; wiz.waitRelease = true;
  if (wiz.step >= WIZ.length) wizEnd(true); else wizShow(); };
$('wizCancel').onclick = (e) => { e.stopPropagation(); wizEnd(false); };
$('wizReset').onclick = (e) => {
  e.stopPropagation();
  const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find((g) => g && g.connected);
  if (gp) localStorage.removeItem(padKey(gp));
  $('wizText').innerHTML = 'Configuration effacée (disposition standard).'; $('wiz').style.display = 'block';
  setTimeout(() => { if (!wiz) $('wiz').style.display = 'none'; }, 1500);
};

const padPrev = {};
addEventListener('gamepadconnected', (e) => {
  const el = $('hint'); el.textContent = '🎮 Manette connectée — A pour jouer'; el.style.display = 'block';
  setTimeout(() => { if (el.textContent.startsWith('🎮')) el.style.display = 'none'; }, 3000);
});
function padDiag(gp) {
  const el = $('padDiag');
  if (!el) return;
  if (!gp) { el.textContent = ''; return; }
  const saved = localStorage.getItem(padKey(gp)) ? ' · configurée' : '';
  el.textContent = `🎮 ${gp.id.slice(0, 48)} · ${gp.mapping || 'non standard'}${saved}`;
}
function pollPad(dt) {
  const gps = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null;
  for (const g of gps) if (g && g.connected) { gp = g; break; }
  walk.pad.x = walk.pad.y = 0; walk.pad.run = walk.pad.crouch = false;
  if ($('start').style.display !== 'none') padDiag(gp);
  if (!gp) return;
  if (wiz) { if (gp.index === wiz.idx) wizPoll(gp); return; }
  const M = padMap(gp);
  const any = gp.buttons.some((x) => x.pressed);
  const dz = (v) => (Math.abs(v) < 0.15 ? 0 : (v - Math.sign(v) * 0.15) / 0.85);
  const on = (k) => bindOn(gp, M[k]);
  const pressed = (k) => on(k) && !padPrev[k];
  if (any || Math.abs(bindVal(gp, M.lx)) > 0.3 || Math.abs(bindVal(gp, M.ly)) > 0.3) lastInput = 'pad';
  const LX = dz(bindVal(gp, M.lx)), LY = dz(bindVal(gp, M.ly)), RX = dz(bindVal(gp, M.rx)), RY = dz(bindVal(gp, M.ry));
  if (pressed('select')) {                               // vue d'ensemble <-> a pied
    if (mode === 'walk') { padPlaying = false; setMode('orbit'); }
    else { setMode('walk'); goView(SPAWN); started = true; padPlaying = true; updateUI(); }
  } else if (mode === 'orbit') {
    if (pressed('jump') || pressed('start')) { setMode('walk'); goView(SPAWN); started = true; padPlaying = true; updateUI(); }
    else if (RX || RY || LX || LY) {                     // orbite aux sticks
      const off = camera.position.clone().sub(orbit.target);
      const sph = new THREE.Spherical().setFromVector3(off);
      sph.theta -= (RX + LX) * 1.8 * dt;
      sph.phi = THREE.MathUtils.clamp(sph.phi + RY * 1.2 * dt, 0.15, Math.PI * 0.49);
      sph.radius = THREE.MathUtils.clamp(sph.radius * (1 + LY * 1.2 * dt), 3, 90);
      camera.position.copy(orbit.target).add(new THREE.Vector3().setFromSpherical(sph));
    }
  } else if (!document.body.classList.contains('playing')) {
    if (pressed('jump') || pressed('start')) { started = true; padPlaying = true; updateUI(); }   // accueil / pause
  } else {
    walk.pad.x = LX; walk.pad.y = LY;
    if (RX || RY) look(RX * Math.abs(RX) * 1300 * dt, RY * Math.abs(RY) * 900 * dt);
    walk.pad.run = on('run') || on('run2');
    walk.pad.crouch = on('crouch');
    if (pressed('jump')) jump();
    if (pressed('act') || pressed('act2')) interact();
    if (pressed('start')) {                              // pause
      padPlaying = false;
      if (document.pointerLockElement) document.exitPointerLock();
      updateUI();
    }
  }
  for (const k of Object.keys(M)) padPrev[k] = on(k);
}

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  pollPad(dt);
  if (mode === 'orbit') orbit.update();
  else if (house) {
    const k = walk.keys;
    const crouch = !!(k.KeyC || k.ControlLeft || walk.pad.crouch);
    const run = !!(k.ShiftLeft || k.ShiftRight || walk.pad.run);
    const speed = (crouch ? 1.1 : run ? 5.0 : 2.4) * dt;
    fwd.set(-Math.sin(walk.yaw), 0, -Math.cos(walk.yaw));
    right.set(-fwd.z, 0, fwd.x);
    let mx = 0, mz = 0;
    if (k.KeyW || k.ArrowUp) { mx += fwd.x; mz += fwd.z; }
    if (k.KeyS || k.ArrowDown) { mx -= fwd.x; mz -= fwd.z; }
    if (k.KeyA || k.ArrowLeft) { mx -= right.x; mz -= right.z; }
    if (k.KeyD || k.ArrowRight) { mx += right.x; mz += right.z; }
    const jx = walk.joy.x + walk.pad.x, jy = walk.joy.y + walk.pad.y;
    mx += fwd.x * -jy + right.x * jx;
    mz += fwd.z * -jy + right.z * jx;
    let moving = false;
    const l = Math.hypot(mx, mz);
    if (l > 0.05) { walk.target = null; const f = Math.min(1, l) / l; moving = tryMove(mx * f * speed, mz * f * speed); }
    else if (walk.target) {
      const d = new THREE.Vector3(walk.target.x - camera.position.x, 0, walk.target.z - camera.position.z);
      const dl = d.length();
      if (dl < 0.15) walk.target = null;
      else if (!(moving = tryMove((d.x / dl) * Math.min(dl, speed * 1.4), (d.z / dl) * Math.min(dl, speed * 1.4)))) walk.target = null;
    }
    // gravite, saut, marches (jusqu'a 45 cm)
    const g = groundAt(camera.position, walk.feet + STEP);
    if (walk.vy > 0 || g === null || walk.feet - g > 0.2) {
      walk.vy -= GRAV * dt;
      walk.feet += walk.vy * dt;
      walk.grounded = false;
      if (g !== null && walk.feet <= g) { walk.feet = g; walk.vy = 0; walk.grounded = true; }
    } else {
      walk.vy = 0; walk.grounded = true;
      walk.feet += (g - walk.feet) * Math.min(1, dt * 14);
    }
    if (walk.feet < -15) goView(SPAWN);           // tombe hors du terrain
    // plafond : on se baisse automatiquement s'il n'y a pas la place, un saut s'arrete au plafond
    const ceil = ceilingAt(camera.position, walk.feet + 0.4);
    let eyeMax = EYE;
    if (ceil !== null) {
      eyeMax = Math.max(0.5, Math.min(EYE, ceil - walk.feet - 0.15));
      if (walk.vy > 0 && walk.feet + walk.eye + 0.12 >= ceil) walk.vy = 0;
    }
    // accroupi + balancement de la tete
    walk.eye += (Math.min(crouch ? EYE_CROUCH : EYE, eyeMax) - walk.eye) * Math.min(1, dt * 10);
    if (walk.eye > eyeMax) walk.eye = eyeMax;
    if (moving && walk.grounded) walk.bob += dt * (run ? 13 : 8.5); else walk.bob *= 0.9;
    const bob = Math.sin(walk.bob) * (run ? 0.035 : 0.02) * (moving && walk.grounded ? 1 : 0);
    camera.position.y = walk.feet + walk.eye + bob;
    camera.quaternion.setFromEuler(new THREE.Euler(walk.pitch, walk.yaw, Math.cos(walk.bob * 0.5) * bob * 0.15, 'YXZ'));
  }
  updateHint(dt);
  // animations : volets + porte
  for (const s of Object.values(groups.shutters)) {
    if (Math.abs(s.value - s.target) > 0.001) { s.value += (s.target - s.value) * Math.min(1, dt * 3); s.mesh.scale.y = s.value; }
  }
  if (doorAnim) {
    doorAnim.t = Math.min(1, doorAnim.t + dt * 1.5);
    const e = doorAnim.t < 0.5 ? 2 * doorAnim.t ** 2 : 1 - (-2 * doorAnim.t + 2) ** 2 / 2;
    door.userData.hinge.rotation.y = doorAnim.from + (doorAnim.to - doorAnim.from) * e;
    if (doorAnim.t >= 1) doorAnim = null;
  }
  composer.render();
  requestAnimationFrame(tick);
}
updateUI();
window.__dbg = { camera, walk, roomAt, groundHit, ceilingAt, canStand, goView, VIEWS, colliders, get house() { return house; }, THREE };
tick();
