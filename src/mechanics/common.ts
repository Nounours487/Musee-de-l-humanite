import { audio } from '../core/audio';
import { h } from '../ui/dom';
import type { MechanicContext, TrialResult } from './types';

/** Ouvre la fenêtre d'épreuve ; `finish` la ferme avec un résultat. Fermer (✕/Échap) = annuler. */
export function openTrial(
  ctx: MechanicContext,
  title: string,
  build: (body: HTMLElement, finish: (r: TrialResult) => void) => void,
  wide = true,
): Promise<TrialResult> {
  return new Promise((resolve) => {
    let result: TrialResult = 'cancel';
    const body = h('div', { class: 'trial' });
    const modal = ctx.ui.openModal({ title, body, wide, onClose: () => resolve(result) });
    build(body, (r) => {
      result = r;
      if (r === 'win') audio.sfx('success');
      if (r === 'lose') audio.sfx('fail');
      setTimeout(() => modal.close(), r === 'cancel' ? 0 : 450);
    });
  });
}

/** Bouton « Indice » qui consomme un objet Indice de l'inventaire. */
export function hintButton(ctx: MechanicContext, onHint: () => void, label = 'Indice'): HTMLButtonElement {
  const btn = h('button', { class: 'btn hint' }) as HTMLButtonElement;
  const refresh = () => {
    const n = ctx.store.itemCount('hint');
    btn.textContent = `💡 ${label} (${n})`;
    btn.disabled = n <= 0;
  };
  btn.addEventListener('click', () => {
    if (ctx.store.useItem('hint')) {
      audio.sfx('pickup');
      onHint();
    }
    refresh();
  });
  refresh();
  return btn;
}

export function normalize(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z]/g, '').toUpperCase();
}

export function feedback(el: HTMLElement, text: string, kind: 'good' | 'bad' | 'info' = 'info'): void {
  el.textContent = text;
  el.className = `feedback ${kind}`;
}
