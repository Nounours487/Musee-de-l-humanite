import * as THREE from 'three';
import { audio } from '../core/audio';
import { croupierCanvas } from '../casino/croupier';
import { BILLBOARD_Y } from '../render/engine';
import { softShadow } from '../render/polish';
import { buildShell, FRONT_DOOR_X, HALF, rug, WALL_H } from '../render/roomBuilder';
import { labelTexture } from '../render/textures';
import { h } from '../ui/dom';
import { walletHud } from './hudCommon';
import { penguinMesh } from './penguin';
import { successCount, successesPanel } from './successes';
import type { GameApi, Interactable, SceneHandle } from './types';
import { vendorCanvas } from './vendor';

const V = (x: number, z: number, y = 0) => new THREE.Vector3(x, y, z);

interface Thanker {
  name: string;
  /** message court, toujours affiché dans la bulle */
  short: string;
  /** message complet (en parlant avec E) */
  long: string;
  sprite: 'penguin' | 'vendor' | 'croupier' | 'snowden' | 'hacker' | 'robot';
  accent: string;
}

/** Les 6 personnages qui remercient le joueur, de gauche à droite à l'écran. */
const THANKERS: Thanker[] = [
  { name: 'Edward Snowden', sprite: 'snowden', accent: '#3dff8a',
    short: 'Merci d’avoir protégé les archives… et tes données !',
    long: 'Merci d’avoir joué ! Tu as protégé les archives du musée mieux que n’importe quel service secret. Reste curieux, et garde un œil sur tes données.' },
  { name: 'Marcel, le vendeur', sprite: 'vendor', accent: '#ffb347',
    short: 'Merci pour la visite ! Ma boutique t’attend toujours.',
    long: 'Merci pour la visite, l’ami ! Que tu aies tout acheté ou rien du tout, ça m’a fait plaisir de te voir passer. Reviens quand tu veux, prix d’ami garantis !' },
  { name: 'Kernel, le pingouin', sprite: 'penguin', accent: '#7ad7ff',
    short: 'MERCI d’avoir joué ! Tu as sauvé le musée 🐧',
    long: 'Merci, merci, MERCI d’avoir joué ! Tu as traversé les 41 salles, de 2006 à 2046, et sauvé les réussites de l’Humanité. Toute l’équipe Cyber PLeutre te remercie pour cette Nuit de l’Info 2026 !' },
  { name: 'Le croupier', sprite: 'croupier', accent: '#ff6ad8',
    short: 'Merci d’avoir joué ! Le vrai jackpot, c’était l’aventure.',
    long: 'Faites vos jeux… ah non, c’est fini ! Merci d’avoir joué. Gagnant ou perdant à ma table, le vrai jackpot, c’était cette aventure.' },
  { name: 'Le Hacker', sprite: 'hacker', accent: '#3dd8ff',
    short: 'GG ! Merci d’avoir joué, tu m’as bien eu.',
    long: 'GG WP ! Merci d’avoir joué. J’ai essayé de tout pirater, mais tu étais plus fort. Ton score est enregistré dans mon cœur… pas dans une base de données.' },
  { name: 'Le Robot Chevalier', sprite: 'robot', accent: '#ffd24a',
    short: 'MERCI, CHEVALIER DU MUSÉE. MISSION ACCOMPLIE.',
    long: 'BIP. ANALYSE TERMINÉE : COURAGE 100 %. MERCI D’AVOIR JOUÉ, CHEVALIER DU MUSÉE. TON NOM RESTERA DANS MA MÉMOIRE… POUR TOUJOURS.' },
];

/** Billboard d'un personnage (texture pixel art), avec ombre douce. Renvoie le groupe et sa hauteur. */
function npcMesh(kind: Thanker['sprite']): { group: THREE.Group; height: number; update?: (t: number) => void } {
  const group = new THREE.Group();
  if (kind === 'penguin') {
    const p = penguinMesh(0, 0);
    // pas de bulle « ! » ici : on garde seulement le pingouin
    p.group.children.filter((c) => c instanceof THREE.Sprite).forEach((c) => (c.visible = false));
    return { group: p.group, height: 1.25 * BILLBOARD_Y, update: p.update };
  }
  let tex: THREE.Texture;
  let H: number, aspect: number;
  if (kind === 'vendor' || kind === 'croupier') {
    const c = kind === 'vendor' ? vendorCanvas() : croupierCanvas();
    if (kind === 'vendor') (c as ReturnType<typeof vendorCanvas>).set('wave');
    tex = new THREE.CanvasTexture(c.canvas);
    H = 2.0; aspect = 32 / 48;
  } else {
    tex = new THREE.TextureLoader().load(import.meta.env.BASE_URL + `assets/bosses/${kind}_repos.png`);
    H = kind === 'robot' ? 2.4 : 2.2;
    aspect = kind === 'robot' ? 324 / 320 : 283 / 320;
  }
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  const bill = new THREE.Group();
  bill.rotation.y = Math.PI / 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(H * aspect, H * BILLBOARD_Y),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
  mesh.position.y = (H * BILLBOARD_Y) / 2;
  bill.add(mesh);
  group.add(bill);
  group.add(softShadow(1.1, 0.9, 0.5, 0.02));
  return { group, height: H * BILLBOARD_Y };
}

/** Salle de fin : 6 personnages du musée remercient le joueur (bulles de texte HTML, nettes et lisibles). */
export function buildThanksRoom(game: GameApi): SceneHandle {
  const shell = buildShell({ frontDoor: true, sconces: { left: [-4.2, -0.6, 3.6], back: [-4.2, 0.2, 4.4] } });
  const g = shell.group;
  const colliders = shell.colliders;

  // grande bannière + sous-titre
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.2),
    new THREE.MeshBasicMaterial({ map: labelTexture('MERCI D’AVOIR JOUÉ !', '#ffe2a0', 'rgba(110,26,40,0.95)') }));
  banner.position.set(-0.2, WALL_H - 0.9, -HALF + 0.03);
  g.add(banner);
  const sub = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.85),
    new THREE.MeshBasicMaterial({ map: labelTexture('Nuit de l’Info 2026 · Cyber PLeutre', '#ffe2a0', 'rgba(20,50,28,0.95)') }));
  sub.rotation.y = Math.PI / 2;
  sub.position.set(-HALF + 0.03, WALL_H - 0.95, 0.2);
  g.add(sub);

  // guirlandes de fanions le long du haut des murs
  const FLAG = ['#e03030', '#ffd24a', '#30c040', '#3d8aff', '#ff6ad8'];
  const flagGeo = new THREE.BufferGeometry().setFromPoints([V(-0.16, 0, 0), V(0.16, 0, 0), V(0, -0.32, 0)]);
  for (let i = 0; i < 22; i++) {
    const k = i / 21;
    const sag = Math.sin(((i % 5.5) / 5.5) * Math.PI) * 0.18;
    const m = new THREE.Mesh(flagGeo, new THREE.MeshBasicMaterial({ color: FLAG[i % FLAG.length], side: THREE.DoubleSide }));
    m.position.set(-HALF + 0.6 + k * (HALF * 2 - 1.2), WALL_H - 0.12 - sag, -HALF + 0.05);
    g.add(m);
    const m2 = m.clone();
    m2.rotation.y = Math.PI / 2;
    m2.position.set(-HALF + 0.05, WALL_H - 0.12 - sag, -HALF + 0.6 + k * (HALF * 2 - 1.2));
    g.add(m2);
  }

  // tapis rouge de la porte jusqu'aux personnages
  g.add(rug(-2.0, 4.0, 1.4, 3.4, '#9a1a22', '#d8a050'));
  g.add(rug(-0.4, 1.9, 3.0, 2.0, '#8a2a24', '#d8a050'));

  // les 6 personnages, en arc face au joueur (arc horizontal à l'écran)
  const npcs = THANKERS.map((th, i) => {
    const dd = -7.5 + i * 3.0; // position le long de l'écran (de gauche à droite)
    const c = 0.6 - 0.9 * (1 - (dd / 7.5) ** 2); // arc : ceux du centre un peu plus au fond, sous la bannière
    const x = (c + dd) / 2, z = (c - dd) / 2;
    const n = npcMesh(th.sprite);
    n.group.position.set(x, 0, z);
    g.add(n.group);
    colliders.push({ minX: x - 0.35, maxX: x + 0.35, minZ: z - 0.35, maxZ: z + 0.35 });
    return { th, n, pos: V(x, z), base: n.group.position.y, phase: i * 0.9 };
  });

  // confettis qui tombent doucement
  const N = 140;
  const conf = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < N; i++) {
    conf[i * 3] = (Math.random() * 2 - 1) * (HALF - 0.5);
    conf[i * 3 + 1] = Math.random() * WALL_H;
    conf[i * 3 + 2] = (Math.random() * 2 - 1) * (HALF - 0.5);
    tmp.set(FLAG[i % FLAG.length]);
    col.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  const baseX = conf.slice();
  const cgeo = new THREE.BufferGeometry();
  cgeo.setAttribute('position', new THREE.BufferAttribute(conf, 3));
  cgeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const confetti = new THREE.Points(cgeo, new THREE.PointsMaterial({ size: 0.09, vertexColors: true }));
  g.add(confetti);

  // bulles HTML (texte net, pas de texture floue)
  const layer = h('div', { id: 'thanks-bubbles' });
  document.getElementById('app')!.append(layer);
  layer.append(h('div', { class: 'thanks-title' }, h('b', { text: '🎉 Merci d’avoir joué ! 🎉' }), h('span', { text: '40 niveaux de l’humanité · Nuit de l’Info 2026 · Cyber PLeutre' })));
  const bubbles = npcs.map((n, i) => {
    const b = h('div', { class: `thanks-bubble ${i % 2 ? 'high' : ''}` },
      h('div', { class: 'tb-name', text: n.th.name }),
      h('div', { class: 'tb-msg', text: n.th.short }));
    b.style.setProperty('--accent', n.th.accent);
    layer.append(b);
    return b;
  });

  // livre d'or : pupitre où l'on consulte ses succès
  const lectern = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: '#7a4420' });
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 0.16), wood);
  foot.position.y = 0.5;
  lectern.add(foot);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.6), wood);
  top.position.y = 1.05;
  top.rotation.x = -0.35;
  lectern.add(top);
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.42), new THREE.MeshLambertMaterial({ color: '#f4ecd8' }));
  book.position.y = 1.11;
  book.rotation.x = -0.35;
  lectern.add(book);
  lectern.add(softShadow(0.9, 0.7, 0.45, 0.02));
  lectern.position.set(3.6, 0, 2.6);
  g.add(lectern);
  colliders.push({ minX: 3.2, maxX: 4.0, minZ: 2.3, maxZ: 2.9 });

  const talk = (th: Thanker) => game.ui.alert(`💬 ${th.name}`, `<p class="thanks-long">${th.long}</p>`, 'Merci à vous !');
  const interactables: Interactable[] = [
    ...npcs.map((n) => ({ pos: n.pos, radius: 1.5, label: `E : Parler à ${n.th.name}`, action: () => { audio.sfx('pickup'); return talk(n.th); } })),
    { pos: V(3.6, 2.6), radius: 1.4, label: 'E : Livre d’or (vos succès)', action: () => successesPanel(game.ui, game.store) },
    { pos: V(FRONT_DOOR_X, HALF - 0.6), radius: 1.5, label: 'E : Retour au Hall (nouvelle visite)', action: () => game.goTo({ kind: 'hub' }) },
  ];

  let t0 = -1;
  return {
    group: g,
    colliders,
    interactables,
    spawn: V(-1.4, 3.2),
    spawnFacing: { x: 0, y: 1 },
    hud: () => `<div class="hud-left"><div class="museum-name">40 niveaux de l'humanité</div><b>🎉 Salle des remerciements</b><br><span class="muted">Succès : ${successCount(game.store)} · U : voir les succès</span></div>${walletHud(game.store)}`,
    onEnter: () => { audio.sfx('success'); },
    update: (dt, t) => {
      shell.update(t);
      if (t0 < 0) t0 = t;
      // petits sauts de joie, décalés
      npcs.forEach((n, i) => {
        n.n.update?.(t);
        if (!n.n.update) n.n.group.position.y = Math.max(0, Math.sin(t * 3 + n.phase)) * 0.12;
        // bulles : au-dessus de la tête, une sur deux plus haute pour ne pas se chevaucher
        const head = game.engine.toScreen(n.pos.clone().setY(n.n.height + 0.25));
        const near = Math.hypot(game.playerPos.x - n.pos.x, game.playerPos.z - n.pos.z) < 1.7;
        const b = bubbles[i];
        b.style.transform = `translate(${head.x}px, ${head.y}px) translate(-50%, -100%)`;
        b.classList.toggle('near', near);
        b.style.opacity = String(Math.min(1, (t - t0) * 1.5 - i * 0.15));
      });
      const pos = cgeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < N; i++) {
        let y = pos.getY(i) - dt * (0.35 + (i % 7) * 0.05);
        if (y < 0.02) y = WALL_H;
        pos.setY(i, y);
        pos.setX(i, baseX[i * 3] + Math.sin(t * 1.3 + i) * 0.15);
      }
      pos.needsUpdate = true;
    },
    dispose: () => layer.remove(),
  };
}

