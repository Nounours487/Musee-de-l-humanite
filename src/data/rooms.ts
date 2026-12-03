import { achievementsOfYear, fakeEventFor } from './achievements';
import { makeRng } from '../core/rng';
import { blockOf, roomInBlock, TOTAL_ROOMS, yearOf } from './progression';
import type { RoomDef } from './types';

function build(): RoomDef[] {
  const rooms: RoomDef[] = [];
  for (let i = 1; i <= TOTAL_ROOMS; i++) {
    const year = yearOf(i);
    const ach = achievementsOfYear(year);
    rooms.push({
      index: i,
      year,
      block: blockOf(i),
      roomInBlock: roomInBlock(i),
      theme: `Année ${year}`,
      achievementIds: ach.map((a) => a.id) as RoomDef['achievementIds'],
      fakeEvent: fakeEventFor(year),
      cardExhibit: Math.floor(makeRng(500 + i)() * 5),
    });
  }
  return rooms;
}

export const ROOMS: RoomDef[] = build();

export function getRoom(index: number): RoomDef {
  const r = ROOMS[index - 1];
  if (!r) throw new Error(`Salle inconnue : ${index}`);
  return r;
}
