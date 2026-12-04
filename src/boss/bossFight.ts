import * as THREE from 'three';
import { audio } from '../core/audio';
import { BOSSES } from '../data/bosses';
import { perkValue } from '../data/characters';
import { COSMETICS } from '../data/cosmetics';
import { getArmor, getWeapon, WEAPONS } from '../data/equipment';
import type { BossDef, BossPattern, BossPose } from '../data/types';
import { BILLBOARD_Y, SCREEN_RIGHT, screenToWorld } from '../render/engine';
import { ARENA_WALLS, buildArenaDecor } from './arenaDecor';
import { BOSS_PROJECTILE, Hazards, projectileTexture } from './hazards';
import { buildShell, HALF } from '../render/roomBuilder';
import { toTexture } from '../render/textures';
import { walletHud } from '../world/hudCommon';
import type { GameApi, SceneHandle } from '../world/types';

interface Bullet { mesh: THREE.Object3D; vel: THREE.Vector3; life: number; friendly: boolean; damage: number }

const ARENA = HALF - 0.5;
const BASE_HEARTS = 5;
/** Dégâts d'un coup de boss, en demi-cœurs (1 = un demi-cœur). */
const DAMAGE = 1;
/** Facteur de vitesse des projectiles ennemis (rééquilibrage : plus lents). */
const BULLET_SPEED = 0.75;
/** Bouclier du joueur (touche Espace) : durée max de maintien (s) et temps de recharge complète (s). */
const GUARD_MAX = 2.0;
const GUARD_RECHARGE = 4.0;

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
  // Projectiles thématiques : dossiers (Snowden), pièces d'or (Trump), glyphes 0/1 (Hacker), éclats violets (Robot)
  const theme = BOSS_PROJECTILE[bossIndex] ?? 'orb';
  const enemyMats = [0, 1].map((v) => new THREE.SpriteMaterial({ map: projectileTexture(theme, def.color, v), depthWrite: false }));
  const enemyScale = bossIndex === 3 ? 1.3 : 1; // projectiles du boss final : plus gros et plus lisibles
  const hazards = new Hazards(g, def.color, theme, ARENA);
  let chargeDelay = 0;
  const friendlyMats = new Map<string, THREE.MeshBasicMaterial>();
  const spawnBullet = (pos: THREE.Vector3, vel: THREE.Vector3, friendly: boolean, life = 6, damage = 1, size = 0.18, color = '#3dff8a') => {
    let m: THREE.Mesh;
    if (friendly) {
      if (!friendlyMats.has(color)) friendlyMats.set(color, new THREE.MeshBasicMaterial({ color }));
      m = new THREE.Mesh(bulletGeo, friendlyMats.get(color));
      m.scale.setScalar(size / 0.18);
    } else {
      const sp = new THREE.Sprite(enemyMats[Math.random() < 0.5 ? 0 : 1]);
      sp.scale.setScalar(0.74 * enemyScale);
      sp.renderOrder = 3;
      return void addBullet(sp, pos, vel, friendly, life, damage);
    }
    addBullet(m, pos, vel, friendly, life, damage);
  };
  function addBullet(m: THREE.Object3D, pos: THREE.Vector3, vel: THREE.Vector3, friendly: boolean, life: number, damage: number) {
    m.position.copy(pos).setY(0.8);
    g.add(m);
    bullets.push({ mesh: m, vel, life, friendly, damage });
  }

  const charId = store.data.equipped.character;
  const maxHearts = BASE_HEARTS + store.data.bonusHearts + perkValue(charId, 'heart', 0);
  const guardMax = GUARD_MAX * perkValue(charId, 'guard', 1);
  // PV du joueur en demi-cœurs
  let hp = maxHearts * 2;
  const maxHp = maxHearts * 2;
  // bouclier actif du joueur
  let guard = guardMax;
  let guardBroken = false;
  let guarding = false;
  const armor = getArmor(store.data.armor);
  let shields = armor.shields;
  let weapon = getWeapon(store.data.weapon);
  // Bouclier du boss (boss final)
  const sh = def.shield;
  let shieldHp = 0;
  let shieldAngle = 0;
  let stun = 0;
  const thresholdsLeft = sh ? [...sh.thresholds] : [];
  const shieldGroup = new THREE.Group();
  const shieldMat = new THREE.MeshBasicMaterial({ color: sh?.color ?? '#3ad2ff', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  if (sh) {
    const arc = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 3.2, 24, 1, true, -Math.PI / 2, Math.PI), shieldMat);
    arc.position.y = 1.6;
    shieldGroup.add(arc);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.7, 24, 1, -Math.PI / 2, Math.PI), shieldMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    shieldGroup.add(ring);
    shieldGroup.visible = false;
    bossGroup.add(shieldGroup);
  }
  const guardMat = new THREE.MeshBasicMaterial({ color: '#7ad7ff', transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
  const guardMesh = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 10), guardMat);
  guardMesh.visible = false;
  g.add(guardMesh);
  const raiseShield = () => {
    if (!sh) return;
    shieldHp = sh.hp;
    shieldGroup.visible = true;
    const d = toPlayerRaw();
    shieldAngle = Math.atan2(d.x, d.z);
    audio.sfx('door');
    game.ui.toast('🛡️ Le Robot Chevalier lève son bouclier ! Contournez-le ou brisez-le.', 'bad');
  };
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

  function toPlayerRaw() { return game.playerPos.clone().sub(bossGroup.position).setY(0).normalize(); }
  const toPlayer = toPlayerRaw;
  const attack = (p: BossPattern) => {
    const o = bossGroup.position;
    switch (p) {
      case 'radial': {
        const n = 9 + bossIndex; // couronne aérée : espaces larges entre les projectiles
        const off = Math.random() * Math.PI;
        for (let i = 0; i < n; i++) {
          const a = off + (i / n) * Math.PI * 2;
          spawnBullet(o, new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(3.6 * BULLET_SPEED), false);
        }
        break;
      }
      case 'aimed': {
        const d = toPlayer();
        for (const s of [-0.28, 0, 0.28]) spawnBullet(o, d.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), s).multiplyScalar(5.2 * BULLET_SPEED), false);
        break;
      }
      case 'spiral': spiral = 1.6; break;
      case 'charge': {
        // ligne d'avertissement au sol, puis la charge part dans cette direction
        chargeDir.copy(toPlayer());
        chargeDelay = 0.85;
        hazards.chargeWarning(o, chargeDir, 6.5 * 0.7 + 1, chargeDelay);
        break;
      }
      case 'laser': {
        // 1 rayon visé (+1 de biais pour les derniers boss), avec ligne rouge avant le tir
        const d = toPlayer();
        hazards.laser(o, d);
        if (bossIndex >= 2) hazards.laser(o, d.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2));
        break;
      }
      case 'zone': {
        // cercles qui se remplissent sous le joueur et autour
        hazards.zone(game.playerPos, 1.1);
        for (let i = 0; i < 1 + Math.min(bossIndex, 2); i++) {
          const a = Math.random() * Math.PI * 2;
          hazards.zone(game.playerPos.clone().add(new THREE.Vector3(Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6)), 1.0);
        }
        break;
      }
      case 'drop': {
        // pluie d'objets (or, dossiers…) : ombres au sol avant l'impact
        hazards.drop(game.playerPos, 0.8);
        for (let i = 0; i < 4 + bossIndex; i++) hazards.drop(new THREE.Vector3((Math.random() * 2 - 1) * ARENA, 0, (Math.random() * 2 - 1) * ARENA), 0.75);
        break;
      }
      case 'shockwave': hazards.shockwave(o, 3); break;
      case 'wall': {
        // pare-feu : une ligne de projectiles traverse l'arène, avec un trou signalé en vert
        const fromLeft = Math.random() < 0.5;
        const gapC = (Math.random() * 2 - 1) * (ARENA - 1.6);
        const gapHalf = 1.3;
        hazards.wallWarning(fromLeft, gapC, gapHalf, 1.0, () => {
          for (let t = -ARENA + 0.3; t <= ARENA; t += 0.62) {
            if (Math.abs(t - gapC) < gapHalf) continue;
            spawnBullet(fromLeft ? new THREE.Vector3(-ARENA, 0, t) : new THREE.Vector3(t, 0, -ARENA),
              fromLeft ? new THREE.Vector3(2.4, 0, 0) : new THREE.Vector3(0, 0, 2.4), false, 7);
          }
        });
        break;
      }
      case 'rain':
        for (let i = 0; i < 6; i++) {
          const fromLeft = i % 2 === 0;
          const t = -ARENA + Math.random() * ARENA * 2;
          spawnBullet(fromLeft ? new THREE.Vector3(-ARENA, 0, t) : new THREE.Vector3(t, 0, -ARENA),
            fromLeft ? new THREE.Vector3((3 + Math.random()) * BULLET_SPEED, 0, 0) : new THREE.Vector3(0, 0, (3 + Math.random()) * BULLET_SPEED), false);
        }
        break;
    }
  };

  const hurtPlayer = () => {
    if (invuln > 0 || over) return;
    if (guarding) { audio.sfx('click'); return; }
    invuln = 1.1;
    if (armor.dodge && Math.random() < armor.dodge) { game.ui.toast('💨 Esquivé !', 'good'); return; }
    audio.sfx('hit');
    game.player.play('hit');
    if (shields > 0) { shields--; return; }
    hp -= DAMAGE;
    if (hp <= 0 && store.useItem('trousse')) {
      hp = 4;
      invuln = 2;
      game.ui.toast('🧰 Trousse de réanimation : vous vous relevez !', 'good');
      return;
    }
    if (hp <= 0) {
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
    hazards.clear();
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

  const heartsHtml = () => {
    let out = '';
    for (let i = 0; i < maxHearts; i++) { const v = hp - i * 2; out += v >= 2 ? '❤️' : v === 1 ? '💔' : '🖤'; }
    return out;
  };

  return {
    group: g, colliders: shell.colliders, interactables: [], combat: true,
    bounds: { minX: -ARENA, maxX: ARENA, minZ: -ARENA, maxZ: ARENA },
    spawn: new THREE.Vector3(0, 0, 3.5), spawnFacing: { x: 0, y: 1 },
    onEnter: async () => {
      store.data.resume = { kind: 'room', index: store.data.checkpointRoom };
      store.save();
      const beginFight = () => { started = true; if (sh && thresholdsLeft[0] >= 1) { thresholdsLeft.shift(); raiseShield(); } };
      if (store.data.freeMode) {
        const v = await game.ui.choice(`👹 ${def.name}`, `<i>${def.subtitle}</i><br><br>${def.lore}<br><br>🔓 <b>Mode libre</b> : combattre le gardien, ou passer directement à la suite (sans récompense) ?`, [
          { label: 'Passer le gardien', value: 'skip' }, { label: 'Combattre !', value: 'fight', primary: true },
        ], false);
        if (v === 'skip') { over = true; await game.goTo({ kind: 'casino', boss: bossIndex }, 'front'); return; }
        beginFight();
        return;
      }
      await game.ui.alert(`👹 ${def.name}`, `<i>${def.subtitle}</i><br><br>${def.lore}<br><br><b>ZQSD</b> : se déplacer · <b>Flèches</b> : tirer · <b>Espace</b> (maintenir) : bouclier qui pare les projectiles · <b>1–5</b> : changer d'arme · <b>B</b> : bandage<br>Vous avez ${maxHearts} cœurs${shields ? ` et ${shields} 🛡️` : ''} ; chaque coup retire un demi-cœur. Évitez les projectiles !${sh ? '<br><br>⚠️ <b>Bouclier</b> : le Robot Chevalier protège son flanc tourné vers vous. Tournez autour de lui pour frapper dans son dos, ou brisez le bouclier pour l\'étourdir !' : ''}`, 'Combattre !');
      beginFight();
    },
    update(dt, t) {
      shell.update(t);
      decor(t);
      if (!started || over) return;
      invuln = Math.max(0, invuln - dt);
      fireCd -= dt;
      // tir du joueur (flèches, 4 directions écran)
      // bouclier du joueur : maintenir Espace (jauge qui se vide, puis se recharge)
      const wantGuard = game.input.isDown('Space') && !guardBroken && guard > 0;
      guarding = wantGuard;
      if (guarding) {
        guard = Math.max(0, guard - dt);
        if (guard <= 0) { guardBroken = true; guarding = false; game.ui.toast('🛡️ Bouclier épuisé : il se recharge…', 'bad'); }
      } else {
        guard = Math.min(guardMax, guard + (guardMax / GUARD_RECHARGE) * dt);
        if (guardBroken && guard >= guardMax * 0.5) guardBroken = false;
      }
      guardMesh.visible = guarding;
      guardMesh.position.set(game.playerPos.x, 0.9, game.playerPos.z);
      guardMat.opacity = 0.25 + 0.12 * Math.sin(t * 20);
      const s = guarding ? null : game.input.shoot();
      if (s && fireCd <= 0) {
        fireCd = weapon.cooldown * perkValue(charId, 'fire', 1);
        const dir = screenToWorld(s.x, s.y).normalize();
        for (let k = 0; k < weapon.pellets; k++) {
          const ang = weapon.pellets > 1 ? -weapon.spread / 2 + (k / (weapon.pellets - 1)) * weapon.spread : (Math.random() - 0.5) * weapon.spread;
          const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
          spawnBullet(game.playerPos.clone().add(d.clone().multiplyScalar(0.4)), d.multiplyScalar(weapon.speed), true, weapon.life, weapon.damage, weapon.size, weapon.color);
        }
        game.player.play('attack', s.x || (s.y > 0 ? 1 : -1));
        audio.sfx('shoot');
      }
      // déplacement du boss
      const bp = bossGroup.position;
      if (stun > 0) {
        bill.rotation.z = Math.sin(t * 30) * 0.05;
      } else if (chargeDelay > 0) {
        chargeDelay -= dt; // le boss s'arrête pendant l'avertissement
        bill.rotation.z = Math.sin(t * 40) * 0.03;
        if (chargeDelay <= 0) { charge = 0.7; bill.rotation.z = 0; }
      } else if (charge > 0) {
        charge -= dt;
        bp.addScaledVector(chargeDir, 6.5 * dt);
      } else {
        const d = toPlayer();
        const wobble = new THREE.Vector3(Math.cos(t * 1.3), 0, Math.sin(t * 0.9));
        bp.addScaledVector(d.multiplyScalar(0.6).add(wobble.multiplyScalar(0.8)).normalize(), def.speed * dt);
      }
      bp.x = THREE.MathUtils.clamp(bp.x, -ARENA + 1, ARENA - 1);
      bp.z = THREE.MathUtils.clamp(bp.z, -ARENA + 1, ARENA - 1);
      bill.position.y = Math.sin(t * 2.5) * 0.15;
      // attaques
      stun = Math.max(0, stun - dt);
      if (stun <= 0 && chargeDelay <= 0 && charge <= 0) attackCd -= dt;
      hazards.update(dt, game.playerPos, hurtPlayer);
      // bouclier : suit lentement le joueur
      if (sh && shieldHp > 0) {
        const d = toPlayerRaw();
        const target = Math.atan2(d.x, d.z);
        let diff = target - shieldAngle;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        shieldAngle += Math.sign(diff) * Math.min(Math.abs(diff), sh.turnSpeed * dt);
        shieldGroup.rotation.y = shieldAngle;
        shieldMat.opacity = 0.18 + 0.1 * Math.sin(t * 6) + 0.2 * (shieldHp / sh.hp);
      }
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
        // Tourbillon simplifié : 2 bras, rotation lente, une salve toutes les 0,25 s → couloirs d'esquive larges et réguliers
        spiral -= dt;
        spiralAngle += dt * 1.6;
        if (Math.floor(spiral * 4) !== Math.floor((spiral + dt) * 4)) {
          for (const k of [0, Math.PI]) spawnBullet(bp, new THREE.Vector3(Math.cos(spiralAngle + k), 0, Math.sin(spiralAngle + k)).multiplyScalar(3.0 * BULLET_SPEED), false);
        }
      }
      // projectiles
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.mesh.position.addScaledVector(b.vel, dt);
        b.life -= dt;
        const p = b.mesh.position;
        let dead = b.life <= 0 || Math.abs(p.x) > HALF || Math.abs(p.z) > HALF;
        if (!dead && b.friendly && sh && shieldHp > 0 && Math.hypot(p.x - bp.x, p.z - bp.z) < 1.75) {
          // impact sur le bouclier si le projectile arrive par l'avant
          const a = Math.atan2(p.x - bp.x, p.z - bp.z);
          const rel = Math.atan2(Math.sin(a - shieldAngle), Math.cos(a - shieldAngle));
          if (Math.abs(rel) < Math.PI / 2) {
            dead = true;
            shieldHp -= b.damage;
            audio.sfx('click');
            if (shieldHp <= 0) {
              shieldGroup.visible = false;
              stun = 2.5;
              pending = null;
              audio.sfx('success');
              game.ui.toast('💥 Bouclier brisé ! Le Robot Chevalier est étourdi.', 'good');
            }
          }
        }
        if (!dead && b.friendly && Math.hypot(p.x - bp.x, p.z - bp.z) < 1.1) {
          dead = true;
          const dmg = b.damage * (stun > 0 ? 2 : 1);
          bossHp -= dmg;
          if (sh && thresholdsLeft.length && bossHp / def.hp <= thresholdsLeft[0] && shieldHp <= 0) { thresholdsLeft.shift(); raiseShield(); }
          flash = 0.08;
          if (!pending && pose !== 'attaque2') setPose('touche', 0.18);
          audio.sfx('bossHit');
          if (bossHp <= 0) { void win(); return; }
        }
        if (!dead && !b.friendly && guarding && Math.hypot(p.x - game.playerPos.x, p.z - game.playerPos.z) < 0.95) {
          dead = true; // projectile paré par le bouclier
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
      if (guarding) game.player.root.visible = true;
    },
    onKey(code) {
      if (!started || over) return;
      if (code === 'KeyB') {
        if (hp >= maxHp) { game.ui.toast('Vos cœurs sont déjà au maximum.'); return; }
        if (!store.useItem('bandage')) { game.ui.toast('Vous n’avez pas de bandage (boutique).', 'bad'); return; }
        hp = Math.min(maxHp, hp + 2);
        audio.sfx('pickup');
        game.ui.toast('🩹 +1 cœur', 'good');
      }
      const m = /^Digit([1-5])$/.exec(code);
      if (m) {
        const owned = WEAPONS.filter((w) => store.data.weapons.includes(w.id));
        const w = owned[Number(m[1]) - 1];
        if (w) { weapon = w; store.data.weapon = w.id; store.save(); game.ui.toast(`${w.icon} ${w.name}`); }
      }
    },
    dispose() {
      game.player.root.visible = true;
    },
    hud: () => `<div class="hud-left"><b>👹 ${def.name}</b> <span class="muted">${def.subtitle}</span>
      <div class="bar red boss"><div style="width:${Math.max(0, (bossHp / def.hp) * 100)}%"></div><span>${Math.max(0, bossHp)} / ${def.hp}</span></div>
      ${sh && shieldHp > 0 ? `<div class="bar shield"><div style="width:${(shieldHp / sh.hp) * 100}%"></div><span>🛡️ Bouclier ${shieldHp} / ${sh.hp}</span></div>` : ''}
      ${stun > 0 ? '<div class="feedback good">💫 Étourdi : dégâts ×2 !</div>' : ''}
      <div class="bar guard ${guardBroken ? 'broken' : ''}"><div style="width:${(guard / guardMax) * 100}%"></div><span>🛡️ Bouclier (Espace)${guardBroken ? ' : recharge…' : ''}</span></div>
      <div class="hearts">${heartsHtml()}${shields ? ' ' + '🛡️'.repeat(shields) : ''}</div>
      <div class="small">${weapon.icon} ${weapon.name} · 🩹×${store.itemCount('bandage')}${store.itemCount('trousse') ? ` · 🧰×${store.itemCount('trousse')}` : ''}</div></div>${walletHud(store)}`,
  };
}
