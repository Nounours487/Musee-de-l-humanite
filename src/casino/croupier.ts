/** Croupier dessiné en pixel art (canvas), avec 3 poses : repos, lancer, annonce. */
export type CroupierPose = 'idle' | 'throw' | 'announce';

export function drawCroupier(ctx: CanvasRenderingContext2D, pose: CroupierPose, blink = false): void {
  const P = (c: string, x: number, y: number, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  ctx.clearRect(0, 0, 32, 48);
  const skin = '#e8b48a', shade = '#c8906a', hair = '#2a1a10', shirt = '#f4f0e6', vest = '#1a1a22', red = '#c22a2a';
  // cheveux + tête
  P(hair, 11, 3, 10, 3); P(hair, 10, 5, 2, 4); P(hair, 20, 5, 2, 4);
  P(skin, 12, 5, 8, 9); P(shade, 12, 12, 8, 2);
  P(hair, 13, 8, 2, 1); P(hair, 17, 8, 2, 1); // sourcils
  if (!blink) { P('#111', 13, 9, 2, 2); P('#111', 17, 9, 2, 2); } else { P('#111', 13, 10, 2, 1); P('#111', 17, 10, 2, 1); }
  P(hair, 14, 12, 4, 1); // moustache
  if (pose === 'announce') P('#6a1a1a', 15, 13, 2, 1);
  // cou, chemise, nœud papillon
  P(skin, 14, 14, 4, 2);
  P(shirt, 10, 16, 12, 14);
  P(red, 13, 16, 2, 2); P(red, 17, 16, 2, 2); P('#801818', 15, 16, 2, 2);
  // gilet
  P(vest, 10, 18, 4, 12); P(vest, 18, 18, 4, 12);
  P('#d9b25a', 14, 22, 1, 1); P('#d9b25a', 14, 25, 1, 1);
  // bras
  if (pose === 'throw') {
    P(shirt, 22, 14, 3, 4); P(shirt, 24, 10, 3, 5); P(skin, 24, 7, 3, 3); // bras levé (lance la bille)
    P('#ffffff', 25, 5, 2, 2);
  } else if (pose === 'announce') {
    P(shirt, 22, 17, 6, 3); P(skin, 27, 16, 3, 3); // bras tendu
  } else {
    P(shirt, 22, 17, 3, 11); P(skin, 22, 28, 3, 2);
  }
  P(shirt, 7, 17, 3, 11); P(skin, 7, 28, 3, 2);
  // pantalon
  P('#22222c', 11, 30, 10, 12); P('#111', 15, 32, 1, 10);
  P('#0a0a0a', 10, 42, 5, 2); P('#0a0a0a', 17, 42, 5, 2);
}

/** Canvas 32×48 du croupier (mis à l'échelle en CSS / texture). */
export function croupierCanvas(): { canvas: HTMLCanvasElement; set: (p: CroupierPose, blink?: boolean) => void } {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 48;
  const ctx = canvas.getContext('2d')!;
  const set = (p: CroupierPose, blink = false) => drawCroupier(ctx, p, blink);
  set('idle');
  return { canvas, set };
}
