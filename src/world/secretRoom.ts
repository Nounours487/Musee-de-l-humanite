import * as THREE from 'three';
import { audio } from '../core/audio';
import { BILLBOARD_Y } from '../render/engine';
import { buildShell, HALF } from '../render/roomBuilder';
import { labelTexture, toTexture } from '../render/textures';
import { h } from '../ui/dom';
import { grantHat } from './hats';
import { walletHud } from './hudCommon';
import { penguinSay } from './penguin';
import type { GameApi, Interactable, SceneHandle } from './types';

const V = (x: number, z: number) => new THREE.Vector3(x, 0, z);
const lam = (c: string) => new THREE.MeshLambertMaterial({ color: c });
const FLAG_CHEST = -3;
const FLAG_REWARD = -4;
const CRATES: [number, number][] = [[-4.6, -4.4], [-3.4, -4.8], [-4.8, -3.0], [4.4, 1.6], [3.4, -4.6]];
const PIRATE_CRATE = 3;

/** Écran CRT « 404 » animé. */
function crtTexture(): { tex: THREE.Texture; tick: (t: number) => void } {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 48;
  const ctx = c.getContext('2d')!;
  const tex = toTexture(c);
  let last = -1;
  return {
    tex,
    tick: (t) => {
      const f = Math.floor(t * 4);
      if (f === last) return;
      last = f;
      ctx.fillStyle = '#021a08'; ctx.fillRect(0, 0, 64, 48);
      ctx.fillStyle = '#5aff7a'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
      ctx.fillText('404', 32, 22);
      ctx.font = '7px monospace';
      ctx.fillText('SALLE', 32, 32); ctx.fillText('INTROUVABLE', 32, 40);
      if (f % 2) ctx.fillRect(46, 34, 4, 7);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      for (let y = 0; y < 48; y += 2) ctx.fillRect(0, y, 64, 1);
    },
  };
}

/** Salle -1 : la cave secrète sous le Hall (trappe sous le tapis). */
export function buildSecretRoom(game: GameApi): SceneHandle {
  const store = game.store;
  const shell = buildShell({ frontDoor: true, leftColor: '#2a2a2e', rightColor: '#242428' });
  const g = shell.group;
  const colliders = shell.colliders;
  const ticks: ((t: number) => void)[] = [];

  // sol de pierre par-dessus le parquet
  const sc = document.createElement('canvas');
  sc.width = 128; sc.height = 128;
  const sx = sc.getContext('2d')!;
  sx.fillStyle = '#3a3a40'; sx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
    const v = 70 + ((x * 37 + y * 53) % 30);
    sx.fillStyle = `rgb(${v},${v},${v + 6})`;
    sx.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14);
  }
  const stoneTex = toTexture(sc, [3, 3]);
  const stone = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2), new THREE.MeshLambertMaterial({ map: stoneTex }));
  stone.rotation.x = -Math.PI / 2;
  stone.position.y = 0.003;
  g.add(stone);

  // ambiance : pénombre, torches vacillantes
  const torch = (x: number, z: number) => {
    const holder = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.4, 0.12), lam('#3a2410'));
    holder.position.set(x, 2.3, z);
    g.add(holder);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.25, 6), new THREE.MeshBasicMaterial({ color: '#ff9a2a' }));
    flame.position.set(x, 2.62, z);
    g.add(flame);
    const light = new THREE.PointLight('#ff9a3a', 4, 7);
    light.position.set(x + (x < 0 ? 0.6 : 0), 2.6, z + (z < 0 ? 0.6 : 0));
    g.add(light);
    ticks.push((t) => { light.intensity = 3.4 + Math.sin(t * 11 + x) * 0.5 + Math.sin(t * 23 + z) * 0.3; flame.scale.y = 1 + Math.sin(t * 15 + x) * 0.15; });
  };
  torch(-HALF + 0.15, -1.5); torch(-HALF + 0.15, 3.5); torch(-1, -HALF + 0.15); torch(4, -HALF + 0.15);

  // toiles d'araignée dans les coins
  const web = new THREE.Mesh(new THREE.CircleGeometry(0.9, 6, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d8d8d8', transparent: true, opacity: 0.25, side: THREE.DoubleSide, wireframe: true }));
  web.position.set(-HALF + 0.05, 4.1, -HALF + 0.05);
  web.rotation.set(0, Math.PI / 4, Math.PI);
  g.add(web);

  // caisses (l'une cache le tricorne de pirate)
  const searched = (i: number) => store.data.introsSeen.includes(-10 - i);
  CRATES.forEach(([x, z], i) => {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.9), lam(i % 2 ? '#7a4a22' : '#6a3a18'));
    crate.position.set(x, 0.4, z);
    crate.rotation.y = i * 0.3;
    g.add(crate);
    colliders.push({ minX: x - 0.5, maxX: x + 0.5, minZ: z - 0.5, maxZ: z + 0.5 });
  });

  // coffre au code (couronne dorée)
  const chest = new THREE.Group();
  chest.position.set(1.0, 0, -4.9);
  const chestBox = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.7), lam('#6a3a18'));
  chestBox.position.y = 0.3;
  chest.add(chestBox);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 0.7), lam('#7a4a22'));
  lid.position.y = 0.7;
  chest.add(lid);
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.05), lam('#d9b25a'));
  lock.position.set(0, 0.55, 0.37);
  chest.add(lock);
  g.add(chest);
  colliders.push({ minX: 0.35, maxX: 1.65, minZ: -5.4, maxZ: -4.5 });
  const chestOpen = () => store.data.introsSeen.includes(FLAG_CHEST);
  if (chestOpen()) { lid.rotation.x = -1.1; lid.position.set(0, 0.85, -0.3); }

  // plaque-énigme au mur
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.45), new THREE.MeshBasicMaterial({ map: labelTexture('Le code : l’année du musée', '#f4e2b0', 'rgba(30,20,10,0.9)') }));
  plaque.position.set(1.0, 1.8, -HALF + 0.02);
  g.add(plaque);

  // vieux CRT « 404 » et statue dorée de Kernel
  const crt = crtTexture();
  ticks.push(crt.tick);
  const crtBox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.75, 0.8), lam('#c8c0a8'));
  crtBox.position.set(-HALF + 0.6, 1.25, 1.4);
  g.add(crtBox);
  const crtScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.48), new THREE.MeshBasicMaterial({ map: crt.tex }));
  crtScreen.rotation.y = Math.PI / 2;
  crtScreen.position.set(-HALF + 1.06, 1.27, 1.4);
  g.add(crtScreen);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.85, 1.4), lam('#4a2a12'));
  desk.position.set(-HALF + 0.6, 0.42, 1.4);
  g.add(desk);
  colliders.push({ minX: -HALF, maxX: -HALF + 1.15, minZ: 0.7, maxZ: 2.1 });

  const statue = new THREE.Group();
  statue.position.set(3.6, 0, -1.6);
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 0.8), lam('#5a5a60'));
  pedestal.position.y = 0.35;
  statue.add(pedestal);
  const tex = new THREE.TextureLoader().load(import.meta.env.BASE_URL + 'assets/pingouin.png');
  tex.colorSpace = THREE.SRGBColorSpace;
  const bill = new THREE.Group();
  bill.rotation.y = Math.PI / 4;
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.18 * BILLBOARD_Y), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.3, color: '#ffd24a', side: THREE.DoubleSide }));
  pm.position.y = 0.7 + (1.18 * BILLBOARD_Y) / 2;
  bill.add(pm);
  statue.add(bill);
  g.add(statue);
  colliders.push({ minX: 3.15, maxX: 4.05, minZ: -2.05, maxZ: -1.15 });
  const statueLight = new THREE.PointLight('#ffd24a', 2, 4);
  statueLight.position.set(3.6, 2.5, -0.8);
  g.add(statueLight);
  ticks.push((t) => { pm.position.y = 0.7 + (1.18 * BILLBOARD_Y) / 2 + Math.sin(t * 1.5) * 0.04; });

  const openChest = async () => {
    if (chestOpen()) { game.ui.toast('Le coffre est vide… mais la couronne brille sur votre tête ?'); return; }
    const input = h('input', { class: 'code-input', maxlength: '4', placeholder: '????', inputmode: 'numeric' }) as HTMLInputElement;
    const fb = h('div', { class: 'feedback' });
    const ok = h('button', { class: 'btn primary', text: 'Ouvrir' });
    const m = game.ui.openModal({ title: '🔒 Coffre à code', body: h('div', {},
      h('p', { html: 'Un cadenas à 4 chiffres. La plaque au-dessus indique : <i>« Le code : l’année du musée »</i>.' }),
      h('div', { class: 'row' }, input, ok), fb,
      h('p', { class: 'muted small', text: 'Indice : en quelle année (et pendant quelle nuit) ce musée a-t-il été construit ? Demandez au pingouin…' })) });
    const tryCode = () => {
      if (input.value.trim() === '2026') {
        store.data.introsSeen.push(FLAG_CHEST);
        store.save();
        lid.rotation.x = -1.1; lid.position.set(0, 0.85, -0.3);
        m.close();
        grantHat(game, 'hat-couronne');
      } else { audio.sfx('fail'); fb.textContent = 'Le cadenas ne bouge pas…'; fb.className = 'feedback bad'; }
    };
    ok.addEventListener('click', tryCode);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryCode(); });
    setTimeout(() => input.focus(), 30);
  };

  const interactables: Interactable[] = [
    { pos: V(1.0, -4.0), radius: 1.2, label: () => (chestOpen() ? 'E : Coffre (ouvert)' : 'E : Examiner le coffre'), action: openChest },
    { pos: V(-HALF + 1.6, 1.4), radius: 1.2, label: 'E : Allumer le vieil ordinateur', action: () => game.ui.alert('💾 KPS-OS v0.1', '<pre class="terminal">&gt; whoami\nvisiteur_curieux\n&gt; ls /secret\nchapeaux.txt  credits.txt  pingouin.png\n&gt; cat credits.txt\n« 40 niveaux de l\'humanité »\nRéalisé par Kernel Panic Systems\npendant la Nuit de l\'Info 2026.\n&gt; cat chapeaux.txt\n10 chapeaux sont cachés dans le musée.\nRegardez derrière les présentoirs, les bancs,\nles tables… et même à l\'envers.</pre>', 'Éteindre') },
    { pos: V(3.6, -0.7), radius: 1.2, label: 'E : Admirer la statue dorée', action: async () => {
      if (!store.data.introsSeen.includes(FLAG_REWARD)) {
        store.data.introsSeen.push(FLAG_REWARD);
        const got = store.addPtc(50);
        await penguinSay(game.ui, ['Une statue de moi… en or ! Bravo, vous avez trouvé la <b>Salle -1</b>, la cave secrète du musée. 🐧✨', `Pour votre curiosité, voici <b>${got} PTC</b>. Et fouillez bien les caisses : on ne sait jamais…`], 'Kernel (statue dorée)');
      } else game.ui.toast('La statue vous fait un clin d’œil. Si, si.');
    } },
    ...CRATES.map(([x, z], i): Interactable => ({
      pos: V(x + 0.9, z + 0.9), radius: 0.9,
      label: () => (searched(i) ? 'E : Caisse (déjà fouillée)' : 'E : Fouiller la caisse'),
      action: () => {
        if (searched(i)) { game.ui.toast('Rien de plus ici.'); return; }
        store.data.introsSeen.push(-10 - i);
        store.save();
        audio.sfx('click');
        if (i === PIRATE_CRATE) grantHat(game, 'hat-pirate');
        else game.ui.toast(['De vieux câbles…', 'Des disquettes de 2006.', 'Une affiche de la Nuit de l’Info 2016.', '', 'Un pingouin en peluche. Mignon.'][i] || 'Rien.', 'info');
      },
    })),
    { pos: V(-2.5, HALF - 0.6), radius: 1.5, label: 'E : Remonter l’échelle (Hall)', action: async () => { audio.sfx('door'); await game.goTo({ kind: 'hub' }); } },
  ];

  return {
    group: g, colliders, interactables,
    spawn: V(-2.5, HALF - 1.6), spawnFacing: { x: 0.5, y: 0.8 },
    update: (_dt, t) => { shell.update(t); ticks.forEach((f) => f(t)); },
    onEnter: async () => {
      if (!store.data.introsSeen.includes(-5)) {
        store.data.introsSeen.push(-5);
        store.save();
        game.ui.toast('🕯️ Salle -1 : la cave secrète du musée', 'good');
      }
    },
    hud: () => `<div class="hud-left"><div class="room-badge"><span class="room-num">Salle -1</span><span class="room-year">????</span></div><span class="muted">La cave secrète sous le Hall</span></div>${walletHud(store)}`,
  };
}
