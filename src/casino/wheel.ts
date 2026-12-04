import { audio } from '../core/audio';
import { loseFx, winFx } from './fx';
import { h } from '../ui/dom';
import type { CasinoGame } from './types';

const SEGMENTS = [
  { m: 0, c: '#3a2a2a' }, { m: 1.5, c: '#3a6ac8' }, { m: 0, c: '#3a2a2a' }, { m: 2, c: '#2f8a4a' },
  { m: 0.5, c: '#8a6a3a' }, { m: 3, c: '#c86a2a' }, { m: 0, c: '#3a2a2a' }, { m: 1.5, c: '#3a6ac8' },
  { m: 0.5, c: '#8a6a3a' }, { m: 10, c: '#d9b25a' }, { m: 0, c: '#3a2a2a' }, { m: 2, c: '#2f8a4a' },
];

/** Roue du Temps : une roue de la fortune à multiplicateurs. */
export const timeWheel: CasinoGame = {
  id: 'roue',
  name: 'Roue du Temps',
  description: 'Faites tourner la roue : de ×0 à ×10 votre mise !',
  ready: true,
  color: '#3a6ac8',
  open({ store, ui }) {
    const cv = h('canvas', { class: 'roulette-wheel', width: '240', height: '240' }) as HTMLCanvasElement;
    const ctx = cv.getContext('2d')!;
    const wallet = h('div', { class: 'wallet' });
    const fb = h('div', { class: 'feedback' });
    let rot = 0;
    let spinning = false;
    const step = (Math.PI * 2) / SEGMENTS.length;
    const draw = () => {
      const c = 120, R = 112;
      ctx.clearRect(0, 0, 240, 240);
      SEGMENTS.forEach((s, i) => {
        const a0 = rot + i * step - Math.PI / 2 - step / 2;
        ctx.fillStyle = s.c; ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, R, a0, a0 + step); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#1e1008'; ctx.lineWidth = 2; ctx.stroke();
        ctx.save(); ctx.translate(c, c); ctx.rotate(a0 + step / 2); ctx.fillStyle = '#fff'; ctx.font = 'bold 15px monospace';
        ctx.textAlign = 'center'; ctx.fillText(`×${s.m}`, R - 26, 5); ctx.restore();
      });
      ctx.fillStyle = '#d9b25a'; ctx.beginPath(); ctx.arc(c, c, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(c - 10, 2); ctx.lineTo(c + 10, 2); ctx.lineTo(c, 22); ctx.fill();
    };
    const refresh = () => (wallet.textContent = `💰 ${store.data.ptc} PTC`);
    const spin = (bet: number) => {
      if (spinning) return;
      if (!store.spendPtc(bet)) { fb.textContent = 'Pas assez de PTC !'; fb.className = 'feedback bad'; return; }
      spinning = true; refresh();
      const target = Math.floor(Math.random() * SEGMENTS.length);
      const start = rot;
      const base = -target * step;
      const end = base + Math.PI * 2 * (Math.ceil((start - base) / (Math.PI * 2)) + 4);
      const t0 = performance.now();
      let last = 0;
      const anim = (now: number) => {
        const k = Math.min(1, (now - t0) / 3200);
        rot = start + (end - start) * (1 - Math.pow(1 - k, 3));
        draw();
        if (now - last > 50 + 250 * k) { audio.sfx('click'); last = now; }
        if (k < 1) { requestAnimationFrame(anim); return; }
        spinning = false;
        const m = SEGMENTS[target].m;
        const win = Math.round(bet * m);
        if (win) { store.data.ptc += win; store.save(); audio.sfx(m >= 2 ? 'success' : 'coin'); winFx(win, m >= 5); fb.textContent = `×${m} : +${win} PTC !`; fb.className = 'feedback good'; }
        else { audio.sfx('fail'); loseFx(bet); fb.textContent = '×0… La roue tourne, retentez votre chance !'; fb.className = 'feedback bad'; }
        refresh();
      };
      requestAnimationFrame(anim);
    };
    draw(); refresh();
    ui.openModal({ title: '🎡 ' + this.name, body: h('div', { class: 'casino' }, wallet, cv, fb,
      h('div', { class: 'row' }, ...[5, 10, 25].map((b) => h('button', { class: 'btn primary', text: `Miser ${b}`, onclick: () => spin(b) })))) });
  },
};
