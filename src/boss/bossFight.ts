import * as THREE from 'three';
import { audio } from '../core/audio';
import { BOSSES } from '../data/bosses';
import { COSMETICS } from '../data/cosmetics';
import type { BossDef, BossPattern, BossPose } from '../data/types';
import { BILLBOARD_Y, SCREEN_RIGHT, screenToWorld } from '../render/engine';
import { ARENA_WALLS, buildArenaDecor } from './arenaDecor';
import { buildShell, HALF } from '../render/roomBuilder';
import { toTexture } from '../render/textures';
import { walletHud } from '../world/hudCommon';
import type { GameApi, SceneHandle } from '../world/types';

interface Bullet { mesh: THREE.Mesh; vel: THREE.Vector3; life: number; friendly: boolean }

const ARENA = HALF - 0.5;
const BASE_HEARTS = 5;

const POSES: BossPose[] = ['repos', 'attaque1', 'attaque2', 'touche'];

/** Textures des 4 poses (ou visuel placeholder si le boss n'a pas de sprite). */
function bossTextures(def: BossDef): { tex: Record<BossPose, THREE.Texture>; aspect: Record<BossPose, number> } {
  const tex = {} as Record<BossPose, THREE.Texture>;
  const aspect = { repos: 0.9, attaque1: 0.95, attaque2: 1.05, touche: 0.95 } as Record<BossPose, number>;
  if (def.sprite) {
    const loader = new THREE.TextureLoader();
    for (const p of POSES) {
      const t = loader.load(import.meta.env.BASE_URL + `assets/bosses/${def.sprite}_${p}.png`, (tx) => {
        const img = tx.image as HTMLImageElement;
        aspect[p] = img.width / img.height;
      });
      t.colorSpace = THREE.SRGBColorSpace;
      tex[p] = t;
    }
    return { tex, aspect };
  }
  const t = placeholderTexture(def);
  for (const p of POSES) { tex[p] = t; aspect[p] = 1; }
  return { tex, aspect };
}

function placeholderTexture(def: BossDef): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = def.color;
  ctx.beginPath();
  ctx.arc(32, 26, 22, Math.PI, 0);
  ctx.lineTo(54, 58);
  ctx.lineTo(10, 58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.fillRect(20, 22, 8, 10);
  ctx.fillRect(36, 22, 8, 10);
  return toTexture(c);
}

export function buildBossFight(game: GameApi, bossIndex: number): SceneHandle {
  const def = BOSSES[bossIndex];
  const store = game.store;
  const [lw, rw] = ARENA_WALLS[def.arena];
  const shell = buildShell({ leftColor: lw, rightColor: rw });
  const g = shell.group;
  const decor = buildArenaDecor(g, def.arena);
  const red = new THREE.PointLight(def.color, 8, 14);
  red.position.set(0, 3, 0);
  g.add(red);

  // boss
  const bossGroup = new THREE.Group();
  const bill = new THREE.Group();
  bill.rotation.y = Math.PI / 4;
  const frames = bossTextures(def);
  const bossMat = new THREE.MeshBasicMaterial({ map: frames.tex.repos, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide });
  const size = 3.0 + bossIndex * 0.25; // hauteur du sprite
  const bossMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, BILLBOARD_Y), bossMat);
  bossMesh.scale.set(size, size, 1);
  bossMesh.position.y = (size * BILLBOARD_Y) / 2 + 0.05;
  let pose: BossPose = 'repos';
  let poseTime = 0;
  let pending: BossPattern | null = null;
  let windup = 0;
  const setPose = (p: BossPose, dur: number) => { pose = p; poseTime = dur; };
  bill.add(bossMesh);
  bossGroup.add(bill);
  const bshadow = new THREE.Mesh(new THREE.CircleGeometry(1.0, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.4, depthWrite: false }));
  bshadow.rotation.x = -Math.PI / 2;
  bshadow.position.y = 0.02;
  bossGroup.add(bshadow);
  bossGroup.position.set(0, 0, -2.5);
  g.add(bossGroup);

  const bullets: Bullet[] = [];
  const bulletGeo = new THREE.SphereGeometry(0.18, 8, 6);
  const enemyMat = new THREE.MeshBasicMaterial({ color: def.color });
  const enemyCore = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const friendlyMat = new THREE.MeshBasicMaterial({ color: '#3dff8a' });
  const spawnBullet = (pos: THREE.Vector3, vel: THREE.Vector3, friendly: boolean) => {
    const m = new THREE.Mesh(bulletGeo, friendly ? friendlyMat : enemyMat);
    if (!friendly) {
      const core = new THREE.Mesh(bulletGeo, enemyCore);
      core.scale.setScalar(0.5);
      m.add(core);
    }
    m.position.copy(pos).setY(0.8);
    g.add(m);
    bullets.push({ mesh: m, vel, life: friendly ? 0.9 : 6, friendly });
  };

  const maxHearts = BASE_HEARTS + store.data.bonusHearts;
  let hearts = maxHearts;
  let bossHp = def.hp;
  let invuln = 0;
  let fireCd = 0;
  let attackCd = 2.0;
  let spiral = 0;
  let spiralAngle = 0;
  let charge = 0;
  const chargeDir = new THREE.Vector3();
  let flash = 0;
  let over = false;
  let started = false;
  let patternIdx = 0;

  const toPlayer = () => game.playerPos.clone().sub(bossGroup.position).setY(0).normalize();
  const attack = (p: BossPattern) => {
    const o = bossGroup.position;
    switch (p) {
      case 'radial': {
        const n = 12 + bossIndex * 2;
        const off = Math.random() * Math.PI;
        for (let i = 0; i < n; i++) {
          const a = off + (i / n) * Math.PI * 2;
          spawnBullet(o, new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(3.6), false);
        }
        break;
      }
      case 'aimed': {
        const d = toPlayer();
        for (const s of [-0.28, 0, 0.28]) spawnBullet(o, d.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), s).multiplyScalar(5.2), false);
        break;
      }
      case 'spiral': spiral = 1.8; break;
      case 'charge': charge = 0.7; chargeDir.copy(toPlayer()); break;
      case 'rain':
        for (let i = 0; i < 9; i++) {
          const fromLeft = i % 2 === 0;
          const t = -ARENA + Math.random() * ARENA * 2;
          spawnBullet(fromLeft ? new THREE.Vector3(-ARENA, 0, t) : new THREE.Vector3(t, 0, -ARENA),
            fromLeft ? new THREE.Vector3(3 + Math.random(), 0, 0) : new THREE.Vector3(0, 0, 3 + Math.random()), false);
        }
        break;
    }
  };

  const hurtPlayer = () => {
    if (invuln > 0 || over) return;
    hearts--;
    invuln = 1.1;
    audio.sfx('hit');
    game.player.play('hit');
    if (hearts <= 0) {
      over = true;
      store.data.bonusHearts = 0;
      store.save();
      void game.failToCheckpoint(`${def.name} vous a vaincu…`);
    }
  };

  const win = async () => {
    over = true;
    bullets.forEach((b) => g.remove(b.mesh));
    bullets.length = 0;
    bossGroup.visible = false;
    audio.sfx('success');
    store.data.bonusHearts = 0;
    if (!store.data.bossesDefeated.includes(bossIndex)) store.data.bossesDefeated.push(bossIndex);
    const gained = store.addPtc(def.rewardPtc);
    let unlock = '';
    const cos = COSMETICS.find((c) => c.id === def.unlockCosmetic);
    if (cos && !store.data.owned.includes(cos.id)) {
      store.data.owned.push(cos.id);
      unlock = `<br>🎁 Cosmétique débloqué : <b>${cos.name}</b> (à porter au vestiaire du Hall).`;
    }
    store.save();
    await game.ui.alert(`🏆 ${def.name} est vaincu !`, `Vous gagnez <b>${gained} PTC</b>.${unlock}<br><br>Direction le casino puis la boutique.`, 'Continuer');
    await game.goTo({ kind: 'casino', boss: bossIndex }, 'front');
  };

  const heartsHtml = () => '❤️'.repeat(Math.max(0, hearts)) + '🖤'.repeat(Math.max(0, maxHearts - hearts));

  return {
    group: g, colliders: shell.colliders, interactables: [], combat: true,
    bounds: { minX: -ARENA, maxX: ARENA, minZ: -ARENA, maxZ: ARENA },
    spawn: new THREE.Vector3(0, 0, 3.5), spawnFacing: { x: 0, y: 1 },
    onEnter: async () => {
      store.data.resume = { kind: 'room', index: store.data.checkpointRoom };
      store.save();
      if (store.data.freeMode) {
        const v = await game.ui.choice(`👹 ${def.name}`, `<i>${def.subtitle}</i><br><br>${def.lore}<br><br>🔓 <b>Mode libre</b> : combattre le gardien, ou passer directement à la suite (sans récompense) ?`, [
          { label: 'Passer le gardien', value: 'skip' }, { label: 'Combattre !', value: 'fight', primary: true },
        ], false);
        if (v === 'skip') { over = true; await game.goTo({ kind: 'casino', boss: bossIndex }, 'front'); return; }
        started = true;
        return;
      }
      await game.ui.alert(`👹 ${def.name}`, `<i>${def.subtitle}</i><br><br>${def.lore}<br><br><b>ZQSD</b> : se déplacer · <b>Flèches</b> : tirer<br>Vous avez ${maxHearts} cœurs. Évitez les projectiles !`, 'Combattre !');
      started = true;
    },
    update(dt, t) {
      shell.update(t);
      decor(t);
      if (!started || over) return;
      invuln = Math.max(0, invuln - dt);
      fireCd -= dt;
      // tir du joueur (flèches, 4 directions écran)
      const s = game.input.shoot();
      if (s && fireCd <= 0) {
        fireCd = 0.26;
        const dir = screenToWorld(s.x, s.y).normalize();
        spawnBullet(game.playerPos.clone().add(dir.clone().multiplyScalar(0.4)), dir.multiplyScalar(10), true);
        game.player.play('attack', s.x || (s.y > 0 ? 1 : -1));
        audio.sfx('shoot');
      }
      // déplacement du boss
      const bp = bossGroup.position;
      if (charge > 0) {
        charge -= dt;
        bp.addScaledVector(chargeDir, 9 * dt);
      } else {
        const d = toPlayer();
        const wobble = new THREE.Vector3(Math.cos(t * 1.3), 0, Math.sin(t * 0.9));
        bp.addScaledVector(d.multiplyScalar(0.6).add(wobble.multiplyScalar(0.8)).normalize(), def.speed * dt);
      }
      bp.x = THREE.MathUtils.clamp(bp.x, -ARENA + 1, ARENA - 1);
      bp.z = THREE.MathUtils.clamp(bp.z, -ARENA + 1, ARENA - 1);
      bill.position.y = Math.sin(t * 2.5) * 0.15;
      // attaques
      attackCd -= dt;
      if (attackCd <= 0 && !pending) {
        pending = def.patterns[patternIdx % def.patterns.length];
        patternIdx += 1 + (Math.random() < 0.3 ? 1 : 0);
        windup = 0.4;
        setPose('attaque1', 0.4);
      }
      if (pending) {
        windup -= dt;
        if (windup <= 0) {
          attack(pending);
          pending = null;
          attackCd = def.attackDelay;
          setPose('attaque2', 0.45);
        }
      }
      // pose et orientation du sprite
      poseTime -= dt;
      if (poseTime <= 0 && !pending) pose = 'repos';
      bossMat.map = frames.tex[pose];
      const playerOnRight = game.playerPos.clone().sub(bp).dot(SCREEN_RIGHT) > 0;
      const flip = (def.facing === 'right') !== playerOnRight ? -1 : 1;
      bossMesh.scale.x = size * frames.aspect[pose] * flip;
      if (spiral > 0) {
        spiral -= dt;
        spiralAngle += dt * 7;
        if (Math.floor(spiral * 14) !== Math.floor((spiral + dt) * 14)) {
          for (const k of [0, Math.PI]) spawnBullet(bp, new THREE.Vector3(Math.cos(spiralAngle + k), 0, Math.sin(spiralAngle + k)).multiplyScalar(3.4), false);
        }
      }
      // projectiles
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.mesh.position.addScaledVector(b.vel, dt);
        b.life -= dt;
        const p = b.mesh.position;
        let dead = b.life <= 0 || Math.abs(p.x) > HALF || Math.abs(p.z) > HALF;
        if (!dead && b.friendly && Math.hypot(p.x - bp.x, p.z - bp.z) < 1.1) {
          dead = true;
          bossHp -= 1;
          flash = 0.08;
          if (!pending && pose !== 'attaque2') setPose('touche', 0.18);
          audio.sfx('bossHit');
          if (bossHp <= 0) { void win(); return; }
        }
        if (!dead && !b.friendly && Math.hypot(p.x - game.playerPos.x, p.z - game.playerPos.z) < 0.45) {
          dead = true;
          hurtPlayer();
        }
        if (dead) { g.remove(b.mesh); bullets.splice(i, 1); }
      }
      if (Math.hypot(bp.x - game.playerPos.x, bp.z - game.playerPos.z) < 1.1) hurtPlayer();
      flash = Math.max(0, flash - dt);
      bossMat.color.set(flash > 0 ? '#ff8080' : '#ffffff');
      game.player.root.visible = invuln <= 0 || Math.floor(invuln * 12) % 2 === 0;
    },
    dispose() {
      game.player.root.visible = true;
    },
    hud: () => `<div class="hud-left"><b>👹 ${def.name}</b> <span class="muted">${def.subtitle}</span>
      <div class="bar red boss"><div style="width:${Math.max(0, (bossHp / def.hp) * 100)}%"></div><span>${Math.max(0, bossHp)} / ${def.hp}</span></div>
      <div class="hearts">${heartsHtml()}</div></div>${walletHud(store)}`,
  };
}
