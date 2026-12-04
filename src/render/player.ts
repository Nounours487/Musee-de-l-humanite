import * as THREE from 'three';
import { BILLBOARD_Y } from './engine';
import { radialGlow, softShadow } from './polish';
import { toTexture } from './textures';
import { artBottomRow, getAccessory, getHat, hatCanvas, hatFit } from '../data/hats';
import { applySkin, getSkin } from '../data/skins';

import { characterAtlas, type AtlasMeta, type HeadMetric } from './characterAtlas';
import { getCharacter, type CharacterDef } from '../data/characters';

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
function recolor(img: HTMLImageElement | HTMLCanvasElement, target: string): HTMLCanvasElement {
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

/** Ligne des yeux, sous le haut du crâne, en largeurs de tête. */
const ACC_EYE = 0.86;

/** Palette "8-bit" de l'aura secrète (easter egg). */
export const KONAMI = ['#3dff8a', '#ff3df0', '#3dd8ff', '#ffe03d'];
const RAINBOW = ['#e03030', '#e09020', '#d8d020', '#30c040', '#3070e0', '#8a40d8'];

export class PlayerSprite {
  root = new THREE.Group();
  private bill = new THREE.Group();
  private mesh: THREE.Mesh;
  private mat: THREE.MeshBasicMaterial;
  private meta!: AtlasMeta;
  private img!: HTMLImageElement | HTMLCanvasElement;
  private baseImg!: HTMLImageElement;
  private baseMeta!: AtlasMeta;
  private heads: Record<string, HeadMetric> = {};
  private char: CharacterDef = getCharacter(undefined);
  private sx = 1;
  private sy = 1;
  private frameName = 'front_0';
  private frameFlip = false;
  private hatBottom = 23;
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
  private auraKonami = false;
  private hatMat: THREE.MeshBasicMaterial;
  private t = 0;
  private animT = 0;
  private mode: PlayerMode = 'idle';
  private modeT = 0;
  private facing = { x: 0, y: -1 };
  private lastHoriz = 1;
  /** petits nuages de poussière laissés à chaque pas (position monde mémorisée) */
  private puffs: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; age: number; wx: number; wz: number }[] = [];
  private lastStep = -1;
  ready = false;

  constructor() {
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.translate(0.5, 0.5, 0);
    this.mat = new THREE.MeshBasicMaterial({ transparent: false, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.bill.rotation.y = Math.PI / 4;
    this.bill.add(this.mesh);
    this.root.add(this.bill);
    // ombre douce (dégradé) sous le personnage
    const shadow = softShadow(0.95, 0.8, 0.55, 0.02);
    this.root.add(shadow);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: radialGlow(), color: '#f4e6c8', transparent: true, opacity: 0, depthWrite: false });
      const pm = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.22), mat);
      pm.rotation.x = -Math.PI / 2;
      pm.position.y = 0.025;
      pm.visible = false;
      this.root.add(pm);
      this.puffs.push({ m: pm, mat, age: 9, wx: 0, wz: 0 });
    }
    this.auraMat = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    this.aura = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.62, 24), this.auraMat);
    this.aura.rotation.x = -Math.PI / 2;
    this.aura.position.y = 0.03;
    this.aura.visible = false;
    this.root.add(this.aura);
    // Rendu opaque (alphaTest) comme le corps, légèrement décalé vers la caméra : le chapeau ne passe jamais derrière la tête.
    this.hatMat = new THREE.MeshBasicMaterial({ transparent: false, alphaTest: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.hat = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.hatMat);
    this.hat.visible = false;
    this.hat.renderOrder = 2;
    this.bill.add(this.hat);
    // accessoire de visage (lunettes, moustache…) : visible de face et de profil
    this.accMat = new THREE.MeshBasicMaterial({ transparent: false, alphaTest: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.acc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.accMat);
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

  /** Aperçu 2D (vestiaire) : personnage de face avec sweat, skin, chapeau et accessoire — mêmes règles d'ajustement qu'en jeu. */
  async preview(o: { hoodie: string; skin?: string; hat?: string; accessory?: string; aura?: string; character?: string }, scale = 2): Promise<HTMLCanvasElement | null> {
    if (!this.baseImg) return null;
    const def = getCharacter(o.character ?? this.char.id);
    const atlas = await characterAtlas(def, this.baseImg, this.baseMeta);
    const f = atlas.meta.frames.front_0;
    const hd = atlas.heads.front_0;
    const color = def.kind === 'sprite' ? '#c8282a' : o.hoodie === 'rainbow' ? RAINBOW[Math.floor(performance.now() / 300) % RAINBOW.length] : o.hoodie;
    const src = applySkin(recolor(atlas.canvas, color), o.skin);
    const [sx, sy] = def.scale ?? [1, 1];
    const kx = scale * sx, ky = scale * sy;
    const pad = 34;
    const c = document.createElement('canvas');
    c.width = Math.round((f.w + pad * 2) * scale * 1.1);
    c.height = Math.round((Math.max(f.h, 156) * sy + pad * 1.4) * scale);
    const x = c.getContext('2d')!;
    x.imageSmoothingEnabled = def.kind === 'sprite';
    const ox = (c.width - f.w * kx) / 2, oy = c.height - f.h * ky - 8 * scale;
    if (o.aura && o.aura !== 'none') {
      x.strokeStyle = o.aura === 'rainbow' ? RAINBOW[Math.floor(performance.now() / 200) % RAINBOW.length] : o.aura === 'konami' ? KONAMI[Math.floor(performance.now() / 170) % KONAMI.length] : o.aura;
      x.lineWidth = 5 * scale; x.globalAlpha = 0.7;
      x.beginPath(); x.ellipse(ox + f.anchorX * f.w * kx, oy + f.h * ky - 3 * scale, f.w * 0.5 * kx, 8 * scale, 0, 0, Math.PI * 2); x.stroke();
      x.globalAlpha = 1;
    }
    x.globalAlpha = getSkin(o.skin)?.opacity ?? 1;
    x.drawImage(src, f.x, f.y, f.w, f.h, ox, oy, f.w * kx, f.h * ky);
    x.globalAlpha = 1;
    x.imageSmoothingEnabled = false;
    const hx = ox + hd.cx * kx, top = oy + hd.top * ky;
    if (o.accessory && getAccessory(o.accessory) && !def.sprite?.noFace) {
      const wp = hd.w * 1.05;
      x.drawImage(hatCanvas(o.accessory), hx - (wp * kx) / 2, top + ACC_EYE * hd.w * ky - (wp * 0.75 * ky) / 2, wp * kx, wp * 0.75 * ky);
    }
    if (o.hat && getHat(o.hat)) {
      const fit = hatFit(o.hat);
      const cv = hatCanvas(o.hat);
      const wp = hd.w * fit.scale, hp = wp * 0.75;
      const line = top + fit.sink * hd.w * ky;
      x.drawImage(cv, hx + (fit.dx ?? 0) * hd.w * kx - (wp * kx) / 2, line - ((artBottomRow(cv) + 1) / 24) * hp * ky, wp * kx, hp * ky);
    }
    return c;
  }

  /** Chapeau porté (id de hats.ts) ou 'hat-aucun'. */
  setHat(id: string | undefined): void {
    this.hatId = id ?? 'hat-aucun';
    if (!id || id === 'hat-aucun' || !getHat(id)) { this.hat.visible = false; return; }
    const cv = hatCanvas(id);
    this.hatBottom = artBottomRow(cv);
    this.hatMat.map = toTexture(cv);
    this.hatMat.needsUpdate = true;
    this.hat.visible = true;
    if (this.ready) this.setFrame(this.frameName, this.frameFlip);
  }

  /** Personnage jouable (data/characters.ts) : reconstruit l'atlas, garde sweat, skin et chapeau. */
  async setCharacter(id: string | undefined): Promise<void> {
    const def = getCharacter(id);
    this.char = def;
    if (!this.baseImg) return;
    const atlas = await characterAtlas(def, this.baseImg, this.baseMeta);
    if (this.char !== def) return; // changé entre-temps
    this.img = atlas.canvas;
    this.meta = atlas.meta;
    this.heads = atlas.heads;
    [this.sx, this.sy] = def.scale ?? [1, 1];
    this.variants.forEach((t) => t.dispose());
    this.variants.clear();
    this.ready = true;
    this.setHoodie(this.hoodie);
    this.setFrame(this.frameName, this.frameFlip);
  }

  get characterId() { return this.char.id; }

  async load(): Promise<void> {
    const base = import.meta.env.BASE_URL;
    this.baseMeta = await (await fetch(`${base}assets/player/atlas.json`)).json();
    this.baseImg = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = `${base}assets/player/atlas.png`;
    });
    await this.setCharacter(this.char.id);
  }

  private variant(color: string): THREE.Texture {
    const key = `${color}|${this.skin}`;
    let t = this.variants.get(key);
    if (!t) {
      // les personnages "sprite" (pingouin, Hacker, Robot) gardent leurs couleurs : seul le skin s'applique
      const src = this.char.kind === 'sprite' ? recolor(this.img, '#c8282a') : recolor(this.img, color);
      t = toTexture(applySkin(src, this.skin));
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
    this.auraKonami = color === 'konami';
    this.aura.visible = color !== 'none';
    if (color !== 'none' && !this.auraRainbow && !this.auraKonami) this.auraMat.color.set(color);
  }

  private setFrame(name: string, flip: boolean, bob = 0): void {
    const f = this.meta.frames[name];
    if (!f || !this.mat.map) return;
    this.frameName = name;
    this.frameFlip = flip;
    const tex = this.mat.map;
    tex.repeat.set(f.w / this.meta.width, f.h / this.meta.height);
    tex.offset.set(f.x / this.meta.width, 1 - (f.y + f.h) / this.meta.height);
    // taille monde d'un pixel de la frame
    const pxX = SCALE * this.sx;
    const pxY = SCALE * this.sy * BILLBOARD_Y;
    const w = f.w * pxX;
    const h = f.h * pxY;
    const s = flip ? -1 : 1;
    this.mesh.scale.set(w * s, h, 1);
    this.mesh.position.set(-f.anchorX * w * s, bob, 0);
    const hd = this.heads[name] ?? { top: 0, cx: f.w * f.anchorX, w: 34 };
    const headX = (hd.cx - f.anchorX * f.w) * pxX * s;
    const topY = bob + h - hd.top * pxY;
    // Chapeau ajusté à la tête mesurée de chaque frame (largeur, hauteur du crâne, centre) ;
    // toujours devant le sprite (z > 0), y compris de dos, pour ne jamais disparaître.
    if (this.hat.visible) {
      const fit = hatFit(this.hatId);
      const wp = hd.w * fit.scale; // largeur du canvas 32 px, en pixels de frame
      const ww = wp * pxX, wh = wp * (24 / 32) * pxY;
      const lineY = topY - fit.sink * hd.w * pxY;
      this.hat.scale.set(ww * s, wh, 1);
      this.hat.position.set(headX + (fit.dx ?? 0) * hd.w * pxX * s, lineY - wh / 2 + ((this.hatBottom + 1) / 24) * wh, 0.05);
    }
    // accessoire de visage : de face au centre, de profil décalé vers l'avant et rétréci ; masqué de dos
    const side = name.startsWith('side') || name.startsWith('attack') || name.startsWith('hit');
    this.acc.visible = !!this.accMat.map && !name.startsWith('back') && !this.char.sprite?.noFace;
    if (this.acc.visible) {
      const wp = hd.w * 1.05;
      const ww = wp * pxX, wh = wp * (24 / 32) * pxY;
      this.acc.scale.set(ww * s * (side ? 0.62 : 1), wh, 1);
      this.acc.position.set(headX + (side ? 0.2 * hd.w * pxX * s : 0), topY - ACC_EYE * hd.w * pxY, 0.06);
    }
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
      if (this.auraKonami) this.auraMat.color.set(KONAMI[Math.floor(this.t * 6) % KONAMI.length]);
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
    // personnages sans animation de marche dédiée : dandinement / balancement
    // léger balancement du corps à chaque pas (personnages de l'atlas)
    if (this.char.kind !== 'sprite') this.bill.rotation.z = moving ? Math.sin(this.animT * 12) * 0.025 : 0;
    if (this.char.kind === 'sprite') this.bill.rotation.z = moving ? Math.sin(this.animT * (this.char.sprite?.waddle ? 14 : 9)) * (this.char.sprite?.waddle ? 0.12 : 0.05) : 0;
    const step = Math.floor(this.animT * 8);
    // poussière de pas : un petit nuage tous les deux pas, qui reste au sol et s'estompe
    if (moving && step !== this.lastStep && step % 2 === 0) {
      const p = this.puffs.reduce((a, b) => (b.age > a.age ? b : a));
      p.age = 0; p.wx = this.root.position.x; p.wz = this.root.position.z + 0.05;
    }
    this.lastStep = step;
    for (const p of this.puffs) {
      p.age += dt;
      const k = p.age / 0.55;
      p.m.visible = k < 1;
      if (k >= 1) continue;
      p.m.position.x = p.wx - this.root.position.x;
      p.m.position.z = p.wz - this.root.position.z;
      p.m.scale.setScalar(0.7 + k * 1.1);
      p.mat.opacity = 0.32 * (1 - k);
    }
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
      // diagonales vers le bas : alternance de deux frames (avant : une seule frame fixe → le personnage "glissait")
      case -1: this.setFrame(moving ? (step % 2 ? 'front_2' : 'front_1') : 'front_2', true, bob); break;
      case -3: this.setFrame(moving ? (step % 2 ? 'front_2' : 'front_1') : 'front_2', false, bob); break;
      default: this.setFrame(moving ? `front_${step % 2}` : 'front_0', false, bob); break; // bas
    }
  }
}
