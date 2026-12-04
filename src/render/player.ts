import * as THREE from 'three';
import { BILLBOARD_Y } from './engine';
import { toTexture } from './textures';
import { getAccessory, getHat, hatCanvas } from '../data/hats';
import { applySkin, getSkin } from '../data/skins';

interface FrameMeta { x: number; y: number; w: number; h: number; anchorX: number }
interface AtlasMeta { width: number; height: number; frames: Record<string, FrameMeta> }

export type PlayerMode = 'idle' | 'walk' | 'attack' | 'hit';

const HEIGHT = 2.0; // hauteur monde d'une frame debout
const REF_H = 161;
const SCALE = HEIGHT / REF_H;

function hexToHsv(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return rgbToHsv((n >> 16) & 255, (n >> 8) & 255, n & 255);
}
function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max ? d / max : 0, max];
}
function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

/** Recolore le sweat rouge de l'atlas vers la couleur cible. */
function recolor(img: HTMLImageElement, target: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  if (target.toLowerCase() === '#c8282a') return c;
  const data = ctx.getImageData(0, 0, c.width, c.height);
  const d = data.data;
  const [th, ts, tv] = hexToHsv(target);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const [h, s, v] = rgbToHsv(d[i], d[i + 1], d[i + 2]);
    if ((h < 18 || h > 342) && s > 0.5 && v > 0.22) {
      const rel = v / 0.78; // luminosité relative au rouge de base
      const nv = Math.min(1, tv * rel);
      const ns = ts < 0.15 ? ts : Math.min(1, ts * (s / 0.8));
      const [r, g, b] = hsvToRgb(th, ns, tv < 0.25 ? nv * 0.9 : nv);
      d[i] = r; d[i + 1] = g; d[i + 2] = b;
    }
  }
  ctx.putImageData(data, 0, 0);
  return c;
}

/** Hauteur (m, sous le haut de la frame) du centre de l'accessoire de visage. */
const ACC_DY = 0.42;

const RAINBOW = ['#e03030', '#e09020', '#d8d020', '#30c040', '#3070e0', '#8a40d8'];

export class PlayerSprite {
  root = new THREE.Group();
  private bill = new THREE.Group();
  private mesh: THREE.Mesh;
  private mat: THREE.MeshBasicMaterial;
  private meta!: AtlasMeta;
  private img!: HTMLImageElement;
  private variants = new Map<string, THREE.Texture>();
  private hoodie = '#c8282a';
  private rainbow: THREE.Texture[] = [];
  private aura: THREE.Mesh;
  private auraMat: THREE.MeshBasicMaterial;
  private auraColor = 'none';
  private hat: THREE.Mesh;
  hatId = 'hat-aucun';
  private skin = 'skin-normal';
  private acc: THREE.Mesh;
  private accMat: THREE.MeshBasicMaterial;
  private auraRainbow = false;
  private hatMat: THREE.MeshBasicMaterial;
  private t = 0;
  private animT = 0;
  private mode: PlayerMode = 'idle';
  private modeT = 0;
  private facing = { x: 0, y: -1 };
  private lastHoriz = 1;
  ready = false;

  constructor() {
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.translate(0.5, 0.5, 0);
    this.mat = new THREE.MeshBasicMaterial({ transparent: false, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.bill.rotation.y = Math.PI / 4;
    this.bill.add(this.mesh);
    this.root.add(this.bill);
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.38, 16),
      new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    this.root.add(shadow);
    this.auraMat = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    this.aura = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.62, 24), this.auraMat);
    this.aura.rotation.x = -Math.PI / 2;
    this.aura.position.y = 0.03;
    this.aura.visible = false;
    this.root.add(this.aura);
    // Rendu opaque (alphaTest) comme le corps, légèrement décalé vers la caméra : le chapeau ne passe jamais derrière la tête.
    this.hatMat = new THREE.MeshBasicMaterial({ transparent: false, alphaTest: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.hat = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.465 * BILLBOARD_Y), this.hatMat);
    this.hat.visible = false;
    this.hat.renderOrder = 2;
    this.bill.add(this.hat);
    // accessoire de visage (lunettes, moustache…) : visible de face et de profil
    this.accMat = new THREE.MeshBasicMaterial({ transparent: false, alphaTest: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.acc = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.465 * BILLBOARD_Y), this.accMat);
    this.acc.visible = false;
    this.acc.renderOrder = 2;
    this.bill.add(this.acc);
  }

  /** Skin (filtre sur tout le corps, voir skins.ts). */
  setSkin(id: string | undefined): void {
    this.skin = getSkin(id) ? id! : 'skin-normal';
    const op = getSkin(this.skin)?.opacity ?? 1;
    this.mat.transparent = op < 1;
    this.mat.opacity = op;
    this.mat.depthWrite = op >= 1;
    this.mat.alphaTest = op < 1 ? 0.3 : 0.5;
    this.setHoodie(this.hoodie);
  }

  setAccessory(id: string | undefined): void {
    if (!id || !getAccessory(id)) { this.acc.visible = false; this.accMat.map = null; return; }
    this.accMat.map = toTexture(hatCanvas(id));
    this.accMat.needsUpdate = true;
    this.acc.visible = true;
  }

  /** Aperçu 2D (vestiaire) : personnage de face avec sweat, skin, chapeau et accessoire. */
  preview(o: { hoodie: string; skin?: string; hat?: string; accessory?: string; aura?: string }, scale = 2): HTMLCanvasElement | null {
    if (!this.ready) return null;
    const f = this.meta.frames.front_0;
    const color = o.hoodie === 'rainbow' ? RAINBOW[Math.floor(performance.now() / 300) % RAINBOW.length] : o.hoodie;
    const src = applySkin(recolor(this.img, color), o.skin);
    const pad = 30;
    const c = document.createElement('canvas');
    c.width = (f.w + pad * 2) * scale;
    c.height = (f.h + pad * 1.4) * scale;
    const x = c.getContext('2d')!;
    x.imageSmoothingEnabled = false;
    const ox = pad * scale, oy = pad * 1.2 * scale;
    if (o.aura && o.aura !== 'none') {
      x.strokeStyle = o.aura === 'rainbow' ? RAINBOW[Math.floor(performance.now() / 200) % RAINBOW.length] : o.aura;
      x.lineWidth = 5 * scale; x.globalAlpha = 0.7;
      x.beginPath(); x.ellipse(c.width / 2, oy + f.h * scale - 4 * scale, f.w * 0.55 * scale, 9 * scale, 0, 0, Math.PI * 2); x.stroke();
      x.globalAlpha = 1;
    }
    x.globalAlpha = getSkin(o.skin)?.opacity ?? 1;
    x.drawImage(src, f.x, f.y, f.w, f.h, ox, oy, f.w * scale, f.h * scale);
    x.globalAlpha = 1;
    // chapeau / accessoire : mêmes proportions que dans le monde (0,62 m de large pour HEIGHT m de haut)
    const px = (m: number) => (m / SCALE) * scale;
    const cx = ox + f.anchorX * f.w * scale + px(0.02);
    const hw = px(0.62), hh = px(0.465);
    if (o.accessory && getAccessory(o.accessory)) x.drawImage(hatCanvas(o.accessory), cx - hw / 2, oy + px(ACC_DY) - hh / 2, hw, hh);
    if (o.hat && getHat(o.hat)) x.drawImage(hatCanvas(o.hat), cx - hw / 2, oy + px(0.2 / BILLBOARD_Y) - hh / 2, hw, hh);
    return c;
  }

  /** Chapeau porté (id de hats.ts) ou 'hat-aucun'. */
  setHat(id: string | undefined): void {
    this.hatId = id ?? 'hat-aucun';
    if (!id || id === 'hat-aucun' || !getHat(id)) { this.hat.visible = false; return; }
    const tex = toTexture(hatCanvas(id));
    this.hatMat.map = tex;
    this.hatMat.needsUpdate = true;
    this.hat.visible = true;
  }

  async load(): Promise<void> {
    const base = import.meta.env.BASE_URL;
    this.meta = await (await fetch(`${base}assets/player/atlas.json`)).json();
    this.img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = `${base}assets/player/atlas.png`;
    });
    this.ready = true;
    this.setHoodie(this.hoodie);
    this.setFrame('front_0', false);
  }

  private variant(color: string): THREE.Texture {
    const key = `${color}|${this.skin}`;
    let t = this.variants.get(key);
    if (!t) {
      t = toTexture(applySkin(recolor(this.img, color), this.skin));
      this.variants.set(key, t);
    }
    return t;
  }

  setHoodie(color: string): void {
    this.hoodie = color;
    if (!this.ready) return;
    if (color === 'rainbow') {
      this.rainbow = RAINBOW.map((c) => this.variant(c));
      this.mat.map = this.rainbow[0];
    } else {
      this.rainbow = [];
      this.mat.map = this.variant(color);
    }
    this.mat.needsUpdate = true;
  }

  setAura(color: string): void {
    this.auraColor = color;
    this.auraRainbow = color === 'rainbow';
    this.aura.visible = color !== 'none';
    if (color !== 'none' && !this.auraRainbow) this.auraMat.color.set(color);
  }

  private setFrame(name: string, flip: boolean, bob = 0): void {
    const f = this.meta.frames[name];
    if (!f || !this.mat.map) return;
    const tex = this.mat.map;
    tex.repeat.set(f.w / this.meta.width, f.h / this.meta.height);
    tex.offset.set(f.x / this.meta.width, 1 - (f.y + f.h) / this.meta.height);
    const w = f.w * SCALE;
    const h = f.h * SCALE * BILLBOARD_Y;
    const s = flip ? -1 : 1;
    this.mesh.scale.set(w * s, h, 1);
    this.mesh.position.set(-f.anchorX * w * s, bob, 0);
    // Chapeau posé sur le haut de la tête (le haut de la frame = haut des cheveux).
    // Correctif : il était placé DERRIÈRE le sprite pour les frames de dos (marche vers le haut) et disparaissait.
    this.hat.position.set(0.02 * s, bob + h - 0.2, 0.04);
    this.hat.scale.x = s;
    // accessoire : de face au centre, de profil décalé vers l'avant ; masqué de dos
    const side = name.startsWith('side') || name.startsWith('attack') || name.startsWith('hit');
    this.acc.visible = !!this.accMat.map && !name.startsWith('back');
    this.acc.position.set((side ? 0.09 : 0.02) * s, bob + h - ACC_DY * BILLBOARD_Y, 0.05);
    this.acc.scale.x = side ? s * 0.6 : s;
  }

  play(mode: 'attack' | 'hit', dirX?: number): void {
    this.mode = mode;
    this.modeT = 0;
    if (dirX) this.lastHoriz = dirX > 0 ? 1 : -1;
  }

  /** move : direction écran du déplacement (ou 0,0) */
  update(dt: number, move: { x: number; y: number }): void {
    if (!this.ready) return;
    this.t += dt;
    if (this.rainbow.length) {
      const tex = this.rainbow[Math.floor(this.t * 6) % this.rainbow.length];
      if (this.mat.map !== tex) {
        this.mat.map = tex;
        this.mat.needsUpdate = true;
      }
    }
    if (this.auraColor !== 'none') {
      this.auraMat.opacity = 0.45 + 0.25 * Math.sin(this.t * 4);
      this.aura.scale.setScalar(1 + 0.08 * Math.sin(this.t * 4));
      if (this.auraRainbow) this.auraMat.color.setHSL((this.t * 0.4) % 1, 0.9, 0.6);
    }
    const moving = move.x !== 0 || move.y !== 0;
    if (moving) {
      this.facing = move;
      if (Math.abs(move.x) > 0.3) this.lastHoriz = move.x > 0 ? 1 : -1;
    }
    if (this.mode === 'attack' || this.mode === 'hit') {
      this.modeT += dt;
      const dur = this.mode === 'attack' ? 0.3 : 0.45;
      if (this.modeT >= dur) this.mode = 'idle';
      else {
        const i = Math.min(2, Math.floor((this.modeT / dur) * 3));
        this.setFrame(`${this.mode}_${i}`, this.lastHoriz < 0);
        return;
      }
    }
    this.mode = moving ? 'walk' : 'idle';
    if (moving) this.animT += dt;
    const step = Math.floor(this.animT * 8);
    const bob = moving ? Math.abs(Math.sin(this.animT * 12)) * 0.07 : 0;
    const { x, y } = this.facing;
    const ang = Math.atan2(y, x); // 0 = droite, PI/2 = haut
    const sector = Math.round(ang / (Math.PI / 4)); // -4..4
    switch (sector) {
      case 2: this.setFrame('back_0', moving && step % 2 === 1, bob); break; // haut
      case 1: this.setFrame(moving ? `back_side_${step % 4}` : 'back_side_0', false, bob); break;
      case 3: this.setFrame(moving ? `back_side_${step % 4}` : 'back_side_0', true, bob); break;
      case 0: this.setFrame(moving ? `side_f_${step % 2}` : 'side_f_0', false, bob); break;
      case 4: case -4: this.setFrame(moving ? `side_f_${step % 2}` : 'side_f_0', true, bob); break;
      case -1: this.setFrame('front_2', true, bob); break;
      case -3: this.setFrame('front_2', false, bob); break;
      default: this.setFrame(moving ? `front_${step % 2}` : 'front_0', false, bob); break; // bas
    }
  }
}
