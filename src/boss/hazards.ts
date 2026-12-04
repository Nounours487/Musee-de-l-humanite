import * as THREE from 'three';

/**
 * Attaques "télégraphiées" des boss : chaque danger affiche d'abord un avertissement
 * (ligne, cercle, ombre…) pendant `warn` secondes, puis devient dangereux brièvement.
 * Tout est volontairement lent et lisible.
 */

export type ProjectileTheme = 'doc' | 'gold' | 'glyph' | 'shard' | 'orb';

/** Thème des projectiles de chaque boss (par index). */
export const BOSS_PROJECTILE: ProjectileTheme[] = ['doc', 'gold', 'glyph', 'shard'];

const texCache = new Map<string, THREE.Texture>();

/** Texture canvas d'un projectile thématique (dossier, pièce d'or, glyphe 0/1, éclat violet). */
export function projectileTexture(theme: ProjectileTheme, color: string, variant = 0): THREE.Texture {
  const key = `${theme}:${color}:${variant}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  // halo commun
  const grd = x.createRadialGradient(32, 32, 4, 32, 32, 32);
  grd.addColorStop(0, color + 'aa');
  grd.addColorStop(1, color + '00');
  x.fillStyle = grd;
  x.fillRect(0, 0, 64, 64);
  x.lineJoin = 'round';
  switch (theme) {
    case 'doc': { // dossier classifié
      x.fillStyle = '#f4ecd2'; x.strokeStyle = '#1b1b1b'; x.lineWidth = 3;
      x.beginPath(); x.moveTo(18, 12); x.lineTo(40, 12); x.lineTo(48, 20); x.lineTo(48, 52); x.lineTo(18, 52); x.closePath(); x.fill(); x.stroke();
      x.fillStyle = '#c0261f'; x.fillRect(20, 28, 26, 9);
      x.fillStyle = '#fff'; x.font = 'bold 8px monospace'; x.textAlign = 'center'; x.fillText('TOP', 33, 35);
      x.fillStyle = '#555'; for (let i = 0; i < 3; i++) x.fillRect(22, 41 + i * 3.5, 20 - i * 4, 2);
      break;
    }
    case 'gold': { // pièce / lingot doré
      x.fillStyle = '#ffcf3a'; x.strokeStyle = '#7a5200'; x.lineWidth = 3;
      x.beginPath(); x.arc(32, 32, 15, 0, Math.PI * 2); x.fill(); x.stroke();
      x.fillStyle = '#fff3b0'; x.beginPath(); x.arc(27, 27, 5, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#7a5200'; x.font = 'bold 18px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('$', 33, 34);
      break;
    }
    case 'glyph': { // 0 / 1 lumineux
      x.fillStyle = '#04120a'; x.fillRect(16, 14, 32, 36);
      x.strokeStyle = color; x.lineWidth = 2; x.strokeRect(16, 14, 32, 36);
      x.fillStyle = color; x.font = 'bold 30px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.shadowColor = color; x.shadowBlur = 8; x.fillText(variant % 2 ? '1' : '0', 32, 33);
      break;
    }
    case 'shard': { // éclat d'énergie
      x.fillStyle = color; x.strokeStyle = '#ffffff'; x.lineWidth = 2.5;
      x.beginPath(); x.moveTo(32, 8); x.lineTo(44, 32); x.lineTo(32, 56); x.lineTo(20, 32); x.closePath(); x.fill(); x.stroke();
      x.fillStyle = '#ffffffcc'; x.beginPath(); x.moveTo(32, 16); x.lineTo(37, 32); x.lineTo(32, 46); x.lineTo(28, 32); x.closePath(); x.fill();
      break;
    }
    default: {
      x.fillStyle = color; x.beginPath(); x.arc(32, 32, 13, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 6, 0, Math.PI * 2); x.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

interface Hazard {
  age: number;
  warn: number;
  active: number;
  /** distance-test : renvoie true si le joueur est touché pendant la phase active */
  hits: (p: THREE.Vector3, age: number) => boolean;
  update: (age: number, dt: number) => void;
  obj: THREE.Object3D;
  done?: boolean;
  hitOnce?: boolean;
}

const WARN_RED = '#ff3b3b';

function flatMat(color: string, opacity: number) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
}

function distToSegment(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) {
  const abx = b.x - a.x, abz = b.z - a.z;
  const t = THREE.MathUtils.clamp(((p.x - a.x) * abx + (p.z - a.z) * abz) / (abx * abx + abz * abz || 1), 0, 1);
  return Math.hypot(p.x - (a.x + abx * t), p.z - (a.z + abz * t));
}

export class Hazards {
  private list: Hazard[] = [];
  constructor(private g: THREE.Group, private color: string, private theme: ProjectileTheme, private limit: number) {}

  get busy() { return this.list.length > 0; }

  /** Laser : ligne d'avertissement clignotante (1,1 s), puis rayon épais (0,45 s). */
  laser(origin: THREE.Vector3, dir: THREE.Vector3, width = 0.55) {
    const len = this.limit * 3;
    const a = origin.clone().setY(0);
    const b = a.clone().addScaledVector(dir.clone().setY(0).normalize(), len);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const ang = Math.atan2(b.x - a.x, b.z - a.z);
    const obj = new THREE.Group();
    obj.position.set(mid.x, 0, mid.z);
    obj.rotation.y = ang;
    const warnMat = flatMat(WARN_RED, 0.3);
    const warnPlane = new THREE.Mesh(new THREE.PlaneGeometry(width, len), warnMat);
    warnPlane.rotation.x = -Math.PI / 2;
    warnPlane.position.y = 0.03;
    obj.add(warnPlane);
    const edgeMat = flatMat('#ffffff', 0.7);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.PlaneGeometry(0.04, len), edgeMat);
      e.rotation.x = -Math.PI / 2;
      e.position.set((s * width) / 2, 0.035, 0);
      obj.add(e);
    }
    const beamMat = new THREE.MeshBasicMaterial({ color: this.color, transparent: true, opacity: 0.9, depthWrite: false });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(width * 0.8, 0.5, len), beamMat);
    beam.position.y = 0.7;
    const core = new THREE.Mesh(new THREE.BoxGeometry(width * 0.3, 0.25, len), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    beam.add(core);
    beam.visible = false;
    obj.add(beam);
    const warn = 1.1, active = 0.45;
    this.push({
      age: 0, warn, active, obj,
      update: (age) => {
        if (age < warn) { warnMat.opacity = 0.18 + 0.22 * (Math.sin(age * (8 + age * 14)) * 0.5 + 0.5); return; }
        warnPlane.visible = false; edgeMat.opacity = 0.25;
        beam.visible = true;
        const k = (age - warn) / active;
        beam.scale.x = 1 - k * 0.6;
        beamMat.opacity = 0.9 * (1 - k * 0.5);
      },
      hits: (p) => distToSegment(p, a, b) < width / 2 + 0.15,
    });
  }

  /** Zone : cercle qui se remplit (1,3 s), puis éclair (0,3 s). */
  zone(center: THREE.Vector3, r = 1.1) {
    const c = center.clone().setY(0);
    c.x = THREE.MathUtils.clamp(c.x, -this.limit, this.limit);
    c.z = THREE.MathUtils.clamp(c.z, -this.limit, this.limit);
    const obj = new THREE.Group();
    obj.position.set(c.x, 0.03, c.z);
    const ringMat = flatMat(WARN_RED, 0.8);
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.06, r, 40), ringMat);
    ring.rotation.x = -Math.PI / 2;
    obj.add(ring);
    const fillMat = flatMat(WARN_RED, 0.25);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(r, 40), fillMat);
    fill.rotation.x = -Math.PI / 2;
    fill.scale.setScalar(0.01);
    obj.add(fill);
    const boomMat = flatMat(this.color, 0.85);
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.2, 32, 1, true), boomMat);
    boom.position.y = 1.1;
    boom.visible = false;
    obj.add(boom);
    const warn = 1.3, active = 0.3;
    this.push({
      age: 0, warn, active, obj,
      update: (age) => {
        if (age < warn) { fill.scale.setScalar(Math.max(0.01, age / warn)); fillMat.opacity = 0.2 + 0.15 * (age / warn); return; }
        boom.visible = true; fillMat.color.set(this.color); fillMat.opacity = 0.6;
        boomMat.opacity = 0.85 * (1 - (age - warn) / active);
      },
      hits: (p) => Math.hypot(p.x - c.x, p.z - c.z) < r,
    });
  }

  /** Pluie d'objets : ombre au sol qui grossit, puis un projectile thématique tombe du ciel. */
  drop(center: THREE.Vector3, r = 0.75) {
    const c = center.clone().setY(0);
    c.x = THREE.MathUtils.clamp(c.x, -this.limit, this.limit);
    c.z = THREE.MathUtils.clamp(c.z, -this.limit, this.limit);
    const obj = new THREE.Group();
    obj.position.set(c.x, 0, c.z);
    const shMat = flatMat('#000000', 0.2);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(r, 28), shMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    obj.add(shadow);
    const ringMat = flatMat(WARN_RED, 0.7);
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.05, r, 28), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.035;
    obj.add(ring);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: projectileTexture(this.theme, this.color, Math.floor(Math.random() * 2)), depthWrite: false }));
    sprite.scale.setScalar(1.1);
    sprite.position.y = 9;
    obj.add(sprite);
    const warn = 1.25, active = 0.25;
    this.push({
      age: 0, warn, active, obj,
      update: (age) => {
        const k = Math.min(1, age / warn);
        shadow.scale.setScalar(0.3 + 0.7 * k);
        shMat.opacity = 0.15 + 0.35 * k;
        sprite.position.y = 9 * (1 - k * k) + 0.5;
        if (age >= warn) { ringMat.color.set(this.color); ringMat.opacity = 1 - (age - warn) / active; sprite.scale.setScalar(1.1 + (age - warn) * 3); }
      },
      hits: (p) => Math.hypot(p.x - c.x, p.z - c.z) < r,
    });
  }

  /**
   * Onde de choc : anneau au sol qui s'étend depuis le boss, avec des trous (passer dans un trou pour l'éviter).
   * Avertissement : la zone autour du boss pulse et les trous sont marqués avant le départ.
   */
  shockwave(origin: THREE.Vector3, gaps = 3) {
    const o = origin.clone().setY(0);
    const gapW = 0.75; // demi-largeur angulaire d'un trou (rad) : généreux
    const off = Math.random() * Math.PI * 2;
    const gapAngles = Array.from({ length: gaps }, (_, i) => off + (i / gaps) * Math.PI * 2);
    const obj = new THREE.Group();
    obj.position.set(o.x, 0.04, o.z);
    const ringMat = flatMat(this.color, 0.85);
    const segs: THREE.Mesh[] = [];
    const segLen = (Math.PI * 2) / gaps - gapW * 2;
    for (const ga of gapAngles) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48, 1, ga + gapW, segLen), ringMat);
      m.rotation.x = -Math.PI / 2;
      segs.push(m);
      obj.add(m);
    }
    const warnMat = flatMat(WARN_RED, 0.3);
    const warnDisc = new THREE.Mesh(new THREE.RingGeometry(0.4, 1.4, 48), warnMat);
    warnDisc.rotation.x = -Math.PI / 2;
    obj.add(warnDisc);
    // flèches indiquant les trous
    const safeMat = flatMat('#7dff9a', 0.7);
    for (const ga of gapAngles) {
      const tri = new THREE.Mesh(new THREE.CircleGeometry(0.22, 3), safeMat);
      tri.rotation.x = -Math.PI / 2;
      tri.position.set(Math.cos(ga) * 1.7, 0.01, -Math.sin(ga) * 1.7);
      obj.add(tri);
    }
    const warn = 0.9, speed = 2.6, thick = 0.35;
    const maxR = this.limit * 2.2;
    const active = maxR / speed;
    let radius = 0;
    this.push({
      age: 0, warn, active, obj,
      update: (age) => {
        if (age < warn) {
          warnMat.opacity = 0.15 + 0.25 * (Math.sin(age * 18) * 0.5 + 0.5);
          segs.forEach((s) => (s.visible = false));
          return;
        }
        warnDisc.visible = false; safeMat.opacity = 0;
        radius = 0.6 + (age - warn) * speed;
        segs.forEach((s) => { s.visible = true; s.scale.set(radius, radius, 1); });
        ringMat.opacity = 0.85 * Math.max(0.2, 1 - (age - warn) / active);
      },
      hits: (p) => {
        const d = Math.hypot(p.x - o.x, p.z - o.z);
        if (Math.abs(d - radius * 0.95) > thick) return false;
        // repère du RingGeometry après rotation -π/2 en x : angle = atan2(-z, x)
        const a = Math.atan2(-(p.z - o.z), p.x - o.x);
        return !gapAngles.some((ga) => Math.abs(Math.atan2(Math.sin(a - ga), Math.cos(a - ga))) < gapW - 0.05);
      },
    });
  }

  /** Ligne d'avertissement (charge) : flèche au sol qui se remplit pendant `dur`. Visuel seul. */
  chargeWarning(origin: THREE.Vector3, dir: THREE.Vector3, len: number, dur: number) {
    const a = origin.clone().setY(0);
    const d = dir.clone().setY(0).normalize();
    const obj = new THREE.Group();
    obj.position.set(a.x, 0.035, a.z);
    obj.rotation.y = Math.atan2(d.x, d.z);
    const mat = flatMat(WARN_RED, 0.35);
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(1.6, len), mat);
    bar.rotation.x = -Math.PI / 2;
    bar.position.z = len / 2;
    obj.add(bar);
    const head = new THREE.Mesh(new THREE.CircleGeometry(0.6, 3), flatMat(WARN_RED, 0.7));
    head.rotation.x = -Math.PI / 2;
    head.rotation.z = Math.PI / 2;
    head.position.z = len + 0.3;
    obj.add(head);
    this.push({
      age: 0, warn: dur, active: 0, obj,
      update: (age) => { mat.opacity = 0.2 + 0.3 * (Math.sin(age * 16) * 0.5 + 0.5); },
      hits: () => false,
    });
  }

  /** Mur (pare-feu) : affiche la ligne de départ et le trou à emprunter pendant `warn`, puis appelle `fire`. */
  wallWarning(fromLeft: boolean, gapCenter: number, gapHalf: number, warn: number, fire: () => void) {
    const L = this.limit;
    const obj = new THREE.Group();
    const mat = flatMat(WARN_RED, 0.5);
    const safe = flatMat('#7dff9a', 0.55);
    const n = 14;
    for (let i = 0; i < n; i++) {
      const t = -L + ((i + 0.5) / n) * L * 2;
      const inGap = Math.abs(t - gapCenter) < gapHalf;
      const tile = new THREE.Mesh(new THREE.PlaneGeometry(0.7, (L * 2) / n - 0.08), inGap ? safe : mat);
      tile.rotation.x = -Math.PI / 2;
      if (fromLeft) tile.position.set(-L + 0.35, 0.035, t);
      else { tile.rotation.z = Math.PI / 2; tile.position.set(t, 0.035, -L + 0.35); }
      obj.add(tile);
    }
    let fired = false;
    this.push({
      age: 0, warn, active: 0, obj,
      update: (age) => {
        mat.opacity = 0.3 + 0.3 * (Math.sin(age * 14) * 0.5 + 0.5);
        if (age >= warn && !fired) { fired = true; fire(); }
      },
      hits: () => false,
    });
  }

  private push(h: Hazard) {
    this.g.add(h.obj);
    this.list.push(h);
  }

  update(dt: number, player: THREE.Vector3, hurt: () => void) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const h = this.list[i];
      h.age += dt;
      h.update(h.age, dt);
      if (h.age >= h.warn && h.age < h.warn + h.active && !h.hitOnce && h.hits(player, h.age)) { h.hitOnce = true; hurt(); }
      if (h.age >= h.warn + h.active) { this.g.remove(h.obj); this.list.splice(i, 1); }
    }
  }

  clear() {
    this.list.forEach((h) => this.g.remove(h.obj));
    this.list.length = 0;
  }
}
