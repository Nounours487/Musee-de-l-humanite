/**
 * Règles de progression. Pour changer l'ordre des mécaniques, modifier uniquement MECHANIC_ORDER.
 */
export type MechanicId =
  | 'deckbuilder' | 'intrus' | 'quiz' | 'memory' | 'datation' | 'collecte' | 'anagramme' | 'simon';

export const MECHANIC_ORDER: MechanicId[] = [
  'deckbuilder', 'intrus', 'quiz', 'memory', 'datation', 'collecte', 'anagramme', 'simon',
];

export const TOTAL_ROOMS = 40;
export const ROOMS_PER_BLOCK = 5;
export const BOSS_EVERY = 10;

export const blockOf = (room: number) => Math.floor((room - 1) / ROOMS_PER_BLOCK);
export const roomInBlock = (room: number) => (room - 1) % ROOMS_PER_BLOCK;
export const mechanicFor = (room: number): MechanicId => MECHANIC_ORDER[blockOf(room) % MECHANIC_ORDER.length];
export const isCheckpoint = (room: number) => roomInBlock(room) === 0;
export const checkpointOf = (room: number) => blockOf(room) * ROOMS_PER_BLOCK + 1;
export const isLastOfBlock = (room: number) => roomInBlock(room) === ROOMS_PER_BLOCK - 1;
export const hasBossAfter = (room: number) => room % BOSS_EVERY === 0;
export const bossIndexAfter = (room: number) => room / BOSS_EVERY - 1; // 0..3
export const roomsOfBlock = (block: number) =>
  Array.from({ length: ROOMS_PER_BLOCK }, (_, i) => block * ROOMS_PER_BLOCK + 1 + i);

export type Location =
  | { kind: 'hub' }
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
  const room = (boss + 1) * BOSS_EVERY + 1;
  return room > TOTAL_ROOMS ? { kind: 'end' } : { kind: 'room', index: room };
}
