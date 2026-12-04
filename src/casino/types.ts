import type { Store } from '../core/state';
import type { UI } from '../ui/ui';

export interface CasinoContext {
  store: Store;
  ui: UI;
}

/**
 * Contrat d'un jeu du casino. Pour ajouter un jeu : créer un fichier qui exporte un CasinoGame
 * et l'ajouter à CASINO_GAMES (casino/registry.ts). Chaque jeu occupe un emplacement du casino.
 */
export interface CasinoGame {
  id: string;
  name: string;
  description: string;
  /** false = emplacement réservé (« Bientôt ») */
  ready: boolean;
  color: string;
  open(ctx: CasinoContext): void;
}
