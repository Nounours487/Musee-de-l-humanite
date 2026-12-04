import * as THREE from 'three';
import { audio } from '../core/audio';
import { getHat, hatCanvas, RARITY_COLOR } from '../data/hats';
import { BILLBOARD_Y } from '../render/engine';
import { toTexture } from '../render/textures';
import { h } from '../ui/dom';
import type { GameApi } from './types';

export interface HatSpot {
  hat: string;
  x: number;
  z: number;
  /** Le chapeau n'apparaît que si la condition est remplie (énigme) */
  when?: () => boolean;
}

/** Cachettes des chapeaux posés dans les salles (les autres sont donnés par une action : coffre, caisse, pingouin). */
export const ROOM_HATS: Record<number, Omit<HatSpot, 'when'>[]> = {
  1: [{ hat: 'hat-bonnet', x: 5.35, z: -5.35 }],         // 2006 : au fond, dans l'angle
  3: [{ hat: 'hat-beret', x: 2.7, z: -0.45 }],            // 2008 : derrière un banc
  6: [{ hat: 'hat-cowboy', x: 4.7, z: 4.7 }],             // 2011 : la salle à l'envers
  12: [{ hat: 'hat-paille', x: -0.9, z: -5.45 }],         // 2017 : derrière le présentoir du fond
  21: [{ hat: 'hat-astronaute', x: 1.4, z: 0.9 }],        // 2026 : apparaît quand les 5 réussites sont inspectées
};

/** Débloque un chapeau, l'ajoute au vestiaire et affiche la notification. */
export function grantHat(game: GameApi, id: string): void {
  const hat = getHat(id);
  if (!hat || game.store.data.owned.includes(id)) return;
  game.store.data.owned.push(id);
  game.store.save();
  audio.sfx('success');
  const cv = hatCanvas(id);
  cv.className = 'hat-big';
  const equip = h('button', { class: 'btn primary', text: 'Le porter maintenant' });
  const later = h('button', { class: 'btn', text: 'Plus tard' });
  const m = game.ui.openModal({
    title: '🎩 Chapeau secret trouvé !', className: 'hat-found',
    body: h('div', { class: 'hat-found-body' }, cv,
      h('div', { class: 'hat-name', text: hat.name }),
      h('div', { class: 'rarity big', style: { color: RARITY_COLOR[hat.rarity] }, text: `★ ${hat.rarity} ★` }),
      h('p', { class: 'muted', text: 'Ajouté automatiquement au vestiaire du Hall.' }),
      h('div', { class: 'row end' }, later, equip)),
  });
  equip.addEventListener('click', () => { game.store.data.equipped.hat = id; game.store.save(); game.applyCosmetics(); m.close(); });
  later.addEventListener('click', () => m.close());
}

/** Chapeaux posés au sol : flottent, scintillent selon leur rareté et se ramassent en marchant dessus. */
export class HatSpawner {
  private items: { spot: HatSpot; group: THREE.Group; mesh: THREE.Mesh; glow: THREE.Mesh }[] = [];

  constructor(private game: GameApi, parent: THREE.Group, spots: HatSpot[]) {
    for (const spot of spots) {
      if (game.store.data.owned.includes(spot.hat)) continue;
      const hat = getHat(spot.hat)!;
      const group = new THREE.Group();
      group.position.set(spot.x, 0, spot.z);
      const bill = new THREE.Group();
      bill.rotation.y = Math.PI / 4;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.45 * BILLBOARD_Y),
        new THREE.MeshBasicMaterial({ map: toTexture(hatCanvas(spot.hat)), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }));
      mesh.position.y = 0.5;
      bill.add(mesh);
      group.add(bill);
      const glow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20),
        new THREE.MeshBasicMaterial({ color: RARITY_COLOR[hat.rarity], transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.03;
      group.add(glow);
      parent.add(group);
      this.items.push({ spot, group, mesh, glow });
    }
  }

  update(t: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      const visible = it.spot.when ? it.spot.when() : true;
      it.group.visible = visible;
      if (!visible) continue;
      it.mesh.position.y = 0.5 + Math.sin(t * 2.5 + i) * 0.08;
      (it.glow.material as THREE.MeshBasicMaterial).opacity = 0.3 + 0.25 * Math.sin(t * 4 + i);
      const p = this.game.playerPos;
      if (Math.hypot(p.x - it.spot.x, p.z - it.spot.z) < 0.75) {
        it.group.removeFromParent();
        this.items.splice(i, 1);
        grantHat(this.game, it.spot.hat);
      }
    }
  }
}
