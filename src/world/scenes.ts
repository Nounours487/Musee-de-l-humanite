import * as THREE from 'three';
import { audio } from '../core/audio';
import { makeRng } from '../core/rng';
import { CASINO_GAMES } from '../casino/registry';
import { getAchievement } from '../data/achievements';
import {
  blockOf, checkpointOf, isCheckpoint, mechanicFor, nextAfterRoom, nextAfterShop, roomsOfBlock, TOTAL_ROOMS,
} from '../data/progression';
import { getRoom } from '../data/rooms';
import { MECHANICS } from '../mechanics/registry';
import type { MechanicContext } from '../mechanics/types';
import {
  armoire, BACK_DOOR_X, bench, buildShell, counter, exhibitStand, FRONT_DOOR_X, HALF, rug, slotMachine, SMALL_DOOR_Z,
} from '../render/roomBuilder';
import { achievementImage } from '../render/textures';
import { CONTROLS_HTML, exhibitPanel, shopPanel, wardrobePanel } from '../ui/panels';
import { walletHud } from './hudCommon';
import { MECHANIC_INTRO, penguinMesh, penguinSay, penguinTalk } from './penguin';
import type { GameApi, Interactable, SceneHandle } from './types';

const V = (x: number, z: number, y = 0) => new THREE.Vector3(x, y, z);
const BACK_DOOR_POS = V(BACK_DOOR_X, -HALF + 0.6);
const FRONT_DOOR_POS = V(FRONT_DOOR_X, HALF - 0.6);
const SPAWN_FRONT = V(FRONT_DOOR_X, HALF - 1.6);
const SPAWN_BACK = V(BACK_DOOR_X, -HALF + 1.7);

/* ------------------------------------------------------------------ HUB */
export function buildHub(game: GameApi): SceneHandle {
  const shell = buildShell({ backDoor: true, smallDoor: true });
  const g = shell.group;
  const colliders = shell.colliders;
  for (const [x, z, ax] of [[-0.3, -2.6, true], [-2.6, 0.2, true], [3.2, 0.6, true], [0.8, 3.4, true]] as const) {
    const b = bench(x, z, ax);
    g.add(b.mesh);
    colliders.push(b.box);
  }
  g.add(rug(-2.4, -3.8, 2.0, 1.3, '#8a2a24', '#d8a050'));
  g.add(rug(-3.0, 3.9, 1.9, 1.2, '#8a2a24', '#d8a050'));
  g.add(rug(3.6, 4.0, 1.9, 1.2, '#4a6a34', '#c8b060'));
  const arm = armoire(-HALF + 0.55, -0.9);
  g.add(arm.mesh);
  colliders.push(arm.box);

  const peng = penguinMesh(-0.8, 2.3);
  g.add(peng.group);
  colliders.push({ minX: -1.1, maxX: -0.5, minZ: 2.0, maxZ: 2.6 });

  const store = game.store;
  const interactables: Interactable[] = [
    { pos: V(-0.8, 2.3), radius: 1.4, label: 'E : Parler au pingouin', action: () => penguinTalk(game.ui) },
    { pos: V(-HALF + 1.4, -0.9), radius: 1.5, label: 'E : Ouvrir le vestiaire', action: () => wardrobePanel(game.ui, store, () => game.applyCosmetics()) },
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
    update: (_dt, t) => { shell.update(t); peng.update(t); },
    onEnter: async () => {
      if (!store.data.introsSeen.includes(-1)) {
        store.data.introsSeen.push(-1);
        store.save();
        await penguinSay(game.ui, ['Bonjour, visiteur ! Je suis <b>Kernel</b>, le pingouin guide du Musée des Réussites de l\'Humanité.', 'Que s\'est-il passé entre <b>2006</b> et <b>2046</b> ? Vos souvenirs du futur commencent à s\'effacer… Traversez les <b>41 salles</b>, une par année, inspectez les <b>205 réussites</b> et affrontez les gardiens !', '<b>Z Q S D</b> pour marcher, <b>E</b> pour inspecter et interagir, <b>flèches</b> pour tirer contre les gardiens, <b>Échap</b> pour le menu.', 'Approchez-vous de moi et appuyez sur <b>E</b> pour discuter : je connais 10 sujets passionnants. Quand vous serez prêt, la <b>grande porte</b> du fond lance la visite !']);
      }
    },
    hud: () => `<div class="hud-left"><b>Hall d'entrée</b><br><span class="muted">Musée des Réussites de l'Humanité · 2006–2046</span></div>${walletHud(store)}`,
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
  const shell = buildShell({ backDoor: true, frontDoor: true });
  const g = shell.group;
  const colliders = shell.colliders;
  for (const [x, z, ax] of [[-0.2, -2.1, true], [3.0, 0.2, true], [0.6, 3.3, true]] as const) {
    const b = bench(x, z, ax);
    g.add(b.mesh);
    colliders.push(b.box);
  }
  g.add(rug(-2.4, -3.6, 2.0, 1.3, '#8a2a24', '#d8a050'));
  g.add(rug(3.8, 4.3, 1.9, 1.2, '#4a6a34', '#c8b060'));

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
    update: (dt, t) => { shell.update(t); exhibits.forEach((e) => e.update(t)); peng?.update(t); void dt; },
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
    },
    hud: () => {
      const info = mech.hudInfo?.(ctx);
      return `<div class="hud-left"><b>Salle ${index} / ${TOTAL_ROOMS} · ${room.year}</b><br>
        <span class="muted">Aile ${room.block + 1} · ${mech.name} · Salle ${room.roomInBlock + 1}/${roomsOfBlock(room.block).length} · 🚩 checkpoint salle ${checkpointOf(index)}</span>
        ${info ? `<br><span>${info}</span>` : ''}
        ${store.data.freeMode ? '<br><span class="small">🔓 Mode libre (Échap pour le désactiver)</span>' : ''}
        <br><span class="muted small">Réussites inspectées : ${ctx.achievements.filter((a) => store.isInspected(a.id)).length} / 5</span></div>${walletHud(store)}`;
    },
  };
}

/* ----------------------------------------------------------- CASINO */
const CASINO_SLOTS: [number, number][] = [[-3.6, -3.4], [0.4, -4.2], [-4.4, 0.8], [3.8, -1.0]];

export function buildCasino(game: GameApi, boss: number): SceneHandle {
  const shell = buildShell({ backDoor: true, frontDoor: true, leftColor: '#2a2358', rightColor: '#5a1a4a' });
  const g = shell.group;
  const colliders = shell.colliders;
  g.add(rug(0, 0.5, 4, 3, '#5a1a4a', '#e0c040'));
  const interactables: Interactable[] = [];
  CASINO_GAMES.slice(0, CASINO_SLOTS.length).forEach((cg, i) => {
    const [x, z] = CASINO_SLOTS[i];
    const m = slotMachine(x, z, cg.color, cg.ready ? cg.name.toUpperCase() : 'BIENTÔT');
    g.add(m.mesh);
    colliders.push(m.box);
    interactables.push({ pos: V(x + 0.8, z + 0.8), radius: 1.4, label: `E : ${cg.name}${cg.ready ? '' : ' (bientôt)'}`, action: () => cg.open({ store: game.store, ui: game.ui }) });
  });
  interactables.push({
    pos: BACK_DOOR_POS, radius: 1.5, label: 'E : Aller à la boutique',
    action: async () => { audio.sfx('door'); await game.goTo({ kind: 'shop', boss }, 'front'); },
  });
  interactables.push({ pos: FRONT_DOOR_POS, radius: 1.5, label: 'Porte de l’arène (fermée)', action: () => game.ui.toast('Le boss est vaincu, inutile de revenir en arrière !') });
  return {
    group: g, colliders, interactables,
    spawn: SPAWN_FRONT.clone(), spawnFacing: { x: 0.5, y: 0.8 },
    update: (_dt, t) => shell.update(t),
    onEnter: () => {
      game.store.data.resume = { kind: 'casino', boss };
      game.store.save();
    },
    hud: () => `<div class="hud-left"><b>🎰 Casino du Musée</b><br><span class="muted">Gagnez des Pleutre-Coins (PTC) avant la boutique.</span></div>${walletHud(game.store)}`,
  };
}

/* ------------------------------------------------------------- SHOP */
export function buildShop(game: GameApi, boss: number): SceneHandle {
  const shell = buildShell({ backDoor: true, frontDoor: true, leftColor: '#24485a', rightColor: '#6a4418' });
  const g = shell.group;
  const colliders = shell.colliders;
  const c = counter(-1.4, -3.4, 'BOUTIQUE');
  g.add(c.mesh);
  colliders.push(c.box);
  for (const [x, z, ax] of [[3.2, 0.6, true], [-3.0, 1.5, false]] as const) {
    const b = bench(x, z, ax);
    g.add(b.mesh);
    colliders.push(b.box);
  }
  g.add(rug(-1.4, -1.9, 3.2, 1.2, '#8a2a24', '#d8a050'));
  const next = nextAfterShop(boss);
  const nextRoom = next.kind === 'room' ? next.index : TOTAL_ROOMS + 1;
  const interactables: Interactable[] = [
    { pos: V(-1.4, -2.3), radius: 1.6, label: 'E : Acheter', action: () => shopPanel(game.ui, game.store, nextRoom) },
    {
      pos: BACK_DOOR_POS, radius: 1.5, label: next.kind === 'end' ? 'E : Sortie du musée' : `E : Continuer vers la salle ${nextRoom}`,
      action: async () => { audio.sfx('door'); await game.goTo(next, 'front'); },
    },
    { pos: FRONT_DOOR_POS, radius: 1.5, label: 'E : Retour au casino', action: () => game.goTo({ kind: 'casino', boss }, 'back') },
  ];
  return {
    group: g, colliders, interactables,
    spawn: SPAWN_FRONT.clone(), spawnFacing: { x: 0.5, y: 0.8 },
    update: (_dt, t) => shell.update(t),
    onEnter: () => {
      game.store.data.resume = { kind: 'shop', boss };
      game.store.save();
    },
    hud: () => `<div class="hud-left"><b>🛒 Boutique</b><br><span class="muted">Échangez vos PTC contre des avantages.</span></div>${walletHud(game.store)}`,
  };
}
