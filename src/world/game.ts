import { getCharacter, perkValue } from '../data/characters';
import * as THREE from 'three';
import { audio } from '../core/audio';
import { Input } from '../core/input';
import { Store } from '../core/state';
import { getCosmetic } from '../data/cosmetics';
import type { Location } from '../data/progression';
import { buildBossFight } from '../boss/bossFight';
import { Engine, screenToWorld } from '../render/engine';
import { PlayerSprite } from '../render/player';
import { HALF, type Box2 } from '../render/roomBuilder';
import { CONTROLS_HTML, inventoryPanel } from '../ui/panels';
import { buildSecretRoom } from './secretRoom';
import { UI } from '../ui/ui';
import { buildCasino, buildHub, buildMuseumRoom, buildShop } from './scenes';
import type { GameApi, Interactable, SceneHandle } from './types';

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
    await titleScreen(this.store.hasProgress());
    // L'accueil est assuré par le pingouin (onEnter du Hall).
    await this.goTo({ kind: 'hub' }, undefined, false);
  }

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
      case 'end': return buildHub(this);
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
    await this.scene?.onEnter?.();
    if (loc.kind === 'end') await this.ending();
  }

  private async ending(): Promise<void> {
    this.store.data.completed = true;
    this.store.data.clearedRooms = [];
    this.store.data.cards = [];
    this.store.data.checkpointRoom = 1;
    this.store.data.resume = { kind: 'room', index: 1 };
    this.store.save();
    await this.ui.alert('🏛️ Le musée est sauvé !',
      `<p>Vous avez traversé les 41 salles et vaincu les 4 gardiens. Les souvenirs de 2006–2046 sont préservés pour les générations futures.</p>
       <p>Merci d'avoir visité le musée <b>« 40 niveaux de l'humanité »</b> !</p><p class="muted">Vos cosmétiques et vos PTC sont conservés.</p>`, 'Retour au Hall');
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

  private frame(): void {
    const dt = Math.min(0.05, this.clock.getDelta());
    this.t += dt;
    const sc = this.scene;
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
    if (this.input.wasPressed('KeyI') && !sc.combat) { this.busy = true; inventoryPanel(this.ui, this.store); this.busy = false; }
    for (const code of ['KeyT', 'KeyB', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'KeyI']) if (this.input.wasPressed(code)) sc.onKey?.(code);
  }

  private async menu(): Promise<void> {
    this.busy = true;
    const inRoom = this.scene && !this.scene.combat;
    const free = this.store.data.freeMode;
    const v = await this.ui.choice('⏸️ Pause', `${CONTROLS_HTML}<p><b>Mode libre</b> : ${free ? '✅ activé' : '❌ désactivé'}<br><span class="muted">Activé, chaque porte vous laisse choisir : relever le défi ou passer directement à la salle suivante (sans récompense).</span></p>`, [
      { label: 'Réinitialiser la partie', value: 'reset' },
      { label: free ? 'Désactiver le mode libre' : 'Activer le mode libre', value: 'free' },
      ...(inRoom ? [{ label: 'Retour au Hall', value: 'hub' }] : []),
      { label: 'Reprendre', value: 'resume', primary: true },
    ], true, 'resume');
    if (v === 'hub') await this.goTo({ kind: 'hub' });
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
        this.applyCosmetics();
        await this.goTo({ kind: 'hub' });
      }
    }
    this.busy = false;
  }
}

/** Écran titre : attend un clic ou Entrée. */
function titleScreen(hasProgress: boolean): Promise<void> {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.id = 'title-screen';
    el.innerHTML = `<div class="title-inner">
      <div class="title-sub">Nuit de l'Info 2026 · Kernel Panic Systems</div>
      <h1>40 niveaux<br><span>de l'humanité</span></h1>
      <div class="title-years">2006 — 2046</div>
      <p>Vos souvenirs du futur s'effacent. Traversez le musée, une salle par année, et sauvez les réussites de l'Humanité.</p>
      <button class="btn primary big">${hasProgress ? 'Reprendre la visite' : 'Entrer dans le musée'}</button>
      <div class="muted small">Entrée ou clic pour commencer · Z Q S D pour se déplacer</div>
    </div>`;
    document.body.append(el);
    const go = () => {
      window.removeEventListener('keydown', onKey);
      audio.sfx('click');
      el.classList.add('out');
      setTimeout(() => { el.remove(); resolve(); }, 450);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') go(); };
    window.addEventListener('keydown', onKey);
    el.querySelector('button')!.addEventListener('click', go);
  });
}

function disposeGroup(g: THREE.Object3D): void {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
  });
}
