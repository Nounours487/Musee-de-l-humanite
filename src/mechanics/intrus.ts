import { shuffle } from '../core/rng';
import { h } from '../ui/dom';
import { feedback, hintButton, openTrial } from './common';
import type { Mechanic } from './types';

export const intrus: Mechanic = {
  id: 'intrus',
  name: 'Intrus',
  rules: "À chaque porte, des événements de la salle vous sont présentés… mais l’un d’eux n’est jamais arrivé ! Trouvez l’intrus. Une erreur vous renvoie au dernier checkpoint.",
  exitNeedsTrial: () => true,
  runTrial(ctx) {
    const reals = shuffle(ctx.achievements).slice(0, 4).map((a) => ({ title: a.title, year: a.year, fake: false }));
    const f = ctx.room.fakeEvent;
    const options = shuffle([...reals, { title: f.title, year: f.year, fake: true }]);
    return openTrial(ctx, '🕵️ Trouvez l’événement qui n’a jamais eu lieu', (body, finish) => {
      const fb = h('div', { class: 'feedback' });
      const list = h('div', { class: 'choices' });
      const buttons: HTMLButtonElement[] = [];
      options.forEach((o) => {
        const b = h('button', { class: 'btn choice', html: `<b>${o.title}</b> <span class="muted">(${o.year})</span>` }) as HTMLButtonElement;
        b.addEventListener('click', () => {
          buttons.forEach((x) => (x.disabled = true));
          if (o.fake) { b.classList.add('good'); feedback(fb, 'Bien vu ! Ce souvenir était faux.', 'good'); finish('win'); }
          else { b.classList.add('bad'); buttons[options.findIndex((x) => x.fake)].classList.add('good'); feedback(fb, 'Cet événement a bien eu lieu…', 'bad'); setTimeout(() => finish('lose'), 900); }
        });
        buttons.push(b);
        list.append(b);
      });
      const hint = hintButton(ctx, () => {
        const real = buttons.find((b, i) => !options[i].fake && !b.disabled);
        if (real) { real.disabled = true; real.classList.add('struck'); }
      }, 'Écarter un vrai événement');
      body.append(h('p', { class: 'question', text: 'Un de ces événements est un faux souvenir. Lequel ?' }), list, fb, h('div', { class: 'row' }, hint));
    });
  },
};
