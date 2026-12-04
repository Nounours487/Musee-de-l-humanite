import { getCharacter, perkValue } from '../data/characters';
import * as THREE from 'three';
import { audio } from '../core/audio';
import { Input } from '../core/input';
import { Store } from '../core/state';
import { getCosmetic } from '../data/cosmetics';
import { blockOf, BOSS_AFTER, checkpointOf, roomsOfBlock, type Location } from '../data/progression';
import { buildBossFight } from '../boss/bossFight';
import { Engine, screenToWorld } from '../render/engine';
import { PlayerSprite } from '../render/player';
import { HALF, type Box2 } from '../render/roomBuilder';
import { CONTROLS_HTML, inventoryPanel } from '../ui/panels';
import { buildSecretRoom } from './secretRoom';
import { UI } from '../ui/ui';
import { buildCasino, buildHub, buildMuseumRoom, buildShop } from './scenes';
import type { GameApi, Interactable, SceneHandle } from './types';
import { konamiFx, listenKonami, listenWarp } from './konami';
import { checkSuccesses, successCount, successesPanel, unlockSuccess } from './successes';
import { buildThanksRoom } from './thanksRoom';

const SPEED = 4.2;
const RADIUS = 0.32;

export class Game implements GameApi {
  engine: Engine;
  input = new Input();
  store = new Store();
  ui = new UI();
  player = new PlayerSprite();
  playerPos = new THREE.Vector3();
  private scene: SceneHandle | null = null;
  private busy = false;
  private clock = new THREE.Clock();
  private t = 0;
  private hudCache = '';
  private current: Interactable | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas);
    this.engine.scene.add(this.player.root);
  }

  async start(): Promise<void> {
    await this.player.load();
    this.applyCosmetics();
    const kick = () => { audio.startMusic(); window.removeEventListener('keydown', kick); window.removeEventListener('click', kick); };
    window.addEventListener('keydown', kick);
    window.addEventListener('click', kick);
    this.engine.renderer.setAnimationLoop(() => this.frame());
    listenKonami(() => this.secretCode());
    listenWarp(() => void this.warpToLastBoss());
    this.store.onChange(() => checkSuccesses(this.store));
    checkSuccesses(this.store);
    await titleScreen(this.store.hasProgress(), successCount(this.store));
    // Arrivée : courte cinématique par la petite porte du Hall (passable), puis accueil du pingouin (onEnter du Hall).
    this.pendingEntrance = true;
    await this.goTo({ kind: 'hub' }, undefined, false);
  }

  /** Easter egg zszsqdqdba : pluie de pièces 8-bit, bonus et aura secrète la 1re fois, mode rétro à bascule. */
  private secretCode(): void {
    konamiFx();
    audio.sfx('success');
    setTimeout(() => audio.sfx('coin'), 350);
    const retro = document.body.classList.toggle('retro');
    // 1re fois : succès « Rétro-gamer » (+100 PTC et Aura 8-bit, portée tout de suite)
    if (unlockSuccess(this.store, 'konami')) {
      this.store.data.equipped.aura = 'aura-konami';
      this.store.save();
      this.applyCosmetics();
      this.ui.toast('🐧 Kernel : « Haut, bas, haut, bas… Tu connais les classiques ! »', 'good');
      setTimeout(() => this.ui.toast('📺 Mode rétro activé · retapez le code pour l’enlever', 'info'), 900);
    } else {
      this.ui.toast(retro ? '📺 Mode rétro activé · retapez le code pour l’enlever' : '📺 Mode rétro désactivé', 'info');
    }
  }

  /**
   * Code « azertyuiop » : téléporte devant la porte du dernier boss (Robot Chevalier).
   * On arrive dans la dernière salle (2046), épreuve validée et porte du fond ouverte, juste devant elle.
   */
  private async warpToLastBoss(): Promise<void> {
    if (this.cut || this.warping || document.getElementById('title-screen')) return;
    this.warping = true;
    try {
      const last = BOSS_AFTER[BOSS_AFTER.length - 1];
      const d = this.store.data;
      // salles et cartes de l'aile en cours considérées comme faites, checkpoint de la dernière aile
      for (const r of roomsOfBlock(blockOf(last))) if (!d.clearedRooms.includes(r)) d.clearedRooms.push(r);
      d.checkpointRoom = checkpointOf(last);
      if (!d.introsSeen.includes(blockOf(last))) d.introsSeen.push(blockOf(last)); // pas de présentation de l'aile : on va droit au but
      d.resume = { kind: 'room', index: last };
      this.store.save();
      this.ui.closeAll();
      this.ui.toast('🌀 Code « azertyuiop » : direction le dernier gardien !', 'good');
      audio.sfx('door');
      await this.goTo({ kind: 'room', index: last }, 'back');
      this.ui.closeAll();
      this.ui.toast('🤖 Le Robot Chevalier vous attend derrière la porte du fond…', 'info');
    } finally {
      this.warping = false;
    }
  }
  private warping = false;

  applyCosmetics(): void {
    const hoodie = getCosmetic(this.store.data.equipped.hoodie);
    const aura = getCosmetic(this.store.data.equipped.aura);
    this.player.setHoodie(hoodie?.color ?? '#c8282a');
    this.player.setAura(aura?.color ?? 'none');
    this.player.setHat(this.store.data.equipped.hat);
    this.player.setSkin(this.store.data.equipped.skin);
    this.player.setAccessory(this.store.data.equipped.accessory);
    if (this.player.characterId !== getCharacter(this.store.data.equipped.character).id) void this.player.setCharacter(this.store.data.equipped.character);
  }

  private build(loc: Location, from: 'front' | 'back'): SceneHandle {
    switch (loc.kind) {
      case 'hub': return buildHub(this);
      case 'room': return buildMuseumRoom(this, loc.index, from);
      case 'boss': return buildBossFight(this, loc.boss);
      case 'casino': return buildCasino(this, loc.boss);
      case 'shop': return buildShop(this, loc.boss);
      case 'end': return buildThanksRoom(this);
      case 'secret': return buildSecretRoom(this);
    }
  }

  async goTo(loc: Location, from: 'front' | 'back' = 'front', fade = true): Promise<void> {
    const swap = () => {
      if (this.scene) {
        this.scene.dispose?.();
        this.engine.scene.remove(this.scene.group);
        disposeGroup(this.scene.group);
      }
      this.scene = this.build(loc, from);
      this.engine.scene.add(this.scene.group);
      this.engine.setFlipped(!!this.scene.flipped);
      this.playerPos.copy(this.scene.spawn);
      this.player.root.position.copy(this.playerPos);
      this.player.update(0, this.scene.spawnFacing);
      this.player.update(0, { x: 0, y: 0 });
      this.input.clear();
    };
    if (fade) await this.ui.fade(swap);
    else swap();
    this.settle = 1; // léger recadrage de la caméra à l'arrivée dans une salle
    if (this.pendingEntrance && this.scene?.entrance) { this.pendingEntrance = false; await this.playEntrance(this.scene.entrance); }
    await this.scene?.onEnter?.();
    if (loc.kind === 'end') await this.ending();
  }

  /** Fin de partie : succès de fin de run, remise à zéro de la progression, puis la salle des remerciements prend le relais. */
  private async ending(): Promise<void> {
    const d = this.store.data;
    const noShop = !d.run.shop, noCasino = !d.run.casino;
    d.completed = true;
    d.clearedRooms = [];
    d.cards = [];
    d.checkpointRoom = 1;
    d.resume = { kind: 'room', index: 1 };
    d.run = { shop: false, casino: false }; // nouvelle partie : nouveau suivi
    this.store.save();
    unlockSuccess(this.store, 'fin');
    if (noShop) unlockSuccess(this.store, 'sans-shop');
    if (noCasino) unlockSuccess(this.store, 'sans-casino');
    await this.ui.alert('🏛️ Le musée est sauvé !',
      `<p>Vous avez traversé les 41 salles et vaincu les 4 gardiens. Les souvenirs de 2006–2046 sont préservés pour les générations futures.</p>
       <p>Toute l'équipe du musée vous attend dans la <b>salle des remerciements</b>. Approchez-vous de chacun !</p>
       <p class="muted">Succès : ${successCount(this.store)} · vos cosmétiques et vos PTC sont conservés.</p>`, 'Entrer dans la salle');
  }

  async failToCheckpoint(reason: string): Promise<void> {
    const cp = this.store.resetToCheckpoint();
    await this.ui.alert('💫 Vos souvenirs vacillent…', `${reason}<br>Retour au checkpoint : <b>salle ${cp}</b>.`, 'Réessayer');
    await this.goTo({ kind: 'room', index: cp }, 'front');
  }

  private collide(x: number, z: number): boolean {
    const boxes: Box2[] = this.scene?.colliders ?? [];
    return boxes.some((b) => x + RADIUS > b.minX && x - RADIUS < b.maxX && z + RADIUS > b.minZ && z - RADIUS < b.maxZ);
  }

  private pendingEntrance = false;
  private settle = 0;
  /** Cinématique en cours : renvoie le déplacement écran du joueur pour cette frame, ou null quand elle est finie. */
  private cut: ((dt: number) => { x: number; y: number; idle?: boolean } | null) | null = null;

  /**
   * Arrivée par la petite porte du mur vert (Hub_Musee.jpeg) : la porte s'ouvre, le visiteur entre, avance dans le Hall,
   * puis on lui rend la main. ~4 s ; Espace / Entrée / Échap / clic pour passer.
   */
  private playEntrance(e: NonNullable<SceneHandle['entrance']>): Promise<void> {
    const ease = (k: number) => (k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k));
    const pts = [e.from, ...e.path];
    const seg = pts.slice(1).map((p, i) => p.distanceTo(pts[i]));
    const total = seg.reduce((a, b) => a + b, 0);
    const WALK0 = 0.85, WALK = 2.7, END = WALK0 + WALK + 0.5;
    const bars = document.getElementById('cinebars');
    bars?.classList.add('on');
    this.ui.hidePrompt();
    let t = 0;
    let skip = false;
    const onSkip = (ev: Event) => {
      if (ev instanceof KeyboardEvent && !['Space', 'Enter', 'Escape', 'KeyE'].includes(ev.code)) return;
      skip = true;
    };
    window.addEventListener('keydown', onSkip);
    window.addEventListener('pointerdown', onSkip);
    const posAt = (d: number) => {
      let rest = Math.max(0, Math.min(total, d));
      for (let i = 0; i < seg.length; i++) {
        if (rest <= seg[i]) return pts[i].clone().lerp(pts[i + 1], seg[i] ? rest / seg[i] : 1);
        rest -= seg[i];
      }
      return pts[pts.length - 1].clone();
    };
    const right = screenToWorld(1, 0).normalize(), up = screenToWorld(0, 1).normalize();
    this.player.root.visible = false;
    this.playerPos.copy(e.from);
    return new Promise((resolve) => {
      const finish = () => {
        window.removeEventListener('keydown', onSkip);
        window.removeEventListener('pointerdown', onSkip);
        bars?.classList.remove('on');
        e.setOpen(0);
        this.player.root.visible = true;
        this.playerPos.copy(pts[pts.length - 1]);
        this.engine.setView(null, 1);
        this.input.clear();
        this.cut = null;
        resolve();
      };
      this.cut = (dt) => {
        t += dt;
        if (skip || t >= END) { finish(); return null; }
        // porte : s'ouvre, reste ouverte pendant l'entrée, se referme derrière le visiteur
        const open = t < 1.0 ? ease(t / 0.8) : t < WALK0 + 1.3 ? 1 : 1 - ease((t - WALK0 - 1.3) / 0.7);
        e.setOpen(open);
        // caméra : zoom sur la porte, puis retour au cadrage normal pendant la marche
        const k = ease((t - WALK0 - 0.6) / 1.6);
        this.engine.setView(e.focus.clone().lerp(new THREE.Vector3(0, 1.1, 0), k), 1.55 + (1 - 1.55) * k);
        if (t < WALK0) return { x: 0, y: 0 };
        this.player.root.visible = true;
        const d = ((t - WALK0) / WALK) * total;
        const prev = this.playerPos.clone();
        this.playerPos.copy(posAt(d));
        const step = this.playerPos.clone().sub(prev);
        if (step.lengthSq() < 1e-8) return { x: 1, y: 0.15, idle: true }; // arrêt : regarde vers le Hall
        step.normalize();
        return { x: step.dot(right), y: step.dot(up) };
      };
    });
  }

  private frame(): void {
    const dt = Math.min(0.05, this.clock.getDelta());
    this.t += dt;
    const sc = this.scene;
    if (this.cut && sc) {
      const mv = this.cut(dt);
      this.player.root.position.copy(this.playerPos);
      sc.update?.(dt, this.t);
      if (mv?.idle) { this.player.update(0, mv); this.player.update(dt, { x: 0, y: 0 }); }
      else this.player.update(dt, mv ?? { x: 0, y: 0 });
      this.engine.render();
      this.input.endFrame();
      return;
    }
    if (this.settle > 0) {
      this.settle = Math.max(0, this.settle - dt * 2.2);
      const k = this.settle * this.settle;
      this.engine.setView(null, 1 + 0.045 * k);
    }
    const paused = this.ui.isModalOpen() || this.busy;
    let move = { x: 0, y: 0 };
    if (sc && !paused) {
      move = this.input.move(!sc.combat);
      if (sc.flipped) move = { x: -move.x, y: -move.y };
      if (move.x || move.y) {
        const d = screenToWorld(move.x, move.y).multiplyScalar(SPEED * perkValue(this.store.data.equipped.character, 'speed', 1) * dt);
        const b = sc.bounds ?? { minX: -HALF + 0.6, maxX: HALF - 0.4, minZ: -HALF + 0.6, maxZ: HALF - 0.4 };
        const nx = THREE.MathUtils.clamp(this.playerPos.x + d.x, b.minX, b.maxX);
        if (!this.collide(nx, this.playerPos.z)) this.playerPos.x = nx;
        const nz = THREE.MathUtils.clamp(this.playerPos.z + d.z, b.minZ, b.maxZ);
        if (!this.collide(this.playerPos.x, nz)) this.playerPos.z = nz;
      }
      this.player.root.position.copy(this.playerPos);
      sc.update?.(dt, this.t);
      this.handleKeys(sc);
    } else if (sc) {
      sc.update?.(0, this.t);
    }
    this.player.update(paused ? 0 : dt, move);
    this.updatePrompt(sc, paused);
    if (sc) {
      const hud = sc.hud();
      if (hud !== this.hudCache) { this.ui.setHud(hud); this.hudCache = hud; }
    }
    this.engine.render();
    this.input.endFrame();
  }

  private updatePrompt(sc: SceneHandle | null, paused: boolean): void {
    this.current = null;
    if (!sc || paused) { this.ui.hidePrompt(); return; }
    let best = Infinity;
    for (const it of sc.interactables) {
      const d = Math.hypot(it.pos.x - this.playerPos.x, it.pos.z - this.playerPos.z);
      if (d < it.radius && d < best) { best = d; this.current = it; }
    }
    if (!this.current) { this.ui.hidePrompt(); return; }
    const p = this.engine.toScreen(this.playerPos.clone().setY(2.4));
    const label = typeof this.current.label === 'function' ? this.current.label() : this.current.label;
    this.ui.showPrompt(label, p.x, p.y);
  }

  private handleKeys(sc: SceneHandle): void {
    if (this.input.wasPressed('KeyE') && this.current) {
      const it = this.current;
      this.busy = true;
      audio.sfx('click');
      Promise.resolve(it.action()).catch((e) => console.error(e)).finally(() => { this.busy = false; });
    }
    if (this.input.wasPressed('KeyM')) this.ui.toast(audio.toggleMusic() ? '🎵 Musique activée' : '🔇 Musique coupée');
    if (this.input.wasPressed('Escape')) void this.menu();
    if (this.input.wasPressed('KeyU') && !sc.combat) successesPanel(this.ui, this.store);
    if (this.input.wasPressed('KeyI') && !sc.combat) { this.busy = true; inventoryPanel(this.ui, this.store); this.busy = false; }
    for (const code of ['KeyT', 'KeyB', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'KeyI']) if (this.input.wasPressed(code)) sc.onKey?.(code);
  }

  private async menu(): Promise<void> {
    this.busy = true;
    const inRoom = this.scene && !this.scene.combat;
    const free = this.store.data.freeMode;
    const v = await this.ui.choice('⏸️ Pause', `${CONTROLS_HTML}<p><b>Mode libre</b> : ${free ? '✅ activé' : '❌ désactivé'}<br><span class="muted">Activé, chaque porte vous laisse choisir : relever le défi ou passer directement à la salle suivante (sans récompense).</span></p>`, [
      { label: 'Réinitialiser la partie', value: 'reset' },
      { label: `🏆 Succès (${successCount(this.store)})`, value: 'success' },
      { label: free ? 'Désactiver le mode libre' : 'Activer le mode libre', value: 'free' },
      ...(inRoom ? [{ label: 'Retour au Hall', value: 'hub' }] : []),
      { label: 'Reprendre', value: 'resume', primary: true },
    ], true, 'resume');
    if (v === 'hub') await this.goTo({ kind: 'hub' });
    if (v === 'success') successesPanel(this.ui, this.store);
    if (v === 'free') {
      this.store.data.freeMode = !free;
      this.store.save();
      this.ui.toast(this.store.data.freeMode ? '🔓 Mode libre activé : les défis deviennent facultatifs' : '🔒 Mode libre désactivé', 'good');
    }
    if (v === 'reset') {
      const ok = await this.ui.choice('Réinitialiser ?', 'Toute la progression, les PTC et les cosmétiques seront effacés.', [
        { label: 'Annuler', value: false }, { label: 'Tout effacer', value: true, primary: true }], true, false);
      if (ok) {
        this.store.reset();
        document.body.classList.remove('retro');
        this.applyCosmetics();
        await this.goTo({ kind: 'hub' });
      }
    }
    this.busy = false;
  }
}

/**
 * Écran de connexion : façade du musée la nuit (murs vert et bordeaux, appliques, frise des 41 années qui défile,
 * Kernel qui fait signe). On entre uniquement en cliquant sur le billet : un clic explicite (et il débloque le son).
 */
function titleScreen(hasProgress: boolean, successes: string): Promise<void> {
  return new Promise((resolve) => {
    const base = import.meta.env.BASE_URL;
    const years = Array.from({ length: 41 }, (_, i) => 2006 + i);
    const frame = (y: number) => `<figure class="tf-frame"><img src="${base}${y === 2013 ? 'assets/room2013/portrait-1.jpg' : `assets/achievements/a-${y}-1.jpg`}" alt="" loading="lazy"><figcaption>${y}</figcaption></figure>`;
    const strip = years.map(frame).join('');
    const el = document.createElement('div');
    el.id = 'title-screen';
    el.innerHTML = `
      <canvas class="title-dust"></canvas>
      <div class="title-sconce l"></div><div class="title-sconce r"></div>
      <div class="title-frieze"><div class="tf-track">${strip}${strip}</div></div>
      <div class="title-inner">
        <div class="title-plaque">
          <div class="title-sub">Nuit de l'Info 2026 · Cyber PLeutre</div>
          <h1>40 niveaux<br><span>de l'humanité</span></h1>
          <div class="title-years">2006 — 2046</div>
          <p>Vos souvenirs du futur s'effacent. Traversez le musée, une salle par année, et sauvez les réussites de l'Humanité.</p>
          <button class="ticket" type="button">
            <span class="ticket-stub">N° 2026</span>
            <span class="ticket-main"><b>▶ Cliquer pour jouer</b><small>${hasProgress ? 'Reprendre la visite là où vous l’aviez laissée' : 'Entrée gratuite · 41 salles · 4 gardiens'}</small></span>
          </button>
          <div class="title-meta"><span>🏆 Succès ${successes}</span><span>🎧 Son conseillé</span><span>⌨️ ZQSD · E · Échap</span></div>
        </div>
      </div>
      <div class="title-kernel"><div class="tk-bubble">Clique sur le billet pour entrer !</div><img src="${base}assets/pingouin.png" alt="Kernel"></div>`;
    document.body.append(el);
    // poussière dorée qui flotte dans la lumière
    const cv = el.querySelector('canvas')!;
    const ctx = cv.getContext('2d')!;
    const resize = () => { cv.width = Math.ceil(window.innerWidth / 3); cv.height = Math.ceil(window.innerHeight / 3); };
    resize();
    window.addEventListener('resize', resize);
    const motes = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), s: Math.random() * 0.6 + 0.4, p: Math.random() * 6 }));
    let alive = true;
    const loop = (now: number) => {
      if (!alive) return;
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (const m of motes) {
        m.y -= 0.00025 * m.s;
        if (m.y < -0.02) m.y = 1.02;
        const x = (m.x + Math.sin(now / 2400 + m.p) * 0.01) * cv.width;
        ctx.fillStyle = `rgba(255,214,140,${0.25 + 0.35 * (0.5 + 0.5 * Math.sin(now / 700 + m.p))})`;
        ctx.fillRect(Math.round(x), Math.round(m.y * cv.height), m.s > 0.8 ? 2 : 1, m.s > 0.8 ? 2 : 1);
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    const btn = el.querySelector<HTMLButtonElement>('.ticket')!;
    btn.addEventListener('click', () => {
      audio.sfx('door');
      btn.classList.add('torn');
      el.classList.add('out');
      setTimeout(() => { alive = false; window.removeEventListener('resize', resize); el.remove(); resolve(); }, 650);
    }, { once: true });
  });
}

function disposeGroup(g: THREE.Object3D): void {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
  });
}
