/** Cosmétiques du vestiaire (armoire du Hub). */
import { HATS } from './hats';

export type CosmeticSlot = 'hoodie' | 'aura' | 'hat';

export interface Cosmetic {
  id: string;
  slot: CosmeticSlot;
  name: string;
  /** Couleur (teinte du sweat ou de l'aura). 'rainbow' = animée */
  color: string;
  unlock: { type: 'free' } | { type: 'ptc'; price: number } | { type: 'boss'; boss: number } | { type: 'secret' };
}

export const COSMETICS: Cosmetic[] = [
  { id: 'hoodie-rouge', slot: 'hoodie', name: 'Sweat rouge', color: '#c8282a', unlock: { type: 'free' } },
  { id: 'hoodie-bleu', slot: 'hoodie', name: 'Sweat bleu', color: '#2a5ec8', unlock: { type: 'free' } },
  { id: 'hoodie-vert', slot: 'hoodie', name: 'Sweat vert', color: '#2f9a3c', unlock: { type: 'free' } },
  { id: 'hoodie-blanc', slot: 'hoodie', name: 'Sweat blanc', color: '#e8e4dc', unlock: { type: 'ptc', price: 40 } },
  { id: 'hoodie-or', slot: 'hoodie', name: 'Sweat doré', color: '#e0b02a', unlock: { type: 'ptc', price: 70 } },
  { id: 'hoodie-violet', slot: 'hoodie', name: 'Sweat violet', color: '#7b3ac8', unlock: { type: 'boss', boss: 0 } },
  { id: 'hoodie-noir', slot: 'hoodie', name: 'Sweat noir', color: '#26262e', unlock: { type: 'boss', boss: 1 } },
  { id: 'hoodie-arcenciel', slot: 'hoodie', name: 'Sweat arc-en-ciel', color: 'rainbow', unlock: { type: 'boss', boss: 3 } },
  { id: 'aura-aucune', slot: 'aura', name: 'Pas d’aura', color: 'none', unlock: { type: 'free' } },
  { id: 'aura-bleue', slot: 'aura', name: 'Aura bleue', color: '#4ab8ff', unlock: { type: 'free' } },
  { id: 'aura-doree', slot: 'aura', name: 'Aura dorée', color: '#ffd24a', unlock: { type: 'ptc', price: 80 } },
  { id: 'aura-numerique', slot: 'aura', name: 'Aura numérique', color: '#3dff8a', unlock: { type: 'boss', boss: 2 } },
  { id: 'hat-aucun', slot: 'hat', name: 'Pas de chapeau', color: 'none', unlock: { type: 'free' } },
  // 10 chapeaux secrets, débloqués en les trouvant dans le musée (voir hats.ts / world/hats.ts)
  ...HATS.map((h): Cosmetic => ({ id: h.id, slot: 'hat', name: h.name, color: 'hat', unlock: { type: 'secret' } })),
];

export const getCosmetic = (id: string) => COSMETICS.find((c) => c.id === id);
