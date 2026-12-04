import * as THREE from 'three';

/**
 * Finitions visuelles discrètes, communes à toutes les salles (sans changer la direction artistique) :
 * ombres douces, occlusion au pied des murs, flaques de lumière, poussière dans la lumière, reflets de vitre.
 */

let shadowTex: THREE.Texture | null = null;
/** Dégradé radial doux (centre sombre → bord transparent), partagé par toutes les ombres. */
export function softShadowTexture(): THREE.Texture {
  if (shadowTex) return shadowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.75)');
  g.addColorStop(0.8, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  shadowTex = new THREE.CanvasTexture(c);
  return shadowTex;
}

/** Ombre portée douce posée au sol (w × d en mètres). */
export function softShadow(w: number, d: number, opacity = 0.45, y = 0.012): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: softShadowTexture(), transparent: true, opacity, depthWrite: false, color: '#1a0c04' }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.renderOrder = -1;
  return m;
}

function gradientTex(stops: [number, string][], w = 4, h = 64, vertical = true): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = vertical ? w : h;
  c.height = vertical ? h : w;
  const x = c.getContext('2d')!;
  const g = vertical ? x.createLinearGradient(0, 0, 0, h) : x.createLinearGradient(0, 0, h, 0);
  for (const [o, col] of stops) g.addColorStop(o, col);
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let glowTex: THREE.Texture | null = null;
export function radialGlow(): THREE.Texture {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

/** Flaque de lumière additive au sol. */
export function lightPool(x: number, z: number, r: number, color: string, opacity: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2),
    new THREE.MeshBasicMaterial({ map: radialGlow(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.008, z);
  return m;
}

export interface AtmosphereOpts { half: number; wallH: number; warm?: string; dust?: boolean; pools?: [number, number, number][] }

/** Ambiance d'une salle : occlusion au pied et en haut des murs, flaques de lumière, poussière qui flotte. */
export function roomAtmosphere(g: THREE.Group, o: AtmosphereOpts): (t: number) => void {
  const S = o.half * 2;
  const warm = o.warm ?? '#ffd9a0';
  // occlusion ambiante au pied des deux murs (dégradé sombre sur le sol)
  const aoTex = gradientTex([[0, 'rgba(20,8,2,0.55)'], [0.35, 'rgba(20,8,2,0.22)'], [1, 'rgba(20,8,2,0)']]);
  const aoMat = new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false });
  const aoL = new THREE.Mesh(new THREE.PlaneGeometry(S, 1.1), aoMat);
  aoL.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  aoL.position.set(-o.half + 0.55, 0.006, 0);
  g.add(aoL);
  const aoR = new THREE.Mesh(new THREE.PlaneGeometry(S, 1.1), aoMat);
  aoR.rotation.x = -Math.PI / 2;
  aoR.position.set(0, 0.006, -o.half + 0.55);
  g.add(aoR);
  // coin : un peu plus sombre
  const corner = softShadow(2.4, 2.4, 0.35, 0.007);
  corner.position.x = -o.half + 0.2; corner.position.z = -o.half + 0.2;
  g.add(corner);
  // haut des murs légèrement assombri (profondeur), bas des murs éclairé par le sol
  const topTex = gradientTex([[0, 'rgba(0,0,0,0.38)'], [1, 'rgba(0,0,0,0)']]);
  const topMat = new THREE.MeshBasicMaterial({ map: topTex, transparent: true, depthWrite: false });
  const tl = new THREE.Mesh(new THREE.PlaneGeometry(S, 1.3), topMat);
  tl.rotation.y = Math.PI / 2;
  tl.position.set(-o.half + 0.01, o.wallH - 0.65, 0);
  g.add(tl);
  const tr = new THREE.Mesh(new THREE.PlaneGeometry(S, 1.3), topMat);
  tr.position.set(0, o.wallH - 0.65, -o.half + 0.01);
  g.add(tr);
  // flaques de lumière chaude (centre de la salle et éventuelles autres)
  const pools = (o.pools ?? [[0.4, 0.6, 4.2]]).map(([x, z, r]) => { const m = lightPool(x, z, r, warm, 0.09); g.add(m); return m; });
  // poussière dans la lumière
  let dust: THREE.Points | null = null;
  const N = 46;
  const base = new Float32Array(N * 3);
  if (o.dust !== false) {
    for (let i = 0; i < N; i++) {
      base[i * 3] = (Math.random() * 2 - 1) * (o.half - 1);
      base[i * 3 + 1] = 0.4 + Math.random() * 3.2;
      base[i * 3 + 2] = (Math.random() * 2 - 1) * (o.half - 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(base.slice(), 3));
    dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#fff1cc', size: 0.06, transparent: true, opacity: 0.55, depthWrite: false, map: radialGlow(), blending: THREE.AdditiveBlending }));
    g.add(dust);
  }
  return (t) => {
    pools.forEach((p, i) => ((p.material as THREE.MeshBasicMaterial).opacity = 0.08 + 0.015 * Math.sin(t * 0.7 + i)));
    if (dust) {
      const pos = dust.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < N; i++) {
        pos.setXYZ(i, base[i * 3] + Math.sin(t * 0.21 + i) * 0.35, base[i * 3 + 1] + Math.sin(t * 0.13 + i * 1.7) * 0.25, base[i * 3 + 2] + Math.cos(t * 0.17 + i * 0.6) * 0.35);
      }
      pos.needsUpdate = true;
    }
  };
}

/** Reflet de vitre qui balaie lentement un cadre (à ajouter dans le groupe du tableau). */
export function glassSheen(w: number, h: number): { mesh: THREE.Mesh; update: (t: number, seed: number) => void } {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 64, 64, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.42, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.56, 'rgba(255,255,255,0.15)');
  g.addColorStop(0.62, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  return {
    mesh,
    update: (t, seed) => {
      // passe toutes les ~7 s, puis reste discret
      const k = ((t + seed * 1.7) % 7) / 7;
      tex.offset.x = 0.6 - k * 1.6;
      mat.opacity = 0.12 + 0.25 * Math.max(0, 1 - Math.abs(k - 0.45) * 3);
    },
  };
}

export interface SconceLayout { left: number[]; back: number[] }

/**
 * Petites appliques murales (laiton + abat-jour chaud) : halo additif sur le mur et léger scintillement.
 * Aucune vraie lumière ajoutée (performances) : tout est en matériaux émissifs / additifs.
 * left : positions z sur le mur gauche (x = -half) ; back : positions x sur le mur du fond (z = -half).
 */
export function wallSconces(g: THREE.Group, half: number, layout: SconceLayout, y = 2.75): (t: number) => void {
  const brass = new THREE.MeshLambertMaterial({ color: '#b8893a' });
  const brassDark = new THREE.MeshLambertMaterial({ color: '#7a5420' });
  const shadeMats: THREE.MeshBasicMaterial[] = [];
  const haloMats: THREE.MeshBasicMaterial[] = [];
  const make = (onLeft: boolean, pos: number) => {
    const s = new THREE.Group();
    // platine murale
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.04), brassDark);
    plate.position.z = 0.02;
    s.add(plate);
    // bras
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.24), brass);
    arm.position.set(0, -0.02, 0.14);
    s.add(arm);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.04), brass);
    stem.position.set(0, 0.04, 0.25);
    s.add(stem);
    // abat-jour lumineux (tronc de cône) + ampoule
    const shadeMat = new THREE.MeshBasicMaterial({ color: '#ffd28a' });
    shadeMats.push(shadeMat);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.16, 10, 1, true), shadeMat);
    shade.position.set(0, 0.17, 0.25);
    s.add(shade);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 4, 12), brass);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.09, 0.25);
    s.add(rim);
    // halo sur le mur (lumière qui lèche le mur vers le haut et le bas)
    const haloMat = new THREE.MeshBasicMaterial({ map: radialGlow(), color: '#ffc874', transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending });
    haloMats.push(haloMat);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), haloMat);
    halo.position.set(0, 0.12, 0.012);
    s.add(halo);
    // petit halo autour de l'abat-jour
    const bulb = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), haloMat);
    bulb.position.set(0, 0.17, 0.27);
    s.add(bulb);
    s.scale.setScalar(1.4);
    if (onLeft) {
      s.rotation.y = Math.PI / 2;
      s.position.set(-half + 0.01, y, pos);
    } else {
      s.position.set(pos, y, -half + 0.01);
    }
    g.add(s);
  };
  for (const z of layout.left) make(true, z);
  for (const x of layout.back) make(false, x);
  return (t) => {
    shadeMats.forEach((m, i) => {
      // scintillement très doux, chaque lampe à son rythme
      const f = 0.93 + 0.05 * Math.sin(t * 2.3 + i * 1.9) + 0.02 * Math.sin(t * 11.7 + i * 4.1);
      m.color.setRGB(1 * f, 0.82 * f, 0.54 * f);
    });
    haloMats.forEach((m, i) => (m.opacity = 0.36 + 0.05 * Math.sin(t * 2.3 + i * 1.9)));
  };
}
