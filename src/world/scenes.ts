import * as THREE from 'three';
import { audio } from '../core/audio';
import { makeRng } from '../core/rng';
import { CASINO_GAMES, CASINO_TABLE } from '../casino/registry';
import { croupierCanvas } from '../casino/croupier';
import { BILLBOARD_Y } from '../render/engine';
import { getAchievement } from '../data/achievements';
import {
  blockOf, checkpointOf, isCheckpoint, mechanicFor, nextAfterRoom, nextAfterShop, roomsOfBlock, TOTAL_ROOMS,
} from '../data/progression';
import { getRoom } from '../data/rooms';
import { MECHANICS } from '../mechanics/registry';
import type { MechanicContext } from '../mechanics/types';
import {
  armoire, BACK_DOOR_X, bench, buildShell, counter, exhibitStand, FRONT_DOOR_X, HALF, rug, SMALL_DOOR_Z,
} from '../render/roomBuilder';
import { achievementImage } from '../render/textures';
import { decorate2013, WALLS_2013 } from '../render/room2013';
import { decorateUpsideDown } from '../render/upsideDown';
import { shopDecor } from '../render/shopDecor';
import { casinoAmbience, neonMachine, rouletteDressing } from '../render/casinoDecor';
import { CONTROLS_HTML, exhibitPanel, shopPanel, wardrobePanel } from '../ui/panels';
import { walletHud } from './hudCommon';
import { MECHANIC_INTRO, penguinMesh, penguinSay, penguinTalk, TOPICS } from './penguin';
import { grantHat, HatSpawner, ROOM_HATS } from './hats';
import { vendorNpc } from './vendor';
import { seatedVisitor, type Visitor } from './visitors';
import type { GameApi, Interactable, SceneHandle } from './types';

const V = (x: number, z: number, y = 0) => new THREE.Vector3(x, y, z);
const BACK_DOOR_POS = V(BACK_DOOR_X, -HALF + 0.6);
const FRONT_DOOR_POS = V(FRONT_DOOR_X, HALF - 0.6);
const SPAWN_FRONT = V(FRONT_DOOR_X, HALF - 1.6);
const SPAWN_BACK = V(BACK_DOOR_X, -HALF + 1.7);

/* ------------------------------------------------------------------ HUB */
export function buildHub(game: GameApi): SceneHandle {
  const shell = buildShell({ backDoor: true, smallDoor: true, sconces: { left: [-4.0, 1.3, 5.0], back: [-4.0, -0.8, 5.0] } });
  const g = shell.group;
  const colliders = shell.colliders;
  for (const [x, z, ax] of [[-0.3, -2.6, true], [-2.6, 0.2, true], [3.2, 0.6, true], [0.8, 3.4, true]] as const) {
    const b = bench(x, z, ax);
    g.add(b.mesh);
    colliders.push(b.box);
  }
  g.add(rug(-2.4, -3.8, 2.0, 1.3, '#8a2a24', '#d8a050'));
  // Tapis qui cache la trappe de la Salle -1 (coin légèrement soulevé)
  const secretRug = rug(-3.0, 3.9, 1.9, 1.2, '#8a2a24', '#d8a050');
  g.add(secretRug);
  const bump = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 0.25), new THREE.MeshLambertMaterial({ color: '#7a2420' }));
  bump.position.set(-2.2, 0.04, 4.35);
  bump.rotation.z = 0.25;
  g.add(bump);
  const trap = new THREE.Group();
  trap.position.set(-3.0, 0.004, 3.9);
  const trapWood = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.02, 0.9), new THREE.MeshLambertMaterial({ color: '#4a2a12' }));
  trap.add(trapWood);
  for (const dz of [-0.25, 0, 0.25]) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.025, 0.02), new THREE.MeshLambertMaterial({ color: '#2a170a' }));
    plank.position.z = dz;
    trap.add(plank);
  }
  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 6, 12), new THREE.MeshLambertMaterial({ color: '#9aa0a8' }));
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.set(0.3, 0.03, 0);
  trap.add(ringMesh);
  g.add(trap);
  const TRAP_FLAG = -2;
  const trapFound = () => store.data.introsSeen.includes(TRAP_FLAG);
  let rugSlide = 0;
  g.add(rug(3.6, 4.0, 1.9, 1.2, '#4a6a34', '#c8b060'));
  const arm = armoire(-HALF + 0.55, -0.9);
  g.add(arm.mesh);
  colliders.push(arm.box);

  const store0 = game.store;
  if (store0.data.introsSeen.includes(-2)) { secretRug.position.x += 1.4; bump.visible = false; rugSlide = 1; }
  const hats = new HatSpawner(game, g, [{ hat: 'hat-casquette', x: -5.25, z: 0.45 }]);
  const peng = penguinMesh(-0.8, 2.3);
  g.add(peng.group);
  colliders.push({ minX: -1.1, maxX: -0.5, minZ: 2.0, maxZ: 2.6 });

  const store = game.store;
  const interactables: Interactable[] = [
    { pos: V(-0.8, 2.3), radius: 1.4, label: 'E : Parler au pingouin', action: async () => {
      await penguinTalk(game.ui, (i) => { if (!store.data.introsSeen.includes(100 + i)) { store.data.introsSeen.push(100 + i); store.save(); } });
      const heard = TOPICS.every((_, i) => store.data.introsSeen.includes(100 + i));
      if (heard && !store.data.owned.includes('hat-pingouin')) {
        await penguinSay(game.ui, ['Vous m’avez écouté parler de <b>tout</b> ! Personne n’avait jamais fait ça… 🥹', 'Tenez, un petit cadeau de la part de Kernel Panic Systems : mon bonnet porte-bonheur !']);
        grantHat(game, 'hat-pingouin');
      }
    } },
    {
      pos: V(-3.0, 3.9), radius: 0.8,
      label: () => (trapFound() ? 'E : Descendre par la trappe (Salle -1)' : 'E : Ce tapis fait une drôle de bosse…'),
      action: async () => {
        if (!trapFound()) {
          store.data.introsSeen.push(TRAP_FLAG);
          store.save();
          audio.sfx('door');
          game.ui.toast('🕳️ Une trappe secrète était cachée sous le tapis !', 'good');
          return;
        }
        audio.sfx('door');
        await game.goTo({ kind: 'secret' }, 'front');
      },
    },
    { pos: V(-HALF + 1.4, -0.9), radius: 1.5, label: 'E : Ouvrir le vestiaire', action: () => wardrobePanel(game.ui, store, () => game.applyCosmetics(), (o) => game.player.preview(o)) },
    {
      pos: BACK_DOOR_POS, radius: 1.6,
      label: () => (store.hasProgress() ? 'E : Reprendre la visite' : 'E : Commencer la visite'),
      action: async () => {
        if (!store.hasProgress()) { await game.goTo({ kind: 'room', index: 1 }, 'front'); return; }
        const where = store.data.resume.kind === 'room' ? `la salle ${store.data.resume.index}` : 'votre dernière étape';
        const v = await game.ui.choice('Visite du musée', `Reprendre la visite à ${where}, ou tout recommencer depuis la salle 1 ?<br><span class="muted">(Recommencer garde vos cosmétiques.)</span>`, [
          { label: 'Recommencer', value: 'new' }, { label: `Reprendre`, value: 'resume', primary: true },
        ], true, 'cancel');
        if (v === 'resume') await game.goTo(store.data.resume, 'front');
        if (v === 'new') {
          const keep = { owned: store.data.owned, equipped: store.data.equipped, freeMode: store.data.freeMode };
          store.reset();
          store.data.owned = keep.owned;
          store.data.equipped = keep.equipped;
          store.data.freeMode = keep.freeMode;
          store.save();
          await game.goTo({ kind: 'room', index: 1 }, 'front');
        }
      },
    },
    { pos: V(-HALF + 0.8, SMALL_DOOR_Z), radius: 1.3, label: 'E : Porte du personnel', action: () => game.ui.alert('Porte du personnel', `<p>« Réservé au personnel du musée ». Un mot est punaisé :</p>${CONTROLS_HTML}<p class="muted">Vos souvenirs du futur s'effacent… Retrouvez les 205 réussites de l'Humanité (2006–2046) !</p>`) },
  ];
  return {
    group: g, colliders, interactables,
    spawn: V(0.8, 1.4), spawnFacing: { x: 0, y: -1 },
    entrance: shell.smallDoor ? {
      setOpen: shell.smallDoor.setOpen,
      from: V(-HALF + 0.35, SMALL_DOOR_Z),
      path: [V(-4.2, SMALL_DOOR_Z), V(-2.3, 2.5)],
      focus: V(-4.6, SMALL_DOOR_Z, 1.2),
    } : undefined,
    update: (dt, t) => {
      shell.update(t); peng.update(t); hats.update(t);
      if (trapFound() && rugSlide < 1) { rugSlide = Math.min(1, rugSlide + dt * 1.5); secretRug.position.x = -3.0 + 1.4 * rugSlide; bump.visible = false; }
    },
    onEnter: async () => {
      if (!store.data.introsSeen.includes(-1)) {
        store.data.introsSeen.push(-1);
        store.save();
        await penguinSay(game.ui, ['Bonjour, visiteur ! Je suis <b>Kernel</b>, le pingouin guide du musée « 40 niveaux de l\'humanité ».', 'Que s\'est-il passé entre <b>2006</b> et <b>2046</b> ? Vos souvenirs du futur commencent à s\'effacer… Traversez les <b>41 salles</b>, une par année, inspectez les <b>205 réussites</b> et affrontez les gardiens !', '<b>Z Q S D</b> pour marcher, <b>E</b> pour inspecter et interagir, <b>flèches</b> pour tirer contre les gardiens, <b>Échap</b> pour le menu.', 'Approchez-vous de moi et appuyez sur <b>E</b> pour discuter : je connais 10 sujets passionnants. Quand vous serez prêt, la <b>grande porte</b> du fond lance la visite !']);
      }
    },
    hud: () => `<div class="hud-left"><div class="museum-name">40 niveaux de l'humanité</div><b>Hall d'entrée</b> <span class="muted">· 2006–2046</span></div>${walletHud(store)}`,
  };
}

/* ------------------------------------------------------------ SALLE */
const EXHIBIT_SLOTS: [number, number][] = [[-4.6, -2.8], [-4.6, 1.4], [-0.9, -4.6], [5.0, -3.4], [4.0, 2.4]];

export function mechanicContext(game: GameApi, index: number): MechanicContext {
  const room = getRoom(index);
  return {
    room,
    achievements: room.achievementIds.map(getAchievement),
    store: game.store,
    ui: game.ui,
    rng: makeRng(index * 977 + Date.now()),
    previousAchievements: () => {
      const out = [];
      for (let r = 1; r < index; r++) out.push(...getRoom(r).achievementIds.map(getAchievement));
      return out;
    },
  };
}

export function buildMuseumRoom(game: GameApi, index: number, from: 'front' | 'back'): SceneHandle {
  const store = game.store;
  const room = getRoom(index);
  const mech = MECHANICS[mechanicFor(index)];
  const ctx = mechanicContext(game, index);
  const special2013 = room.year === 2013;
  const shell = buildShell({ backDoor: true, frontDoor: true, ...(special2013 ? { leftColor: WALLS_2013[0], rightColor: WALLS_2013[1] } : { sconces: { left: [-4.6, -0.7, 3.4], back: [-3.0, 5.0] } }) });
  const g = shell.group;
  const colliders = shell.colliders;
  const ROOM_BENCHES = [[-0.2, -2.1, true], [3.0, 0.2, true], [0.6, 3.3, true]] as const;
  for (const [x, z, ax] of ROOM_BENCHES) {
    const b = bench(x, z, ax);
    g.add(b.mesh);
    colliders.push(b.box);
  }
  // Visiteurs assis sur les bancs, tournés vers la réussite exposée la plus proche (1 à 3 par salle, toujours les mêmes)
  const vrnd = makeRng(index * 7919 + 17);
  const visitors: Visitor[] = [];
  ROOM_BENCHES.forEach(([bx, bz], bi) => {
    if (vrnd() < 0.3 && bi > 0) return;
    const seats = vrnd() < 0.35 ? [-0.45, 0.45] : [vrnd() < 0.5 ? -0.42 : 0.42];
    for (const off of seats) {
      const sx = bx + off, sz = bz;
      const near = EXHIBIT_SLOTS.reduce((a, e) => (Math.hypot(e[0] - sx, e[1] - sz) < Math.hypot(a[0] - sx, a[1] - sz) ? e : a));
      const v = seatedVisitor(sx, sz, V(near[0], near[1]), index * 101 + bi * 13 + Math.round(off * 10), () => game.playerPos, room.year);
      g.add(v.group);
      visitors.push(v);
    }
  });
  g.add(rug(-2.4, -3.6, 2.0, 1.3, special2013 ? '#1a2a3a' : '#8a2a24', special2013 ? '#b81e24' : '#d8a050'));
  g.add(rug(3.8, 4.3, 1.9, 1.2, special2013 ? '#1a2a3a' : '#4a6a34', special2013 ? '#b81e24' : '#c8b060'));
  const decor2013 = special2013 ? decorate2013(g, () => game.playerPos) : null;
  const upsideDown = index === 6; // Salle 6 : tout est à l'envers
  if (upsideDown) decorateUpsideDown(g);

  const exhibits = EXHIBIT_SLOTS.map(([x, z]) => {
    const e = exhibitStand(x, z);
    g.add(e.group);
    colliders.push(e.box);
    return e;
  });
  const refreshExhibits = () => exhibits.forEach((e, i) => {
    const a = ctx.achievements[i];
    e.setState(mech.exhibitHighlight?.(ctx, i) ? 'card' : store.isInspected(a.id) ? 'seen' : 'new');
  });
  ctx.achievements.forEach((a, i) => void achievementImage(a).then((img) => exhibits[i].setImage(img)));
  refreshExhibits();

  const exitOpen = () => store.isCleared(index) || (!mech.exitNeedsTrial(ctx) && !mech.blockedMessage?.(ctx));
  const refreshDoors = () => shell.backDoor?.setLocked(!exitOpen());
  refreshDoors();

  const inspect = (i: number) => {
    const a = ctx.achievements[i];
    const first = store.markInspected(a.id);
    const gained = first ? store.addPtc(1) : 0;
    const extra = mech.onInspect?.(ctx, i) ?? null;
    if (extra) audio.sfx('pickup');
    exhibitPanel(game.ui, a, extra, gained);
    refreshExhibits();
    refreshDoors();
  };

  const goNext = async () => {
    const next = nextAfterRoom(index);
    if (next.kind === 'boss') {
      await game.ui.alert('⚠️ Un gardien approche', 'Derrière cette porte vous attend un <b>boss</b>. ZQSD pour bouger, <b>flèches</b> pour tirer. Si vous tombez, retour au dernier checkpoint.', 'En avant !');
    }
    audio.sfx('door');
    await game.goTo(next, 'front');
  };

  const tryExit = async () => {
    if (store.isCleared(index)) return goNext();
    const blocked = mech.blockedMessage?.(ctx);
    if (store.data.freeMode && (blocked || mech.exitNeedsTrial(ctx))) {
      const v = await game.ui.choice('🔓 Mode libre', `${blocked ? `${blocked}<br><br>` : `Épreuve de cette porte : <b>${mech.name}</b>.<br><br>Voulez-vous relever le défi, ou passer directement à la salle suivante ?`}${blocked ? 'Vous pouvez continuer à chercher (fermez cette fenêtre) ou passer directement à la salle suivante.' : ''}<br><span class="muted">Passer ne rapporte pas de PTC.</span>`, [
        { label: 'Passer à la salle suivante', value: 'skip' },
        ...(blocked ? [] : [{ label: 'Relever le défi', value: 'trial', primary: true }]),
      ], true, 'cancel');
      if (v === 'cancel') return;
      if (v === 'skip') { store.markCleared(index); refreshDoors(); return goNext(); }
    }
    if (blocked) { audio.sfx('fail'); await game.ui.alert('🔒 Porte verrouillée', blocked); return; }
    if (!mech.exitNeedsTrial(ctx)) { store.markCleared(index); return goNext(); }
    if (store.itemCount('skip') > 0) {
      const use = await game.ui.choice('🎟️ Passe-Épreuve', 'Utiliser un Passe-Épreuve pour franchir cette porte sans épreuve ?', [
        { label: 'Non, je relève le défi', value: false }, { label: 'Oui, utiliser', value: true, primary: true },
      ], true, false);
      if (use && store.useItem('skip')) { store.markCleared(index); return goNext(); }
    }
    const res = await mech.runTrial(ctx);
    if (res === 'win') {
      store.markCleared(index);
      const gained = store.addPtc(5);
      game.ui.toast(`Porte franchie ! +${gained} PTC`, 'good');
      refreshDoors();
      await new Promise((r) => setTimeout(r, 350));
      return goNext();
    }
    if (res === 'lose') await game.failToCheckpoint('Épreuve échouée…');
  };

  const roomHats = new HatSpawner(game, g, (ROOM_HATS[index] ?? []).map((sp) => ({
    ...sp,
    // énigme de 2026 : le casque n'apparaît qu'une fois les 5 réussites inspectées
    when: sp.hat === 'hat-astronaute' ? () => ctx.achievements.every((a) => store.isInspected(a.id)) : undefined,
  })));
  const isBlockStart = isCheckpoint(index);
  const peng = isBlockStart ? penguinMesh(-1.4, 3.0) : null;
  if (peng) { g.add(peng.group); colliders.push({ minX: -1.7, maxX: -1.1, minZ: 2.7, maxZ: 3.3 }); }
  const blockIntro = () => penguinSay(game.ui, [
    ...MECHANIC_INTRO[mech.id],
    '<span class="muted">Chaque réussite inspectée rapporte des PTC la première fois. Revenez me parler (E) si besoin !</span>',
  ], `Aile ${room.block + 1} : ${mech.name}`);
  const goBack = async () => {
    if (isBlockStart) {
      const ok = await game.ui.choice('Retour au Hall', 'Retourner au hall d’entrée ? Votre progression est sauvegardée.', [
        { label: 'Rester', value: false }, { label: 'Retour au Hall', value: true, primary: true }], true, false);
      if (ok) await game.goTo({ kind: 'hub' });
      return;
    }
    audio.sfx('door');
    await game.goTo({ kind: 'room', index: index - 1 }, 'back');
  };

  const interactables: Interactable[] = [
    ...exhibits.map((_, i): Interactable => ({
      pos: V(EXHIBIT_SLOTS[i][0], EXHIBIT_SLOTS[i][1]), radius: 1.35,
      label: () => `E : Inspecter « ${ctx.achievements[i].title} »`,
      action: () => inspect(i),
    })),
    { pos: BACK_DOOR_POS, radius: 1.5, label: () => (exitOpen() ? 'E : Salle suivante' : 'E : Ouvrir la porte (épreuve)'), action: tryExit },
    { pos: FRONT_DOOR_POS, radius: 1.5, label: () => (isBlockStart ? 'E : Retour au Hall' : 'E : Salle précédente'), action: goBack },
  ];
  if (peng) interactables.push({ pos: V(-1.4, 3.0), radius: 1.3, label: 'E : Parler au pingouin', action: blockIntro });

  return {
    group: g, colliders, interactables,
    spawn: from === 'front' ? SPAWN_FRONT.clone() : SPAWN_BACK.clone(),
    spawnFacing: from === 'front' ? { x: 0.5, y: 0.8 } : { x: -0.5, y: -0.8 },
    flipped: upsideDown,
    update: (dt, t) => { shell.update(t); exhibits.forEach((e) => e.update(t)); visitors.forEach((v) => v.update(t, dt)); peng?.update(t); decor2013?.(t); roomHats.update(t); },
    onKey: (code) => {
      if (code === 'KeyT' && mech.id === 'collecte') {
        if (store.data.cards.includes(index)) { game.ui.toast('Carte déjà trouvée ici.'); return; }
        if (store.data.revealed.includes(index)) { game.ui.toast('La carte est déjà révélée (gemme verte).'); return; }
        if (!store.useItem('reveal')) { game.ui.toast('Vous n’avez pas de Boussole à cartes.', 'bad'); return; }
        store.data.revealed.push(index);
        store.save();
        audio.sfx('pickup');
        refreshExhibits();
        game.ui.toast('🧭 La gemme verte indique la carte !', 'good');
      }
    },
    onEnter: async () => {
      store.currentRoom = index;
      store.data.resume = { kind: 'room', index };
      if (isBlockStart && store.data.checkpointRoom !== index && from === 'front') {
        store.setCheckpoint(index);
        game.ui.toast(`🚩 Checkpoint : salle ${index}`, 'good');
      }
      store.save();
      const block = blockOf(index);
      if (!store.data.introsSeen.includes(block)) {
        store.data.introsSeen.push(block);
        store.save();
        await blockIntro();
      }
      if (upsideDown && !store.data.introsSeen.includes(6006)) {
        store.data.introsSeen.push(6006);
        store.save();
        await penguinSay(game.ui, ['Oh là là… la salle de <b>2011</b> est complètement <b>à l’envers</b> ! 🙃', 'Pas de panique : vos commandes ont été corrigées, <b>Z</b> monte toujours vers le haut de l’écran. Profitez de la vue !'], '¡ǝɹʇsɐsǝp ǝp ǝɔɐds');
      }
      if (special2013 && !store.data.introsSeen.includes(2013)) {
        store.data.introsSeen.push(2013);
        store.save();
        await penguinSay(game.ui, [
          'Chut… Bienvenue en <b>2013</b>, l’année d’<b>Edward Snowden</b>. 🤫',
          'En juin, cet informaticien révèle l’ampleur de la surveillance de masse. Regardez les caméras : elles vous suivent… Les 5 portraits exposés ici retracent son combat pour la vie privée et le chiffrement.',
        ], 'Salle spéciale 2013');
      }
    },
    hud: () => {
      const info = mech.hudInfo?.(ctx);
      return `<div class="hud-left"><div class="room-badge"><span class="room-num">Salle ${index}</span><span class="room-total">/ ${TOTAL_ROOMS}</span><span class="room-year">${room.year}</span></div>
        <span class="muted">Aile ${room.block + 1} · ${mech.name} · Salle ${room.roomInBlock + 1}/${roomsOfBlock(room.block).length} · 🚩 checkpoint salle ${checkpointOf(index)}</span>
        ${info ? `<br><span>${info}</span>` : ''}
        ${store.data.freeMode ? '<br><span class="small">🔓 Mode libre (Échap pour le désactiver)</span>' : ''}
        <br><span class="muted small">Réussites inspectées : ${ctx.achievements.filter((a) => store.isInspected(a.id)).length} / 5</span></div>${walletHud(store)}`;
    },
  };
}

/* ----------------------------------------------------------- CASINO */
const CASINO_SLOTS: [number, number][] = [[-3.6, -3.4], [0.4, -4.2], [-4.4, 0.8], [3.9, -2.6]];
const TABLE_POS: [number, number] = [0.9, 1.4];

/** Table de roulette 3D (tapis vert, cylindre qui tourne) + croupier en billboard. */
function rouletteTable(x: number, z: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const wood = new THREE.MeshLambertMaterial({ color: '#5a3119' });
  const felt = new THREE.MeshLambertMaterial({ color: '#1f6a34' });
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.8, 1.5), wood);
  base.position.y = 0.4;
  g.add(base);
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 1.3), felt);
  top.position.y = 0.83;
  g.add(top);
  // grille du tapis
  const c = document.createElement('canvas');
  c.width = 96; c.height = 32;
  const cx = c.getContext('2d')!;
  cx.fillStyle = '#1f6a34'; cx.fillRect(0, 0, 96, 32);
  for (let col = 0; col < 12; col++) for (let row = 0; row < 3; row++) {
    cx.fillStyle = (col + row) % 2 ? '#b81e24' : '#151515';
    cx.fillRect(10 + col * 7, 3 + row * 9, 6, 8);
  }
  cx.fillStyle = '#1f8a3a'; cx.fillRect(2, 3, 7, 26);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  const layout = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.55), new THREE.MeshBasicMaterial({ map: tex }));
  layout.rotation.x = -Math.PI / 2;
  layout.position.set(0.45, 0.87, 0.15);
  g.add(layout);
  // cylindre de roulette
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.14, 24), wood);
  bowl.position.set(-0.75, 0.93, 0);
  g.add(bowl);
  const wc = document.createElement('canvas');
  wc.width = 64; wc.height = 64;
  const wx = wc.getContext('2d')!;
  for (let i = 0; i < 37; i++) {
    wx.fillStyle = i === 0 ? '#1f8a3a' : i % 2 ? '#b81e24' : '#151515';
    wx.beginPath(); wx.moveTo(32, 32); wx.arc(32, 32, 31, (i / 37) * Math.PI * 2, ((i + 1) / 37) * Math.PI * 2); wx.fill();
  }
  wx.fillStyle = '#d9b25a'; wx.beginPath(); wx.arc(32, 32, 9, 0, Math.PI * 2); wx.fill();
  const wtex = new THREE.CanvasTexture(wc);
  wtex.colorSpace = THREE.SRGBColorSpace;
  const wheel = new THREE.Mesh(new THREE.CircleGeometry(0.38, 32), new THREE.MeshBasicMaterial({ map: wtex }));
  wheel.rotation.x = -Math.PI / 2;
  wheel.position.set(-0.75, 1.01, 0);
  g.add(wheel);
  // croupier derrière la table
  const cr = croupierCanvas();
  const crTex = new THREE.CanvasTexture(cr.canvas);
  crTex.magFilter = THREE.NearestFilter;
  crTex.colorSpace = THREE.SRGBColorSpace;
  const bill = new THREE.Group();
  bill.rotation.y = Math.PI / 4;
  const H = 2.0;
  const crMesh = new THREE.Mesh(new THREE.PlaneGeometry(H * (32 / 48), H * BILLBOARD_Y),
    new THREE.MeshBasicMaterial({ map: crTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
  crMesh.position.y = (H * BILLBOARD_Y) / 2;
  bill.add(crMesh);
  bill.position.set(0, 0, -1.15);
  g.add(bill);
  const lamp = new THREE.PointLight('#ffd890', 4, 6);
  lamp.position.set(0, 3, 0);
  g.add(lamp);
  lamp.intensity = 2;
  const dressing = rouletteDressing(g);
  let lastPose = -1;
  return {
    group: g,
    box: { minX: x - 1.45, maxX: x + 1.45, minZ: z - 1.5, maxZ: z + 0.8 },
    update: (t: number) => {
      wheel.rotation.z = t * 1.5;
      dressing.update(t);
      // le croupier lève le bras de temps en temps et cligne des yeux
      const phase = Math.floor(t * 2) % 12;
      const blink = Math.floor(t * 4) % 13 === 0;
      const key = phase * 2 + (blink ? 1 : 0);
      if (key !== lastPose) {
        lastPose = key;
        cr.set(phase === 3 || phase === 4 ? 'throw' : phase === 8 ? 'announce' : 'idle', blink);
        crTex.needsUpdate = true;
      }
      crMesh.position.y = (H * BILLBOARD_Y) / 2 + Math.abs(Math.sin(t * 1.5)) * 0.03;
    },
  };
}

export function buildCasino(game: GameApi, boss: number): SceneHandle {
  const shell = buildShell({ backDoor: true, frontDoor: true, leftColor: '#2a2358', rightColor: '#5a1a4a' });
  const g = shell.group;
  const colliders = shell.colliders;
  const ambience = casinoAmbience(g);
  g.add(rug(TABLE_POS[0], TABLE_POS[1] + 0.3, 4.2, 3.4, '#5a1a4a', '#e0c040'));
  const interactables: Interactable[] = [];
  const machines: { update: (t: number) => void }[] = [];
  const ctx = { store: game.store, ui: game.ui };
  CASINO_GAMES.slice(0, CASINO_SLOTS.length).forEach((cg, i) => {
    const [x, z] = CASINO_SLOTS[i];
    const m = neonMachine(x, z, cg.color, cg.name.toUpperCase());
    machines.push(m);
    g.add(m.mesh);
    colliders.push(m.box);
    interactables.push({ pos: V(x + 0.8, z + 0.8), radius: 1.4, label: `E : ${cg.name}`, action: () => cg.open(ctx) });
  });
  const table = rouletteTable(TABLE_POS[0], TABLE_POS[1]);
  g.add(table.group);
  const casinoHats = new HatSpawner(game, g, [{ hat: 'hat-hautdeforme', x: TABLE_POS[0] - 1.0, z: TABLE_POS[1] - 2.2 }]);
  colliders.push(table.box);
  interactables.push({ pos: V(TABLE_POS[0], TABLE_POS[1] + 1.4), radius: 1.6, label: 'E : Jouer à la roulette', action: () => CASINO_TABLE.open(ctx) });
  interactables.push({
    pos: BACK_DOOR_POS, radius: 1.5, label: 'E : Aller à la boutique',
    action: async () => { audio.sfx('door'); await game.goTo({ kind: 'shop', boss }, 'front'); },
  });
  interactables.push({ pos: FRONT_DOOR_POS, radius: 1.5, label: 'Porte de l’arène (fermée)', action: () => game.ui.toast('Le boss est vaincu, inutile de revenir en arrière !') });
  return {
    group: g, colliders, interactables,
    spawn: SPAWN_FRONT.clone(), spawnFacing: { x: 0.5, y: 0.8 },
    update: (_dt, t) => { shell.update(t); ambience.update(t); machines.forEach((m) => m.update(t)); table.update(t); casinoHats.update(t); },
    onEnter: () => {
      game.store.data.resume = { kind: 'casino', boss };
      game.store.save();
    },
    hud: () => `<div class="hud-left"><div class="museum-name">40 niveaux de l'humanité</div><b>🎰 Casino du Musée</b><br><span class="muted">Roulette, machines à sous, roue, dés, Avant/Après : gagnez des PTC avant la boutique.</span></div>${walletHud(game.store)}`,
  };
}

/* ------------------------------------------------------------- SHOP */
export function buildShop(game: GameApi, boss: number): SceneHandle {
  const shell = buildShell({ backDoor: true, frontDoor: true, leftColor: '#24485a', rightColor: '#6a4418', sconces: { left: [1.4, 5.0], back: [-4.6, 5.0] } });
  const g = shell.group;
  const colliders = shell.colliders;
  const c = counter(-1.4, -3.4, 'BOUTIQUE');
  c.mesh.remove(c.mesh.children[c.mesh.children.length - 1]); // l'enseigne murale "CHEZ MARCEL" remplace le panneau
  g.add(c.mesh);
  const decor = shopDecor(g);
  colliders.push(...decor.colliders);
  colliders.push(c.box);
  // le vendeur, derrière son comptoir
  const vendor = vendorNpc(-1.4, -4.55, () => game.playerPos);
  g.add(vendor.group);
  colliders.push(vendor.box);
  for (const [x, z, ax] of [[2.8, 1.6, true], [-3.0, 1.5, false]] as const) {
    const b = bench(x, z, ax);
    g.add(b.mesh);
    colliders.push(b.box);
  }
  g.add(rug(-1.4, -1.9, 3.2, 1.2, '#8a2a24', '#d8a050'));
  const next = nextAfterShop(boss);
  const nextRoom = next.kind === 'room' ? next.index : TOTAL_ROOMS + 1;
  const interactables: Interactable[] = [
    { pos: V(-1.4, -2.3), radius: 1.6, label: 'E : Parler au vendeur (acheter)', action: () => { vendor.show(); shopPanel(game.ui, game.store, nextRoom); } },
    {
      pos: BACK_DOOR_POS, radius: 1.5, label: next.kind === 'end' ? 'E : Sortie du musée' : `E : Continuer vers la salle ${nextRoom}`,
      action: async () => { audio.sfx('door'); await game.goTo(next, 'front'); },
    },
    { pos: FRONT_DOOR_POS, radius: 1.5, label: 'E : Retour au casino', action: () => game.goTo({ kind: 'casino', boss }, 'back') },
  ];
  return {
    group: g, colliders, interactables,
    spawn: SPAWN_FRONT.clone(), spawnFacing: { x: 0.5, y: 0.8 },
    update: (_dt, t) => { shell.update(t); vendor.update(t); decor.update(t); },
    onEnter: () => {
      game.store.data.resume = { kind: 'shop', boss };
      game.store.save();
    },
    hud: () => `<div class="hud-left"><div class="museum-name">40 niveaux de l'humanité</div><b>🛒 Boutique de Marcel</b><br><span class="muted">Échangez vos PTC contre des avantages.</span></div>${walletHud(game.store)}`,
  };
}
