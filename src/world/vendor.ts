import * as THREE from 'three';
import { BILLBOARD_Y } from '../render/engine';

/** Le vendeur de la boutique, dessiné en pixel art (32×48). Poses : repos, salut, présentation d'un objet. */
export type VendorPose = 'idle' | 'wave' | 'show';

export function drawVendor(ctx: CanvasRenderingContext2D, pose: VendorPose, blink = false): void {
  const P = (c: string, x: number, y: number, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  ctx.clearRect(0, 0, 32, 48);
  const skin = '#d8a070', shade = '#b8804e', hair = '#6a3a1a', shirt = '#3a6ac8', apron = '#2f8a4a', cap = '#c82a2a';
  // casquette
  P(cap, 10, 2, 12, 4); P('#8a1a1a', 18, 5, 7, 2); P('#fff', 14, 3, 3, 2);
  // tête
  P(hair, 10, 6, 2, 4); P(hair, 20, 6, 2, 4);
  P(skin, 11, 6, 10, 9); P(shade, 11, 13, 10, 2);
  if (!blink) { P('#111', 13, 9, 2, 2); P('#111', 17, 9, 2, 2); } else { P('#111', 13, 10, 2, 1); P('#111', 17, 10, 2, 1); }
  P('#e8907a', 12, 11, 1, 1); P('#e8907a', 19, 11, 1, 1); // joues
  P(hair, 13, 12, 6, 2); // grosse moustache
  P('#7a2a1a', 15, 14, 2, 1); // sourire
  // corps : chemise bleue + tablier vert
  P(skin, 14, 15, 4, 1);
  P(shirt, 9, 16, 14, 14);
  P(apron, 11, 18, 10, 14); P('#fff', 13, 22, 6, 3); P('#2a6a3a', 14, 23, 4, 1); // poche avec étiquette
  P('#d9b25a', 13, 19, 1, 1); P('#d9b25a', 18, 19, 1, 1);
  // bras
  if (pose === 'wave') {
    P(shirt, 23, 12, 3, 6); P(skin, 23, 8, 3, 4); P(skin, 22, 7, 1, 2); P(skin, 26, 7, 1, 2);
  } else if (pose === 'show') {
    P(shirt, 23, 18, 5, 3); P(skin, 27, 17, 3, 3); P('#e0c040', 27, 13, 4, 4); P('#fff4b0', 28, 14, 1, 1); // tend une pièce d'or
  } else {
    P(shirt, 23, 17, 3, 10); P(skin, 23, 27, 3, 2);
  }
  P(shirt, 6, 17, 3, 10); P(skin, 6, 27, 3, 2);
  // jambes
  P('#3a3a44', 11, 32, 10, 10); P('#222', 15, 34, 1, 8);
  P('#4a2a12', 10, 42, 5, 2); P('#4a2a12', 17, 42, 5, 2);
}

export function vendorCanvas(): { canvas: HTMLCanvasElement; set: (p: VendorPose, blink?: boolean) => void } {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 48;
  const ctx = canvas.getContext('2d')!;
  const set = (p: VendorPose, blink = false) => drawVendor(ctx, p, blink);
  set('idle');
  return { canvas, set };
}

const LINES = ['Bienvenue !', 'Approchez !', 'Tout doit partir !', 'Des armes ? Des bandages ?', 'Prix d’ami !'];

/** Vendeur 3D derrière le comptoir : respire, cligne des yeux, salue quand le joueur approche, bulle de dialogue. */
export function vendorNpc(x: number, z: number, playerPos: () => THREE.Vector3) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const v = vendorCanvas();
  const tex = new THREE.CanvasTexture(v.canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  const H = 2.0;
  const bill = new THREE.Group();
  bill.rotation.y = Math.PI / 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(H * (32 / 48), H * BILLBOARD_Y),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
  mesh.position.y = (H * BILLBOARD_Y) / 2;
  bill.add(mesh);
  group.add(bill);
  // bulle
  const bc = document.createElement('canvas');
  bc.width = 160; bc.height = 40;
  const bctx = bc.getContext('2d')!;
  const btex = new THREE.CanvasTexture(bc);
  btex.colorSpace = THREE.SRGBColorSpace;
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: btex, depthTest: false, transparent: true }));
  bubble.scale.set(2.2, 0.55, 1);
  bubble.position.y = H * BILLBOARD_Y + 0.45;
  bubble.visible = false;
  group.add(bubble);
  const drawBubble = (text: string) => {
    bctx.clearRect(0, 0, 160, 40);
    bctx.fillStyle = '#f4ecd8'; bctx.beginPath(); bctx.roundRect(2, 2, 156, 30, 8); bctx.fill();
    bctx.beginPath(); bctx.moveTo(74, 32); bctx.lineTo(86, 32); bctx.lineTo(80, 39); bctx.fill();
    bctx.fillStyle = '#2a1a10'; bctx.font = '600 15px Fredoka, sans-serif'; bctx.textAlign = 'center'; bctx.textBaseline = 'middle';
    bctx.fillText(text, 80, 17);
    btex.needsUpdate = true;
  };
  let key = '';
  let line = 0;
  let wasNear = false;
  return {
    group,
    box: { minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4 },
    /** pose « présentation » pendant l'achat */
    show: () => { v.set('show'); tex.needsUpdate = true; key = 'show'; },
    update(t: number) {
      const p = playerPos();
      const near = Math.hypot(p.x - x, p.z - z) < 3.2;
      if (near && !wasNear) { line = (line + 1) % LINES.length; drawBubble(LINES[line]); }
      wasNear = near;
      bubble.visible = near;
      const blink = Math.floor(t * 4) % 14 === 0;
      const pose: VendorPose = near ? (Math.floor(t * 2.5) % 6 < 2 ? 'wave' : 'idle') : (Math.floor(t * 0.5) % 5 === 0 ? 'show' : 'idle');
      const k = pose + (blink ? 'b' : '');
      if (k !== key) { key = k; v.set(pose, blink); tex.needsUpdate = true; }
      mesh.position.y = (H * BILLBOARD_Y) / 2 + Math.sin(t * 2) * 0.025; // respiration
      bubble.position.y = H * BILLBOARD_Y + 0.45 + Math.sin(t * 3) * 0.04;
    },
  };
}
