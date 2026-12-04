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
    // Sol "hacker vert" : dallage sombre, grille matricielle verte, glyphes de code et pluie de code animée,
    // goulottes de câbles lumineuses et lueurs vertes discrètes.
    const fl = hackerFloor();
    g.add(fl.group);
    ticks.push(fl.tick);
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


export interface HackerFloorOpts {
  /** goulottes de données vers les baies de serveurs (arène de Snowden) */
  cables?: boolean;
  /** tapis-terminal « ARCHIVES » au centre */
  rug?: boolean;
  /** centres des lueurs vertes [x, z, rayon] */
  glows?: [number, number, number][];
}

/**
 * Sol "hacker vert" : dalles quasi noires, joints verts lumineux, glyphes de code, pluie de code animée.
 * Utilisé par l'arène de Snowden et par la salle 2013 (continuité visuelle).
 */
export function hackerFloor(o: HackerFloorOpts = {}): { group: THREE.Group; tick: (t: number) => void } {
  const grp = new THREE.Group();
  const S = HALF * 2;
  const PX = 32; // pixels par mètre
  const c = document.createElement('canvas');
  c.width = c.height = S * PX;
  const x = c.getContext('2d')!;
  const p = (col: string, a: number, b: number, w: number, h: number) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  let seed = 1337;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // fond : noir verdâtre
  p('#050c08', 0, 0, c.width, c.height);
  // bordure sombre (0,5 m) avec un liseré vert, transition propre avec les plinthes
  const B = PX / 2;
  p('#0a1510', 0, 0, c.width, c.height);
  p('#1d6b44', B - 2, B - 2, c.width - 2 * B + 4, c.height - 2 * B + 4);
  p('#050c08', B, B, c.width - 2 * B, c.height - 2 * B);
  // dalles 1 m × 1 m
  const inner = c.width - 2 * B;
  const w = inner / S;
  for (let ty = 0; ty < S; ty++) for (let tx = 0; tx < S; tx++) {
    const a = B + tx * w, b = B + ty * w;
    const shade = (tx + ty) % 2 ? '#08130d' : '#0a1610';
    p(shade, a + 1, b + 1, w - 2, w - 2);
    p('#10241a', a + 1, b + 1, w - 2, 1); p('#10241a', a + 1, b + 1, 1, w - 2); // biseau clair
    p('#030805', a + 1, b + w - 2, w - 2, 1); p('#030805', a + w - 2, b + 1, 1, w - 2); // biseau sombre
    // sous-grille matricielle très discrète (4 × 4)
    for (let k = 1; k < 4; k++) {
      p('rgba(40,160,95,0.13)', a + (k * w) / 4, b + 2, 1, w - 4);
      p('rgba(40,160,95,0.13)', a + 2, b + (k * w) / 4, w - 4, 1);
    }
    // glyphes de code (colonnes de petits caractères en pixels)
    const kind = (tx * 7 + ty * 3) % 5;
    if (kind === 0 || kind === 3) {
      const cols = 3 + Math.floor(rnd() * 3);
      for (let ci = 0; ci < cols; ci++) {
        const gx = a + 5 + Math.floor(rnd() * (w - 10));
        const len = 2 + Math.floor(rnd() * 5);
        const gy0 = b + 4 + Math.floor(rnd() * (w - 4 - len * 4));
        for (let gi = 0; gi < len; gi++) {
          const bright = gi === len - 1;
          const col = bright ? '#8dffbf' : `rgba(60,220,130,${0.25 + 0.4 * (gi / len)})`;
          // glyphe 3×3 : quelques pixels pris au hasard
          for (let q = 0; q < 9; q++) if (rnd() < 0.55) p(col, gx + (q % 3), gy0 + gi * 4 + Math.floor(q / 3), 1, 1);
        }
      }
    } else if (kind === 1) {
      // petit circuit imprimé : piste + pastille
      const y0 = b + 6 + Math.floor(rnd() * (w - 12));
      p('rgba(45,190,110,0.35)', a + 3, y0, w - 10, 1);
      p('rgba(45,190,110,0.35)', a + w - 8, y0, 1, Math.min(8, b + w - 3 - y0));
      p('#3dff9a', a + w - 9, y0 - 1, 3, 3);
    }
  }
  // joints de la grille : lignes vertes lumineuses (par-dessus les dalles)
  for (let k = 0; k <= S; k++) {
    const v = B + k * w;
    p('#14593a', v - 1, B, 2, inner);
    p('#14593a', B, v - 1, inner, 2);
    p('#2fd884', v, B, 1, inner);
    p('#2fd884', B, v, inner, 1);
  }
  // nœuds aux intersections
  for (let i = 0; i <= S; i++) for (let j = 0; j <= S; j++) if ((i + j) % 3 === 0) p('#9dffc8', B + i * w - 1, B + j * w - 1, 3, 3);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  // MeshBasic : le sol garde sa luminosité propre (lisible malgré l'éclairage froid), les joints semblent lumineux
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshBasicMaterial({ map: tex, color: '#d8e8dc' }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.004;
  grp.add(floor);

  // pluie de code : texture additive qui défile lentement, très peu opaque
  const rc = document.createElement('canvas');
  rc.width = 128; rc.height = 256;
  const r = rc.getContext('2d')!;
  for (let col = 0; col < 16; col++) {
    const len = 6 + Math.floor(rnd() * 14);
    const y0 = Math.floor(rnd() * 256);
    for (let gi = 0; gi < len; gi++) {
      const alpha = gi === len - 1 ? 1 : 0.15 + 0.6 * (gi / len);
      r.fillStyle = gi === len - 1 ? `rgba(200,255,220,${alpha})` : `rgba(60,255,140,${alpha})`;
      const gy = (y0 + gi * 6) % 256;
      for (let q = 0; q < 12; q++) if (rnd() < 0.5) r.fillRect(col * 8 + 2 + (q % 3), gy + Math.floor(q / 3), 1, 1);
    }
  }
  const rainTex = new THREE.CanvasTexture(rc);
  rainTex.colorSpace = THREE.SRGBColorSpace;
  rainTex.magFilter = THREE.NearestFilter;
  rainTex.minFilter = THREE.NearestFilter;
  rainTex.wrapS = rainTex.wrapT = THREE.RepeatWrapping;
  rainTex.repeat.set(3, 1.5);
  const rainMat = new THREE.MeshBasicMaterial({ map: rainTex, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending });
  const rain = new THREE.Mesh(new THREE.PlaneGeometry(S - 1, S - 1), rainMat);
  rain.rotation.x = -Math.PI / 2;
  rain.position.y = 0.006;
  grp.add(rain);

  // goulottes de câbles lumineuses qui mènent aux baies de serveurs (impulsions de données)
  const pulseMat = new THREE.MeshBasicMaterial({ color: '#3dff9a', transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
  const lines: [number, number, number, number][] = o.cables === false ? [] : [[-4.6, -5.2, -4.6, 1.5], [-0.7, -5.2, -0.7, 0.5], [-4.6, 1.5, 3.5, 1.5]];
  const pulses: { m: THREE.Mesh; a: THREE.Vector3; b: THREE.Vector3; o: number }[] = [];
  for (const [ax, az, bx, bz] of lines) {
    const len = Math.hypot(bx - ax, bz - az);
    const ch = new THREE.Mesh(new THREE.PlaneGeometry(0.16, len), new THREE.MeshBasicMaterial({ color: '#03100a' }));
    ch.rotation.x = -Math.PI / 2;
    ch.rotation.z = Math.atan2(bx - ax, bz - az);
    ch.position.set((ax + bx) / 2, 0.008, (az + bz) / 2);
    grp.add(ch);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.05, len), new THREE.MeshBasicMaterial({ color: '#25b46c' }));
    glow.rotation.copy(ch.rotation);
    glow.position.set(ch.position.x, 0.009, ch.position.z);
    grp.add(glow);
    for (let k = 0; k < 2; k++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.5), pulseMat);
      m.rotation.copy(ch.rotation);
      m.position.y = 0.011;
      grp.add(m);
      pulses.push({ m, a: new THREE.Vector3(ax, 0, az), b: new THREE.Vector3(bx, 0, bz), o: k * 0.5 + rnd() * 0.3 });
    }
  }

  // tapis "ARCHIVES" façon terminal : fond noir, cadre et texte verts
  const rugC = document.createElement('canvas');
  rugC.width = 96; rugC.height = 64;
  const rr = rugC.getContext('2d')!;
  rr.fillStyle = '#030a06'; rr.fillRect(0, 0, 96, 64);
  rr.strokeStyle = '#2fd884'; rr.lineWidth = 2; rr.strokeRect(4, 4, 88, 56);
  rr.strokeStyle = '#145c3a'; rr.lineWidth = 1; rr.strokeRect(9, 9, 78, 46);
  rr.fillStyle = '#5dffa8'; rr.font = '600 12px Fredoka, sans-serif'; rr.textAlign = 'center'; rr.fillText('> ARCHIVES_', 48, 36);
  const rugT = new THREE.CanvasTexture(rugC);
  rugT.colorSpace = THREE.SRGBColorSpace;
  rugT.magFilter = THREE.NearestFilter;
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.4), new THREE.MeshBasicMaterial({ map: rugT }));
  rug.rotation.x = -Math.PI / 2;
  rug.rotation.z = Math.PI / 4; // texte aligné avec l'écran
  rug.position.set(0.6, 0.012, 2.4);
  if (o.rug !== false) grp.add(rug);

  // lueurs vertes discrètes au sol (sous les baies et au centre)
  const glowC = document.createElement('canvas');
  glowC.width = glowC.height = 64;
  const gx = glowC.getContext('2d')!;
  const gr = gx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  gx.fillStyle = gr; gx.fillRect(0, 0, 64, 64);
  const glowTex = new THREE.CanvasTexture(glowC);
  const glows: THREE.MeshBasicMaterial[] = [];
  for (const [px, pz, rad] of o.glows ?? [[-2.7, -4.6, 2.2], [-4.6, -1.5, 1.8], [0.4, 0.4, 3.2], [3.2, -2.6, 1.6]]) {
    const gm = new THREE.MeshBasicMaterial({ map: glowTex, color: '#2dff8a', transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(rad * 2, rad * 2), gm);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(px, 0.013, pz);
    grp.add(pool);
    glows.push(gm);
  }

  const tick = (t: number) => {
    for (const pu of pulses) {
      const k = (t * 0.35 + pu.o) % 1;
      pu.m.position.x = pu.a.x + (pu.b.x - pu.a.x) * k;
      pu.m.position.z = pu.a.z + (pu.b.z - pu.a.z) * k;
    }
    // la pluie "tombe" vers l'avant de l'écran (direction +z du monde)
    rainTex.offset.y = (t * 0.06) % 1;
    rainMat.opacity = 0.28 + 0.05 * Math.sin(t * 1.3);
    glows.forEach((gm, i) => (gm.opacity = 0.1 + 0.035 * Math.sin(t * 0.9 + i * 1.7)));
  };
  return { group: grp, tick };
}
