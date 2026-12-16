// Geometrie de la maison, en metres. x vers l'est, y vers le sud, origine = angle nord-ouest du garage.
// Memes cotes que la maquette 3D ; le terrain est simplement mis a plat.
export const WORLD = { x0: -16, y0: -18, x1: 31, y1: 29 };
export const SLOPE = 0.33, RIDGE_X = 11.0, RIDGE_Z = 5.37, WING_RIDGE_X = 7.31;
export const roofMain = (x) => RIDGE_Z - SLOPE * Math.abs(x - RIDGE_X);
export const roofWing = (x) => (x <= WING_RIDGE_X ? roofMain(x) : roofMain(WING_RIDGE_X) - SLOPE * (x - WING_RIDGE_X));

// cloisons : [x0, x1, y0, y1, hauteur de coupe]
const h = 1.0;
export const WALLS = [
  [0, 0.25, 0.25, 6.2, h], [3.63, 4.08, 0.25, 9.86, h], [17.88, 18.33, 0.45, 6.69, h], [10.51, 10.96, 7.14, 9.86, h],
  [0, 0.88, 5.95, 6.2, h], [3.28, 3.63, 5.95, 6.2, h],
  [10.47, 11.0, 6.69, 7.14, 0.3], [11.79, 12.62, 6.69, 7.14, 0.3], [14.82, 15.21, 6.69, 7.14, 0.3], [17.41, 18.33, 6.69, 7.14, 0.3],
  [3.63, 10.96, 9.86, 10.31, 0.3],
  [7.84, 8.04, 0.45, 3.92, h], [4.08, 7.12, 3.8, 4.0, h], [7.85, 8.04, 3.8, 4.0, h],
  [6.26, 6.46, 4.83, 6.79, h], [6.26, 6.46, 3.94, 4.08, h],
  [4.08, 6.47, 6.65, 6.85, 0.7], [7.2, 7.42, 6.65, 6.85, 0.7], [8.13, 10.51, 6.65, 6.85, 0.7],
  [7.24, 7.44, 6.85, 9.86, h],
  [8.12, 8.27, 4.8, 4.96, 0.35], [8.96, 10.51, 4.8, 4.96, 0.35],
  [8.12, 8.32, 4.96, 6.0, 0.35], [9.82, 10.02, 4.96, 6.0, 0.35], [8.12, 10.51, 6.0, 6.18, 0.2], [10.4, 10.6, 4.84, 6.69, h],
  [4.97, 6.3, 5.5, 5.66, 0.2],
];

// ouvertures : facade, position, allege, linteau
export const WINDOWS = {
  N_amis: { wall: 'N', a: 5.56, b: 6.69, z0: 0.9, z1: 2.15, label: 'Fenêtre de la chambre d’amis' },
  N_cuisine: { wall: 'N', a: 9.12, b: 10.3, z0: 1.05, z1: 2.15, label: 'Fenêtre de la cuisine' },
  N_sejour: { wall: 'N', a: 12.96, b: 14.35, z0: 0.9, z1: 2.15, label: 'Fenêtre nord du séjour' },
  S_bureau: { wall: 'W', a: 5.15, b: 6.3, z0: 0.9, z1: 2.15, label: 'Fenêtre du bureau', room: 'bureau' },
  S_chambre: { wall: 'W', a: 8.32, b: 9.5, z0: 0.9, z1: 2.15, label: 'Fenêtre de la chambre', room: 'chambre' },
  S_baie1: { wall: 'S', a: 12.62, b: 14.82, z0: 0, z1: 2.15, label: 'Baie vitrée', room: 'sejour', bay: true },
  S_baie2: { wall: 'S', a: 15.21, b: 17.41, z0: 0, z1: 2.15, label: 'Baie vitrée', room: 'sejour', bay: true },
};

export const ROOMS = {
  garage: { name: 'Garage', rects: [[0.25, 3.63, 0.25, 5.95]], lamps: [[1.9, 3]] },
  amis: { name: 'Chambre d’amis', rects: [[4.08, 7.9, 0.45, 3.86]], lamps: [[5.9, 2.2]] },
  sdb: { name: 'Salle de bain', rects: [[4.08, 6.36, 3.94, 6.71]], lamps: [[4.4, 4.9], [5.6, 4.9]] },
  wc: { name: 'WC', rects: [[8.2, 9.9, 4.88, 6.06]], lamps: [[9.0, 5.4]] },
  dgt: { name: 'Dégagement', rects: [[6.36, 10.5, 3.94, 4.88], [6.36, 8.2, 4.88, 6.71], [8.2, 10.5, 6.06, 6.71]], lamps: [[7.3, 5.0]] },
  bureau: { name: 'Bureau', rects: [[4.08, 7.34, 6.75, 9.86]], lamps: [[5.6, 8.3]] },
  chambre: { name: 'Chambre', rects: [[7.34, 10.51, 6.75, 9.86]], lamps: [[8.9, 8.3]] },
  sejour: { name: 'Pièce à vivre', rects: [[7.94, 17.88, 0.45, 3.9], [10.5, 17.88, 3.9, 7.14]], lamps: [[10, 2], [13.3, 3], [16.3, 3.6]] },
};
export function roomAt(x, y) {
  for (const k in ROOMS) for (const r of ROOMS[k].rects) if (x >= r[0] && x <= r[1] && y >= r[2] && y <= r[3]) return k;
  return null;
}
export const underRoof = (x, y) => x > 0 && y > 0 && ((x < 18.33 && y < 7.14) || (x < 10.96 && y < 10.31));

export const FENCE = [[-8.55, -11.09], [22.96, -11.09], [22.96, 21.25], [-4.85, 21.25], [-8.55, 14.18], [-8.55, -11.09]];
export const GATES = {
  portail: { a: 0.23, b: 3.93, label: 'Portail' },
  portillon: { a: 10.9, b: 12.2, label: 'Portillon' },
};
export const PINES = [
  [-6.5, -9], [-3, -10], [0.5, -7.8], [5.5, -10.3], [12.5, -5.7], [14.5, -9.8], [17.5, -8], [20.5, -10], [-6.9, 3.1], [-2.5, 15.8],
  [5.3, 18.6], [21.5, 11.4], [-14, -15], [-4, -14.5], [8, -14], [18, -14.5], [28, -14], [28.5, 0], [28, 14], [-13, -4], [-13.5, 9],
  [-12, 19], [27, 20], [26, -6], [26.5, 7], [-11, 2], [-11.5, -10], [2, -16], [13, -15.5], [24, -15.5],
];
export const TAMARIS = [[13.6, 18.9], [16.6, 19.2]];
export const ALBIZIA = [-3.4, 3.4];

export const BEDS = [[-7.75, 6.8], [-6.25, 6.8], [-4.75, 6.8]];
export const BED_W = 1.0, BED_L = 2.6;
export function plants() {
  const out = [], add = (kind, x, y) => out.push({ kind, x, y, ripe: true, wet: false });
  const c = BEDS.map((b) => b[0] + BED_W / 2), y0 = BEDS[0][1];
  for (const dx of [-0.23, 0.23]) {
    for (let i = 0; i < 6; i++) add('salade', c[0] + dx, y0 + 0.4 + i * 0.4);
    for (let i = 0; i < 4; i++) add('tomate', c[1] + dx, y0 + 0.5 + i * 0.6);
    for (let i = 0; i < 2; i++) add('chou', c[2] + dx, y0 + 0.45 + i * 0.5);
    for (let i = 0; i < 2; i++) add('poireau', c[2] + dx, y0 + 1.4 + i * 0.32);
    for (let i = 0; i < 2; i++) add('fraise', c[2] + dx, y0 + 2.08 + i * 0.36);
  }
  return out;
}
