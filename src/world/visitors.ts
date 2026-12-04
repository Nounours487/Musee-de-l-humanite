import * as THREE from 'three';
import { BILLBOARD_Y, SCREEN_RIGHT } from '../render/engine';
import { makeRng } from '../core/rng';
import { softShadow } from '../render/polish';

/**
 * PNJ visiteurs assis sur les bancs des salles, tournés vers une réussite exposée.
 * Pixel art 32×40 dessiné au canvas : vu de face ou de dos selon la position de l'œuvre,
 * avec respiration, clignement, regards, penchés en avant et petites réflexions à voix haute.
 */

interface Look { skin: string; hair: string; style: 'court' | 'long' | 'chignon' | 'chauve' | 'casquette'; shirt: string; pants: string; glasses: boolean; cap: string }

const SKINS = ['#f4c8a0', '#e0a878', '#c08058', '#8a5636', '#5e3a24', '#f8dcc0'];
const HAIRS = ['#2a1c14', '#6a3418', '#c89a3a', '#1a1a1a', '#b0b0b0', '#d0561c', '#e8e0d0'];
const SHIRTS = ['#2a5ec8', '#2f9a3c', '#e0b02a', '#7b3ac8', '#e8e4dc', '#c85a2a', '#1a7a8a', '#d84a8a'];
const PANTS = ['#2a3a5a', '#3a2a1a', '#4a4a52', '#1c1c22', '#6a5a3a'];
const STYLES: Look['style'][] = ['court', 'long', 'chignon', 'chauve', 'casquette'];

const THOUGHTS = ['Fascinant…', 'Je m’en souviens !', 'Déjà en ' , 'Incroyable.', 'Hmm…', 'Quelle époque !', 'Tu as vu ça ?', 'J’adore cette salle.'];

function draw(ctx: CanvasRenderingContext2D, L: Look, back: boolean, p: { look: number; blink: boolean; lean: number; point: boolean; breathe: number }) {
  ctx.clearRect(0, 0, 32, 40);
  const px = (c: string, x: number, y: number, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const dark = (c: string, k = 0.7) => { const n = parseInt(c.slice(1), 16); return `rgb(${((n >> 16) & 255) * k},${((n >> 8) & 255) * k},${(n & 255) * k})`; };
  const ly = p.lean; // penché en avant (décale le haut du corps vers le bas)
  const hx = 11 + p.look; // tête qui tourne légèrement
  if (!back) {
    // jambes (cuisses vers l'avant, tibias vers le bas) + chaussures
    px(L.pants, 9, 26, 14, 4); px(dark(L.pants), 9, 29, 14, 1);
    px(L.pants, 10, 30, 4, 7); px(L.pants, 18, 30, 4, 7);
    px('#1a1410', 9, 37, 6, 2); px('#1a1410', 17, 37, 6, 2);
    // buste
    px(L.shirt, 9, 15 + ly, 14, 12 - ly + p.breathe); px(dark(L.shirt), 9, 15 + ly, 1, 11); px(dark(L.shirt), 22, 15 + ly, 1, 11);
    px(dark(L.shirt, 0.8), 15, 16 + ly, 2, 3);
    // bras (posés sur les genoux, ou l'un tendu vers l'œuvre)
    px(L.shirt, 6, 16 + ly, 3, 8); px(L.skin, 6, 24 + ly, 3, 2);
    if (p.point) { px(L.shirt, 23, 12 + ly, 3, 5); px(L.shirt, 24, 9 + ly, 3, 4); px(L.skin, 24, 7 + ly, 3, 2); }
    else { px(L.shirt, 23, 16 + ly, 3, 8); px(L.skin, 23, 24 + ly, 3, 2); }
    // cou + tête
    px(L.skin, 14, 13 + ly, 4, 2);
    px(L.skin, hx, 4 + ly, 10, 10); px(dark(L.skin, 0.85), hx, 12 + ly, 10, 2);
    // yeux, lunettes, bouche
    const ey = 8 + ly;
    if (p.blink) { px('#3a2414', hx + 2, ey + 1, 2, 1); px('#3a2414', hx + 6, ey + 1, 2, 1); }
    else { px('#ffffff', hx + 2, ey, 2, 2); px('#ffffff', hx + 6, ey, 2, 2); px('#1a1010', hx + 2 + (p.look > 0 ? 1 : 0), ey, 1, 2); px('#1a1010', hx + 6 + (p.look > 0 ? 1 : 0), ey, 1, 2); }
    if (L.glasses) { px('#1a1a1a', hx + 1, ey - 1, 4, 1); px('#1a1a1a', hx + 5, ey - 1, 4, 1); px('#1a1a1a', hx + 4, ey, 2, 1); }
    px(dark(L.skin, 0.6), hx + 4, ey + 4, 2, 1);
    // cheveux / coiffe
    if (L.style !== 'chauve') px(L.hair, hx - 1, 2 + ly, 12, 4);
    if (L.style === 'court') { px(L.hair, hx - 1, 6 + ly, 2, 3); px(L.hair, hx + 9, 6 + ly, 2, 3); }
    if (L.style === 'long') { px(L.hair, hx - 2, 4 + ly, 3, 12); px(L.hair, hx + 9, 4 + ly, 3, 12); }
    if (L.style === 'chignon') px(L.hair, hx + 3, 0 + ly, 4, 3);
    if (L.style === 'chauve') { px(L.hair, hx - 1, 6 + ly, 2, 4); px(L.hair, hx + 9, 6 + ly, 2, 4); }
    if (L.style === 'casquette') { px(L.cap, hx - 1, 1 + ly, 12, 4); px(dark(L.cap), hx + 4, 4 + ly, 9, 2); }
  } else {
    // vu de dos : dos, fessier sur le banc, tête de dos
    px(L.pants, 9, 27, 14, 4);
    px(L.shirt, 9, 15 + ly, 14, 13 - ly + p.breathe); px(dark(L.shirt), 15, 16 + ly, 2, 10);
    px(L.shirt, 6, 16 + ly, 3, 9); px(L.skin, 6, 25 + ly, 3, 1);
    if (p.point) { px(L.shirt, 23, 11 + ly, 3, 6); px(L.skin, 24, 8 + ly, 3, 3); }
    else { px(L.shirt, 23, 16 + ly, 3, 9); px(L.skin, 23, 25 + ly, 3, 1); }
    px(L.skin, 14, 13 + ly, 4, 2);
    px(L.style === 'chauve' ? L.skin : L.hair, hx, 4 + ly, 10, 10);
    px(L.skin, hx - 1, 8 + ly, 1, 2); px(L.skin, hx + 10, 8 + ly, 1, 2);
    if (L.style === 'chauve') { px(L.hair, hx, 9 + ly, 10, 3); px(dark(L.skin, 1.1), hx + 3, 5 + ly, 3, 2); }
    if (L.style === 'long') px(L.hair, hx - 1, 8 + ly, 12, 10);
    if (L.style === 'chignon') px(L.hair, hx + 3, 1 + ly, 4, 4);
    if (L.style === 'casquette') { px(L.cap, hx - 1, 2 + ly, 12, 5); px(dark(L.cap), hx + 3, 6 + ly, 4, 1); }
    if (L.glasses) { px('#1a1a1a', hx - 1, 8 + ly, 1, 1); px('#1a1a1a', hx + 10, 8 + ly, 1, 1); }
  }
}

function bubbleTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 320; c.height = 80;
  const x = c.getContext('2d')!;
  x.font = '600 30px Fredoka, sans-serif';
  const w = Math.min(310, x.measureText(text).width + 36);
  x.fillStyle = '#fff8e6'; x.strokeStyle = '#3a2414'; x.lineWidth = 4;
  x.beginPath(); x.roundRect((320 - w) / 2, 4, w, 56, 18); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(150, 58); x.lineTo(160, 74); x.lineTo(172, 58); x.fill();
  x.fillStyle = '#2a1608'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 160, 33);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface Visitor { group: THREE.Group; update: (t: number, dt: number) => void }

/**
 * Visiteur assis en (x, z) (sur l'assise d'un banc), qui regarde la cible (une œuvre).
 * La caméra regarde depuis +x/+z : une œuvre "plus loin" que le visiteur (x+z plus petit) est vue de dos.
 */
export function seatedVisitor(x: number, z: number, target: THREE.Vector3, seed: number, playerPos: () => THREE.Vector3, year?: number): Visitor {
  const rnd = makeRng(seed);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const L: Look = { skin: pick(SKINS), hair: pick(HAIRS), style: pick(STYLES), shirt: pick(SHIRTS), pants: pick(PANTS), glasses: rnd() < 0.35, cap: pick(SHIRTS) };
  const dx = target.x - x, dz = target.z - z;
  const back = dx + dz < 0;
  const toRight = dx * SCREEN_RIGHT.x + dz * SCREEN_RIGHT.z > 0;
  const c = document.createElement('canvas');
  c.width = 32; c.height = 40;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const bill = new THREE.Group();
  bill.rotation.y = Math.PI / 4;
  g.add(bill);
  const sh = softShadow(0.9, 0.7, 0.35, 0.02);
  sh.position.y = 0.6; // sur l'assise du banc
  g.add(sh);
  const H = 1.5;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: false, alphaTest: 0.5, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(H * 0.8, H * BILLBOARD_Y), mat);
  mesh.position.set(0, (H * BILLBOARD_Y) / 2, back ? 0.0 : 0.3);
  // le dessin regarde / pointe vers la droite : on le retourne si l'œuvre est à gauche de l'écran
  mesh.scale.x = toRight ? 1 : -1;
  bill.add(mesh);
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture('…'), transparent: true, depthWrite: false }));
  bubble.scale.set(1.6, 0.4, 1);
  bubble.position.y = 2.05;
  bubble.visible = false;
  g.add(bubble);
  const phase = rnd() * 10;
  let lastKey = '';
  let lean = 0, point = false, look = 0, talkT = 0, nextTalk = 4 + rnd() * 10;
  const thought = () => {
    const s = pick(THOUGHTS);
    return s === 'Déjà en ' ? (year ? `Déjà en ${year} ?!` : 'Déjà ?!') : s;
  };
  return {
    group: g,
    update: (t, dt) => {
      const tt = t + phase;
      const cyc = tt % 14;
      // petite "vie" : se pencher pour mieux voir, pointer l'œuvre, tourner la tête
      lean = cyc > 5 && cyc < 8 ? 1 : 0;
      point = cyc > 9.5 && cyc < 10.8;
      const pp = playerPos();
      const near = Math.hypot(pp.x - x, pp.z - z) < 2.2;
      look = near && !back ? ((pp.x - x) * SCREEN_RIGHT.x + (pp.z - z) * SCREEN_RIGHT.z > 0 ? 1 : -1) * (mesh.scale.x > 0 ? 1 : -1) : Math.sin(tt * 0.6) > -0.5 ? 1 : 0; // regarde surtout l'œuvre
      const blink = tt % 3.7 < 0.13;
      const breathe = Math.sin(tt * 2.2) > 0 ? 1 : 0;
      const key = `${lean}${point}${look}${blink}${breathe}`;
      if (key !== lastKey) { lastKey = key; draw(ctx, L, back, { look, blink, lean, point, breathe }); tex.needsUpdate = true; }
      // réflexion à voix haute de temps en temps (plus souvent quand le joueur passe à côté)
      nextTalk -= dt * (near ? 3 : 1);
      if (nextTalk <= 0 && talkT <= 0) {
        (bubble.material as THREE.SpriteMaterial).map?.dispose();
        (bubble.material as THREE.SpriteMaterial).map = bubbleTexture(thought());
        (bubble.material as THREE.SpriteMaterial).needsUpdate = true;
        talkT = 2.6; nextTalk = 9 + rnd() * 12;
      }
      talkT = Math.max(0, talkT - dt);
      bubble.visible = talkT > 0;
      bubble.position.y = 2.05 + Math.sin(tt * 3) * 0.03;
    },
  };
}
