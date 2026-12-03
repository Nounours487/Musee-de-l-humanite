import type { Rng } from '../core/rng';
import type { Store } from '../core/state';
import type { MechanicId } from '../data/progression';
import type { Achievement, RoomDef } from '../data/types';
import type { UI } from '../ui/ui';

export type TrialResult = 'win' | 'lose' | 'cancel';

export interface MechanicContext {
  room: RoomDef;
  /** Les 5 réussites de la salle, dans l'ordre des présentoirs */
  achievements: Achievement[];
  store: Store;
  ui: UI;
  rng: Rng;
  /** Réussites des salles déjà traversées (index < salle courante) */
  previousAchievements(): Achievement[];
}

/**
 * Contrat d'une mécanique de gameplay. Une mécanique = un fichier, enregistré dans registry.ts.
 * L'ordre des blocs est défini dans data/progression.ts (MECHANIC_ORDER).
 */
export interface Mechanic {
  id: MechanicId;
  name: string;
  /** Règles affichées en entrant dans le bloc */
  rules: string;
  /** La porte de sortie de cette salle exige-t-elle une épreuve ? */
  exitNeedsTrial(ctx: MechanicContext): boolean;
  /** Message bloquant (pop-up) si la porte ne peut pas encore s'ouvrir, sinon null */
  blockedMessage?(ctx: MechanicContext): string | null;
  /** Appelé quand le joueur inspecte une réussite ; peut renvoyer un message à afficher */
  onInspect?(ctx: MechanicContext, exhibitIndex: number): string | null;
  /** Indicateur spécial sur un présentoir (ex : carte révélée) */
  exhibitHighlight?(ctx: MechanicContext, exhibitIndex: number): boolean;
  /** Infos en plus dans le HUD */
  hudInfo?(ctx: MechanicContext): string;
  /** Lance l'épreuve de la porte */
  runTrial(ctx: MechanicContext): Promise<TrialResult>;
}
