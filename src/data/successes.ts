/** Succès (trophées) : conditions, progression et récompenses. */
import type { SaveData } from '../core/state';
import { COLLECTIBLE } from './cosmetics';
import { HATS } from './hats';

export interface SuccessReward {
  ptc: number;
  /** cosmétique exclusif accordé directement (sans passer par le shop ni le casino) */
  cosmetic?: string;
}

export interface SuccessDef {
  id: string;
  icon: string;
  name: string;
  desc: string;
  reward: SuccessReward;
  /** Progression affichée [actuel, max] (les succès de fin de partie n'en ont pas) */
  progress?: (d: SaveData) => [number, number];
  /** Condition vérifiée en continu (les succès de fin de partie sont accordés par la salle de fin) */
  check?: (d: SaveData) => boolean;
  /** Succès validé à la fin d'une partie */
  endOfRun?: boolean;
  /** État de la partie en cours (affiché dans le panneau) */
  runStatus?: (d: SaveData) => string;
}

const owned = (d: SaveData, id: string) => d.owned.includes(id) || COLLECTIBLE.find((c) => c.id === id)?.unlock.type === 'free';
const collected = (d: SaveData) => COLLECTIBLE.filter((c) => owned(d, c.id)).length;
const hatsFound = (d: SaveData) => HATS.filter((h) => d.owned.includes(h.id)).length;

export const SUCCESSES: SuccessDef[] = [
  { id: 'fin', icon: '🏛️', name: 'Le musée est sauvé', desc: 'Finir le jeu une fois (les 41 salles et les 4 gardiens).',
    reward: { ptc: 150, cosmetic: 'hoodie-conservateur' }, endOfRun: true, progress: (d) => [d.completed ? 1 : 0, 1] },
  { id: 'sans-shop', icon: '🧘', name: 'Fait main', desc: 'Finir le jeu sans rien acheter dans la boutique de Marcel.',
    reward: { ptc: 120, cosmetic: 'aura-ascete' }, endOfRun: true,
    runStatus: (d) => (d.run.shop ? '❌ Partie en cours : un achat a été fait au shop' : '✅ Partie en cours : aucun achat au shop') },
  { id: 'sans-casino', icon: '🎲', name: 'Joueur prudent', desc: 'Finir le jeu sans miser un seul PTC au casino.',
    reward: { ptc: 120, cosmetic: 'hoodie-prudent' }, endOfRun: true,
    runStatus: (d) => (d.run.casino ? '❌ Partie en cours : une mise a été faite au casino' : '✅ Partie en cours : aucune mise au casino') },
  { id: 'collection', icon: '👑', name: 'Collectionneur', desc: 'Posséder tous les skins, chapeaux, sweats, auras et accessoires du vestiaire.',
    reward: { ptc: 300, cosmetic: 'aura-collection' }, progress: (d) => [collected(d), COLLECTIBLE.length], check: (d) => collected(d) >= COLLECTIBLE.length },
  { id: 'konami', icon: '🕹️', name: 'Rétro-gamer', desc: 'Entrer le code secret zszsqdqdba.',
    reward: { ptc: 100, cosmetic: 'aura-konami' }, progress: (d) => [d.successes.includes('konami') ? 1 : 0, 1] },
  { id: 'chapeaux', icon: '🎩', name: 'Chasseur de chapeaux', desc: 'Trouver les 10 chapeaux cachés dans le musée.',
    reward: { ptc: 100 }, progress: (d) => [hatsFound(d), HATS.length], check: (d) => hatsFound(d) >= HATS.length },
  { id: 'cave', icon: '🕯️', name: 'Sous le tapis', desc: 'Découvrir la Salle -1 cachée sous le Hall.',
    reward: { ptc: 40 }, progress: (d) => [d.introsSeen.includes(-2) ? 1 : 0, 1], check: (d) => d.introsSeen.includes(-2) },
  { id: 'gardiens', icon: '⚔️', name: 'Gardien des gardiens', desc: 'Vaincre les 4 gardiens : Snowden, Trump, le Hacker et le Robot Chevalier.',
    reward: { ptc: 80 }, progress: (d) => [new Set(d.bossesDefeated).size, 4], check: (d) => new Set(d.bossesDefeated).size >= 4 },
];

export const getSuccess = (id: string) => SUCCESSES.find((s) => s.id === id);

export function rewardLabel(r: SuccessReward, cosmeticName?: string): string {
  return [`+${r.ptc} PTC`, cosmeticName].filter(Boolean).join(' · ');
}
