import { audio } from '../core/audio';
import type { Store } from '../core/state';
import { COSMETICS, type Cosmetic } from '../data/cosmetics';
import { getHat, hatCanvas, HATS, RARITY_COLOR } from '../data/hats';
import { SHOP_ITEMS } from '../data/shopItems';
import { ARMORS, getArmor, getWeapon, WEAPONS, type Weapon } from '../data/equipment';
import { BOSSES } from '../data/bosses';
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
  return '';
}

export function wardrobePanel(ui: UI, store: Store, apply: () => void): void {
  const body = h('div', { class: 'wardrobe' });
  const isOwned = (c: Cosmetic) => c.id === 'hat-aucun' || store.data.owned.includes(c.id);
  const render = () => {
    body.innerHTML = '';
    body.append(h('div', { class: 'wallet', text: `💰 ${store.data.ptc} PTC` }));
    const found = HATS.filter((x) => store.data.owned.includes(x.id)).length;
    for (const slot of ['hoodie', 'aura', 'hat'] as const) {
      body.append(h('h3', { text: slot === 'hoodie' ? 'Sweats' : slot === 'aura' ? 'Auras' : `🎩 Chapeaux secrets (${found} / ${HATS.length})` }));
      const grid = h('div', { class: 'cos-grid' });
      for (const c of COSMETICS.filter((x) => x.slot === slot)) {
        const owned = isOwned(c);
        const equipped = (store.data.equipped[slot] ?? (slot === 'hat' ? 'hat-aucun' : '')) === c.id;
        const hat = getHat(c.id);
        let swatch: HTMLElement;
        if (hat) {
          const cv = hatCanvas(c.id);
          cv.className = `hat-preview ${owned ? '' : 'mystery'}`;
          swatch = cv;
        } else {
          const bg = c.color === 'rainbow' ? 'linear-gradient(90deg,#e03030,#e0c030,#30c040,#3070e0,#8a40d8)' : c.color === 'none' ? 'transparent' : c.color;
          swatch = h('div', { class: 'swatch', style: { background: bg } });
        }
        const label = hat && !owned ? '???' : c.name;
        const btn = h('button', { class: `cos ${equipped ? 'equipped' : ''} ${owned ? '' : 'locked'}`, title: hat && !owned ? `Indice : ${hat.hint}` : '' },
          swatch,
          h('div', { text: label }),
          hat ? h('div', { class: 'rarity', style: { color: RARITY_COLOR[hat.rarity] }, text: hat.rarity }) : null,
          h('div', { class: 'muted small', text: equipped ? '✔ Porté' : owned ? 'Porter' : hat ? `Indice : ${hat.hint}` : unlockLabel(c) })) as HTMLButtonElement;
        btn.addEventListener('click', () => {
          if (!owned) {
            if (c.unlock.type === 'secret') { ui.toast('Chapeau secret : trouvez-le dans le musée !', 'bad'); return; }
            if (c.unlock.type !== 'ptc') { ui.toast('Se débloque en battant un boss.', 'bad'); return; }
            if (!store.spendPtc(c.unlock.price)) { ui.toast('Pas assez de PTC.', 'bad'); return; }
            store.data.owned.push(c.id);
            audio.sfx('coin');
          }
          store.data.equipped[slot] = c.id;
          store.save();
          audio.sfx('click');
          apply();
          render();
        });
        grid.append(btn);
      }
      body.append(grid);
    }
  };
  render();
  ui.openModal({ title: '👕 Vestiaire', body, wide: true });
}

const weaponStats = (w: Weapon) =>
  `Dégâts ${w.damage}${w.pellets > 1 ? ` ×${w.pellets}` : ''} · Cadence ${(1 / w.cooldown).toFixed(1)}/s · Portée ${(w.speed * w.life).toFixed(0)} m`;

/** Boutique : consommables, armes et armures. */
export function shopPanel(ui: UI, store: Store, nextRoom: number): void {
  const body = h('div', { class: 'shop' });
  let tab: 'items' | 'weapons' | 'armors' = 'items';
  const row = (icon: string, name: string, desc: string, status: string, btn: HTMLElement) =>
    h('div', { class: 'shop-item' },
      h('div', { class: 'shop-icon', text: icon }),
      h('div', { class: 'grow' }, h('b', { text: name }), h('div', { class: 'muted small', text: desc })),
      h('div', { class: 'muted small', text: status }), btn);
  const buyBtn = (price: number, disabled: boolean, onBuy: () => void, label?: string) => {
    const btn = h('button', { class: 'btn primary', text: label ?? `${price} PTC` }) as HTMLButtonElement;
    btn.disabled = disabled || store.data.ptc < price;
    btn.addEventListener('click', () => {
      if (!store.spendPtc(price)) return;
      onBuy();
      store.save();
      audio.sfx('coin');
      render();
    });
    return btn;
  };
  const render = () => {
    body.innerHTML = '';
    const tabs = h('div', { class: 'row tabs' }, ...([['items', '🧪 Consommables'], ['weapons', '🔫 Armes'], ['armors', '🛡️ Armures']] as const).map(([id, label]) =>
      h('button', { class: `btn ${tab === id ? 'primary' : ''}`, text: label, onclick: () => { tab = id; audio.sfx('click'); render(); } })));
    const portrait = vendorCanvas();
    portrait.canvas.className = 'vendor-portrait';
    const lines = { items: 'Bandages, indices, passe-droits… de quoi survivre au musée !', weapons: 'Une bonne arme, et ces gardiens n’ont qu’à bien se tenir !', armors: 'Bien protégé, on encaisse mieux les coups. Croyez-moi !' };
    body.append(h('div', { class: 'vendor-head' }, portrait.canvas, h('div', { class: 'croupier-bubble vendor-say', text: lines[tab] }),
      h('div', { class: 'wallet', text: `💰 ${store.data.ptc} PTC` })), tabs);
    if (tab === 'items') {
      for (const it of SHOP_ITEMS) {
        const owned = it.id === 'heart' ? store.data.bonusHearts : it.id === 'double' ? (store.data.doublePtcUntilRoom >= nextRoom ? 1 : 0) : store.itemCount(it.id);
        body.append(row(it.icon, it.name, it.description, `Possédé : ${owned}`, buyBtn(it.price, it.id === 'double' && owned > 0, () => {
          if (it.id === 'heart') store.data.bonusHearts += 1;
          else if (it.id === 'double') store.data.doublePtcUntilRoom = nextRoom;
          else store.addItem(it.id);
          ui.toast(`${it.icon} ${it.name} acheté !`, 'good');
        })));
      }
    } else if (tab === 'weapons') {
      for (const w of WEAPONS) {
        const has = store.data.weapons.includes(w.id);
        const btn = has
          ? h('button', { class: 'btn', text: store.data.weapon === w.id ? 'Équipée ✔' : 'Équiper', disabled: store.data.weapon === w.id ? 'true' : undefined,
              onclick: () => { store.data.weapon = w.id; store.save(); audio.sfx('click'); render(); } })
          : buyBtn(w.price, false, () => { store.data.weapons.push(w.id); store.data.weapon = w.id; ui.toast(`${w.icon} ${w.name} achetée et équipée !`, 'good'); });
        body.append(row(w.icon, w.name, `${w.description} — ${weaponStats(w)}`, has ? 'Possédée' : '', btn));
      }
      body.append(h('p', { class: 'muted small', text: 'En combat, les touches 1 à 5 changent d’arme parmi celles que vous possédez.' }));
    } else {
      for (const a of ARMORS) {
        const has = store.data.armors.includes(a.id);
        const btn = has
          ? h('button', { class: 'btn', text: store.data.armor === a.id ? 'Équipée ✔' : 'Équiper', disabled: store.data.armor === a.id ? 'true' : undefined,
              onclick: () => { store.data.armor = a.id; store.save(); audio.sfx('click'); render(); } })
          : buyBtn(a.price, false, () => { store.data.armors.push(a.id); store.data.armor = a.id; ui.toast(`${a.icon} ${a.name} achetée et équipée !`, 'good'); });
        body.append(row(a.icon, a.name, a.description, has ? 'Possédée' : '', btn));
      }
    }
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
<li><b>I</b> : inventaire (armes, armures, objets)</li>
<li><b>Espace</b> (maintenir) : bouclier · <b>1–5</b> : changer d'arme · <b>B</b> : bandage (combat de boss)</li>
<li><b>M</b> : musique on/off</li>
<li><b>Échap</b> : menu / fermer une fenêtre</li>
</ul>`;
