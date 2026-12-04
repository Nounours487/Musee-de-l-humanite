import { audio } from '../core/audio';
import { loseFx, winFx } from './fx';
import { h } from '../ui/dom';
import { croupierCanvas, type CroupierPose } from './croupier';
import type { CasinoGame } from './types';

const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const colorOf = (n: number) => (n === 0 ? 'vert' : RED.has(n) ? 'rouge' : 'noir');

interface BetDef { id: string; label: string; pays: number; wins: (n: number) => boolean; cls?: string }

const BETS: Record<string, BetDef> = {};
for (let n = 0; n <= 36; n++) BETS[`n${n}`] = { id: `n${n}`, label: String(n), pays: 36, wins: (x) => x === n, cls: colorOf(n) };
const OUTSIDE: BetDef[] = [
  { id: 'manque', label: '1–18', pays: 2, wins: (x) => x >= 1 && x <= 18 },
  { id: 'pair', label: 'Pair', pays: 2, wins: (x) => x > 0 && x % 2 === 0 },
  { id: 'rouge', label: '◆ Rouge', pays: 2, wins: (x) => RED.has(x), cls: 'rouge' },
  { id: 'noir', label: '◆ Noir', pays: 2, wins: (x) => x > 0 && !RED.has(x), cls: 'noir' },
  { id: 'impair', label: 'Impair', pays: 2, wins: (x) => x % 2 === 1 },
  { id: 'passe', label: '19–36', pays: 2, wins: (x) => x >= 19 },
  { id: 'd1', label: '1re douzaine', pays: 3, wins: (x) => x >= 1 && x <= 12 },
  { id: 'd2', label: '2e douzaine', pays: 3, wins: (x) => x >= 13 && x <= 24 },
  { id: 'd3', label: '3e douzaine', pays: 3, wins: (x) => x >= 25 },
];
for (const b of OUTSIDE) BETS[b.id] = b;

function drawWheel(ctx: CanvasRenderingContext2D, rot: number, ballAngle: number, ballR: number): void {
  const S = ctx.canvas.width, c = S / 2, R = S / 2 - 6;
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#5a3119'; ctx.beginPath(); ctx.arc(c, c, R + 4, 0, Math.PI * 2); ctx.fill();
  const step = (Math.PI * 2) / ORDER.length;
  ORDER.forEach((n, i) => {
    const a0 = rot + i * step - step / 2;
    ctx.fillStyle = n === 0 ? '#1f8a3a' : RED.has(n) ? '#b81e24' : '#151515';
    ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, R, a0, a0 + step); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(c, c); ctx.rotate(a0 + step / 2); ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.round(S / 26)}px monospace`; ctx.textAlign = 'center'; ctx.fillText(String(n), R - 12, 4); ctx.restore();
  });
  ctx.fillStyle = '#7a4a22'; ctx.beginPath(); ctx.arc(c, c, R * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9b25a'; ctx.beginPath(); ctx.arc(c, c, R * 0.18, 0, Math.PI * 2); ctx.fill();
  for (let k = 0; k < 4; k++) { const a = rot * 1 + (k * Math.PI) / 2; ctx.fillStyle = '#d9b25a'; ctx.fillRect(c + Math.cos(a) * R * 0.3 - 3, c + Math.sin(a) * R * 0.3 - 3, 6, 6); }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(c + Math.cos(ballAngle) * ballR, c + Math.sin(ballAngle) * ballR, 6, 0, Math.PI * 2); ctx.fill();
}

/** Roulette européenne complète, animée par un croupier. */
export const roulette: CasinoGame = {
  id: 'roulette',
  name: 'Roulette',
  description: 'Roulette européenne : numéros pleins (×36), couleurs, pair/impair, manque/passe (×2), douzaines (×3).',
  ready: true,
  color: '#1f6a34',
  open({ store, ui }) {
    const cr = croupierCanvas();
    cr.canvas.className = 'croupier';
    const say = h('div', { class: 'croupier-bubble', text: 'Bonsoir ! Faites vos jeux, mesdames et messieurs.' });
    const wheel = h('canvas', { class: 'roulette-wheel', width: '280', height: '280' }) as HTMLCanvasElement;
    const wctx = wheel.getContext('2d')!;
    let rot = 0;
    drawWheel(wctx, rot, -Math.PI / 2, 120);
    const wallet = h('div', { class: 'wallet' });
    const status = h('div', { class: 'muted small' });
    const fb = h('div', { class: 'feedback' });
    const bets = new Map<string, number>();
    let chip = 5;
    let spinning = false;
    let pose: CroupierPose = 'idle';
    const blinkIv = setInterval(() => { cr.set(pose, true); setTimeout(() => cr.set(pose), 140); }, 2600);
    const setPose = (p: CroupierPose) => { pose = p; cr.set(p); };
    const total = () => [...bets.values()].reduce((a, b) => a + b, 0);
    const cells = new Map<string, HTMLElement>();
    const refresh = () => {
      wallet.textContent = `💰 ${store.data.ptc} PTC`;
      status.textContent = total() ? `Mise totale : ${total()} PTC` : 'Cliquez sur le tapis pour miser.';
      for (const [id, el] of cells) {
        const v = bets.get(id);
        el.querySelector('.chip')?.remove();
        if (v) el.append(h('span', { class: 'chip', text: String(v) }));
      }
    };
    const place = (id: string) => {
      if (spinning) return;
      if (!store.spendPtc(chip)) { say.textContent = 'Désolé, vous n’avez plus assez de jetons…'; return; }
      bets.set(id, (bets.get(id) ?? 0) + chip);
      audio.sfx('coin');
      refresh();
    };
    const cell = (b: BetDef, extra = '') => {
      const el = h('button', { class: `rcell ${b.cls ?? ''} ${extra}`, onclick: () => place(b.id) }, h('span', { text: b.label }));
      cells.set(b.id, el);
      return el;
    };
    // tapis : 0 + grille 3×12 + mises extérieures
    const grid = h('div', { class: 'rgrid' });
    grid.append(cell(BETS.n0, 'zero'));
    for (let row = 0; row < 3; row++) for (let col = 0; col < 12; col++) {
      const n = col * 3 + (3 - row);
      const el = cell(BETS[`n${n}`]);
      el.style.gridRow = String(row + 1);
      el.style.gridColumn = String(col + 2);
      grid.append(el);
    }
    const dozens = h('div', { class: 'rrow three' }, cell(BETS.d1), cell(BETS.d2), cell(BETS.d3));
    const evens = h('div', { class: 'rrow six' }, ...['manque', 'pair', 'rouge', 'noir', 'impair', 'passe'].map((id) => cell(BETS[id])));
    const chips = h('div', { class: 'row' }, h('span', { class: 'muted', text: 'Jeton :' }),
      ...[1, 5, 10, 25].map((v) => {
        const b = h('button', { class: `btn chip-btn ${v === chip ? 'primary' : ''}`, text: String(v) });
        b.addEventListener('click', () => { chip = v; chips.querySelectorAll('.chip-btn').forEach((x) => x.classList.remove('primary')); b.classList.add('primary'); });
        return b;
      }));
    const clearBtn = h('button', { class: 'btn', text: 'Retirer mes mises', onclick: () => {
      if (spinning) return;
      store.data.ptc += total(); store.save(); bets.clear(); refresh();
    } });
    const spinBtn = h('button', { class: 'btn primary', text: '🎡 Lancer la bille' }) as HTMLButtonElement;
    spinBtn.addEventListener('click', () => {
      if (spinning) return;
      if (!total()) { say.textContent = 'Placez au moins une mise sur le tapis !'; return; }
      spinning = true;
      spinBtn.disabled = true;
      setPose('throw');
      say.textContent = 'Rien ne va plus !';
      fb.textContent = '';
      const result = Math.floor(Math.random() * 37);
      const idx = ORDER.indexOf(result);
      const step = (Math.PI * 2) / ORDER.length;
      const startRot = rot;
      const endRot = startRot + Math.PI * 2 * 3 + Math.random() * Math.PI;
      // la bille tourne en sens inverse et finit dans la case du résultat
      const ballEnd = endRot + idx * step;
      const ballStart = ballEnd - Math.PI * 2 * 5;
      const T = 4200;
      const t0 = performance.now();
      let lastTick = 0;
      const anim = (now: number) => {
        const k = Math.min(1, (now - t0) / T);
        const e = 1 - Math.pow(1 - k, 3);
        rot = startRot + (endRot - startRot) * e;
        const ba = ballStart + (ballEnd - ballStart) * e;
        const br = 120 - 30 * Math.max(0, (k - 0.6) / 0.4);
        drawWheel(wctx, rot, ba, br);
        if (now - lastTick > 60 + 300 * k) { audio.sfx('click'); lastTick = now; }
        if (k > 0.25 && pose === 'throw') setPose('idle');
        if (k < 1) requestAnimationFrame(anim);
        else finish(result);
      };
      requestAnimationFrame(anim);
    });
    const finish = (n: number) => {
      let win = 0;
      for (const [id, v] of bets) if (BETS[id].wins(n)) win += v * BETS[id].pays;
      const parts = [String(n), colorOf(n)];
      if (n) parts.push(n % 2 ? 'impair' : 'pair', n <= 18 ? 'manque' : 'passe');
      setPose('announce');
      say.textContent = `Le ${parts.join(', ')} !`;
      if (win) { store.data.ptc += win; store.save(); audio.sfx('success'); winFx(win, win >= total() * 10); fb.textContent = `Gagné : +${win} PTC !`; fb.className = 'feedback good'; }
      else { audio.sfx('fail'); loseFx(total()); fb.textContent = `Perdu (${total()} PTC). Retentez votre chance !`; fb.className = 'feedback bad'; }
      bets.clear();
      spinning = false;
      spinBtn.disabled = false;
      refresh();
      setTimeout(() => { if (!spinning) { setPose('idle'); say.textContent = 'Faites vos jeux !'; } }, 2200);
    };
    refresh();
    ui.openModal({
      title: '🎡 Table de roulette', wide: true, className: 'roulette-modal',
      onClose: () => { clearInterval(blinkIv); if (!spinning && total()) { store.data.ptc += total(); store.save(); } },
      body: h('div', { class: 'roulette' },
        h('div', { class: 'roulette-top' },
          h('div', { class: 'croupier-box' }, cr.canvas, say),
          wheel,
          h('div', { class: 'roulette-side' }, wallet, chips, status, fb, h('div', { class: 'row' }, clearBtn, spinBtn),
            h('p', { class: 'muted small', text: 'Plein ×36 · Douzaine ×3 · Rouge/Noir, Pair/Impair, 1–18/19–36 ×2 (mise comprise). Le 0 fait perdre les mises simples.' }))),
        h('div', { class: 'rtable' }, grid, dozens, evens)),
    });
  },
};
