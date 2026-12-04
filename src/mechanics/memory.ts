import { shuffle } from '../core/rng';
import { audio } from '../core/audio';
import { achievementImageUrl } from '../render/textures';
import { h } from '../ui/dom';
import { feedback, hintButton, openTrial } from './common';
import type { Mechanic } from './types';

export const memory: Mechanic = {
  id: 'memory',
  name: 'Memory',
  rules: "Chaque porte est un memory des 5 réussites de la salle : retrouvez les paires. Le nombre d’erreurs autorisées diminue de salle en salle. Trop d’erreurs = retour au checkpoint.",
  exitNeedsTrial: () => true,
  runTrial(ctx) {
    const maxErrors = 8 - ctx.room.roomInBlock;
    const cards = shuffle([...ctx.achievements, ...ctx.achievements]);
    return openTrial(ctx, '🧠 Memory des réussites', (body, finish) => {
      let errors = 0;
      let open: number[] = [];
      let found = 0;
      let lock = false;
      const fb = h('div', { class: 'feedback' });
      const counter = h('div', { class: 'muted' });
      const grid = h('div', { class: 'memory-grid' });
      const tiles: HTMLButtonElement[] = [];
      const updateCounter = () => (counter.textContent = `Erreurs : ${errors} / ${maxErrors}`);
      const show = (i: number, on: boolean) => tiles[i].classList.toggle('flipped', on);
      cards.forEach((a, i) => {
        const t = h('button', { class: 'memory-tile' },
          h('div', { class: 'back', text: '?' }),
          h('div', { class: 'front' }, h('img', { src: achievementImageUrl(a), alt: a.title }), h('span', { text: a.title }))) as HTMLButtonElement;
        t.addEventListener('click', () => {
          if (lock || t.classList.contains('flipped')) return;
          audio.sfx('click');
          show(i, true);
          open.push(i);
          if (open.length < 2) return;
          const [x, y] = open;
          open = [];
          if (cards[x].id === cards[y].id) {
            found++;
            tiles[x].classList.add('done');
            tiles[y].classList.add('done');
            audio.sfx('pickup');
            if (found === 5) { feedback(fb, 'Toutes les paires sont trouvées !', 'good'); finish('win'); }
          } else {
            errors++;
            updateCounter();
            lock = true;
            setTimeout(() => {
              show(x, false);
              show(y, false);
              lock = false;
              if (errors >= maxErrors) { feedback(fb, 'Trop d’erreurs… vos souvenirs s’effacent.', 'bad'); setTimeout(() => finish('lose'), 700); }
            }, 750);
          }
        });
        tiles.push(t);
        grid.append(t);
      });
      updateCounter();
      const hint = hintButton(ctx, () => {
        lock = true;
        tiles.forEach((t) => t.classList.add('peek'));
        setTimeout(() => { tiles.forEach((t) => t.classList.remove('peek')); lock = false; }, 1300);
      }, 'Tout révéler 1 s');
      body.append(counter, grid, fb, h('div', { class: 'row' }, hint));
    });
  },
};
