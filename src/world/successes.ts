/** Système de succès : déblocage (avec récompense), notification animée et panneau de progression. */
import { audio } from '../core/audio';
import type { Store } from '../core/state';
import { getCosmetic } from '../data/cosmetics';
import { getSuccess, rewardLabel, SUCCESSES, type SuccessDef } from '../data/successes';
import { h } from '../ui/dom';
import type { UI } from '../ui/ui';

/** Drapeau de l'ancien easter egg (sauvegardes antérieures aux succès). */
const KONAMI_FLAG = -3;

/** Accorde un succès et sa récompense. `silent` : sans notification ni récompense (rattrapage d'anciennes sauvegardes). */
export function unlockSuccess(store: Store, id: string, silent = false): boolean {
  const def = getSuccess(id);
  const d = store.data;
  if (!def || d.successes.includes(id)) return false;
  d.successes.push(id);
  if (!silent) {
    // PTC versés directement (pas de doublement, pas besoin du shop ni du casino)
    d.ptc += def.reward.ptc;
  }
  if (def.reward.cosmetic && !d.owned.includes(def.reward.cosmetic)) d.owned.push(def.reward.cosmetic);
  store.save();
  if (!silent) successPop(def);
  return true;
}

let checking = false;
/** Vérifie les succès à condition continue (appelé à chaque sauvegarde). */
export function checkSuccesses(store: Store): void {
  if (checking) return;
  checking = true;
  try {
    const d = store.data;
    if (d.introsSeen.includes(KONAMI_FLAG) && !d.successes.includes('konami')) unlockSuccess(store, 'konami', true);
    for (const s of SUCCESSES) if (s.check && !d.successes.includes(s.id) && s.check(d)) unlockSuccess(store, s.id);
  } finally {
    checking = false;
  }
}

/* ---------- notification ---------- */
const queue: SuccessDef[] = [];
let showing = false;
function successPop(def: SuccessDef): void {
  queue.push(def);
  if (!showing) next();
}
function next(): void {
  const def = queue.shift();
  if (!def) { showing = false; return; }
  showing = true;
  audio.sfx('success');
  setTimeout(() => audio.sfx('coin'), 260);
  const cos = def.reward.cosmetic ? getCosmetic(def.reward.cosmetic)?.name : undefined;
  const el = h('div', { class: 'success-pop' },
    h('div', { class: 'sp-icon', text: def.icon }),
    h('div', { class: 'sp-text' },
      h('div', { class: 'sp-kicker', text: '🏆 Succès débloqué !' }),
      h('div', { class: 'sp-name', text: def.name }),
      h('div', { class: 'sp-reward', text: `Récompense : ${rewardLabel(def.reward, cos)}` })));
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('in'));
  setTimeout(() => el.classList.remove('in'), 3600);
  setTimeout(() => { el.remove(); next(); }, 4100);
}

/* ---------- panneau ---------- */
export function successCount(store: Store): string {
  return `${store.data.successes.length} / ${SUCCESSES.length}`;
}

export function successesPanel(ui: UI, store: Store): void {
  const d = store.data;
  const list = h('div', { class: 'success-list' });
  for (const s of SUCCESSES) {
    const done = d.successes.includes(s.id);
    const [cur, max] = done ? [1, 1] : s.progress?.(d) ?? [0, 1];
    const cos = s.reward.cosmetic ? getCosmetic(s.reward.cosmetic)?.name : undefined;
    list.append(h('div', { class: `success-card ${done ? 'done' : ''}` },
      h('div', { class: 'sc-icon', text: done ? s.icon : '🔒' }),
      h('div', { class: 'sc-main' },
        h('div', { class: 'sc-name', text: s.name }),
        h('div', { class: 'sc-desc', text: s.desc }),
        !done && s.runStatus ? h('div', { class: 'sc-run small', text: s.runStatus(d) }) : null,
        !done && max > 1 ? h('div', { class: 'sc-bar' }, h('div', { style: { width: `${Math.round((cur / max) * 100)}%` } }), h('span', { text: `${cur} / ${max}` })) : null,
        h('div', { class: 'sc-reward', text: `${done ? '✔ Obtenu' : '🎁'} · ${rewardLabel(s.reward, cos)}` }))));
  }
  ui.openModal({ title: `🏆 Succès · ${successCount(store)}`, wide: true, body: h('div', {}, h('p', { class: 'muted small', text: 'Les récompenses sont versées directement : pas besoin du shop ni du casino. U : ouvrir ce panneau.' }), list) });
}
