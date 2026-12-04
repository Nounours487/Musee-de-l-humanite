import * as THREE from 'three';
import { HALF, WALL_H } from './roomBuilder';
import { toTexture } from './textures';

/** Panneau dont le texte est écrit retourné : il se lit à l'endroit… dans la salle à l'envers. */
function flippedSign(text: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.translate(256, 48);
  ctx.rotate(Math.PI);
  ctx.fillStyle = 'rgba(20,40,80,0.9)'; ctx.fillRect(0, 0, 256, 48);
  ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 3; ctx.strokeRect(2, 2, 252, 44);
  ctx.fillStyle = '#ffe2a0'; ctx.font = '600 22px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 25);
  return toTexture(c);
}

/**
 * Salle 6 à l'envers : la caméra est retournée (SceneHandle.flipped) ; ce décor ajoute
 * un lustre posé au sol (qui « pend » donc du plafond à l'écran), des panneaux lisibles à l'envers
 * et des lampes accrochées en haut des murs (qui deviennent des lampes « au sol »).
 */
export function decorateUpsideDown(g: THREE.Group): void {
  const gold = new THREE.MeshLambertMaterial({ color: '#d9b25a' });
  // lustre retourné, posé au sol
  const lustre = new THREE.Group();
  lustre.position.set(0.4, 0, -0.6);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6), gold);
  stem.position.y = 0.8;
  lustre.add(stem);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 16), gold);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.25;
  lustre.add(ring);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.22, 6), new THREE.MeshLambertMaterial({ color: '#f4ecd8' }));
    candle.position.set(Math.cos(a) * 0.55, 0.12, Math.sin(a) * 0.55);
    lustre.add(candle);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffb030' }));
    flame.position.set(Math.cos(a) * 0.55, 0.0, Math.sin(a) * 0.55);
    lustre.add(flame);
  }
  g.add(lustre);
  const glow = new THREE.PointLight('#ffc070', 3, 7);
  glow.position.set(0.4, 0.4, -0.6);
  g.add(glow);
  // panneaux qui se lisent dans le bon sens une fois la caméra retournée
  const sign = (text: string, x: number, y: number, z: number, onLeft: boolean) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.5), new THREE.MeshBasicMaterial({ map: flippedSign(text) }));
    m.position.set(x, y, z);
    if (onLeft) m.rotation.y = Math.PI / 2;
    g.add(m);
  };
  sign('SALLE À L’ENVERS', -HALF + 0.02, 0.9, 0.2, true);
  sign('Attention : le plafond', -1.4, 0.9, -HALF + 0.02, false);
  // lampes accrochées en haut des murs = au « sol » à l'écran
  for (const [x, z, onLeft] of [[-HALF + 0.1, -3.2, true], [-HALF + 0.1, 3.2, true], [-3.6, -HALF + 0.1, false], [4.6, -HALF + 0.1, false]] as const) {
    const lamp = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.35, 8, 1, true), new THREE.MeshLambertMaterial({ color: '#2f6a3a', side: THREE.DoubleSide }));
    lamp.position.set(x + (onLeft ? 0.2 : 0), WALL_H - 0.4, z + (onLeft ? 0 : 0.2));
    g.add(lamp);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), new THREE.MeshBasicMaterial({ color: '#fff4c0' }));
    bulb.position.copy(lamp.position).y -= 0.15;
    g.add(bulb);
  }
}
