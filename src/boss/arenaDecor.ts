import * as THREE from 'three';
import type { ArenaTheme } from '../data/types';
import { HALF, WALL_H } from '../render/roomBuilder';
import { toTexture } from '../render/textures';

/** Couleurs des murs (gauche, droite) de chaque arène. */
export const ARENA_WALLS: Record<ArenaTheme, [string, string]> = {
  surveillance: ['#1c2a33', '#16222a'],
  estrade: ['#5a1420', '#6e1a28'],
  cyber: ['#0c1a14', '#101024'],
  armurerie: ['#3a3f48', '#2c3038'],
};

const mat = (c: string, emissive = false) =>
  emissive ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c });
function boxAt(g: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material | THREE.Material[]) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  g.add(b);
  return b;
}

/** Écran / terminal : canvas animé (lignes de texte qui défilent). */
export function screenTexture(fg: string, bg: string, kind: 'code' | 'cam' | 'news'): { tex: THREE.Texture; tick: (t: number) => void } {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 40;
  const ctx = c.getContext('2d')!;
  const tex = toTexture(c);
  let last = -1;
  const tick = (t: number) => {
    const f = Math.floor(t * 6);
    if (f === last) return;
    last = f;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 64, 40);
    ctx.fillStyle = fg;
    if (kind === 'code') {
      for (let i = 0; i < 7; i++) { const w = 8 + ((i * 37 + f * 13) % 48); ctx.fillRect(3, 3 + i * 5, w, 2); }
    } else if (kind === 'cam') {
      ctx.fillRect(10 + (f % 20), 14, 10, 16); ctx.fillRect(13 + (f % 20), 9, 4, 4);
      ctx.fillStyle = '#ff3a3a'; if (f % 2) ctx.fillRect(56, 3, 4, 4);
    } else {
      ctx.fillRect(0, 28, 64, 8); ctx.fillStyle = bg; ctx.fillRect((64 - (f * 3) % 96), 30, 30, 4);
      ctx.fillStyle = fg; ctx.fillRect(22, 6, 20, 18);
    }
    tex.needsUpdate = true;
  };
  tick(0);
  return { tex, tick };
}

/** Ajoute le décor thématique de l'arène ; renvoie une fonction d'animation. */
export function buildArenaDecor(g: THREE.Group, theme: ArenaTheme): (t: number) => void {
  const ticks: ((t: number) => void)[] = [];
  const W = HALF - 0.35; // contre les murs
  const screen = (x: number, y: number, z: number, onLeftWall: boolean, fg: string, bg: string, kind: 'code' | 'cam' | 'news', w = 1.3, h = 0.85) => {
    const s = screenTexture(fg, bg, kind);
    ticks.push(s.tick);
    const frame = boxAt(g, onLeftWall ? 0.12 : w + 0.12, h + 0.12, onLeftWall ? w + 0.12 : 0.12, x, y, z, mat('#111'));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: s.tex }));
    m.position.set(x + (onLeftWall ? 0.07 : 0), y, z + (onLeftWall ? 0 : 0.07));
    if (onLeftWall) m.rotation.y = Math.PI / 2;
    g.add(m);
    return frame;
  };

  if (theme === 'surveillance') {
    // Sol "salle d'archives / serveurs" : dalles techniques gris-bleu, grilles d'aération,
    // goulottes de câbles lumineuses, et une bordure de parquet du musée qui fait la transition avec les plinthes.
    g.add(surveillanceFloor());
    ticks.push(surveillanceFloorTick);
    // baies de serveurs le long du mur du fond, avec LED clignotantes
    for (let i = 0; i < 4; i++) {
      const x = -4.6 + i * 1.3;
      boxAt(g, 1.0, 2.6, 0.8, x, 1.3, -W - 0.05, mat('#1a1f24'));
      for (let k = 0; k < 6; k++) {
        const led = boxAt(g, 0.12, 0.06, 0.02, x - 0.3 + (k % 3) * 0.3, 0.5 + Math.floor(k / 3) * 0.9 + i * 0.1, -W + 0.36, mat('#3dff9a', true));
        ticks.push((t) => { led.visible = Math.sin(t * (3 + k) + i * 2) > -0.3; });
      }
    }
    for (let i = 0; i < 3; i++) screen(-W - 0.05, 2.9, -3.5 + i * 2.4, true, '#9fe8ff', '#06202a', i === 1 ? 'cam' : 'code');
    screen(2.6, 2.9, -W - 0.05, false, '#9fe8ff', '#06202a', 'cam', 1.8, 1.1);
    // piles de dossiers classés
    for (let i = 0; i < 3; i++) boxAt(g, 0.5, 0.25 + i * 0.12, 0.35, 4.6, 0.12 + i * 0.06, -4.9 + i * 0.05, mat(i % 2 ? '#d8c890' : '#c8a860'));
  } else if (theme === 'estrade') {
    // estrade dorée + pupitre, tapis rouge, piliers dorés, écrans des médias
    boxAt(g, 4.2, 0.35, 1.6, 0, 0.17, -W + 0.5, mat('#c99a2e'));
    boxAt(g, 0.8, 1.1, 0.5, 0, 0.9, -W + 0.6, mat('#e6c25a'));
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 9.5), mat('#a01822'));
    carpet.rotation.x = -Math.PI / 2; carpet.position.set(0, 0.015, 0);
    g.add(carpet);
    for (const [x, z] of [[-W, -W], [-W, 1.5], [3.4, -W], [-W, -2.2]] as [number, number][]) {
      boxAt(g, 0.55, WALL_H, 0.55, x, WALL_H / 2, z, mat('#d4a73a'));
      boxAt(g, 0.75, 0.25, 0.75, x, WALL_H - 0.12, z, mat('#f0cf6a'));
    }
    screen(-W - 0.05, 2.7, 0, true, '#ffffff', '#1a2a6a', 'news', 1.6, 1.0);
    screen(4.6, 2.7, -W - 0.05, false, '#ffffff', '#6a1a1a', 'news', 1.4, 0.9);
    // caméras / flashs des médias
    for (let i = 0; i < 3; i++) {
      const x = -4 + i * 0.9;
      boxAt(g, 0.08, 1.3, 0.08, x, 0.65, 4.8, mat('#222'));
      const flash = boxAt(g, 0.35, 0.25, 0.25, x, 1.4, 4.8, mat('#ffffff', true));
      ticks.push((t) => { (flash.material as THREE.MeshBasicMaterial).color.set(Math.sin(t * 5 + i * 2.1) > 0.92 ? '#ffffff' : '#333333'); });
    }
  } else if (theme === 'cyber') {
    // terminaux verts, câbles, néons
    for (let i = 0; i < 4; i++) {
      const z = -4.6 + i * 2.2;
      boxAt(g, 0.7, 0.9, 1.1, -W + 0.1, 0.45, z, mat('#14181a'));
      screen(-W - 0.05, 1.5, z, true, '#5aff3a', '#021204', 'code', 1.0, 0.7);
    }
    for (let i = 0; i < 3; i++) screen(-3 + i * 2.4, 2.6, -W - 0.05, false, '#5aff3a', '#021204', 'code', 1.6, 1.0);
    const neon = (x: number, z: number, w: number, d: number, c: string) => {
      const n = boxAt(g, w, 0.07, d, x, WALL_H - 0.4, z, mat(c, true));
      ticks.push((t) => { n.visible = Math.sin(t * 13 + x) > -0.95; });
    };
    neon(-W + 0.05, 0, 0.05, 10, '#ff2bd6');
    neon(0, -W + 0.05, 10, 0.05, '#2bdcff');
    for (let i = 0; i < 6; i++) {
      const cable = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 4 + i), mat(i % 2 ? '#2bdcff' : '#5aff3a', true));
      cable.rotation.x = -Math.PI / 2; cable.rotation.z = 0.3 * i; cable.position.set(-3 + i * 0.4, 0.012, -2 + i * 0.3);
      g.add(cable);
    }
  } else {
    // armurerie : armures sur socle, râteliers d'armes
    for (let i = 0; i < 3; i++) {
      const x = -4.2 + i * 2.2;
      boxAt(g, 0.9, 0.3, 0.7, x, 0.15, -W + 0.1, mat('#555b66'));
      boxAt(g, 0.6, 0.9, 0.4, x, 0.9 + 0.3, -W + 0.1, mat('#a8b0bc'));
      boxAt(g, 0.36, 0.4, 0.36, x, 1.85 + 0.2, -W + 0.1, mat('#c8d0dc'));
      const eye = boxAt(g, 0.22, 0.05, 0.02, x, 2.1, -W + 0.29, mat('#ff3a3a', true));
      ticks.push((t) => { eye.visible = Math.sin(t * 2 + i) > -0.6; });
    }
    for (let i = 0; i < 2; i++) {
      const z = -3 + i * 3.6;
      boxAt(g, 0.3, 0.12, 2.4, -W + 0.05, 2.4, z, mat('#5a3a1a'));
      boxAt(g, 0.3, 0.12, 2.4, -W + 0.05, 0.6, z, mat('#5a3a1a'));
      for (let k = 0; k < 4; k++) boxAt(g, 0.08, 2.2, 0.12, -W + 0.15, 1.5, z - 0.9 + k * 0.6, mat('#d0d8e0'));
    }
    const red = new THREE.PointLight('#ff3a3a', 3, 8);
    red.position.set(-3, 3, -3);
    g.add(red);
    ticks.push((t) => { red.intensity = 2 + Math.sin(t * 3) * 1.5; });
  }
  return (t) => ticks.forEach((f) => f(t));
}

/* ---------- Sol de l'arène de Snowden ---------- */
let floorTick: (t: number) => void = () => {};
const surveillanceFloorTick = (t: number) => floorTick(t);

function surveillanceFloor(): THREE.Group {
  const grp = new THREE.Group();
  const S = HALF * 2;
  const PX = 32; // pixels par mètre
  const c = document.createElement('canvas');
  c.width = c.height = S * PX;
  const x = c.getContext('2d')!;
  const p = (col: string, a: number, b: number, w: number, h: number) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  // bordure de parquet (0,5 m) : même bois que le musée, lames dans le sens du mur
  const B = PX / 2;
  p('#9a5a2c', 0, 0, c.width, c.height);
  for (let i = 0; i < c.width; i += 4) p(i % 8 ? '#a8673a' : '#8a4f26', 0, i, c.width, 1);
  for (let k = 0; k < 60; k++) p('#7a4420', Math.random() * c.width, Math.random() * c.height, 10 + Math.random() * 20, 1);
  // liseré laiton entre parquet et dalles
  p('#c9a24a', B - 2, B - 2, c.width - 2 * B + 4, c.height - 2 * B + 4);
  // dalles techniques 1 m × 1 m (61 cm dans la vraie vie, mais lisibles ici)
  const T = PX;
  for (let ty = 0; ty < S; ty++) for (let tx = 0; tx < S; tx++) {
    const a = B + tx * (c.width - 2 * B) / S, b = B + ty * (c.height - 2 * B) / S;
    const w = (c.width - 2 * B) / S;
    const vent = (tx * 7 + ty * 3) % 5 === 0;
    p('#2b3742', a, b, w, w);
    p('#3a4854', a, b, w, 2); p('#3a4854', a, b, 2, w); // biseau éclairé
    p('#1b232b', a, b + w - 2, w, 2); p('#1b232b', a + w - 2, b, 2, w); // biseau ombré
    if (vent) {
      p('#222c35', a + 5, b + 5, w - 10, w - 10);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) p('#10161b', a + 8 + i * ((w - 16) / 4.5), b + 8 + j * ((w - 16) / 4.5), 2, 2);
    } else if ((tx + ty * 5) % 7 === 0) {
      // étiquette d'inventaire sur la dalle
      p('#d8c890', a + w - 11, b + 5, 7, 4);
    }
    void T;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshLambertMaterial({ map: tex }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.004;
  grp.add(floor);
  // goulottes de câbles lumineuses qui mènent aux baies de serveurs (impulsions de données)
  const pulseMat = new THREE.MeshBasicMaterial({ color: '#3dff9a', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  const lines: [number, number, number, number][] = [[-4.6, -5.2, -4.6, 1.5], [-0.7, -5.2, -0.7, 0.5], [-4.6, 1.5, 3.5, 1.5]];
  const pulses: { m: THREE.Mesh; a: THREE.Vector3; b: THREE.Vector3; o: number }[] = [];
  for (const [ax, az, bx, bz] of lines) {
    const len = Math.hypot(bx - ax, bz - az);
    const ch = new THREE.Mesh(new THREE.PlaneGeometry(0.16, len), new THREE.MeshBasicMaterial({ color: '#0f2a22' }));
    ch.rotation.x = -Math.PI / 2;
    ch.rotation.z = Math.atan2(bx - ax, bz - az);
    ch.position.set((ax + bx) / 2, 0.006, (az + bz) / 2);
    grp.add(ch);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.06, len), new THREE.MeshBasicMaterial({ color: '#1f8a5a' }));
    glow.rotation.copy(ch.rotation);
    glow.position.set(ch.position.x, 0.007, ch.position.z);
    grp.add(glow);
    for (let k = 0; k < 2; k++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.5), pulseMat);
      m.rotation.copy(ch.rotation);
      m.position.y = 0.009;
      grp.add(m);
      pulses.push({ m, a: new THREE.Vector3(ax, 0, az), b: new THREE.Vector3(bx, 0, bz), o: k * 0.5 + Math.random() * 0.3 });
    }
  }
  // tapis d'archives au centre (bordure laiton) : rappel des tapis des salles du musée
  const rugC = document.createElement('canvas');
  rugC.width = 96; rugC.height = 64;
  const r = rugC.getContext('2d')!;
  r.fillStyle = '#1e3440'; r.fillRect(0, 0, 96, 64);
  r.strokeStyle = '#c9a24a'; r.lineWidth = 3; r.strokeRect(4, 4, 88, 56);
  r.strokeStyle = '#3d7a8a'; r.lineWidth = 1; r.strokeRect(10, 10, 76, 44);
  r.fillStyle = '#c9a24a'; r.font = '600 12px Fredoka, sans-serif'; r.textAlign = 'center'; r.fillText('ARCHIVES', 48, 36);
  const rugT = new THREE.CanvasTexture(rugC);
  rugT.colorSpace = THREE.SRGBColorSpace;
  rugT.magFilter = THREE.NearestFilter;
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.4), new THREE.MeshLambertMaterial({ map: rugT }));
  rug.rotation.x = -Math.PI / 2;
  rug.rotation.z = Math.PI / 4; // texte aligné avec l'écran
  rug.position.set(0.6, 0.01, 2.4);
  grp.add(rug);
  // flaques de lumière froide (néons au plafond)
  const cold = new THREE.MeshBasicMaterial({ color: '#7ad7ff', transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const [px, pz] of [[-2.5, -2], [2, -2.5], [0, 1.8]] as const) {
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), cold);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(px, 0.011, pz);
    grp.add(pool);
  }
  floorTick = (t) => {
    for (const pu of pulses) {
      const k = (t * 0.35 + pu.o) % 1;
      pu.m.position.x = pu.a.x + (pu.b.x - pu.a.x) * k;
      pu.m.position.z = pu.a.z + (pu.b.z - pu.a.z) * k;
    }
    cold.opacity = 0.06 + 0.012 * Math.sin(t * 9) * (Math.sin(t * 0.7) > 0.95 ? 1 : 0);
  };
  return grp;
}
