import { audio } from '../core/audio';
import { shuffle } from '../core/rng';
import { getRoom } from '../data/rooms';
import { getAchievement } from '../data/achievements';
import { roomsOfBlock } from '../data/progression';
import type { Achievement, Category } from '../data/types';
import { h } from '../ui/dom';
import { hintButton, openTrial } from './common';
import type { Mechanic, MechanicContext } from './types';

/** Carte jouable. Les réussites inspectées deviennent des cartes. */
export interface Card {
  uid: number;
  name: string;
  cost: number;
  category: Category | 'Souvenir';
  decade: number;
  dmg: number;
  hits: number;
  block: number;
  draw: number;
  energy: number;
}

const PROFILE: Record<Category, Omit<Card, 'uid' | 'name' | 'category' | 'decade'>> = {
  'Numérique': { cost: 1, dmg: 6, hits: 1, block: 0, draw: 0, energy: 0 },
  'Espace': { cost: 2, dmg: 13, hits: 1, block: 0, draw: 0, energy: 0 },
  'Énergie': { cost: 0, dmg: 2, hits: 1, block: 0, draw: 0, energy: 1 },
  'Santé': { cost: 1, dmg: 0, hits: 1, block: 8, draw: 0, energy: 0 },
  'Climat': { cost: 1, dmg: 3, hits: 1, block: 4, draw: 0, energy: 0 },
  'Transport': { cost: 1, dmg: 3, hits: 2, block: 0, draw: 0, energy: 0 },
  'Société': { cost: 1, dmg: 0, hits: 1, block: 2, draw: 2, energy: 0 },
  'Science': { cost: 2, dmg: 8, hits: 1, block: 5, draw: 0, energy: 0 },
};

let uid = 0;
export function cardFromAchievement(a: Achievement): Card {
  return { uid: uid++, name: a.title, category: a.category, decade: Math.floor(a.year / 10) * 10, ...PROFILE[a.category] };
}
function basic(name: string, dmg: number, block: number): Card {
  return { uid: uid++, name, category: 'Souvenir', decade: 0, cost: 1, dmg, hits: 1, block, draw: 0, energy: 0 };
}

export function cardText(c: Card): string {
  const parts: string[] = [];
  if (c.dmg) parts.push(c.hits > 1 ? `${c.dmg}×${c.hits} dégâts` : `${c.dmg} dégâts`);
  if (c.block) parts.push(`${c.block} armure`);
  if (c.draw) parts.push(`pioche ${c.draw}`);
  if (c.energy) parts.push(`+${c.energy} énergie`);
  return parts.join(' · ');
}

/** Deck = cartes de base + réussites inspectées dans les salles du bloc déjà atteintes. */
export function buildDeck(ctx: MechanicContext): Card[] {
  const deck: Card[] = [basic('Souvenir flou', 5, 0), basic('Souvenir flou', 5, 0), basic('Souvenir flou', 5, 0), basic('Garde', 0, 5), basic('Garde', 0, 5)];
  const first = roomsOfBlock(ctx.room.block)[0];
  for (const r of roomsOfBlock(ctx.room.block)) {
    if (r > ctx.room.index) break;
    for (const id of getRoom(r).achievementIds) if (ctx.store.isInspected(id)) deck.push(cardFromAchievement(getAchievement(id)));
  }
  // Souvenirs du reste du musée : les 8 dernières réussites inspectées avant l'aile.
  const earlier: string[] = [];
  for (let r = first - 1; r >= 1 && earlier.length < 8; r--) {
    for (const id of getRoom(r).achievementIds) if (ctx.store.isInspected(id) && earlier.length < 8) earlier.push(id);
  }
  for (const id of earlier) deck.push(cardFromAchievement(getAchievement(id)));
  return deck;
}

interface Intent { label: string; dmg: number; block: number }

export const deckbuilder: Mechanic = {
  id: 'deckbuilder',
  name: 'Deckbuilder',
  rules: "« La Porte » défend les 6 dernières salles du musée. Chaque réussite que vous INSPECTEZ devient une carte de votre deck (ainsi que vos 8 derniers souvenirs des ailes précédentes). À chaque porte, affrontez-la en jouant vos cartes : enchaînez deux cartes du même domaine pour un COMBO (×1,5), ou trois de la même décennie pour un bonus de +6. Si vous tombez à 0 PV, retour au checkpoint.",
  exitNeedsTrial: () => true,
  hudInfo: (ctx) => `🃏 Deck : ${buildDeck(ctx).length} cartes`,
  runTrial(ctx) {
    const r = ctx.room.roomInBlock;
    const doorMax = 30 + 12 * r;
    const intents: Intent[] = [
      { label: 'Coup de battant', dmg: 7 + 2 * r, block: 0 },
      { label: 'Verrouillage', dmg: 4 + r, block: 8 + r },
      { label: 'Claquement !', dmg: 12 + 3 * r, block: 0 },
    ];
    return openTrial(ctx, `🚪 Duel contre La Porte (salle ${ctx.room.index})`, (body, finish) => {
      let drawPile = shuffle(buildDeck(ctx));
      let discard: Card[] = [];
      let hand: Card[] = [];
      let hp = 40;
      let block = 0;
      let energy = 3;
      let doorHp = doorMax;
      let doorBlock = 0;
      let turn = 0;
      let lastCat: string | null = null;
      let decadeCount = new Map<number, number>();
      let decadeBonusUsed = false;
      let over = false;

      const doorEl = h('div', { class: 'db-door' });
      const meEl = h('div', { class: 'db-me' });
      const handEl = h('div', { class: 'db-hand' });
      const log = h('div', { class: 'db-log' });
      const endBtn = h('button', { class: 'btn primary', text: 'Fin du tour ⏭' }) as HTMLButtonElement;
      const say = (t: string) => { log.prepend(h('div', { text: t })); };

      const draw = (n: number) => {
        for (let i = 0; i < n; i++) {
          if (!drawPile.length) { drawPile = shuffle(discard); discard = []; }
          const c = drawPile.pop();
          if (c) hand.push(c);
        }
      };
      const intent = () => intents[turn % intents.length];
      const bar = (v: number, max: number, cls: string) => `<div class="bar ${cls}"><div style="width:${Math.max(0, (v / max) * 100)}%"></div><span>${Math.max(0, v)} / ${max}</span></div>`;
      const render = () => {
        const it = intent();
        doorEl.innerHTML = `<div class="db-name">🚪 La Porte</div>${bar(doorHp, doorMax, 'red')}<div>🛡️ ${doorBlock}</div><div class="intent">Intention : <b>${it.label}</b> ${it.dmg ? `⚔️ ${it.dmg}` : ''} ${it.block ? `🛡️ ${it.block}` : ''}</div>`;
        meEl.innerHTML = `<div class="db-name">🧑 Vous</div>${bar(hp, 40, 'green')}<div>🛡️ ${block} &nbsp; ⚡ Énergie : <b>${energy}</b> &nbsp; 📚 Pioche ${drawPile.length} · Défausse ${discard.length}</div>`;
        handEl.innerHTML = '';
        for (const c of hand) {
          const b = h('button', { class: `db-card cat-${c.category === 'Souvenir' ? 'souvenir' : 'x'}` },
            h('div', { class: 'db-cost', text: String(c.cost) }),
            h('div', { class: 'db-cname', text: c.name }),
            h('div', { class: 'db-cat', text: c.category + (c.decade ? ` · ${c.decade}s` : '') }),
            h('div', { class: 'db-ctext', text: cardText(c) })) as HTMLButtonElement;
          b.disabled = c.cost > energy || over;
          b.addEventListener('click', () => play(c));
          handEl.append(b);
        }
        endBtn.disabled = over;
      };
      const hitDoor = (dmg: number) => {
        const absorbed = Math.min(doorBlock, dmg);
        doorBlock -= absorbed;
        doorHp -= dmg - absorbed;
      };
      const play = (c: Card) => {
        if (over || c.cost > energy) return;
        energy -= c.cost;
        hand = hand.filter((x) => x !== c);
        discard.push(c);
        let mult = 1;
        if (c.category !== 'Souvenir' && c.category === lastCat) { mult = 1.5; say(`✨ COMBO ${c.category} ! ×1,5`); }
        lastCat = c.category;
        const dmg = Math.round(c.dmg * mult);
        for (let i = 0; i < c.hits; i++) if (dmg) hitDoor(dmg);
        block += Math.round(c.block * mult);
        energy += c.energy;
        if (c.draw) draw(c.draw);
        if (c.decade) {
          decadeCount.set(c.decade, (decadeCount.get(c.decade) ?? 0) + 1);
          if (!decadeBonusUsed && decadeCount.get(c.decade)! >= 3) { decadeBonusUsed = true; hitDoor(6); say(`⏳ COMBO décennie ${c.decade}s ! +6 dégâts`); }
        }
        audio.sfx(c.dmg ? 'bossHit' : 'click');
        say(`Vous jouez « ${c.name} » : ${cardText(c)}`);
        if (doorHp <= 0) { over = true; render(); say('🎉 La Porte cède !'); finish('win'); return; }
        render();
      };
      const startTurn = () => {
        block = 0;
        energy = 3;
        lastCat = null;
        decadeCount = new Map();
        decadeBonusUsed = false;
        draw(5);
        render();
      };
      endBtn.addEventListener('click', () => {
        if (over) return;
        discard.push(...hand);
        hand = [];
        const it = intent();
        doorBlock = it.block;
        if (it.dmg) {
          const absorbed = Math.min(block, it.dmg);
          hp -= it.dmg - absorbed;
          audio.sfx('hit');
          say(`La Porte utilise ${it.label} : ${it.dmg} dégâts (${absorbed} bloqués).`);
        }
        turn++;
        if (hp <= 0) { over = true; render(); say('💀 Vous êtes repoussé…'); setTimeout(() => finish('lose'), 900); return; }
        startTurn();
      });
      const hint = hintButton(ctx, () => { energy += 1; say('💡 Inspiration : +1 énergie'); render(); }, '+1 énergie');
      body.append(h('div', { class: 'db-top' }, meEl, doorEl), handEl, h('div', { class: 'row' }, hint, endBtn), log);
      say(`Votre deck contient ${drawPile.length} cartes. Inspectez plus de réussites pour l’enrichir !`);
      startTurn();
    });
  },
};
