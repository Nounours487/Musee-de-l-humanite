import * as THREE from 'three';
import { HALF, type Box2 } from './roomBuilder';

/** Décor de la boutique de Marcel : enseigne, râtelier d'armes, étagères de consommables, mannequin d'armure, présentoir tournant. */

function canvasTex(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const emojiCache = new Map<string, THREE.Texture>();
function emojiTex(e: string): THREE.Texture {
  const hit = emojiCache.get(e);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const x = c.getContext('2d')!;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '72px sans-serif';
  x.shadowColor = '#0008'; x.shadowOffsetY = 4; x.shadowBlur = 4;
  x.fillText(e, 48, 52);
  const t = canvasTex(c);
  emojiCache.set(e, t);
  return t;
}

function emojiSprite(e: string, size: number) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(e), transparent: true, depthWrite: false }));
  s.scale.setScalar(size);
  return s;
}

function priceTag(text: string) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 48;
  const x = c.getContext('2d')!;
  x.fillStyle = '#ffd23a';
  x.beginPath(); x.moveTo(16, 4); x.lineTo(124, 4); x.lineTo(124, 44); x.lineTo(16, 44); x.lineTo(2, 24); x.closePath(); x.fill();
  x.fillStyle = '#3a2000'; x.font = 'bold 26px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 70, 25);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(c), transparent: true, depthWrite: false }));
  s.scale.set(0.5, 0.19, 1);
  return s;
}

export function shopDecor(g: THREE.Group): { colliders: Box2[]; update: (t: number) => void } {
  const colliders: Box2[] = [];
  const lam = (c: string) => new THREE.MeshLambertMaterial({ color: c });
  const wood = lam('#6a3a1c');
  const woodDark = lam('#40210e');
  const brass = new THREE.MeshLambertMaterial({ color: '#d9a640', emissive: '#3a2408' });

  // --- enseigne "CHEZ MARCEL" (bois + lettres dorées + ampoules)
  const sc = document.createElement('canvas');
  sc.width = 640; sc.height = 150;
  const sx = sc.getContext('2d')!;
  const signTex = canvasTex(sc);
  const drawSign = (phase: number) => {
    sx.clearRect(0, 0, 640, 150);
    const grd = sx.createLinearGradient(0, 0, 0, 150);
    grd.addColorStop(0, '#7a4524'); grd.addColorStop(1, '#4c2914');
    sx.fillStyle = grd; sx.strokeStyle = '#e8c04a'; sx.lineWidth = 8;
    sx.beginPath(); sx.roundRect(6, 6, 628, 138, 20); sx.fill(); sx.stroke();
    for (let i = 0; i < 18; i++) {
      const lit = (i + phase) % 2 === 0;
      sx.fillStyle = lit ? '#fff3a0' : '#7a5a20'; sx.shadowColor = '#ffd23a'; sx.shadowBlur = lit ? 12 : 0;
      sx.beginPath(); sx.arc(30 + i * 34, 22, 6, 0, Math.PI * 2); sx.fill();
      sx.beginPath(); sx.arc(30 + i * 34, 128, 6, 0, Math.PI * 2); sx.fill();
    }
    sx.shadowBlur = 0;
    sx.font = '600 66px Fredoka, sans-serif'; sx.textAlign = 'center'; sx.textBaseline = 'middle';
    sx.fillStyle = '#2a1408'; sx.fillText('CHEZ MARCEL', 322, 80);
    sx.fillStyle = '#ffd86a'; sx.fillText('CHEZ MARCEL', 320, 76);
    signTex.needsUpdate = true;
  };
  drawSign(0);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.8), new THREE.MeshBasicMaterial({ map: signTex, transparent: true }));
  sign.position.set(-1.4, 3.55, -HALF + 0.09);
  g.add(sign);

  // --- râtelier d'armes derrière le comptoir
  const rack = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.3, 0.08), woodDark);
  rack.position.set(-1.4, 2.35, -HALF + 0.08);
  g.add(rack);
  const weapons = ['🔫', '💨', '💥', '⚡', '📚'];
  weapons.forEach((e, i) => {
    const x = -2.85 + i * 0.72;
    for (const dy of [0.42, -0.42]) {
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 6), brass);
      peg.rotation.x = Math.PI / 2;
      peg.position.set(x, 2.35 + dy, -HALF + 0.17);
      g.add(peg);
    }
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: emojiTex(e), transparent: true, depthWrite: false }));
    w.position.set(x, 2.35, -HALF + 0.14);
    g.add(w);
  });

  // --- étagères de consommables sur le mur de gauche
  const shelfItems = [['🩹', '🩹', '🧰'], ['❤️', '💡', '⏩'], ['✨', '🍀', '🧪']];
  const shelfZ = -2.6;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.6, 2.6), woodDark);
  frame.position.set(-HALF + 0.3, 1.3, shelfZ);
  g.add(frame);
  colliders.push({ minX: -HALF, maxX: -HALF + 0.65, minZ: shelfZ - 1.35, maxZ: shelfZ + 1.35 });
  shelfItems.forEach((row, r) => {
    const y = 0.45 + r * 0.8;
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 2.5), wood);
    board.position.set(-HALF + 0.55, y, shelfZ);
    g.add(board);
    row.forEach((e, i) => {
      const s = emojiSprite(e, 0.55);
      s.position.set(-HALF + 0.6, y + 0.3, shelfZ - 0.8 + i * 0.8);
      g.add(s);
    });
  });
  const shelfTag = priceTag('15 PTC');
  shelfTag.position.set(-HALF + 0.9, 0.62, shelfZ - 0.8);
  g.add(shelfTag);

  // --- mannequin d'armure (exosquelette) sous une cloche de verre
  const mx = 4.4, mz = -3.9;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.3, 20), woodDark);
  base.position.set(mx, 0.15, mz);
  g.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), brass);
  pole.position.set(mx, 0.75, mz);
  g.add(pole);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.75, 0.38), new THREE.MeshLambertMaterial({ color: '#8a5cd8', emissive: '#22104a' }));
  torso.position.set(mx, 1.55, mz);
  g.add(torso);
  for (const s of [-1, 1]) {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshLambertMaterial({ color: '#c9b8ff' }));
    pad.position.set(mx + s * 0.38, 1.85, mz);
    g.add(pad);
  }
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), new THREE.MeshBasicMaterial({ color: '#7ad7ff' }));
  core.position.set(mx, 1.6, mz + 0.195);
  g.add(core);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), lam('#d8c8a8'));
  head.position.set(mx, 2.12, mz);
  g.add(head);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.2, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: '#bfe8ff', transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }));
  glass.position.set(mx, 1.4, mz);
  g.add(glass);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.08, 20), brass);
  lid.position.set(mx, 2.52, mz);
  g.add(lid);
  const armorTag = priceTag('120 PTC');
  armorTag.position.set(mx + 0.55, 0.55, mz + 0.55);
  g.add(armorTag);
  colliders.push({ minX: mx - 0.7, maxX: mx + 0.7, minZ: mz - 0.7, maxZ: mz + 0.7 });

  // --- présentoir tournant (article vedette)
  const px = 4.6, pz = -1.0;
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.9, 16), lam('#e8dcc0'));
  ped.position.set(px, 0.45, pz);
  g.add(ped);
  const pedTop = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.06, 16), brass);
  pedTop.position.set(px, 0.92, pz);
  g.add(pedTop);
  const star = emojiSprite('⚡', 0.75);
  star.position.set(px, 1.45, pz);
  g.add(star);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.5, 24), new THREE.MeshBasicMaterial({ color: '#ff4bd8', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
  halo.rotation.x = -Math.PI / 2;
  halo.position.set(px, 0.97, pz);
  g.add(halo);
  const newTag = priceTag('NOUVEAU');
  newTag.position.set(px, 2.05, pz);
  newTag.scale.set(0.7, 0.26, 1);
  g.add(newTag);
  colliders.push({ minX: px - 0.55, maxX: px + 0.55, minZ: pz - 0.55, maxZ: pz + 0.55 });

  // --- éclairages : spots chauds sur les présentoirs
  const spots: [number, number, number, string][] = [[-1.4, 3.2, -4.6, '#ffe2a0'], [mx, 3.2, mz + 0.4, '#d8c0ff'], [px, 3.0, pz, '#ffc0f0'], [-4.6, 3.0, shelfZ, '#ffe2a0']];
  const lights = spots.map(([x, y, z, c]) => {
    const l = new THREE.PointLight(c, 4, 4.5);
    l.position.set(x, y, z);
    g.add(l);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.12, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, 0.021, z);
    g.add(pool);
    return l;
  });

  let last = -1;
  return {
    colliders,
    update: (t) => {
      const ph = Math.floor(t * 3);
      if (ph !== last) { last = ph; drawSign(ph); }
      star.position.y = 1.45 + Math.sin(t * 2) * 0.08;
      (star.material as THREE.SpriteMaterial).rotation = Math.sin(t * 1.5) * 0.25;
      halo.scale.setScalar(1 + 0.15 * Math.sin(t * 3));
      core.scale.setScalar(1 + 0.25 * Math.sin(t * 5));
      lights.forEach((l, i) => (l.intensity = 3.6 + 0.4 * Math.sin(t * 1.7 + i)));
    },
  };
}
