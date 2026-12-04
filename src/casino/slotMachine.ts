import { audio } from '../core/audio';
import { loseFx, winFx } from './fx';
import { h } from '../ui/dom';
import type { CasinoGame } from './types';

const SYMBOLS = [
  { s: '🚀', w: 3, pay: 6 },
  { s: '🧬', w: 4, pay: 5 },
  { s: '⚡', w: 5, pay: 4 },
  { s: '🌱', w: 6, pay: 3 },
  { s: '💾', w: 6, pay: 3 },
  { s: '🏛️', w: 1, pay: 20 },
];
const TOTAL = SYMBOLS.reduce((t, x) => t + x.w, 0);
function roll() {
  let r = Math.random() * TOTAL;
  for (const x of SYMBOLS) { if ((r -= x.w) < 0) return x; }
  return SYMBOLS[0];
}

/** Jeu de démonstration : machine à sous. */
export const slotMachine: CasinoGame = {
  id: 'slots',
  name: 'Machine à Souvenirs',
  description: '3 symboles identiques = gros gain, 2 identiques = mise remboursée ×1,5.',
  ready: true,
  color: '#a8323a',
  open({ store, ui }) {
    const reels = [0, 1, 2].map(() => h('div', { class: 'reel', text: '🏛️' }));
    const fb = h('div', { class: 'feedback' });
    const wallet = h('div', { class: 'wallet' });
    const refresh = () => (wallet.textContent = `💰 ${store.data.ptc} PTC`);
    let spinning = false;
    const spin = (bet: number) => {
      if (spinning) return;
      if (!store.spendPtc(bet)) { fb.textContent = 'Pas assez de PTC !'; fb.className = 'feedback bad'; return; }
      spinning = true;
      refresh();
      const result = [roll(), roll(), roll()];
      let n = 0;
      const iv = setInterval(() => {
        reels.forEach((r, i) => { if (n < 8 + i * 4) r.textContent = SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)].s; else r.textContent = result[i].s; });
        audio.sfx('click');
        if (++n > 16) {
          clearInterval(iv);
          spinning = false;
          const [a, b, c] = result;
          let win = 0;
          if (a.s === b.s && b.s === c.s) win = bet * a.pay;
          else if (a.s === b.s || b.s === c.s || a.s === c.s) win = Math.round(bet * 1.5);
          if (win) { store.data.ptc += win; store.save(); audio.sfx('coin'); winFx(win, win >= bet * 10); fb.textContent = `Gagné : +${win} PTC !`; fb.className = 'feedback good'; }
          else { loseFx(bet); fb.textContent = 'Perdu… Retentez votre chance !'; fb.className = 'feedback bad'; }
          refresh();
        }
      }, 70);
    };
    const bets = h('div', { class: 'row' }, ...[5, 10, 25].map((b) => h('button', { class: 'btn primary', text: `Miser ${b}`, onclick: () => spin(b) })));
    refresh();
    ui.openModal({
      title: '🎰 ' + this.name,
      body: h('div', { class: 'casino' }, wallet, h('div', { class: 'reels' }, ...reels), fb, bets,
        h('p', { class: 'muted', text: SYMBOLS.map((x) => `${x.s}×3 = ×${x.pay}`).join('  ·  ') })),
    });
  },
};
