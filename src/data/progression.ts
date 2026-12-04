/**
 * Règles de progression : 41 salles (une par année, 2006 → 2046), 8 ailes.
 * Pour changer l'ordre des mécaniques ou la taille des ailes, modifier BLOCKS.
 */
export type MechanicId =
  | 'deckbuilder' | 'intrus' | 'quiz' | 'memory' | 'datation' | 'collecte' | 'anagramme' | 'simon';

export const FIRST_YEAR = 2006;
/** Ailes dans l'ordre : mécanique + nombre de salles. */
export const BLOCKS: { mechanic: MechanicId; size: number }[] = [
  { mechanic: 'quiz', size: 5 },        // 2006–2010
  { mechanic: 'memory', size: 5 },      // 2011–2015
  { mechanic: 'anagramme', size: 5 },   // 2016–2020
  { mechanic: 'intrus', size: 5 },      // 2021–2025
  { mechanic: 'collecte', size: 5 },    // 2026–2030
  { mechanic: 'simon', size: 5 },       // 2031–2035
  { mechanic: 'datation', size: 5 },    // 2036–2040
  { mechanic: 'deckbuilder', size: 6 }, // 2041–2046
];
export const MECHANIC_ORDER: MechanicId[] = BLOCKS.map((b) => b.mechanic);
export const TOTAL_ROOMS = BLOCKS.reduce((s, b) => s + b.size, 0); // 41
/** Le boss n°i suit la salle BOSS_AFTER[i]. */
export const BOSS_AFTER = [10, 20, 30, 41];

const START: number[] = [];
BLOCKS.reduce((s, b) => (START.push(s), s + b.size), 1);

export const yearOf = (room: number) => FIRST_YEAR + room - 1;
export const blockOf = (room: number) => {
  for (let b = BLOCKS.length - 1; b >= 0; b--) if (room >= START[b]) return b;
  return 0;
};
export const blockSize = (block: number) => BLOCKS[block].size;
export const roomInBlock = (room: number) => room - START[blockOf(room)];
export const mechanicFor = (room: number): MechanicId => BLOCKS[blockOf(room)].mechanic;
export const isCheckpoint = (room: number) => roomInBlock(room) === 0;
export const checkpointOf = (room: number) => START[blockOf(room)];
export const isLastOfBlock = (room: number) => roomInBlock(room) === blockSize(blockOf(room)) - 1;
export const hasBossAfter = (room: number) => BOSS_AFTER.includes(room);
export const bossIndexAfter = (room: number) => BOSS_AFTER.indexOf(room);
export const roomsOfBlock = (block: number) =>
  Array.from({ length: BLOCKS[block].size }, (_, i) => START[block] + i);

export type Location =
  | { kind: 'hub' }
  | { kind: 'secret' }
  | { kind: 'room'; index: number }
  | { kind: 'boss'; boss: number }
  | { kind: 'casino'; boss: number }
  | { kind: 'shop'; boss: number }
  | { kind: 'end' };

/** Lieu suivant après avoir franchi la porte de sortie d'une salle (épreuve réussie). */
export function nextAfterRoom(room: number): Location {
  if (hasBossAfter(room)) return { kind: 'boss', boss: bossIndexAfter(room) };
  return { kind: 'room', index: room + 1 };
}

/** Après le shop qui suit le boss n°b (0..3). */
export function nextAfterShop(boss: number): Location {
  const room = BOSS_AFTER[boss] + 1;
  return room > TOTAL_ROOMS ? { kind: 'end' } : { kind: 'room', index: room };
}
