/**
 * Easter egg « code Konami » version AZERTY : z s z s q d q d b a.
 * La version flèches (↑ ↓ ↑ ↓ ← → ← → B A) marche aussi, et on peut mélanger les deux.
 * On lit e.key (le caractère tapé), donc la séquence marche quelle que soit la disposition du clavier.
 * Le détecteur ne bloque aucune touche : les contrôles du jeu restent inchangés.
 */
const TARGET = 'UDUDLRLRBA';
const TOKEN: Record<string, string> = {
  z: 'U', arrowup: 'U',
  s: 'D', arrowdown: 'D',
  q: 'L', arrowleft: 'L',
  d: 'R', arrowright: 'R',
  b: 'B', a: 'A',
};

/** Code Konami AZERTY (z s z s q d q d b a) ou flèches + B A. */
export function listenKonami(onCode: () => void): () => void {
  let buf = '';
  const onKey = (e: KeyboardEvent) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    const tok = TOKEN[e.key.toLowerCase()];
    if (!tok) { buf = ''; return; }
    buf = (buf + tok).slice(-TARGET.length);
    if (buf === TARGET) { buf = ''; onCode(); }
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}

/**
 * Code de raccourci « azertyuiop » (la rangée du haut d'un clavier AZERTY, tapée d'un trait) :
 * on lit e.key, donc il faut taper ces lettres-là, quel que soit le clavier.
 */
export function listenWarp(onCode: () => void): () => void {
  const WORD = 'azertyuiop';
  let buf = '';
  const onKey = (e: KeyboardEvent) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (e.key.length !== 1) return;
    buf = (buf + e.key.toLowerCase()).slice(-WORD.length);
    if (buf === WORD) { buf = ''; onCode(); }
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}

/** Effet plein écran : bandeau « CODE SECRET », pluie de pièces PTC et de glyphes 8-bit (~4 s). */
export function konamiFx(): void {
  const cv = document.createElement('canvas');
  cv.id = 'konami-fx';
  const W = (cv.width = Math.ceil(window.innerWidth / 3));
  const H = (cv.height = Math.ceil(window.innerHeight / 3));
  document.body.append(cv);
  const banner = document.createElement('div');
  banner.id = 'konami-banner';
  banner.innerHTML = '<div class="k-keys">Z S Z S Q D Q D B A</div><div class="k-title">CODE SECRET !</div><div class="k-sub">Kernel est fier de toi, rétro-gamer 🐧</div>';
  document.body.append(banner);
  const x = cv.getContext('2d')!;
  const COLORS = ['#3dff8a', '#ff3df0', '#3dd8ff', '#ffe03d'];
  type P = { x: number; y: number; vy: number; vx: number; kind: 0 | 1 | 2; c: string; s: number; ph: number };
  const ps: P[] = [];
  for (let i = 0; i < 140; i++) {
    ps.push({ x: Math.random() * W, y: -Math.random() * H * 1.2, vy: 25 + Math.random() * 45, vx: (Math.random() - 0.5) * 10,
      kind: (i % 3) as 0 | 1 | 2, c: COLORS[i % 4], s: 2 + Math.floor(Math.random() * 3), ph: Math.random() * 6 });
  }
  const t0 = performance.now();
  let last = t0;
  const DUR = 4200;
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const el = now - t0;
    x.clearRect(0, 0, W, H);
    x.globalAlpha = el > DUR - 700 ? Math.max(0, (DUR - el) / 700) : 1;
    for (const p of ps) {
      p.y += p.vy * dt; p.x += p.vx * dt + Math.sin(el / 300 + p.ph) * 0.2;
      const X = Math.round(p.x), Y = Math.round(p.y);
      if (p.kind === 0) {
        // pièce PTC : disque doré pixel qui « tourne »
        const w = Math.max(1, Math.round(p.s * 1.5 * Math.abs(Math.cos(el / 180 + p.ph))));
        x.fillStyle = '#b8862a'; x.fillRect(X - w, Y - p.s * 1.5, w * 2, p.s * 3);
        x.fillStyle = '#ffd24a'; x.fillRect(X - w + 1, Y - p.s * 1.5 + 1, Math.max(1, w * 2 - 2), p.s * 3 - 2);
      } else if (p.kind === 1) {
        // glyphe vert façon terminal
        x.fillStyle = p.c;
        for (let q = 0; q < 9; q++) if ((q * 7 + Math.floor(el / 120) + p.ph * 10) % 3 > 0.8) x.fillRect(X + (q % 3), Y + Math.floor(q / 3), 1, 1);
      } else {
        // confetti carré
        x.fillStyle = p.c; x.fillRect(X, Y, p.s, p.s);
      }
    }
    if (el < DUR) requestAnimationFrame(loop);
    else { cv.remove(); }
  };
  requestAnimationFrame(loop);
  setTimeout(() => banner.classList.add('out'), 2600);
  setTimeout(() => banner.remove(), 3300);
}
