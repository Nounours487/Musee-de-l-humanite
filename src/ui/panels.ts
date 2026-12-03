import { audio } from '../core/audio';
import type { Store } from '../core/state';
import { COSMETICS, type Cosmetic } from '../data/cosmetics';
import { SHOP_ITEMS } from '../data/shopItems';
import { BOSSES } from '../data/bosses';
import type { Achievement } from '../data/types';
import { achievementImageUrl } from '../render/textures';
import { h } from './dom';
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
  const render = () => {
    body.innerHTML = '';
    body.append(h('div', { class: 'wallet', text: `💰 ${store.data.ptc} PTC` }));
    for (const slot of ['hoodie', 'aura'] as const) {
      body.append(h('h3', { text: slot === 'hoodie' ? 'Sweats' : 'Auras' }));
      const grid = h('div', { class: 'cos-grid' });
      for (const c of COSMETICS.filter((x) => x.slot === slot)) {
        const owned = store.data.owned.includes(c.id);
        const equipped = store.data.equipped[slot] === c.id;
        const swatch = c.color === 'rainbow' ? 'linear-gradient(90deg,#e03030,#e0c030,#30c040,#3070e0,#8a40d8)' : c.color === 'none' ? 'transparent' : c.color;
        const btn = h('button', { class: `cos ${equipped ? 'equipped' : ''} ${owned ? '' : 'locked'}` },
          h('div', { class: 'swatch', style: { background: swatch } }),
          h('div', { text: c.name }),
          h('div', { class: 'muted small', text: equipped ? '✔ Porté' : owned ? 'Porter' : unlockLabel(c) })) as HTMLButtonElement;
        btn.addEventListener('click', () => {
          if (!owned) {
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

export function shopPanel(ui: UI, store: Store, nextRoom: number): void {
  const body = h('div', { class: 'shop' });
  const render = () => {
    body.innerHTML = '';
    body.append(h('div', { class: 'wallet', text: `💰 ${store.data.ptc} PTC` }));
    for (const it of SHOP_ITEMS) {
      const owned = it.id === 'heart' ? store.data.bonusHearts : it.id === 'double' ? (store.data.doublePtcUntilRoom >= nextRoom ? 1 : 0) : store.itemCount(it.id);
      const btn = h('button', { class: 'btn primary', text: `${it.price} PTC` }) as HTMLButtonElement;
      btn.disabled = store.data.ptc < it.price || (it.id === 'double' && owned > 0);
      btn.addEventListener('click', () => {
        if (!store.spendPtc(it.price)) return;
        if (it.id === 'heart') store.data.bonusHearts += 1;
        else if (it.id === 'double') store.data.doublePtcUntilRoom = nextRoom;
        else store.addItem(it.id);
        store.save();
        audio.sfx('coin');
        ui.toast(`${it.icon} ${it.name} acheté !`, 'good');
        render();
      });
      body.append(h('div', { class: 'shop-item' },
        h('div', { class: 'shop-icon', text: it.icon }),
        h('div', { class: 'grow' }, h('b', { text: it.name }), h('div', { class: 'muted small', text: it.description })),
        h('div', { class: 'muted small', text: `Possédé : ${owned}` }), btn));
    }
  };
  render();
  ui.openModal({ title: '🛒 Boutique du Musée', body, wide: true });
}

export const CONTROLS_HTML = `
<ul class="controls">
<li><b>Z Q S D</b> : se déplacer</li>
<li><b>E</b> : inspecter / interagir</li>
<li><b>Flèches</b> : tirer (combat de boss)</li>
<li><b>T</b> : utiliser la Boussole à cartes (aile Collecte)</li>
<li><b>M</b> : musique on/off</li>
<li><b>Échap</b> : menu / fermer une fenêtre</li>
</ul>`;
