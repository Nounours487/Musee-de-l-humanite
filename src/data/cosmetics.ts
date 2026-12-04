/** Cosmétiques du vestiaire (armoire du Hub). */
import { ACCESSORIES, HATS, SHOP_HATS } from './hats';
import { SKINS } from './skins';

export type CosmeticSlot = 'skin' | 'hoodie' | 'aura' | 'hat' | 'accessory';

export interface Cosmetic {
  id: string;
  slot: CosmeticSlot;
  name: string;
  /** Couleur (teinte du sweat ou de l'aura). 'rainbow' = animée */
  color: string;
  unlock: { type: 'free' } | { type: 'ptc'; price: number } | { type: 'boss'; boss: number } | { type: 'secret' } | { type: 'success'; success: string };
}

export const COSMETICS: Cosmetic[] = [
  { id: 'hoodie-rouge', slot: 'hoodie', name: 'Sweat rouge', color: '#c8282a', unlock: { type: 'free' } },
  { id: 'hoodie-bleu', slot: 'hoodie', name: 'Sweat bleu', color: '#2a5ec8', unlock: { type: 'free' } },
  { id: 'hoodie-vert', slot: 'hoodie', name: 'Sweat vert', color: '#2f9a3c', unlock: { type: 'free' } },
  { id: 'hoodie-blanc', slot: 'hoodie', name: 'Sweat blanc', color: '#e8e4dc', unlock: { type: 'ptc', price: 40 } },
  { id: 'hoodie-or', slot: 'hoodie', name: 'Sweat doré', color: '#e0b02a', unlock: { type: 'ptc', price: 70 } },
  { id: 'hoodie-violet', slot: 'hoodie', name: 'Sweat violet', color: '#7b3ac8', unlock: { type: 'boss', boss: 0 } },
  { id: 'hoodie-noir', slot: 'hoodie', name: 'Sweat noir', color: '#26262e', unlock: { type: 'boss', boss: 1 } },
  { id: 'hoodie-conservateur', slot: 'hoodie', name: 'Sweat du conservateur', color: '#1f6b5a', unlock: { type: 'success', success: 'fin' } },
  { id: 'hoodie-prudent', slot: 'hoodie', name: 'Sweat bordeaux « joueur prudent »', color: '#7a1626', unlock: { type: 'success', success: 'sans-casino' } },
  { id: 'hoodie-arcenciel', slot: 'hoodie', name: 'Sweat arc-en-ciel', color: 'rainbow', unlock: { type: 'boss', boss: 3 } },
  { id: 'aura-aucune', slot: 'aura', name: 'Pas d’aura', color: 'none', unlock: { type: 'free' } },
  { id: 'aura-bleue', slot: 'aura', name: 'Aura bleue', color: '#4ab8ff', unlock: { type: 'free' } },
  { id: 'aura-doree', slot: 'aura', name: 'Aura dorée', color: '#ffd24a', unlock: { type: 'ptc', price: 80 } },
  { id: 'aura-numerique', slot: 'aura', name: 'Aura numérique', color: '#3dff8a', unlock: { type: 'boss', boss: 2 } },
  { id: 'aura-rose', slot: 'aura', name: 'Aura rose bonbon', color: '#ff6ad8', unlock: { type: 'ptc', price: 35 } },
  { id: 'aura-flamme', slot: 'aura', name: 'Aura de flammes', color: '#ff6a1a', unlock: { type: 'ptc', price: 60 } },
  { id: 'aura-arcenciel', slot: 'aura', name: 'Aura arc-en-ciel', color: 'rainbow', unlock: { type: 'ptc', price: 150 } },
  // easter egg : se débloque avec le code secret (zszsqdqdba / ↑↓↑↓←→←→BA)
  { id: 'aura-konami', slot: 'aura', name: 'Aura 8-bit', color: 'konami', unlock: { type: 'success', success: 'konami' } },
  // récompenses de succès (accordées directement, sans passer par le shop ni le casino)
  { id: 'aura-ascete', slot: 'aura', name: 'Aura de l’ascète', color: '#f4eed8', unlock: { type: 'success', success: 'sans-shop' } },
  { id: 'aura-collection', slot: 'aura', name: 'Aura du collectionneur', color: '#c08aff', unlock: { type: 'success', success: 'collection' } },
  // Skins : changent tout le corps (voir skins.ts)
  ...SKINS.map((k, i): Cosmetic => ({ id: k.id, slot: 'skin', name: k.name, color: k.swatch,
    unlock: i === 0 ? { type: 'free' } : { type: 'ptc', price: [0, 40, 50, 70, 60, 80, 90, 100, 120][i] ?? 80 } })),
  { id: 'acc-aucun', slot: 'accessory', name: 'Aucun accessoire', color: 'none', unlock: { type: 'free' } },
  ...ACCESSORIES.map((a): Cosmetic => ({ id: a.id, slot: 'accessory', name: a.name, color: 'hat', unlock: { type: 'ptc', price: a.price } })),
  { id: 'hat-aucun', slot: 'hat', name: 'Pas de chapeau', color: 'none', unlock: { type: 'free' } },
  // 10 chapeaux secrets, débloqués en les trouvant dans le musée (voir hats.ts / world/hats.ts)
  ...HATS.map((h): Cosmetic => ({ id: h.id, slot: 'hat', name: h.name, color: 'hat', unlock: { type: 'secret' } })),
  // chapeaux en vente
  ...SHOP_HATS.map((h): Cosmetic => ({ id: h.id, slot: 'hat', name: h.name, color: 'hat', unlock: { type: 'ptc', price: h.price } })),
];

export const getCosmetic = (id: string) => COSMETICS.find((c) => c.id === id);
/** Cosmétiques qui comptent pour le succès « Collectionneur » (hors récompenses de succès). */
export const COLLECTIBLE = COSMETICS.filter((c) => c.unlock.type !== 'success');
