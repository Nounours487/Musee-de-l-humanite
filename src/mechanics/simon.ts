import { audio } from '../core/audio';
import { randInt } from '../core/rng';
import { achievementImageUrl } from '../render/textures';
import { h } from '../ui/dom';
import { feedback, hintButton, openTrial } from './common';
import type { Mechanic } from './types';

const COLORS = ['#e04848', '#3a8ae0', '#e0c030', '#40b860', '#a050d8'];

export const simon: Mechanic = {
  id: 'simon',
  name: 'Simon',
  rules: "Chaque porte joue une séquence sur les 5 réussites de la salle, chacune avec sa note. Répétez-la ! La séquence s’allonge de salle en salle. Une erreur = retour au checkpoint.",
  exitNeedsTrial: () => true,
  runTrial(ctx) {
    const target = 4 + ctx.room.roomInBlock; // 4..8
    const seq = Array.from({ length: target }, () => randInt(Math.random, 0, 4));
    return openTrial(ctx, '🎵 Simon des réussites', (body, finish) => {
      let round = 1;
      let pos = 0;
      let playing = false;
      let started = false;
      const fb = h('div', { class: 'feedback' });
      const status = h('div', { class: 'muted', text: `Séquence finale : ${target} notes` });
      const pads: HTMLButtonElement[] = ctx.achievements.map((a, i) => h('button', {
        class: 'simon-pad', style: { '--pad': COLORS[i] },
      }, h('img', { src: achievementImageUrl(a), alt: a.title }), h('span', { text: a.title })) as HTMLButtonElement);
      const flash = (i: number, dur = 380) => {
        pads[i].classList.add('lit');
        audio.simon(i, dur / 1000);
        setTimeout(() => pads[i].classList.remove('lit'), dur - 60);
      };
      const playSeq = async () => {
        playing = true;
        status.textContent = `Manche ${round} / ${target} — écoutez…`;
        await new Promise((r) => setTimeout(r, 500));
        const speed = Math.max(260, 520 - round * 30);
        for (let k = 0; k < round; k++) {
          flash(seq[k], speed);
          await new Promise((r) => setTimeout(r, speed + 120));
        }
        playing = false;
        pos = 0;
        status.textContent = `Manche ${round} / ${target} — à vous !`;
      };
      pads.forEach((p, i) => p.addEventListener('click', () => {
        if (playing || !started) return;
        flash(i, 260);
        if (i !== seq[pos]) {
          playing = true;
          feedback(fb, 'Fausse note…', 'bad');
          setTimeout(() => finish('lose'), 800);
          return;
        }
        pos++;
        if (pos === round) {
          if (round === target) { playing = true; feedback(fb, 'Séquence parfaite !', 'good'); finish('win'); return; }
          round++;
          void playSeq();
        }
      }));
      const start = h('button', { class: 'btn primary', text: '▶ Commencer' }) as HTMLButtonElement;
      start.addEventListener('click', () => { start.disabled = true; started = true; void playSeq(); });
      const hint = hintButton(ctx, () => { if (started && !playing) void playSeq(); }, 'Rejouer la séquence');
      body.append(status, h('div', { class: 'simon-grid' }, ...pads), fb, h('div', { class: 'row' }, hint, start));
    });
  },
};
