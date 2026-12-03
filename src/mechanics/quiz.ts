import { ACHIEVEMENTS, CATEGORIES } from '../data/achievements';
import { pick, shuffle } from '../core/rng';
import { h } from '../ui/dom';
import { feedback, hintButton, openTrial } from './common';
import type { Mechanic, MechanicContext } from './types';
import type { QuizQuestion } from '../data/types';

function generate(ctx: MechanicContext): QuizQuestion {
  const a = pick(ctx.achievements);
  if (a.quiz) return a.quiz;
  const kind = pick(['year', 'category', 'which'] as const);
  if (kind === 'year') {
    const years = new Set<number>([a.year]);
    while (years.size < 4) years.add(Math.max(2006, Math.min(2046, a.year + Math.round((Math.random() - 0.5) * 12))));
    const choices = shuffle([...years]).map(String);
    return { question: `En quelle année est apparue la réussite « ${a.title} » ?`, choices, answer: choices.indexOf(String(a.year)) };
  }
  if (kind === 'category') {
    const choices = shuffle([a.category, ...shuffle(CATEGORIES.filter((c) => c !== a.category)).slice(0, 3)]);
    return { question: `Dans quel domaine se classe « ${a.title} » ?`, choices, answer: choices.indexOf(a.category) };
  }
  const roomIds = new Set(ctx.room.achievementIds);
  const others = shuffle(ACHIEVEMENTS.filter((x) => !roomIds.has(x.id) && x.title !== a.title)).slice(0, 3).map((x) => x.title);
  const choices = shuffle([a.title, ...others]);
  return { question: 'Laquelle de ces réussites est exposée dans cette salle ?', choices, answer: choices.indexOf(a.title) };
}

export const quiz: Mechanic = {
  id: 'quiz',
  name: 'Quiz',
  rules: "Chaque porte pose une question sur une réussite de la salle. Inspectez bien les présentoirs : une seule tentative ! Une erreur vous renvoie au dernier checkpoint.",
  exitNeedsTrial: () => true,
  runTrial(ctx) {
    const q = generate(ctx);
    return openTrial(ctx, '❓ Quiz de la porte', (body, finish) => {
      const fb = h('div', { class: 'feedback' });
      const buttons: HTMLButtonElement[] = [];
      const list = h('div', { class: 'choices' });
      q.choices.forEach((c, i) => {
        const b = h('button', { class: 'btn choice', text: c }) as HTMLButtonElement;
        b.addEventListener('click', () => {
          buttons.forEach((x) => (x.disabled = true));
          if (i === q.answer) { b.classList.add('good'); feedback(fb, 'Bonne réponse ! La porte s’ouvre.', 'good'); finish('win'); }
          else { b.classList.add('bad'); buttons[q.answer].classList.add('good'); feedback(fb, 'Mauvaise réponse…', 'bad'); setTimeout(() => finish('lose'), 900); }
        });
        buttons.push(b);
        list.append(b);
      });
      const hint = hintButton(ctx, () => {
        const wrong = shuffle(buttons.filter((_, i) => i !== q.answer && !buttons[i].disabled)).slice(0, 2);
        wrong.forEach((b) => { b.disabled = true; b.classList.add('struck'); });
      }, 'Retirer 2 réponses');
      body.append(h('p', { class: 'question', text: q.question }), list, fb, h('div', { class: 'row' }, hint));
    });
  },
};
