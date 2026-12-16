# Maison — visite 3D interactive

[![Aperçu de la maison](preview.jpg)](https://pierre-rouanet.github.io/maison-3d/)

**▶ [Jouer à la visite](https://pierre-rouanet.github.io/maison-3d/)** — au choix, en 3D ou en [pixel art](https://pierre-rouanet.github.io/maison-3d/pixel/)

Maquette 3D d'une rénovation de maison individuelle, consultable dans le navigateur
(three.js, aucune installation). Modèle construit sous Blender d'après les plans du projet — dessin de principe,
pas un document d'exécution.

## Utilisation

La démo se joue comme un jeu à la première personne : on arrive à pied au portillon.

| Touche | Action |
|---|---|
| ZQSD / WASD / flèches | marcher |
| souris | regarder (clic dans la vue pour capturer la souris) |
| Maj | courir |
| Espace | sauter |
| C | s'accroupir |
| E / clic | interagir (volets, porte d'entrée, appliques) + fiche du matériau visé |
| Tab | vue d'ensemble (orbite autour de la maison) |
| Échap | pause : réglages (heure, volets, toiture, éclairage) et téléportation |

Sur mobile : joystick à gauche pour marcher, glisser pour regarder, boutons Saut / Agir, ☰ pour le menu.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html`, `app.js` | page et visionneuse (three.js via CDN) |
| `maison.glb` | modèle 3D exporté de Blender |
| `export_gltf.py` | export Blender → glTF (UV à l'échelle réelle, couleurs par lame) |
| `pixel/` | version pixel art vue de dessus (canvas 2D, sprites générés par le code) ; police Jersey 15, licence OFL |

Mettre à jour le modèle après modification du fichier Blender :

```bash
blender --background ../maison.blend --python export_gltf.py -- maison.glb
```

Tester en local :

```bash
python3 -m http.server 8000
```

puis ouvrir http://localhost:8000.
