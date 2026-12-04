import { audio } from '../core/audio';
import { loseFx, winFx } from './fx';
import { pick } from '../core/rng';
import { ACHIEVEMENTS } from '../data/achievements';
import type { Achievement } from '../data/types';
import { achievementImageUrl } from '../render/textures';
import { h } from '../ui/dom';
import type { CasinoGame } from './types';

/** Plus tôt / plus tard : la prochaine réussite est-elle antérieure ou postérieure ? Le gain grimpe à chaque bonne réponse. */
export const hiLo: CasinoGame = {
  id: 'hilo',
  name: 'Avant / Après',
  description: 'La prochaine réussite tirée date-t-elle d’avant ou d’après ? Chaque bonne réponse multiplie le gain ×1,6. Encaissez quand vous voulez !',
  ready: true,
  color: '#2f8a4a',
  open({ store, ui }) {
    const wallet = h('div', { class: 'wallet' });
    const fb = h('div', { class: 'feedback' });
    const cardBox = h('div', { class: 'hilo-cards' });
    const potEl = h('div', { class: 'pot' });
    const controls = h('div', { class: 'row' });
    let current: Achievement | null = null;
    let pot = 0;
    let streak = 0;
    const draw = (exclude?: Achievement) => {
      let a: Achievement;
      do a = pick(ACHIEVEMENTS); while (exclude && a.year === exclude.year);
      return a;
    };
    const card = (a: Achievement, hide = false) => h('div', { class: 'hilo-card' },
      h('img', { src: achievementImageUrl(a), alt: '' }), h('b', { text: a.title }), h('div', { class: 'tag year', text: hide ? '????' : String(a.year) }));
    const refresh = () => {
      wallet.textContent = `💰 ${store.data.ptc} PTC`;
      potEl.textContent = pot ? `Gain en jeu : ${pot} PTC` : '';
      controls.innerHTML = '';
      if (!current) {
        controls.append(...[5, 10, 20].map((b) => h('button', { class: 'btn primary', text: `Miser ${b}`, onclick: () => start(b) })));
      } else {
        controls.append(
          h('button', { class: 'btn primary', text: '⬅️ Avant', onclick: () => guess(-1) }),
          h('button', { class: 'btn primary', text: 'Après ➡️', onclick: () => guess(1) }),
          h('button', { class: 'btn', text: `💰 Encaisser ${pot}`, onclick: cashOut, disabled: streak ? undefined : 'true' }));
      }
    };
    const start = (bet: number) => {
      if (!store.spendPtc(bet)) { fb.textContent = 'Pas assez de PTC !'; fb.className = 'feedback bad'; return; }
      pot = bet; streak = 0;
      current = draw();
      cardBox.replaceChildren(card(current));
      fb.textContent = 'La prochaine réussite date-t-elle d’avant ou d’après ?'; fb.className = 'feedback';
      refresh();
    };
    const guess = (dir: number) => {
      if (!current) return;
      const next = draw(current);
      const ok = Math.sign(next.year - current.year) === dir;
      cardBox.replaceChildren(card(current), card(next));
      if (ok) {
        streak++;
        pot = Math.round(pot * 1.6);
        audio.sfx('coin');
        fb.textContent = `Bien vu ! ${next.year}. Série : ${streak}.`; fb.className = 'feedback good';
        current = next;
      } else {
        audio.sfx('fail'); loseFx();
        fb.textContent = `Raté : ${next.year}. Vous perdez la mise.`; fb.className = 'feedback bad';
        current = null; pot = 0;
      }
      refresh();
    };
    const cashOut = () => {
      store.data.ptc += pot; store.save();
      audio.sfx('success'); if (pot) winFx(pot, streak >= 4);
      fb.textContent = `Encaissé : +${pot} PTC !`; fb.className = 'feedback good';
      current = null; pot = 0;
      refresh();
    };
    refresh();
    ui.openModal({ title: '🃏 ' + this.name, wide: true, body: h('div', { class: 'casino' }, wallet, h('p', { class: 'muted', text: this.description }), cardBox, potEl, fb, controls),
      onClose: () => { if (current && pot && streak) { store.data.ptc += pot; store.save(); } } });
  },
};
