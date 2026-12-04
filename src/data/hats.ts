/** Les 10 chapeaux secrets : rareté, dessin pixel art (canvas 32×24) et cachette. */
export type Rarity = 'Commun' | 'Rare' | 'Épique' | 'Légendaire';

export const RARITY_COLOR: Record<Rarity, string> = {
  Commun: '#cfd6dc', Rare: '#4ab8ff', Épique: '#c060ff', Légendaire: '#ffcf3a',
};

export interface HatDef {
  id: string;
  name: string;
  rarity: Rarity;
  /** Indice affiché dans le vestiaire tant que le chapeau n'est pas trouvé */
  hint: string;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

type P = (c: string, x: number, y: number, w?: number, h?: number) => void;
const painter = (ctx: CanvasRenderingContext2D): P => (c, x, y, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

export const HATS: HatDef[] = [
  { id: 'hat-casquette', name: 'Casquette rouge', rarity: 'Commun', hint: 'Quelqu’un l’a oubliée près du vestiaire du Hall…',
    draw: (c) => { const p = painter(c); p('#b81e24', 8, 10, 14, 8); p('#d83a3a', 9, 9, 12, 2); p('#8a1418', 20, 15, 10, 3); p('#fff', 14, 11, 2, 2); } },
  { id: 'hat-bonnet', name: 'Bonnet de laine', rarity: 'Commun', hint: 'Il a froid tout au fond de la toute première salle (2006).',
    draw: (c) => { const p = painter(c); p('#2a6ac8', 8, 10, 16, 9); p('#3a80e0', 9, 8, 14, 3); p('#e8e4dc', 7, 17, 18, 4); p('#e8e4dc', 14, 4, 4, 4); for (let x = 9; x < 24; x += 3) p('#1a4a98', x, 11, 1, 6); } },
  { id: 'hat-beret', name: 'Béret', rarity: 'Commun', hint: 'Caché derrière un banc, dans la salle de 2008.',
    draw: (c) => { const p = painter(c); p('#22222c', 6, 13, 20, 6); p('#33333e', 8, 11, 16, 3); p('#111', 15, 9, 2, 2); p('#9a2a2a', 6, 18, 20, 1); } },
  { id: 'hat-paille', name: 'Chapeau de paille', rarity: 'Rare', hint: 'Dans la salle de 2017, derrière le présentoir du fond.',
    draw: (c) => { const p = painter(c); p('#e8c860', 2, 17, 28, 3); p('#d8b040', 9, 9, 14, 9); p('#f0d878', 10, 8, 12, 2); p('#b81e24', 9, 15, 14, 2); } },
  { id: 'hat-hautdeforme', name: 'Haut-de-forme', rarity: 'Rare', hint: 'Le croupier du casino cache quelque chose derrière sa table.',
    draw: (c) => { const p = painter(c); p('#111', 4, 19, 24, 3); p('#1a1a1a', 9, 3, 14, 17); p('#2a2a2a', 10, 3, 3, 16); p('#7a1a2a', 9, 15, 14, 3); } },
  { id: 'hat-cowboy', name: 'Chapeau de cowboy', rarity: 'Rare', hint: 'Là où tout est sens dessus dessous…',
    draw: (c) => { const p = painter(c); p('#8a5a2a', 1, 16, 30, 3); p('#6a4018', 0, 14, 4, 3); p('#6a4018', 28, 14, 4, 3); p('#9a6a3a', 9, 6, 14, 11); p('#7a4a20', 14, 6, 4, 3); p('#3a2410', 9, 14, 14, 2); } },
  { id: 'hat-astronaute', name: 'Casque d’astronaute', rarity: 'Épique', hint: 'Salle de 2026 : inspectez toutes les réussites et la Lune vous répondra.',
    draw: (c) => { const p = painter(c); p('#e8ecf0', 6, 2, 20, 21); p('#ffffff', 8, 1, 16, 2); p('#1a2a4a', 9, 7, 14, 10); p('#3a6ac8', 10, 8, 5, 3); p('#c8ccd4', 6, 20, 20, 3); p('#b81e24', 22, 4, 2, 2); } },
  { id: 'hat-pirate', name: 'Tricorne de pirate', rarity: 'Épique', hint: 'Fouillez les caisses d’un endroit qui n’existe pas.',
    draw: (c) => { const p = painter(c); p('#1a1a1a', 2, 12, 28, 7); p('#1a1a1a', 8, 7, 16, 6); p('#d9b25a', 2, 18, 28, 1); p('#fff', 14, 11, 4, 3); p('#111', 15, 12, 1, 1); p('#111', 16, 12, 1, 1); } },
  { id: 'hat-couronne', name: 'Couronne dorée', rarity: 'Légendaire', hint: 'Un coffre verrouillé attend son code, quelque part sous vos pieds.',
    draw: (c) => { const p = painter(c); p('#e0b02a', 5, 12, 22, 9); for (const x of [5, 12, 19, 25]) p('#ffd24a', x, 6, 3, 7); p('#b81e24', 9, 15, 3, 3); p('#2a6ac8', 15, 15, 3, 3); p('#2f9a3c', 21, 15, 3, 3); p('#fff4b0', 6, 13, 20, 1); } },
  { id: 'hat-pingouin', name: 'Bonnet pingouin KPS', rarity: 'Légendaire', hint: 'Kernel offre un cadeau à qui l’écoute vraiment (tous ses sujets).',
    draw: (c) => { const p = painter(c); p('#111', 6, 5, 20, 16); p('#f4f0e6', 10, 10, 12, 10); p('#111', 12, 12, 2, 2); p('#111', 18, 12, 2, 2); p('#f0a020', 14, 15, 4, 2); p('#3a6ac8', 6, 19, 20, 3); p('#c82a2a', 6, 21, 20, 1); } },
];

/** Chapeaux en vente au vestiaire (PTC), en plus des 10 chapeaux secrets. */
export const SHOP_HATS: (HatDef & { price: number })[] = [
  { id: 'hat-toque', name: 'Toque de chef', rarity: 'Commun', price: 30, hint: '',
    draw: (c) => { const p = painter(c); p('#f4f4f0', 8, 14, 16, 7); p('#ffffff', 6, 4, 8, 10); p('#ffffff', 12, 2, 8, 10); p('#ffffff', 18, 4, 8, 10); p('#d8d8d0', 8, 18, 16, 1); } },
  { id: 'hat-sorcier', name: 'Chapeau de sorcier', rarity: 'Rare', price: 60, hint: '',
    draw: (c) => { const p = painter(c); p('#3a2a8a', 2, 19, 28, 3); for (let i = 0; i < 9; i++) p('#4a3aa8', 15 - i, 1 + i * 2, 2 + i * 2, 2); p('#ffd24a', 14, 9, 2, 2); p('#ffd24a', 18, 14, 1, 1); p('#ffd24a', 11, 15, 1, 1); p('#2a1a6a', 6, 17, 20, 2); } },
  { id: 'hat-viking', name: 'Casque viking', rarity: 'Rare', price: 70, hint: '',
    draw: (c) => { const p = painter(c); p('#8a8f98', 8, 9, 16, 12); p('#b0b6c0', 9, 8, 14, 3); p('#6a4a20', 7, 18, 18, 3); p('#f4ecd2', 3, 6, 4, 6); p('#f4ecd2', 1, 3, 3, 4); p('#f4ecd2', 25, 6, 4, 6); p('#f4ecd2', 28, 3, 3, 4); p('#5a5f68', 15, 9, 2, 10); } },
  { id: 'hat-aureole', name: 'Auréole', rarity: 'Épique', price: 110, hint: '',
    draw: (c) => { const p = painter(c); p('#ffe680', 6, 4, 20, 2); p('#ffe680', 4, 6, 3, 3); p('#ffe680', 25, 6, 3, 3); p('#ffe680', 6, 9, 20, 2); p('#fff8c8', 9, 5, 14, 1); } },
];

/** Accessoires (visage) : lunettes, moustache… Ils s'affichent de face et de profil. */
export const ACCESSORIES: (HatDef & { price: number })[] = [
  { id: 'acc-lunettes', name: 'Lunettes de soleil', rarity: 'Commun', price: 25, hint: '',
    draw: (c) => { const p = painter(c); p('#111', 6, 9, 9, 6); p('#111', 17, 9, 9, 6); p('#111', 14, 10, 4, 2); p('#4a6a9a', 7, 10, 3, 2); p('#4a6a9a', 18, 10, 3, 2); } },
  { id: 'acc-moustache', name: 'Moustache de gentleman', rarity: 'Commun', price: 20, hint: '',
    draw: (c) => { const p = painter(c); p('#3a2410', 9, 16, 14, 3); p('#3a2410', 6, 15, 4, 2); p('#3a2410', 22, 15, 4, 2); p('#3a2410', 5, 13, 2, 2); p('#3a2410', 25, 13, 2, 2); } },
  { id: 'acc-monocle', name: 'Monocle', rarity: 'Rare', price: 45, hint: '',
    draw: (c) => { const p = painter(c); p('#d9b25a', 17, 8, 8, 1); p('#d9b25a', 17, 15, 8, 1); p('#d9b25a', 16, 9, 1, 6); p('#d9b25a', 25, 9, 1, 6); p('#cfe8ff', 17, 9, 8, 6); p('#ffffff', 18, 10, 2, 2); p('#d9b25a', 25, 15, 1, 8); } },
  { id: 'acc-visiere', name: 'Visière cyber', rarity: 'Épique', price: 90, hint: '',
    draw: (c) => { const p = painter(c); p('#1a1a2a', 4, 9, 24, 6); p('#3ad8ff', 5, 10, 22, 4); p('#ff3fd2', 5, 12, 22, 1); p('#ffffff', 7, 10, 4, 1); } },
];

export const getHat = (id: string) => HATS.find((h) => h.id === id) ?? SHOP_HATS.find((h) => h.id === id);
export const getAccessory = (id: string) => ACCESSORIES.find((h) => h.id === id);

/** Canvas 32×24 d'un chapeau ou d'un accessoire. */
export function hatCanvas(id: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 24;
  (getHat(id) ?? getAccessory(id))?.draw(c.getContext('2d')!);
  return c;
}
