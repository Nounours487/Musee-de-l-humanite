import type { Store } from '../core/state';
import { SHOP_ITEMS } from '../data/shopItems';

export function walletHud(store: Store): string {
  const items = SHOP_ITEMS.filter((i) => ['skip', 'hint', 'reveal'].includes(i.id) && store.itemCount(i.id) > 0)
    .map((i) => `<span title="${i.name}">${i.icon}×${store.itemCount(i.id)}</span>`).join(' ');
  const hearts = store.data.bonusHearts ? `<span title="Cœurs bonus">❤️+${store.data.bonusHearts}</span>` : '';
  return `<div class="hud-right"><span class="ptc">💰 ${store.data.ptc} PTC</span> ${items} ${hearts}</div>`;
}
