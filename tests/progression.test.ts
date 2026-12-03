import { describe, expect, it } from 'vitest';
import {
  blockOf, checkpointOf, hasBossAfter, isCheckpoint, isLastOfBlock, mechanicFor, nextAfterRoom, nextAfterShop, yearOf,
} from '../src/data/progression';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { ROOMS } from '../src/data/rooms';

describe('progression', () => {
  it('41 salles × 5 réussites, une année par salle', () => {
    expect(ROOMS).toHaveLength(41);
    expect(ACHIEVEMENTS).toHaveLength(205);
    expect(new Set(ROOMS.flatMap((r) => r.achievementIds)).size).toBe(205);
    for (const r of ROOMS) {
      expect(r.year).toBe(yearOf(r.index));
      for (const id of r.achievementIds) expect(ACHIEVEMENTS.find((a) => a.id === id)!.year).toBe(r.year);
    }
    expect(yearOf(1)).toBe(2006);
    expect(yearOf(41)).toBe(2046);
  });
  it('ailes et mécaniques par années', () => {
    expect([1, 6, 11, 16, 21, 26, 31, 36].every(isCheckpoint)).toBe(true);
    expect(isCheckpoint(41)).toBe(false);
    expect(checkpointOf(41)).toBe(36);
    expect(blockOf(41)).toBe(7);
    expect(isLastOfBlock(40)).toBe(false);
    expect(isLastOfBlock(41)).toBe(true);
    expect(isLastOfBlock(30)).toBe(true);
    expect(mechanicFor(1)).toBe('quiz');         // 2006
    expect(mechanicFor(6)).toBe('memory');       // 2011
    expect(mechanicFor(11)).toBe('anagramme');   // 2016
    expect(mechanicFor(16)).toBe('intrus');      // 2021
    expect(mechanicFor(21)).toBe('collecte');    // 2026
    expect(mechanicFor(26)).toBe('simon');       // 2031
    expect(mechanicFor(31)).toBe('datation');    // 2036
    expect(mechanicFor(36)).toBe('deckbuilder'); // 2041
    expect(mechanicFor(41)).toBe('deckbuilder'); // 2046
  });
  it('boss après les salles 10, 20, 30 et 41', () => {
    expect([10, 20, 30, 41].every(hasBossAfter)).toBe(true);
    expect(hasBossAfter(40)).toBe(false);
    expect(nextAfterRoom(10)).toEqual({ kind: 'boss', boss: 0 });
    expect(nextAfterRoom(40)).toEqual({ kind: 'room', index: 41 });
    expect(nextAfterRoom(41)).toEqual({ kind: 'boss', boss: 3 });
    expect(nextAfterShop(0)).toEqual({ kind: 'room', index: 11 });
    expect(nextAfterShop(3)).toEqual({ kind: 'end' });
  });
  it("le faux souvenir n'est pas une vraie réussite de la salle", () => {
    for (const r of ROOMS) {
      const titles = ACHIEVEMENTS.filter((a) => r.achievementIds.includes(a.id)).map((a) => a.title);
      expect(titles).not.toContain(r.fakeEvent.title);
    }
  });
});
