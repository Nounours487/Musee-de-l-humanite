import type { MechanicId } from '../data/progression';
import { anagramme } from './anagramme';
import { collecte } from './collecte';
import { datation } from './datation';
import { deckbuilder } from './deckbuilder';
import { intrus } from './intrus';
import { memory } from './memory';
import { quiz } from './quiz';
import { simon } from './simon';
import type { Mechanic } from './types';

/** Registre des mécaniques : pour en ajouter une, créer le fichier et l'enregistrer ici. */
export const MECHANICS: Record<MechanicId, Mechanic> = {
  deckbuilder, intrus, quiz, memory, datation, collecte, anagramme, simon,
};
