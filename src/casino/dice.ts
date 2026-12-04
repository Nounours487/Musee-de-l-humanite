import { audio } from '../core/audio';
import { loseFx, winFx } from './fx';
import { h } from '../ui/dom';
import type { CasinoGame } from './types';

const FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const BETS = [
  { id: 'under', label: 'Moins de 7', pays: 2, wins: (a: number, b: number) => a + b < 7 },
  { id: 'seven', label: 'Pile 7', pays: 5, wins: (a: number, b: number) => a + b === 7 },
  { id: 'over', label: 'Plus de 7', pays: 2, wins: (a: number, b: number) => a + b > 7 },
  { id: 'double', label: 'Un double', pays: 6, wins: (a: number, b: number) => a === b },
];

/** Dés de l'Avenir : pariez sur la somme de deux dés. */
export const dice: CasinoGame = {
  id: 'des',
  name: 'Dés de l’Avenir',
  description: 'Somme de deux dés : moins de 7 ou plus de 7 (×2), pile 7 (×5), un double (×6).',
  ready: true,
  color: '#c8a02a',
  open({ store, ui }) {
    const wallet = h('div', { class: 'wallet' });
    const d1 = h('div', { class: 'die', text: '⚅' });
    const d2 = h('div', { class: 'die', text: '⚅' });
    const fb = h('div', { class: 'feedback' });
    let bet = 10;
    let rolling = false;
    const refresh = () => (wallet.textContent = `💰 ${store.data.ptc} PTC`);
    const betRow = h('div', { class: 'row' }, h('span', { class: 'muted', text: 'Mise :' }), ...[5, 10, 25].map((v) => {
      const b = h('button', { class: `btn chip-btn ${v === bet ? 'primary' : ''}`, text: String(v) });
      b.addEventListener('click', () => { bet = v; betRow.querySelectorAll('.chip-btn').forEach((x) => x.classList.remove('primary')); b.classList.add('primary'); });
      return b;
    }));
    const play = (choice: typeof BETS[number]) => {
      if (rolling) return;
      if (!store.spendPtc(bet)) { fb.textContent = 'Pas assez de PTC !'; fb.className = 'feedback bad'; return; }
      rolling = true; refresh();
      const a = 1 + Math.floor(Math.random() * 6), b = 1 + Math.floor(Math.random() * 6);
      let n = 0;
      const iv = setInterval(() => {
        d1.textContent = FACES[Math.floor(Math.random() * 6)]; d2.textContent = FACES[Math.floor(Math.random() * 6)];
        d1.style.transform = `rotate(${Math.random() * 40 - 20}deg)`; d2.style.transform = `rotate(${Math.random() * 40 - 20}deg)`;
        audio.sfx('click');
        if (++n > 12) {
          clearInterval(iv);
          d1.textContent = FACES[a - 1]; d2.textContent = FACES[b - 1]; d1.style.transform = d2.style.transform = '';
          rolling = false;
          if (choice.wins(a, b)) { const w = bet * choice.pays; store.data.ptc += w; store.save(); audio.sfx('coin'); winFx(w, choice.pays >= 5); fb.textContent = `${a} + ${b} = ${a + b} : gagné, +${w} PTC !`; fb.className = 'feedback good'; }
          else { audio.sfx('fail'); loseFx(bet); fb.textContent = `${a} + ${b} = ${a + b} : perdu…`; fb.className = 'feedback bad'; }
          refresh();
        }
      }, 70);
    };
    refresh();
    ui.openModal({ title: '🎲 ' + this.name, body: h('div', { class: 'casino' }, wallet, h('div', { class: 'reels' }, d1, d2), fb, betRow,
      h('div', { class: 'row' }, ...BETS.map((b) => h('button', { class: 'btn primary', text: `${b.label} (×${b.pays})`, onclick: () => play(b) }))),
      h('p', { class: 'muted small', text: this.description })) });
  },
};
