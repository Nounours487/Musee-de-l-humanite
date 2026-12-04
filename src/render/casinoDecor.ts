import * as THREE from 'three';
import { BILLBOARD_Y } from './engine';
import { HALF, type Box2 } from './roomBuilder';

/** Décor "néon" du casino : ambiance tamisée, enseigne lumineuse, machines à sous animées, lumières colorées. */

const NEON = ['#ff3fd2', '#3ad8ff', '#ffe23a', '#7dff5a', '#ff7a2a'];

function canvasTex(c: HTMLCanvasElement, nearest = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (nearest) t.magFilter = THREE.NearestFilter;
  return t;
}

/** Texte néon (lettres lumineuses avec halo). */
function neonText(text: string, color: string, w = 512, h = 128, font = '600 72px Fredoka, sans-serif') {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d')!;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = font;
  x.shadowColor = color; x.shadowBlur = 24;
  x.strokeStyle = color; x.lineWidth = 6; x.strokeText(text, w / 2, h / 2);
  x.shadowBlur = 8; x.fillStyle = '#ffffff'; x.fillText(text, w / 2, h / 2);
  return c;
}

/** Dessine des symboles de machine à sous en colonne (texture qui défile). */
let reelCanvas: HTMLCanvasElement | null = null;
function reelStrip(): HTMLCanvasElement {
  if (reelCanvas) return reelCanvas;
  const c = document.createElement('canvas');
  c.width = 48; c.height = 48 * 6;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fffbe6'; x.fillRect(0, 0, c.width, c.height);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '30px sans-serif';
  ['🍒', '7️⃣', '🔔', '💎', '🍋', '⭐'].forEach((s, i) => {
    x.fillText(s, 24, 24 + i * 48);
    x.fillStyle = '#d9cfa8'; x.fillRect(0, i * 48, 48, 2); x.fillStyle = '#fffbe6';
  });
  reelCanvas = c;
  return c;
}

export interface Animated { update: (t: number) => void }

/** Machine à sous détaillée : arche lumineuse, ampoules qui clignotent, rouleaux qui tournent, lumière colorée. */
export function neonMachine(x: number, z: number, color: string, label: string): { mesh: THREE.Group; box: Box2 } & Animated {
  const g = new THREE.Group();
  const lam = (c: string) => new THREE.MeshLambertMaterial({ color: c });
  const chrome = new THREE.MeshLambertMaterial({ color: '#d8dde6', emissive: '#30343c' });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.55, 0.8), lam(color));
  body.position.y = 0.78;
  g.add(body);
  // socle chromé
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.18, 0.88), chrome);
  base.position.y = 0.09;
  g.add(base);
  // façade sombre + tablette
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.9, 0.04), lam('#1a1024'));
  panel.position.set(0, 1.08, 0.41);
  g.add(panel);
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.06, 0.3), chrome);
  shelf.position.set(0, 0.62, 0.5);
  g.add(shelf);
  // boutons
  ['#ff3b3b', '#ffe23a', '#3ad8ff'].forEach((c, i) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12), new THREE.MeshBasicMaterial({ color: c }));
    b.position.set(-0.25 + i * 0.25, 0.67, 0.55);
    g.add(b);
  });
  // rouleaux qui tournent
  const reels: THREE.Texture[] = [];
  for (let i = 0; i < 3; i++) {
    const t = canvasTex(reelStrip());
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 0.5);
    reels.push(t);
    const r = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.42), new THREE.MeshBasicMaterial({ map: t }));
    r.position.set(-0.25 + i * 0.25, 1.12, 0.435);
    g.add(r);
  }
  // cadre doré
  const gold = new THREE.MeshBasicMaterial({ color: '#e8c04a' });
  for (const [w, h, px, py] of [[0.82, 0.04, 0, 1.36], [0.82, 0.04, 0, 0.88], [0.04, 0.5, -0.4, 1.12], [0.04, 0.5, 0.4, 1.12]] as const) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), gold);
    f.position.set(px, py, 0.44);
    g.add(f);
  }
  // arche lumineuse au sommet
  const archMat = new THREE.MeshBasicMaterial({ color });
  const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.8, 24, 1, false, -Math.PI / 2, Math.PI), archMat);
  arch.rotation.z = Math.PI / 2;
  arch.rotation.y = Math.PI / 2;
  arch.position.y = 1.55;
  g.add(arch);
  // enseigne néon (billboard)
  const signTex = canvasTex(neonText(label, color, 512, 112, '600 54px Fredoka, sans-serif'));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.33), new THREE.MeshBasicMaterial({ map: signTex, transparent: true, depthWrite: false }));
  sign.position.set(0, 2.3, 0.1);
  sign.scale.y = BILLBOARD_Y;
  g.add(sign);
  // ampoules autour de l'arche
  const on = new THREE.MeshBasicMaterial({ color: '#fff4b0' });
  const off = new THREE.MeshBasicMaterial({ color: '#6a5020' });
  const bulbs: THREE.Mesh[] = [];
  const bulbGeo = new THREE.SphereGeometry(0.045, 8, 6);
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    const b = new THREE.Mesh(bulbGeo, on);
    b.position.set(Math.cos(a) * 0.52, 1.55 + Math.sin(a) * 0.52, 0.42);
    bulbs.push(b);
    g.add(b);
  }
  for (let i = 0; i < 6; i++) {
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(bulbGeo, on);
      b.position.set(s * 0.52, 0.3 + i * 0.22, 0.42);
      bulbs.push(b);
      g.add(b);
    }
  }
  // levier
  const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 8), chrome);
  lever.position.set(0.56, 1.25, 0);
  g.add(lever);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff2a2a' }));
  knob.position.set(0.56, 1.57, 0);
  g.add(knob);
  // lumière colorée au sol
  const light = new THREE.PointLight(color, 3, 3.5);
  light.position.set(0, 1.4, 0.9);
  g.add(light);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(0, 0.025, 0.6);
  g.add(glow);
  g.rotation.y = Math.PI / 4;
  g.position.set(x, 0, z);
  const seed = Math.random() * 10;
  return {
    mesh: g,
    box: { minX: x - 0.6, maxX: x + 0.6, minZ: z - 0.6, maxZ: z + 0.6 },
    update: (t) => {
      const tt = t + seed;
      // ampoules : chenillard
      const step = Math.floor(tt * 6);
      bulbs.forEach((b, i) => (b.material = (i + step) % 3 === 0 ? off : on));
      // rouleaux : tournent par à-coups
      reels.forEach((r, i) => {
        const cyc = (tt * 0.5 + i * 0.13) % 3;
        r.offset.y = cyc < 1.6 ? -tt * (2.2 + i * 0.5) : Math.round(r.offset.y * 6) / 6;
      });
      const pulse = 0.5 + 0.5 * Math.sin(tt * 3);
      light.intensity = 2 + pulse * 2;
      (glow.material as THREE.MeshBasicMaterial).opacity = 0.15 + pulse * 0.2;
      archMat.color.set(color).offsetHSL(0, 0, (pulse - 0.5) * 0.2);
      knob.position.y = 1.57 - Math.max(0, Math.sin(tt * 0.7) - 0.9) * 2;
    },
  };
}

/** Ambiance générale : lumière tamisée violette, néons muraux, enseigne CASINO clignotante, spots qui balaient. */
export function casinoAmbience(g: THREE.Group): Animated {
  // tamiser les lumières "chaudes" du musée
  g.traverse((o) => {
    if (o instanceof THREE.AmbientLight) { o.intensity = 0.75; o.color.set('#b9a2ff'); }
    if (o instanceof THREE.DirectionalLight) { o.intensity = 0.55; o.color.set('#ffd2f0'); }
    if (o instanceof THREE.HemisphereLight) { o.intensity = 0.25; o.color.set('#c8a8ff'); }
  });
  const strips: THREE.MeshBasicMaterial[] = [];
  const W = HALF * 2;
  // néons en haut et en bas des murs
  for (const [y, k] of [[3.95, 0], [0.06, 1]] as const) {
    const mA = new THREE.MeshBasicMaterial({ color: NEON[k] });
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, W), mA);
    left.position.set(-HALF + 0.05, y, 0);
    g.add(left);
    const mB = new THREE.MeshBasicMaterial({ color: NEON[k + 1] });
    const back = new THREE.Mesh(new THREE.BoxGeometry(W, 0.07, 0.06), mB);
    back.position.set(0, y, -HALF + 0.05);
    g.add(back);
    strips.push(mA, mB);
  }
  // enseigne CASINO avec ampoules
  const sc = document.createElement('canvas');
  sc.width = 640; sc.height = 180;
  const sx = sc.getContext('2d')!;
  const signTex = canvasTex(sc);
  const drawSign = (phase: number) => {
    sx.clearRect(0, 0, 640, 180);
    sx.fillStyle = '#1a0a26'; sx.strokeStyle = '#e8c04a'; sx.lineWidth = 8;
    sx.beginPath(); sx.roundRect(8, 8, 624, 164, 26); sx.fill(); sx.stroke();
    const bulbsN = 34;
    for (let i = 0; i < bulbsN; i++) {
      const t = i / bulbsN;
      const per = 2 * (608 + 148);
      let d = t * per, bx = 0, by = 0;
      if (d < 608) { bx = 16 + d; by = 16; } else if ((d -= 608) < 148) { bx = 624; by = 16 + d; } else if ((d -= 148) < 608) { bx = 624 - d; by = 164; } else { d -= 608; bx = 16; by = 164 - d; }
      const lit = (i + phase) % 3 !== 0;
      sx.fillStyle = lit ? '#fff3a0' : '#5a4010';
      sx.shadowColor = '#ffd23a'; sx.shadowBlur = lit ? 14 : 0;
      sx.beginPath(); sx.arc(bx, by, 6, 0, Math.PI * 2); sx.fill();
    }
    sx.shadowBlur = 0;
    const col = NEON[Math.floor(phase / 4) % NEON.length];
    sx.drawImage(neonText('CASINO', col, 640, 180, '600 108px Fredoka, sans-serif'), 0, -4);
    signTex.needsUpdate = true;
  };
  drawSign(0);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.96), new THREE.MeshBasicMaterial({ map: signTex, transparent: true }));
  sign.position.set(-2.4, 3.05, -HALF + 0.08);
  g.add(sign);
  // petite enseigne "JACKPOT" sur le mur gauche
  const jp = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: canvasTex(neonText('★ JACKPOT ★', '#ff3fd2')), transparent: true }));
  jp.position.set(-HALF + 0.08, 3.1, -1.5);
  jp.rotation.y = Math.PI / 2;
  g.add(jp);
  // spots colorés qui balaient la salle
  const spots: { l: THREE.PointLight; disc: THREE.Mesh; r: number; s: number; o: number }[] = [];
  NEON.slice(0, 3).forEach((c, i) => {
    const l = new THREE.PointLight(c, 4, 5.5);
    l.position.y = 2.6;
    g.add(l);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.1, 28), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.02;
    g.add(disc);
    spots.push({ l, disc, r: 2.4 + i * 0.9, s: 0.35 + i * 0.12, o: i * 2.1 });
  });
  // tapis à motifs
  const cc = document.createElement('canvas');
  cc.width = cc.height = 64;
  const cx = cc.getContext('2d')!;
  cx.fillStyle = '#2a0f3a'; cx.fillRect(0, 0, 64, 64);
  cx.strokeStyle = '#6a2a8a'; cx.lineWidth = 3;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    cx.beginPath(); cx.moveTo(i * 32 + 16, j * 32 + 3); cx.lineTo(i * 32 + 29, j * 32 + 16); cx.lineTo(i * 32 + 16, j * 32 + 29); cx.lineTo(i * 32 + 3, j * 32 + 16); cx.closePath(); cx.stroke();
  }
  cx.fillStyle = '#e8c04a';
  for (const [a, b] of [[16, 16], [48, 48], [16, 48], [48, 16]]) { cx.beginPath(); cx.arc(a, b, 2.5, 0, Math.PI * 2); cx.fill(); }
  const ct = canvasTex(cc, true);
  ct.wrapS = ct.wrapT = THREE.RepeatWrapping;
  ct.repeat.set(9, 9);
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.3, W - 0.3), new THREE.MeshLambertMaterial({ map: ct }));
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.y = 0.012;
  g.add(carpet);
  let lastPhase = -1;
  return {
    update: (t) => {
      const ph = Math.floor(t * 5);
      if (ph !== lastPhase) { lastPhase = ph; drawSign(ph); }
      strips.forEach((m, i) => m.color.set(NEON[(Math.floor(t * 0.8) + i) % NEON.length]).offsetHSL(0, 0, 0.1 * Math.sin(t * 4 + i)));
      spots.forEach((s) => {
        const a = t * s.s + s.o;
        const px = Math.cos(a) * s.r, pz = Math.sin(a * 1.3) * s.r * 0.8;
        s.l.position.x = px; s.l.position.z = pz;
        s.disc.position.x = px; s.disc.position.z = pz;
      });
      (jp.material as THREE.MeshBasicMaterial).opacity = Math.floor(t * 2.5) % 5 === 0 ? 0.35 : 1;
    },
  };
}

/** Améliorations de la table de roulette : rail en laiton, piles de jetons, spot sur le croupier. */
export function rouletteDressing(table: THREE.Group): Animated {
  const brass = new THREE.MeshLambertMaterial({ color: '#d9a640', emissive: '#4a3010' });
  for (const [w, d, x, z] of [[2.9, 0.08, 0, 0.71], [2.9, 0.08, 0, -0.71], [0.08, 1.5, 1.41, 0], [0.08, 1.5, -1.41, 0]] as const) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), brass);
    r.position.set(x, 0.88, z);
    table.add(r);
  }
  // piles de jetons
  const chipCols = ['#e03a3a', '#3a7ae0', '#f2f2f2', '#2ab04a', '#151515', '#e8c04a'];
  const chipGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.035, 14);
  const stacks: [number, number, number][] = [[0.95, -0.35, 6], [1.12, -0.35, 4], [1.04, -0.18, 8], [-0.2, 0.45, 3], [0.6, 0.48, 5]];
  stacks.forEach(([x, z, n], k) => {
    for (let i = 0; i < n; i++) {
      const c = new THREE.Mesh(chipGeo, new THREE.MeshLambertMaterial({ color: chipCols[(k + i) % chipCols.length] }));
      c.position.set(x + (Math.random() - 0.5) * 0.01, 0.885 + i * 0.036, z);
      table.add(c);
    }
  });
  // bille sur la roue
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  table.add(ball);
  // spot (cône de lumière visible) sur le croupier
  const spot = new THREE.SpotLight('#fff0c0', 14, 7, 0.45, 0.5);
  spot.position.set(0, 4.0, -1.1);
  spot.target.position.set(0, 0, -1.0);
  table.add(spot, spot.target);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.6, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  cone.position.set(0, 2.0, -1.12);
  table.add(cone);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.95, 24), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.14, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.03, -1.12);
  table.add(pool);
  return {
    update: (t) => {
      const a = -t * 3.2;
      ball.position.set(-0.75 + Math.cos(a) * 0.33, 1.04, Math.sin(a) * 0.33);
      (cone.material as THREE.MeshBasicMaterial).opacity = 0.07 + 0.02 * Math.sin(t * 2);
    },
  };
}
