import { dice } from './dice';
import { hiLo } from './hiLo';
import { roulette } from './roulette';
import { slotMachine } from './slotMachine';
import type { CasinoGame } from './types';
import { timeWheel } from './wheel';

/** Machines du casino (une par emplacement le long des murs). */
export const CASINO_GAMES: CasinoGame[] = [slotMachine, timeWheel, hiLo, dice];
/** Table centrale, tenue par le croupier. */
export const CASINO_TABLE: CasinoGame = roulette;
