import { blockOf, isLastOfBlock } from '../data/progression';
import type { Mechanic, MechanicContext } from './types';

const cardsInBlock = (ctx: MechanicContext) => ctx.store.data.cards.filter((r) => blockOf(r) === ctx.room.block).length;

export const collecte: Mechanic = {
  id: 'collecte',
  name: 'Exploration & Collecte',
  rules: "Dans ces 5 salles, une carte est cachée sur l’une des 5 réussites de chaque salle. Les 4 premières portes sont ouvertes, mais la dernière ne s’ouvrira qu’avec les 5 cartes. Vous pouvez revenir en arrière par la porte d’entrée.",
  exitNeedsTrial: () => false,
  blockedMessage(ctx) {
    if (!isLastOfBlock(ctx.room.index)) return null;
    const n = cardsInBlock(ctx);
    if (n >= 5) return null;
    return `La porte reste close : vous n’avez récolté que <b>${n} / 5 cartes</b>.<br>Dans chacune des 5 salles de cette aile, une carte est cachée sur l’une des réussites exposées. Inspectez-les toutes (vous pouvez revenir en arrière par la porte d’entrée).`;
  },
  onInspect(ctx, i) {
    if (i !== ctx.room.cardExhibit || ctx.store.data.cards.includes(ctx.room.index)) return null;
    ctx.store.data.cards.push(ctx.room.index);
    ctx.store.save();
    return `🃏 Vous avez trouvé la carte de cette salle ! (${cardsInBlock(ctx)} / 5)`;
  },
  exhibitHighlight(ctx, i) {
    return i === ctx.room.cardExhibit && !ctx.store.data.cards.includes(ctx.room.index)
      && ctx.store.data.revealed.includes(ctx.room.index);
  },
  hudInfo: (ctx) => `🃏 Cartes : ${cardsInBlock(ctx)} / 5`,
  runTrial: async () => 'win',
};
