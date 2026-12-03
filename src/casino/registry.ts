import { h } from '../ui/dom';
import { slotMachine } from './slotMachine';
import type { CasinoGame } from './types';

/** Emplacement réservé pour un futur jeu du casino. */
function placeholder(id: string, name: string, color: string): CasinoGame {
  return {
    id, name, color, ready: false,
    description: 'Emplacement réservé : ce jeu sera branché ici dès que ses règles seront décrites.',
    open({ ui }) {
      ui.openModal({ title: `🎲 ${name}`, body: h('div', {}, h('p', { text: 'Ce jeu arrive bientôt au casino du musée !' })) });
    },
  };
}

/** Jeux du casino, un par emplacement (4 emplacements dans la salle). */
export const CASINO_GAMES: CasinoGame[] = [
  slotMachine,
  placeholder('roue', 'Roue du Temps', '#3a6ac8'),
  placeholder('cartes', 'Cartes des Siècles', '#2f8a4a'),
  placeholder('des', 'Dés de l’Avenir', '#c8a02a'),
];
