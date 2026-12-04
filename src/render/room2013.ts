import * as THREE from 'three';
import { hackerFloor, screenTexture } from '../boss/arenaDecor';
import { HALF, WALL_H } from './roomBuilder';
import { labelTexture } from './textures';

/** Couleurs des murs de la salle 2013 (ambiance « surveillance »). */
export const WALLS_2013: [string, string] = ['#16202a', '#1c1a26'];

const lam = (c: string) => new THREE.MeshLambertMaterial({ color: c });
const basic = (c: string) => new THREE.MeshBasicMaterial({ color: c });

/**
 * Décor dédié à 2013, l'année des révélations d'Edward Snowden :
 * caméras de surveillance qui suivent le joueur, écrans d'interception, dossiers classifiés,
 * bannière et balayage laser au sol. Renvoie la fonction d'animation.
 */
export function decorate2013(g: THREE.Group, playerPos: () => THREE.Vector3): (t: number) => void {
  const ticks: ((t: number) => void)[] = [];
  const W = HALF - 0.05;

  // sol « hacker vert », le même que l'arène du boss Snowden (continuité visuelle avec l'année clé)
  const floor = hackerFloor({ cables: false, rug: false, glows: [[-4.2, -2.8, 1.8], [-0.9, -4.4, 1.8], [0.4, 0.6, 3.0], [4.2, 2.2, 1.6]] });
  g.add(floor.group);
  ticks.push(floor.tick);

  // bannière au-dessus de la porte de sortie
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.6),
    new THREE.MeshBasicMaterial({ map: labelTexture('2013 · L’ANNÉE SNOWDEN', '#ffdede', 'rgba(120,10,10,0.92)') }));
  banner.position.set(-1.6, WALL_H - 0.45, -W + 0.02);
  g.add(banner);

  // caméras de surveillance : elles suivent le joueur
  const cams: { pivot: THREE.Group; led: THREE.Mesh }[] = [];
  const camAt = (x: number, z: number, y: number) => {
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.12), lam('#2a2a30'));
    mount.position.set(x, y + 0.15, z);
    g.add(mount);
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.6), lam('#d8dce4'));
    body.position.z = 0.25;
    pivot.add(body);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12), basic('#111'));
    lens.rotation.x = Math.PI / 2;
    lens.position.z = 0.57;
    pivot.add(lens);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), basic('#ff2020'));
    led.position.set(0.09, 0.09, 0.5);
    pivot.add(led);
    g.add(pivot);
    cams.push({ pivot, led });
  };
  camAt(-W + 0.2, -W + 0.2, WALL_H - 0.5);
  camAt(-W + 0.2, 2.2, WALL_H - 0.6);
  camAt(4.6, -W + 0.2, WALL_H - 0.6);
  ticks.push((t) => {
    const p = playerPos();
    for (const [i, c] of cams.entries()) {
      const target = new THREE.Vector3(p.x, 1.0, p.z);
      c.pivot.lookAt(target);
      c.led.visible = Math.sin(t * 4 + i) > 0;
    }
  });

  // écrans d'interception (mur vert et mur du fond)
  const screen = (x: number, y: number, z: number, onLeft: boolean, kind: 'code' | 'cam' | 'news', w: number, h: number) => {
    const s = screenTexture('#7affb0', '#03160c', kind);
    ticks.push(s.tick);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(onLeft ? 0.1 : w + 0.12, h + 0.12, onLeft ? w + 0.12 : 0.1), lam('#0c0c10'));
    frame.position.set(x, y, z);
    g.add(frame);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: s.tex }));
    m.position.set(x + (onLeft ? 0.06 : 0), y, z + (onLeft ? 0 : 0.06));
    if (onLeft) m.rotation.y = Math.PI / 2;
    g.add(m);
  };
  screen(-W, 3.3, -0.7, true, 'cam', 1.2, 0.7);
  screen(-W, 3.3, 3.6, true, 'code', 1.0, 0.6);
  screen(1.0, 3.3, -W, false, 'code', 1.0, 0.6);
  screen(4.4, 2.6, -W, false, 'cam', 1.0, 0.6);

  // dossiers classifiés empilés + tampon rouge
  const files = (x: number, z: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.4), lam(i % 2 ? '#d8c890' : '#c8a860'));
      f.position.set(x + (i % 2) * 0.04, 0.04 + i * 0.08, z);
      f.rotation.y = (i * 0.37) % 0.4;
      g.add(f);
    }
    const stamp = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.12), basic('#b81e24'));
    stamp.rotation.x = -Math.PI / 2;
    stamp.position.set(x, 0.09 + n * 0.08, z);
    g.add(stamp);
  };
  files(-2.6, -5.1, 5);
  files(5.0, 0.2, 3);
  files(1.8, 4.9, 4);

  // balayage laser rouge au sol + lumière froide
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, 0.08), new THREE.MeshBasicMaterial({ color: '#ff3030', transparent: true, opacity: 0.6, depthWrite: false }));
  scan.rotation.x = -Math.PI / 2;
  scan.position.y = 0.02;
  g.add(scan);
  ticks.push((t) => { scan.position.z = -HALF + ((t * 1.6) % (HALF * 2)); });
  const cold = new THREE.PointLight('#5ad0ff', 3, 10);
  cold.position.set(-2, 3.2, -2);
  g.add(cold);
  ticks.push((t) => { cold.intensity = 2.6 + Math.sin(t * 2.2) * 0.6; });

  return (t) => ticks.forEach((f) => f(t));
}
