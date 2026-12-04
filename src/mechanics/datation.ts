import { pick } from '../core/rng';
import { achievementImageUrl } from '../render/textures';
import { h } from '../ui/dom';
import { feedback, hintButton, openTrial } from './common';
import type { Mechanic } from './types';

/** Intervalle du curseur et tolérance (en années). */
const MIN = 1980;
const MAX = 2070;
const TOLERANCE = 5;

export const datation: Mechanic = {
  id: 'datation',
  name: 'Datation rétroactive',
  rules: "À chaque porte, une image d’une réussite déjà croisée dans le musée apparaît. Retrouvez son année avec le curseur (±5 ans acceptés). Une erreur vous renvoie au dernier checkpoint.",
  exitNeedsTrial: () => true,
  runTrial(ctx) {
    const prev = ctx.previousAchievements();
    const seen = prev.filter((a) => ctx.store.isInspected(a.id));
    const a = pick(seen.length >= 3 ? seen : prev.length ? prev : ctx.achievements);
    return openTrial(ctx, '📅 De quelle année date cette réussite ?', (body, finish) => {
      const value = h('div', { class: 'big-year', text: '2026' });
      const slider = h('input', { type: 'range', min: String(MIN), max: String(MAX), value: '2026', class: 'year-slider' }) as HTMLInputElement;
      slider.addEventListener('input', () => (value.textContent = slider.value));
      const fb = h('div', { class: 'feedback' });
      const range = h('div', { class: 'muted' });
      const ok = h('button', { class: 'btn primary', text: 'Valider' }) as HTMLButtonElement;
      ok.addEventListener('click', () => {
        ok.disabled = true;
        const guess = Number(slider.value);
        if (Math.abs(guess - a.year) <= TOLERANCE) { feedback(fb, `Exact ! C’était en ${a.year}.`, 'good'); finish('win'); }
        else { feedback(fb, `Raté : c’était en ${a.year}.`, 'bad'); setTimeout(() => finish('lose'), 1100); }
      });
      const hint = hintButton(ctx, () => {
        const lo = Math.max(MIN, a.year - 8 - Math.floor(Math.random() * 6));
        range.textContent = `Indice : entre ${lo} et ${Math.min(MAX, lo + 20)}`;
      }, 'Fourchette');
      body.append(
        h('div', { class: 'dating' },
          h('img', { class: 'dating-img', src: achievementImageUrl(a), alt: a.title }),
          h('div', { class: 'dating-side' }, h('p', { class: 'question', text: a.title }), value, slider,
            h('div', { class: 'row spread muted' }, h('span', { text: String(MIN) }), h('span', { text: String(MAX) })), range, fb,
            h('div', { class: 'row' }, hint, ok))),
      );
    });
  },
};
