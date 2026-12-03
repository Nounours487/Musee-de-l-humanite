import { pick, shuffle } from '../core/rng';
import { h } from '../ui/dom';
import { feedback, hintButton, normalize, openTrial } from './common';
import type { Mechanic } from './types';

const MAX_TRIES = 3;

export const anagramme: Mechanic = {
  id: 'anagramme',
  name: 'Anagramme',
  rules: "À chaque porte, les lettres d’une réussite de la salle sont mélangées. Retrouvez le mot ! 3 essais par porte, sinon retour au checkpoint.",
  exitNeedsTrial: () => true,
  runTrial(ctx) {
    const a = pick(ctx.achievements);
    const word = normalize(a.shortName);
    let letters = shuffle(word.split(''));
    for (let i = 0; i < 10 && letters.join('') === word; i++) letters = shuffle(word.split(''));
    return openTrial(ctx, '🔤 Anagramme', (body, finish) => {
      let tries = 0;
      let revealed = 0;
      const tiles = h('div', { class: 'letters' }, ...letters.map((l) => h('span', { class: 'letter', text: l })));
      const input = h('input', { class: 'text-input', maxlength: String(word.length + 4), placeholder: 'Votre réponse…', autocomplete: 'off' }) as HTMLInputElement;
      const fb = h('div', { class: 'feedback' });
      const info = h('div', { class: 'muted', text: `${MAX_TRIES} essais restants` });
      const ok = h('button', { class: 'btn primary', text: 'Valider' }) as HTMLButtonElement;
      const submit = () => {
        if (!input.value.trim()) return;
        if (normalize(input.value) === word) { ok.disabled = true; input.disabled = true; feedback(fb, `Bravo : ${a.shortName.toUpperCase()} !`, 'good'); finish('win'); return; }
        tries++;
        info.textContent = `${MAX_TRIES - tries} essai(s) restant(s)`;
        if (tries >= MAX_TRIES) { ok.disabled = true; input.disabled = true; feedback(fb, `Perdu : c’était ${a.shortName.toUpperCase()}.`, 'bad'); setTimeout(() => finish('lose'), 1100); }
        else { feedback(fb, 'Ce n’est pas ça…', 'bad'); input.select(); }
      };
      ok.addEventListener('click', submit);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
      const prefix = h('div', { class: 'muted' });
      const hint = hintButton(ctx, () => {
        revealed = Math.min(word.length - 1, revealed + 2);
        prefix.textContent = `Le mot commence par : ${word.slice(0, revealed)}…`;
      }, 'Révéler 2 lettres');
      body.append(h('p', { class: 'question', text: `Remettez les ${word.length} lettres dans l’ordre :` }), tiles, input, info, prefix, fb, h('div', { class: 'row' }, hint, ok));
      setTimeout(() => input.focus(), 50);
    }, false);
  },
};
