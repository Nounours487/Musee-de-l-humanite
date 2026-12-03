import { describe, expect, it } from 'vitest';
import {
  blockOf, checkpointOf, hasBossAfter, isCheckpoint, mechanicFor, MECHANIC_ORDER, nextAfterRoom, nextAfterShop,
} from '../src/data/progression';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { ROOMS } from '../src/data/rooms';

describe('progression', () => {
  it('40 salles × 5 réussites', () => {
    expect(ROOMS).toHaveLength(40);
    expect(ACHIEVEMENTS).toHaveLength(200);
    expect(new Set(ROOMS.flatMap((r) => r.achievementIds)).size).toBe(200);
  });
  it('checkpoint et mécanique toutes les 5 salles', () => {
    expect([1, 6, 11, 36].every(isCheckpoint)).toBe(true);
    expect(isCheckpoint(7)).toBe(false);
    expect(checkpointOf(9)).toBe(6);
    expect(blockOf(40)).toBe(7);
    expect(mechanicFor(1)).toBe(MECHANIC_ORDER[0]);
    expect(mechanicFor(40)).toBe(MECHANIC_ORDER[7]);
  });
  it('boss toutes les 10 salles puis casino/shop', () => {
    expect([10, 20, 30, 40].every(hasBossAfter)).toBe(true);
    expect(nextAfterRoom(10)).toEqual({ kind: 'boss', boss: 0 });
    expect(nextAfterRoom(11)).toEqual({ kind: 'room', index: 12 });
    expect(nextAfterShop(0)).toEqual({ kind: 'room', index: 11 });
    expect(nextAfterShop(3)).toEqual({ kind: 'end' });
  });
  it("l'événement intrus n'est pas une vraie réussite de la salle", () => {
    for (const r of ROOMS) {
      const titles = ACHIEVEMENTS.filter((a) => r.achievementIds.includes(a.id)).map((a) => a.title);
      expect(titles).not.toContain(r.fakeEvent.title);
    }
  });
});
