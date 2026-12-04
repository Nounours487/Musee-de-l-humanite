import * as THREE from 'three';
import {
  doorTexture, floorTexture, labelTexture, rugTexture, toTexture, wainscotTexture, wallTexture,
} from './textures';
import { BILLBOARD_Y } from './engine';
import { glassSheen, roomAtmosphere, softShadow, wallSconces, type SconceLayout } from './polish';

/** Dimensions communes à toutes les salles (Hub, musée, arène, casino, shop). */
export const HALF = 6;
export const WALL_H = 4.2;
export const BACK_DOOR_X = 2.5;
export const FRONT_DOOR_X = -2.5;
export const SMALL_DOOR_Z = 3.2;
export const GREEN = '#2c5a34';
export const BORDEAUX = '#6e1a28';

export interface Box2 { minX: number; maxX: number; minZ: number; maxZ: number }

export interface DoorHandle {
  group: THREE.Group;
  setLocked(locked: boolean): void;
}

const lam = (color: string | THREE.Texture, extra: THREE.MeshLambertMaterialParameters = {}) =>
  typeof color === 'string'
    ? new THREE.MeshLambertMaterial({ color, ...extra })
    : new THREE.MeshLambertMaterial({ map: color, ...extra });

function box(w: number, h: number, d: number, mat: THREE.Material | THREE.Material[]): THREE.Mesh {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
}

const WOOD = '#7a4524';
const WOOD_DARK = '#4c2914';
const TRIM = '#9a5a30';

function lightPatchTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, 'rgba(255,230,170,0.55)');
  g.addColorStop(1, 'rgba(255,230,170,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(44, 0);
  ctx.lineTo(64, 64);
  ctx.lineTo(0, 64);
  ctx.fill();
  return toTexture(c);
}

/** Double porte ouverte. Repère local : porte dans le plan XY, intérieur de la salle vers +Z. */
function doubleDoor(foreground = false): DoorHandle {
  const g = new THREE.Group();
  const W = 2.4;
  const H = 3.0;
  const frameMat = lam(TRIM);
  // ouverture lumineuse (couloir)
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H),
    new THREE.MeshBasicMaterial({ color: '#f6e2b0', side: THREE.DoubleSide, transparent: foreground, opacity: foreground ? 0.28 : 1, depthWrite: !foreground }),
  );
  glow.position.set(0, H / 2, -0.02);
  g.add(glow);
  const corridor = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.4, H - 0.9), new THREE.MeshBasicMaterial({ color: '#fff3d6', side: THREE.DoubleSide }));
  corridor.position.set(0, (H - 0.9) / 2 + 0.3, -0.03);
  if (!foreground) g.add(corridor);
  // montants + linteau sculpté
  for (const s of [-1, 1]) {
    const post = box(0.22, H + 0.1, 0.32, frameMat);
    post.position.set(s * (W / 2 + 0.11), (H + 0.1) / 2, 0);
    g.add(post);
  }
  const lintel = box(W + 0.8, 0.45, 0.42, frameMat);
  lintel.position.set(0, H + 0.3, 0);
  g.add(lintel);
  const carving = box(W + 0.2, 0.14, 0.44, lam('#b8743e'));
  carving.position.set(0, H + 0.3, 0.01);
  g.add(carving);
  // battants ouverts vers l'intérieur
  const leafMat = [lam(WOOD_DARK), lam(WOOD_DARK), lam(WOOD_DARK), lam(WOOD_DARK), lam(doorTexture()), lam(doorTexture())];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * (W / 2), 0, 0.05);
    const leaf = box(W / 2 - 0.04, H - 0.05, 0.08, leafMat);
    leaf.position.set(-s * (W / 4), (H - 0.05) / 2, 0);
    pivot.add(leaf);
    pivot.rotation.y = s * 1.25;
    g.add(pivot);
  }
  // barrière « voile de l'oubli » (porte verrouillée)
  const barrierMat = new THREE.MeshBasicMaterial({ color: '#9b6bff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  const barrier = new THREE.Mesh(new THREE.PlaneGeometry(W, H), barrierMat);
  barrier.position.set(0, H / 2, 0.08);
  barrier.visible = false;
  g.add(barrier);
  // flaque de lumière au sol
  const patch = new THREE.Mesh(
    new THREE.PlaneGeometry(W + 1.6, 3.2),
    new THREE.MeshBasicMaterial({ map: lightPatchTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  patch.rotation.x = -Math.PI / 2;
  patch.position.set(0, 0.012, 1.6);
  g.add(patch);
  g.userData.barrier = barrier;
  return {
    group: g,
    setLocked(locked: boolean) {
      barrier.visible = locked;
      patch.visible = !locked;
    },
  };
}

/** Petite porte du Hall (mur vert) : battant monté sur charnière + seuil lumineux visible quand elle s'ouvre. */
export interface SmallDoorHandle { group: THREE.Group; setOpen: (k: number) => void }
function smallDoor(): SmallDoorHandle {
  const g = new THREE.Group();
  const frame = lam(TRIM);
  for (const s of [-1, 1]) {
    const post = box(0.14, 2.3, 0.2, frame);
    post.position.set(s * 0.62, 1.15, 0);
    g.add(post);
  }
  const top = box(1.4, 0.16, 0.22, frame);
  top.position.set(0, 2.36, 0);
  g.add(top);
  // ouverture : lumière chaude du dehors (cachée par le battant tant que la porte est fermée)
  const lightMat = new THREE.MeshBasicMaterial({ color: '#ffe6b0', transparent: true, opacity: 0 });
  const doorway = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.2), lightMat);
  doorway.position.set(0, 1.1, 0.005);
  g.add(doorway);
  const spillMat = new THREE.MeshBasicMaterial({ color: '#ffd890', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.6), spillMat);
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(0, 0.015, 1.35);
  g.add(spill);
  const pivot = new THREE.Group();
  pivot.position.set(-0.55, 0, 0.02);
  const leaf = box(1.1, 2.2, 0.08, [lam(WOOD_DARK), lam(WOOD_DARK), lam(WOOD_DARK), lam(WOOD_DARK), lam(doorTexture()), lam(doorTexture())]);
  leaf.position.set(0.55, 1.1, 0);
  pivot.add(leaf);
  g.add(pivot);
  return {
    group: g,
    setOpen: (k) => {
      pivot.rotation.y = -k * 1.75; // s'ouvre vers l'intérieur de la salle
      lightMat.opacity = Math.min(1, k * 1.6);
      spillMat.opacity = 0.35 * k;
    },
  };
}

export interface ShellOptions {
  frontDoor?: boolean;
  backDoor?: boolean;
  smallDoor?: boolean;
  leftColor?: string;
  rightColor?: string;
  /** Appliques murales (jamais dans les arènes de boss ni chez Snowden). */
  sconces?: SconceLayout;
}

export interface Shell {
  group: THREE.Group;
  colliders: Box2[];
  backDoor?: DoorHandle;
  frontDoor?: DoorHandle;
  smallDoor?: SmallDoorHandle;
  update(t: number): void;
}

/** Coquille de salle : sol en parquet, mur vert (gauche) et bordeaux (droite), lambris, portes. */
export function buildShell(opts: ShellOptions): Shell {
  const g = new THREE.Group();
  const colliders: Box2[] = [];
  const S = HALF * 2;
  const T = 0.25;

  // sol épais
  const floorTop = lam(floorTexture());
  const side = lam('#8a522a');
  const floor = box(S, 0.5, S, [side, side, floorTop, side, side, side]);
  floor.position.y = -0.25;
  g.add(floor);
  const rim = box(S + 0.3, 0.12, S + 0.3, lam('#5a3119'));
  rim.position.y = -0.56;
  g.add(rim);

  const left = opts.leftColor ?? GREEN;
  const right = opts.rightColor ?? BORDEAUX;
  // mur gauche (vert) en x = -HALF
  const wl = box(T, WALL_H, S + T, [lam(left), lam(left), lam(TRIM), lam(left), lam(left), lam(left)]);
  (wl.material as THREE.MeshLambertMaterial[])[0] = lam(wallTexture(left));
  wl.position.set(-HALF - T / 2, WALL_H / 2, -T / 2);
  g.add(wl);
  // mur droit (bordeaux) en z = -HALF
  const wr = box(S + T, WALL_H, T, [lam(right), lam(right), lam(TRIM), lam(right), lam(wallTexture(right)), lam(right)]);
  wr.position.set(-T / 2, WALL_H / 2, -HALF - T / 2);
  g.add(wr);
  // chapeaux de murs
  const capMat = lam('#a8683a');
  const capL = box(T + 0.12, 0.14, S + T + 0.12, capMat);
  capL.position.set(-HALF - T / 2, WALL_H + 0.07, -T / 2);
  g.add(capL);
  const capR = box(S + T + 0.12, 0.14, T + 0.12, capMat);
  capR.position.set(-T / 2, WALL_H + 0.07, -HALF - T / 2);
  g.add(capR);
  // lambris
  const wains = lam(wainscotTexture());
  const wtop = lam('#a5643a');
  const lw = box(0.08, 1.15, S, [wains, wains, wtop, wains, wains, wains]);
  lw.position.set(-HALF + 0.04, 0.575, 0);
  g.add(lw);
  const rw = box(S, 1.15, 0.08, [wains, wains, wtop, wains, wains, wains]);
  rw.position.set(0, 0.575, -HALF + 0.04);
  g.add(rw);
  for (const [w, d, x, z] of [[0.14, S, -HALF + 0.07, 0], [S, 0.14, 0, -HALF + 0.07]] as const) {
    const rail = box(w, 0.08, d, lam('#b8743e'));
    rail.position.set(x, 1.18, z);
    g.add(rail);
  }

  let backDoor: DoorHandle | undefined;
  let frontDoor: DoorHandle | undefined;
  if (opts.backDoor) {
    backDoor = doubleDoor();
    backDoor.group.position.set(BACK_DOOR_X, 0, -HALF + 0.12);
    g.add(backDoor.group);
  }
  if (opts.frontDoor) {
    frontDoor = doubleDoor(true);
    frontDoor.group.position.set(FRONT_DOOR_X, 0, HALF - 0.1);
    frontDoor.group.rotation.y = Math.PI;
    g.add(frontDoor.group);
  }
  let small: SmallDoorHandle | undefined;
  if (opts.smallDoor) {
    small = smallDoor();
    small.group.position.set(-HALF + 0.12, 0, SMALL_DOOR_Z);
    small.group.rotation.y = Math.PI / 2;
    g.add(small.group);
  }

  // lumières chaudes : ambiance + lumière "ciel/sol" (léger dégradé vertical) + soleil
  g.add(new THREE.AmbientLight('#ffe8cc', 1.25));
  g.add(new THREE.HemisphereLight('#fff4e0', '#5a3018', 0.65));
  const sun = new THREE.DirectionalLight('#fff0d0', 1.6);
  sun.position.set(6, 10, 8);
  g.add(sun);
  // finitions : occlusion au pied des murs, flaque de lumière, poussière
  const atmos = roomAtmosphere(g, { half: HALF, wallH: WALL_H });
  const sconces = opts.sconces ? wallSconces(g, HALF, opts.sconces) : null;

  return {
    group: g,
    colliders,
    backDoor,
    frontDoor,
    smallDoor: small,
    update(t: number) {
      atmos(t);
      sconces?.(t);
      for (const d of [backDoor, frontDoor]) {
        const b = d?.group.userData.barrier as THREE.Mesh | undefined;
        if (b?.visible) (b.material as THREE.MeshBasicMaterial).opacity = 0.4 + 0.2 * Math.sin(t * 3);
      }
    },
  };
}

export function bench(x: number, z: number, alongX: boolean): { mesh: THREE.Group; box: Box2 } {
  const g = new THREE.Group();
  const w = 1.7;
  const d = 0.5;
  const seat = box(alongX ? w : d, 0.14, alongX ? d : w, lam('#8f5530'));
  seat.position.y = 0.48;
  g.add(seat);
  const legMat = lam(WOOD_DARK);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = box(0.1, 0.42, 0.1, legMat);
    const lx = alongX ? sx * (w / 2 - 0.12) : sx * (d / 2 - 0.08);
    const lz = alongX ? sz * (d / 2 - 0.08) : sz * (w / 2 - 0.12);
    leg.position.set(lx, 0.21, lz);
    g.add(leg);
  }
  g.add(softShadow(alongX ? w + 0.5 : d + 0.5, alongX ? d + 0.5 : w + 0.5, 0.4));
  g.position.set(x, 0, z);
  const hw = (alongX ? w : d) / 2;
  const hd = (alongX ? d : w) / 2;
  return { mesh: g, box: { minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd } };
}

export function rug(x: number, z: number, w: number, d: number, main: string, accent: string): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lam(rugTexture(main, accent)));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.01, z);
  return m;
}

export interface ExhibitView {
  group: THREE.Group;
  box: Box2;
  setImage(img: HTMLCanvasElement | HTMLImageElement): void;
  setState(state: 'new' | 'seen' | 'card'): void;
  update(t: number): void;
}

/** Présentoir : socle + cadre doré tourné vers la caméra. */
export function exhibitStand(x: number, z: number): ExhibitView {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const pedestal = box(0.9, 0.9, 0.9, [lam(WOOD), lam(WOOD), lam('#c9a24a'), lam(WOOD), lam(WOOD), lam(WOOD)]);
  pedestal.position.y = 0.45;
  g.add(pedestal);
  const base = box(1.05, 0.1, 1.05, lam(WOOD_DARK));
  base.position.y = 0.05;
  g.add(base);
  g.add(softShadow(1.9, 1.9, 0.5));
  const panel = new THREE.Group();
  panel.position.y = 1.65;
  panel.rotation.y = Math.PI / 4;
  panel.scale.y = BILLBOARD_Y;
  const frame = box(1.3, 1.3, 0.08, lam('#c9a24a'));
  panel.add(frame);
  const picMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.12), picMat);
  pic.position.z = 0.05;
  panel.add(pic);
  // reflet de vitre qui balaie le tableau de temps en temps
  const sheen = glassSheen(1.12, 1.12);
  sheen.mesh.position.z = 0.06;
  panel.add(sheen.mesh);
  const stem = box(0.08, 0.5, 0.08, lam('#c9a24a'));
  stem.position.y = 1.05;
  g.add(stem);
  g.add(panel);
  // gemme d'état au-dessus
  const gemMat = new THREE.MeshBasicMaterial({ color: '#ffe36a' });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), gemMat);
  gem.position.y = 2.75;
  g.add(gem);
  const h = 0.55;
  return {
    group: g,
    box: { minX: x - h, maxX: x + h, minZ: z - h, maxZ: z + h },
    setImage(img) {
      picMat.map = toTexture(img);
      picMat.needsUpdate = true;
    },
    setState(state) {
      gem.visible = state !== 'seen';
      gemMat.color.set(state === 'card' ? '#5affc8' : '#ffe36a');
    },
    update(t) {
      gem.rotation.y = t * 2;
      sheen.update(t, x + z);
      gem.position.y = 2.75 + Math.sin(t * 3 + x) * 0.08;
    },
  };
}

export function armoire(x: number, z: number): { mesh: THREE.Group; box: Box2 } {
  const g = new THREE.Group();
  const front = lam(doorTexture());
  const body = box(0.9, 2.7, 1.8, [front, lam(WOOD), lam('#a8683a'), lam(WOOD), lam(WOOD), lam(WOOD)]);
  body.position.y = 1.35;
  g.add(body);
  const crown = box(1.0, 0.2, 1.95, lam('#a8683a'));
  crown.position.y = 2.8;
  g.add(crown);
  g.add(softShadow(1.7, 2.6, 0.45));
  const split = box(0.92, 2.3, 0.04, lam(WOOD_DARK));
  split.position.set(0.0, 1.35, 0);
  g.add(split);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.4), new THREE.MeshBasicMaterial({ map: labelTexture('VESTIAIRE'), transparent: true }));
  sign.position.set(0.9, 3.3, 0.4);
  sign.rotation.y = Math.PI / 4;
  sign.scale.y = BILLBOARD_Y;
  g.add(sign);
  g.position.set(x, 0, z);
  return { mesh: g, box: { minX: x - 0.5, maxX: x + 0.5, minZ: z - 0.95, maxZ: z + 0.95 } };
}

export function slotMachine(x: number, z: number, color: string, label: string): { mesh: THREE.Group; box: Box2 } {
  const g = new THREE.Group();
  const body = box(1.0, 1.9, 0.8, lam(color));
  body.position.y = 0.95;
  g.add(body);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.5), new THREE.MeshBasicMaterial({ color: '#fff6c8' }));
  screen.position.set(0, 1.35, 0.41);
  g.add(screen);
  for (let i = 0; i < 3; i++) {
    const reel = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.36), new THREE.MeshBasicMaterial({ color: ['#e04040', '#40a0e0', '#40c060'][i] }));
    reel.position.set(-0.24 + i * 0.24, 1.35, 0.42);
    g.add(reel);
  }
  const lever = box(0.06, 0.6, 0.06, lam('#c9c9c9'));
  lever.position.set(0.56, 1.3, 0);
  g.add(lever);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), lam('#e04040'));
  knob.position.set(0.56, 1.62, 0);
  g.add(knob);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.26), new THREE.MeshBasicMaterial({ map: labelTexture(label), transparent: true }));
  sign.position.set(0, 2.15, 0.2);
  sign.scale.y = BILLBOARD_Y;
  g.add(sign);
  g.rotation.y = Math.PI / 4;
  g.position.set(x, 0, z);
  return { mesh: g, box: { minX: x - 0.6, maxX: x + 0.6, minZ: z - 0.6, maxZ: z + 0.6 } };
}

export function counter(x: number, z: number, label: string): { mesh: THREE.Group; box: Box2 } {
  const g = new THREE.Group();
  g.add(softShadow(4.0, 1.7, 0.45));
  const body = box(3.2, 1.1, 0.9, [lam(WOOD), lam(WOOD), lam('#c9a24a'), lam(WOOD), lam(wainscotTexture()), lam(WOOD)]);
  body.position.y = 0.55;
  g.add(body);
  for (let i = 0; i < 4; i++) {
    const item = box(0.3, 0.3, 0.3, lam(['#e04040', '#40a0e0', '#e0c040', '#40c060'][i]));
    item.position.set(-1.1 + i * 0.7, 1.25, 0);
    item.rotation.y = i;
    g.add(item);
  }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.42), new THREE.MeshBasicMaterial({ map: labelTexture(label), transparent: true }));
  sign.position.set(0, 2.1, 0);
  sign.scale.y = BILLBOARD_Y;
  sign.rotation.y = Math.PI / 4;
  g.add(sign);
  g.position.set(x, 0, z);
  return { mesh: g, box: { minX: x - 1.7, maxX: x + 1.7, minZ: z - 0.55, maxZ: z + 0.55 } };
}
