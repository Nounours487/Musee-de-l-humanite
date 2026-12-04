import { audio } from '../core/audio';
import type { Store } from '../core/state';
import { COSMETICS, type Cosmetic, type CosmeticSlot } from '../data/cosmetics';
import { getSkin } from '../data/skins';
import { CHARACTERS, getCharacter, perkLabel, type CharacterDef } from '../data/characters';
import { getHat, hatCanvas, HATS, RARITY_COLOR } from '../data/hats';
import { SHOP_ITEMS } from '../data/shopItems';
import { ARMORS, getArmor, getWeapon, WEAPONS, type Weapon } from '../data/equipment';
import { BOSSES } from '../data/bosses';
import { getSuccess } from '../data/successes';
import type { Achievement } from '../data/types';
import { achievementImageUrl } from '../render/textures';
import { h } from './dom';
import { vendorCanvas } from '../world/vendor';
import type { UI } from './ui';

export function exhibitPanel(ui: UI, a: Achievement, extra: string | null, gained: number): void {
  ui.openModal({
    title: `🏛️ ${a.title}`,
    wide: true,
    body: h('div', { class: 'exhibit' },
      h('img', { class: 'exhibit-img', src: achievementImageUrl(a), alt: a.title }),
      h('div', { class: 'exhibit-info' },
        h('div', { class: 'tags' }, h('span', { class: 'tag year', text: String(a.year) }), h('span', { class: 'tag', text: a.category })),
        h('p', { text: a.description }),
        gained ? h('p', { class: 'feedback good', text: `+${gained} PTC pour votre curiosité !` }) : null,
        extra ? h('p', { class: 'feedback good', text: extra }) : null)),
  });
}

function unlockLabel(c: Cosmetic): string {
  if (c.unlock.type === 'ptc') return `Acheter ${c.unlock.price} PTC`;
  if (c.unlock.type === 'boss') return `🔒 Battre ${BOSSES[c.unlock.boss]?.name ?? 'un boss'}`;
  if (c.unlock.type === 'success') return `🏆 Succès « ${getSuccess(c.unlock.success)?.name ?? '?'} »`;
  return '';
}

export type PreviewFn = (o: { hoodie: string; skin?: string; hat?: string; accessory?: string; aura?: string; character?: string }) => Promise<HTMLCanvasElement | null>;

type WardrobeTab = CosmeticSlot | 'character';
const SLOT_TABS: [WardrobeTab, string][] = [['character', '🎭 Personnages'], ['skin', '🧍 Skins'], ['hoodie', '👕 Sweats'], ['hat', '🎩 Chapeaux'], ['accessory', '🕶️ Accessoires'], ['aura', '✨ Auras']];
const SLOT_DEFAULT: Record<CosmeticSlot, string> = { skin: 'skin-normal', hoodie: 'hoodie-rouge', hat: 'hat-aucun', accessory: 'acc-aucun', aura: 'aura-aucune' };

/** Vestiaire : onglets (skins, sweats, chapeaux, accessoires, auras) + aperçu du personnage en direct (survol = essayage). */
export function wardrobePanel(ui: UI, store: Store, apply: () => void, preview?: PreviewFn): void {
  const body = h('div', { class: 'wardrobe' });
  let tab: WardrobeTab = 'character';
  let previewToken = 0;
  const charOwned = (c: CharacterDef) => c.unlock.type === 'free' || store.data.owned.includes(c.id)
    || (c.unlock.type === 'boss' && store.data.bossesDefeated.includes(c.unlock.boss))
    || (c.unlock.type === 'penguin' && Array.from({ length: 10 }, (_, i) => 100 + i).every((k) => store.data.introsSeen.includes(k)));
  const charUnlockLabel = (c: CharacterDef) => c.unlock.type === 'ptc' ? `Acheter ${c.unlock.price} PTC`
    : c.unlock.type === 'boss' ? `🔒 Battre ${BOSSES[c.unlock.boss]?.name ?? 'un boss'}` : c.unlock.type === 'penguin' ? '🔒 Écouter les 10 sujets de Kernel' : '';
  const isOwned = (c: Cosmetic) => c.unlock.type === 'free' || store.data.owned.includes(c.id);
  const eq = () => ({ ...SLOT_DEFAULT, ...store.data.equipped } as Record<CosmeticSlot, string>);
  const stage = h('div', { class: 'wardrobe-stage' });
  const stageName = h('div', { class: 'stage-name' });
  const drawPreview = async (tryOn?: Cosmetic, tryChar?: CharacterDef) => {
    const e = eq();
    if (tryOn) e[tryOn.slot] = tryOn.id;
    const ch = tryChar ?? getCharacter(store.data.equipped.character);
    const col = (id: string) => COSMETICS.find((c) => c.id === id)?.color ?? 'none';
    const token = ++previewToken;
    const cv = await preview?.({ hoodie: col(e.hoodie), skin: e.skin, hat: e.hat, accessory: e.accessory, aura: col(e.aura), character: ch.id });
    if (token !== previewToken) return;
    stage.querySelector('canvas')?.remove();
    if (cv) { cv.className = 'stage-canvas'; stage.prepend(cv); }
    stageName.innerHTML = '';
    stageName.append(h('div', { class: 'stage-title', text: (tryOn && !isOwned(tryOn)) || (tryChar && !charOwned(tryChar)) ? `Essayage : ${tryOn?.name ?? tryChar!.name}` : ch.name }),
      h('div', { class: 'stage-perk', text: perkLabel(ch.perk) }));
  };
  stage.append(stageName);
  const swatchOf = (c: Cosmetic, owned: boolean): HTMLElement => {
    if (c.color === 'hat') {
      const cv = hatCanvas(c.id);
      cv.className = `hat-preview ${owned || c.unlock.type !== 'secret' ? '' : 'mystery'}`;
      return cv;
    }
    const bg = c.color === 'rainbow' ? 'linear-gradient(90deg,#e03030,#e0c030,#30c040,#3070e0,#8a40d8)' : c.color === 'konami' ? (owned ? 'conic-gradient(#3dff8a 0 25%,#ff3df0 0 50%,#3dd8ff 0 75%,#ffe03d 0)' : 'repeating-linear-gradient(45deg,#0005 0 6px,#fff1 6px 12px)') : c.color === 'none' ? 'repeating-linear-gradient(45deg,#0003 0 6px,#fff1 6px 12px)' : c.color;
    return h('div', { class: `swatch ${c.slot === 'aura' && c.color !== 'none' ? 'aura-swatch' : ''}`, style: { background: bg, ...(c.slot === 'aura' && c.color !== 'none' && c.color !== 'rainbow' && c.color !== 'konami' ? { boxShadow: `0 0 14px ${c.color}` } : {}) } });
  };
  const list = h('div', { class: 'wardrobe-list' });
  const render = () => {
    list.innerHTML = '';
    const found = HATS.filter((x) => store.data.owned.includes(x.id)).length;
    list.append(h('div', { class: 'row tabs' }, ...SLOT_TABS.map(([id, label]) =>
      h('button', { class: `btn tab ${tab === id ? 'primary' : ''}`, text: label, onclick: () => { tab = id; audio.sfx('click'); render(); } }))));
    if (tab === 'hat') list.append(h('p', { class: 'muted small', text: `Chapeaux secrets trouvés : ${found} / ${HATS.length} · les autres sont en vente.` }));
    if (tab === 'skin') list.append(h('p', { class: 'muted small', text: 'Un skin transforme tout le corps du personnage (il se combine avec la couleur du sweat).' }));
    const grid = h('div', { class: 'cos-grid' });
    if (tab === 'character') {
      list.append(h('p', { class: 'muted small', text: 'Chaque personnage a sa propre apparence et un petit bonus. Les skins, sweats, chapeaux et accessoires s’appliquent par-dessus.' }));
      for (const c of CHARACTERS) {
        const owned = charOwned(c);
        const equipped = getCharacter(store.data.equipped.character).id === c.id;
        const thumb = h('div', { class: 'char-thumb' });
        void preview?.({ hoodie: '#c8282a', character: c.id }).then((cv) => { if (cv) { cv.className = `char-canvas ${owned ? '' : 'mystery'}`; thumb.append(cv); } });
        const btn = h('button', { class: `cos cos-card char-card ${equipped ? 'equipped' : ''} ${owned ? '' : 'locked'}`, title: c.bio },
          thumb, h('div', { class: 'char-name', text: c.name }), h('div', { class: 'char-perk', text: perkLabel(c.perk) }),
          h('div', { class: 'muted small', text: c.bio }),
          h('div', { class: `small ${owned ? 'muted' : 'price'}`, text: equipped ? '✔ Joué' : owned ? 'Jouer ce personnage' : charUnlockLabel(c) })) as HTMLButtonElement;
        btn.addEventListener('mouseenter', () => void drawPreview(undefined, c));
        btn.addEventListener('mouseleave', () => void drawPreview());
        btn.addEventListener('click', () => {
          if (!owned) {
            if (c.unlock.type !== 'ptc') { ui.toast(charUnlockLabel(c), 'bad'); return; }
            if (!store.spendPtc(c.unlock.price)) { ui.toast('Pas assez de PTC.', 'bad'); return; }
            store.data.owned.push(c.id);
            audio.sfx('coin');
            ui.toast(`🎭 ${c.name} rejoint l’aventure !`, 'good');
          }
          store.data.equipped.character = c.id;
          store.save();
          audio.sfx('click');
          apply();
          render();
          void drawPreview();
        });
        grid.append(btn);
      }
    }
    for (const c of COSMETICS.filter((x) => x.slot === tab)) {
      const owned = isOwned(c);
      const equipped = eq()[c.slot] === c.id;
      const hat = c.unlock.type === 'secret' ? getHat(c.id) : undefined;
      const skin = getSkin(c.id);
      const secretAura = c.color === 'konami' && !owned;
      const label = (hat || secretAura) && !owned ? '???' : c.name;
      const btn = h('button', { class: `cos cos-card ${equipped ? 'equipped' : ''} ${owned ? '' : 'locked'}`, title: hat && !owned ? `Indice : ${hat.hint}` : skin?.desc ?? '' },
        swatchOf(c, owned),
        h('div', { text: label }),
        hat ? h('div', { class: 'rarity', style: { color: RARITY_COLOR[hat.rarity] }, text: hat.rarity }) : null,
        skin && owned ? h('div', { class: 'muted small', text: skin.desc }) : null,
        h('div', { class: `small ${owned ? 'muted' : 'price'}`, text: equipped ? '✔ Porté' : owned ? 'Porter' : hat ? `Indice : ${hat.hint}` : secretAura ? 'Indice : un vieux code de triche…' : unlockLabel(c) })) as HTMLButtonElement;
      btn.addEventListener('mouseenter', () => { if (!(hat && !owned)) void drawPreview(c); });
      btn.addEventListener('mouseleave', () => void drawPreview());
      btn.addEventListener('click', () => {
        if (!owned) {
          if (c.unlock.type === 'secret') { ui.toast(hat ? 'Chapeau secret : trouvez-le dans le musée !' : 'Secret : les vrais joueurs connaissent le code…', 'bad'); return; }
          if (c.unlock.type === 'success') { ui.toast(`Récompense du succès « ${getSuccess(c.unlock.success)?.name ?? '?'} »`, 'bad'); return; }
          if (c.unlock.type !== 'ptc') { ui.toast('Se débloque en battant un boss.', 'bad'); return; }
          if (!store.spendPtc(c.unlock.price)) { ui.toast('Pas assez de PTC.', 'bad'); return; }
          store.data.owned.push(c.id);
          audio.sfx('coin');
          ui.toast(`✨ ${c.name} débloqué !`, 'good');
        }
        (store.data.equipped as Record<string, string>)[c.slot] = c.id;
        store.save();
        audio.sfx('click');
        apply();
        render();
        void drawPreview();
      });
      grid.append(btn);
    }
    list.append(grid);
    wallet.textContent = `💰 ${store.data.ptc} PTC`;
  };
  const wallet = h('div', { class: 'wallet big' });
  stage.append(wallet);
  body.append(stage, list);
  render();
  void drawPreview();
  ui.openModal({ title: '👕 Vestiaire', body, wide: true });
}

const weaponStats = (w: Weapon) =>
  `Dégâts ${w.damage}${w.pellets > 1 ? ` ×${w.pellets}` : ''} · Cadence ${(1 / w.cooldown).toFixed(1)}/s · Portée ${(w.speed * w.life).toFixed(0)} m`;

/** Boutique : consommables, armes et armures. */
const THANKS = ['Merci ! Excellent choix !', 'Ah, un connaisseur !', 'Bonne chance contre le prochain gardien !', 'Ça, c’est de l’investissement !', 'Revenez quand vous voulez !'];

/** Barre de statistique (0..1) avec libellé. */
function statBar(label: string, v: number, color: string): HTMLElement {
  return h('div', { class: 'stat' }, h('span', { text: label }),
    h('div', { class: 'stat-track' }, h('div', { class: 'stat-fill', style: `width:${Math.round(Math.max(0.06, Math.min(1, v)) * 100)}%;background:${color}` })));
}

/** Boutique : cartes d'objets avec grosse icône, statistiques, étiquette de prix et animation d'achat. */
export function shopPanel(ui: UI, store: Store, nextRoom: number): void {
  const body = h('div', { class: 'shop' });
  let tab: 'items' | 'weapons' | 'armors' = 'items';
  let bubble = '';
  let justBought = '';
  const portrait = vendorCanvas();
  portrait.canvas.className = 'vendor-portrait';
  const card = (id: string, icon: string, name: string, desc: string, accent: string, stats: HTMLElement[], badge: string, btn: HTMLElement, price: number) =>
    h('div', { class: `shop-card${justBought === id ? ' bought' : ''}${badge ? ' owned' : ''}`, style: `--accent:${accent}` },
      h('div', { class: 'shop-card-top' }, h('div', { class: 'shop-card-icon', text: icon }), price > 0 && !badge ? h('div', { class: 'price-tag', text: `${price} PTC` }) : '',
        badge ? h('div', { class: 'owned-badge', text: badge }) : ''),
      h('b', { class: 'shop-card-name', text: name }),
      h('div', { class: 'muted small shop-card-desc', text: desc }),
      ...(stats.length ? [h('div', { class: 'stats' }, ...stats)] : []),
      btn);
  const buyBtn = (id: string, price: number, disabled: boolean, onBuy: () => void, label?: string) => {
    const poor = store.data.ptc < price;
    const btn = h('button', { class: 'btn primary', text: label ?? (poor ? `Il manque ${price - store.data.ptc} PTC` : 'Acheter') }) as HTMLButtonElement;
    btn.disabled = disabled || poor;
    btn.addEventListener('click', () => {
      if (!store.shopBuy(price)) return;
      onBuy();
      store.save();
      audio.sfx('coin');
      justBought = id;
      bubble = THANKS[Math.floor(Math.random() * THANKS.length)];
      portrait.set('show');
      setTimeout(() => portrait.set('idle'), 900);
      const fl = h('div', { class: 'buy-float', text: `-${price} PTC` });
      body.append(fl);
      setTimeout(() => fl.remove(), 1100);
      render();
      setTimeout(() => { justBought = ''; }, 50);
    });
    return btn;
  };
  const maxDps = Math.max(...WEAPONS.map((w) => (w.damage * w.pellets) / w.cooldown));
  const render = () => {
    body.querySelectorAll(':scope > :not(.buy-float)').forEach((e) => e.remove());
    const tabs = h('div', { class: 'row tabs' }, ...([['items', '🧪 Consommables'], ['weapons', '🔫 Armes'], ['armors', '🛡️ Armures']] as const).map(([id, label]) =>
      h('button', { class: `btn tab ${tab === id ? 'primary' : ''}`, text: label, onclick: () => { tab = id; bubble = ''; audio.sfx('click'); render(); } })));
    const lines = { items: 'Bandages, indices, passe-droits… de quoi survivre au musée !', weapons: 'Une bonne arme, et ces gardiens n’ont qu’à bien se tenir !', armors: 'Bien protégé, on encaisse mieux les coups. Croyez-moi !' };
    body.append(h('div', { class: 'vendor-head' }, portrait.canvas, h('div', { class: `croupier-bubble vendor-say${bubble ? ' thanks' : ''}`, text: bubble || lines[tab] }),
      h('div', { class: 'wallet big', text: `💰 ${store.data.ptc} PTC` })), tabs);
    const grid = h('div', { class: 'shop-grid' });
    if (tab === 'items') {
      for (const it of SHOP_ITEMS) {
        const owned = it.id === 'heart' ? store.data.bonusHearts : it.id === 'double' ? (store.data.doublePtcUntilRoom >= nextRoom ? 1 : 0) : store.itemCount(it.id);
        const accent = ({ bandage: '#ff6a6a', trousse: '#ff3b6a', heart: '#ff4b8a', double: '#ffd23a', skip: '#7ad7ff', hint: '#b98aff', reveal: '#7dff9a' } as Record<string, string>)[it.id] ?? '#e8c04a';
        grid.append(card(it.id, it.icon, it.name, it.description, accent, [], '', buyBtn(it.id, it.price, it.id === 'double' && owned > 0, () => {
          if (it.id === 'heart') store.data.bonusHearts += 1;
          else if (it.id === 'double') store.data.doublePtcUntilRoom = nextRoom;
          else store.addItem(it.id);
          ui.toast(`${it.icon} ${it.name} acheté !`, 'good');
        }), it.price));
        const last = grid.lastElementChild as HTMLElement;
        last.querySelector('.shop-card-top')!.append(h('div', { class: 'qty', text: `×${owned}` }));
      }
    } else if (tab === 'weapons') {
      for (const w of WEAPONS) {
        const has = store.data.weapons.includes(w.id);
        const eq = store.data.weapon === w.id;
        const btn = has
          ? h('button', { class: `btn ${eq ? '' : 'primary'}`, text: eq ? 'Équipée ✔' : 'Équiper', disabled: eq ? 'true' : undefined,
              onclick: () => { store.data.weapon = w.id; store.save(); audio.sfx('click'); render(); } })
          : buyBtn(w.id, w.price, false, () => { store.data.weapons.push(w.id); store.data.weapon = w.id; ui.toast(`${w.icon} ${w.name} achetée et équipée !`, 'good'); });
        const stats = [
          statBar('Dégâts', (w.damage * w.pellets) / 5, '#ff6a4a'),
          statBar('Cadence', 0.11 / w.cooldown, '#ffd23a'),
          statBar('Portée', (w.speed * w.life) / 13, '#7ad7ff'),
          statBar('Puissance', (w.damage * w.pellets) / w.cooldown / maxDps, '#ff4bd8'),
        ];
        grid.append(card(w.id, w.icon, w.name, w.description, w.color, stats, has ? (eq ? 'ÉQUIPÉE' : 'POSSÉDÉE') : '', btn, w.price));
      }
    } else {
      for (const a of ARMORS) {
        const has = store.data.armors.includes(a.id);
        const eq = store.data.armor === a.id;
        const btn = has
          ? h('button', { class: `btn ${eq ? '' : 'primary'}`, text: eq ? 'Équipée ✔' : 'Équiper', disabled: eq ? 'true' : undefined,
              onclick: () => { store.data.armor = a.id; store.save(); audio.sfx('click'); render(); } })
          : buyBtn(a.id, a.price, false, () => { store.data.armors.push(a.id); store.data.armor = a.id; ui.toast(`${a.icon} ${a.name} achetée et équipée !`, 'good'); });
        const stats = [statBar('Bouclier', a.shields / 4, '#7ad7ff'), statBar('Esquive', a.dodge / 0.15, '#7dff9a')];
        grid.append(card(a.id, a.icon, a.name, a.description, ['#a0a0a0', '#c9965a', '#e8c04a', '#b45cff'][ARMORS.indexOf(a)] ?? '#e8c04a', stats, has ? (eq ? 'ÉQUIPÉE' : 'POSSÉDÉE') : '', btn, a.price));
      }
    }
    body.append(grid);
    if (tab === 'weapons') body.append(h('p', { class: 'muted small', text: 'En combat, les touches 1 à 5 changent d’arme parmi celles que vous possédez.' }));
  };
  render();
  ui.openModal({ title: '🛒 Boutique du Musée — chez Marcel', body, wide: true });
}

/** Inventaire (touche I) : objets, arme et armure équipées. */
export function inventoryPanel(ui: UI, store: Store): void {
  const body = h('div', { class: 'shop' });
  const render = () => {
    body.innerHTML = '';
    body.append(h('div', { class: 'wallet', text: `💰 ${store.data.ptc} PTC` }));
    body.append(h('h3', { text: '🎒 Objets' }));
    const items = SHOP_ITEMS.filter((i) => store.itemCount(i.id) > 0);
    if (store.data.bonusHearts) body.append(h('div', { text: `❤️ Cœurs bonus : ${store.data.bonusHearts}` }));
    if (!items.length && !store.data.bonusHearts) body.append(h('p', { class: 'muted', text: 'Aucun objet. La boutique se trouve après chaque gardien.' }));
    for (const i of items) body.append(h('div', { html: `${i.icon} <b>${i.name}</b> ×${store.itemCount(i.id)} <span class="muted small">— ${i.description}</span>` }));
    body.append(h('h3', { text: '🔫 Armes' }));
    for (const id of store.data.weapons) {
      const w = getWeapon(id);
      body.append(h('div', { class: 'shop-item' }, h('div', { class: 'shop-icon', text: w.icon }),
        h('div', { class: 'grow' }, h('b', { text: w.name }), h('div', { class: 'muted small', text: weaponStats(w) })),
        h('button', { class: `btn ${store.data.weapon === id ? 'primary' : ''}`, text: store.data.weapon === id ? 'Équipée' : 'Équiper',
          onclick: () => { store.data.weapon = id; store.save(); audio.sfx('click'); render(); } })));
    }
    body.append(h('h3', { text: '🛡️ Armures' }));
    for (const id of store.data.armors) {
      const a = getArmor(id);
      body.append(h('div', { class: 'shop-item' }, h('div', { class: 'shop-icon', text: a.icon }),
        h('div', { class: 'grow' }, h('b', { text: a.name }), h('div', { class: 'muted small', text: a.description })),
        h('button', { class: `btn ${store.data.armor === id ? 'primary' : ''}`, text: store.data.armor === id ? 'Équipée' : 'Équiper',
          onclick: () => { store.data.armor = id; store.save(); audio.sfx('click'); render(); } })));
    }
  };
  render();
  ui.openModal({ title: '🎒 Inventaire', body, wide: true });
}

export const CONTROLS_HTML = `
<ul class="controls">
<li><b>Z Q S D</b> : se déplacer</li>
<li><b>E</b> : inspecter / interagir</li>
<li><b>Flèches</b> : tirer (combat de boss)</li>
<li><b>T</b> : utiliser la Boussole à cartes (aile Collecte)</li>
<li><b>I</b> : inventaire (armes, armures, objets) · <b>U</b> : succès</li>
<li><b>Espace</b> (maintenir) : bouclier · <b>1–5</b> : changer d'arme · <b>B</b> : bandage (combat de boss)</li>
<li><b>M</b> : musique on/off</li>
<li><b>Échap</b> : menu / fermer une fenêtre</li>
</ul>`;
