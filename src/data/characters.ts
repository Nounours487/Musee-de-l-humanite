/**
 * Personnages jouables (onglet « Personnages » du vestiaire).
 *  - kind 'atlas'  : variantes du visiteur (cheveux, peau, barbe, coiffure, pantalon, proportions)
 *  - kind 'sprite' : silhouettes entièrement différentes (pingouin, Hacker, Robot), poses dédiées
 * Chaque personnage a un petit bonus qui lui donne une identité de jeu.
 */

export type Perk =
  | { type: 'none' }
  | { type: 'heart'; value: number } // cœurs en plus pendant les combats
  | { type: 'speed'; value: number } // multiplicateur de vitesse de marche
  | { type: 'fire'; value: number } // multiplicateur du délai entre deux tirs (< 1 = plus rapide)
  | { type: 'guard'; value: number }; // multiplicateur de durée du bouclier (Espace)

export type CharUnlock = { type: 'free' } | { type: 'ptc'; price: number } | { type: 'boss'; boss: number } | { type: 'penguin' };

export interface AtlasLook {
  hair: string;
  skin: string;
  pants: string;
  beard: boolean;
  /** couleur des verres de lunettes */
  lens?: string;
  hairStyle?: 'spiky' | 'afro' | 'bun' | 'long';
}

export interface SpriteLook {
  /** image par pose : repos (marche/idle), attaque1, attaque2, touche */
  poses: { repos: string; attaque1?: string; attaque2?: string; touche?: string };
  /** hauteur en pixels "atlas" (le visiteur mesure 156) */
  height: number;
  /** sens du regard du sprite source */
  facing: 'left' | 'right' | 'front';
  /** dandinement à la marche (pingouin) */
  waddle?: boolean;
  /** les accessoires de visage ne s'affichent pas sur ce personnage */
  noFace?: boolean;
}

export interface CharacterDef {
  id: string;
  name: string;
  bio: string;
  kind: 'atlas' | 'sprite';
  look?: AtlasLook;
  sprite?: SpriteLook;
  /** proportions (largeur, hauteur) */
  scale?: [number, number];
  perk: Perk;
  unlock: CharUnlock;
}

export const CHARACTERS: CharacterDef[] = [
  { id: 'char-max', name: 'Max', bio: 'Le visiteur curieux, lunettes sur le nez. Polyvalent.', kind: 'atlas',
    look: { hair: 'base', skin: 'base', pants: 'base', beard: true }, perk: { type: 'none' }, unlock: { type: 'free' } },
  { id: 'char-ines', name: 'Inès', bio: 'Étudiante en histoire des sciences. Coupe afro, nerfs d’acier.', kind: 'atlas',
    look: { hair: '#1c1310', skin: '#8a5636', pants: '#d6c4a0', beard: false, hairStyle: 'afro', lens: '#e0b4ff' },
    perk: { type: 'heart', value: 1 }, unlock: { type: 'free' } },
  { id: 'char-leo', name: 'Léo', bio: 'Petit, rapide et roux comme un renard.', kind: 'atlas', scale: [0.96, 0.86],
    look: { hair: '#d0561c', skin: '#f8cfb0', pants: '#3e6a2c', beard: false, hairStyle: 'spiky' },
    perk: { type: 'speed', value: 1.12 }, unlock: { type: 'free' } },
  { id: 'char-lea', name: 'Léa', bio: 'Archiviste du musée, cheveux longs et patience infinie.', kind: 'atlas',
    look: { hair: '#6a3418', skin: '#f2c4a0', pants: '#4a3a72', beard: false, hairStyle: 'long', lens: '#ffd0e0' },
    perk: { type: 'guard', value: 1.35 }, unlock: { type: 'ptc', price: 40 } },
  { id: 'char-hugo', name: 'Hugo', bio: 'Grand gaillard à lunettes noires, tir rapide.', kind: 'atlas', scale: [1.05, 1.1],
    look: { hair: '#24242c', skin: '#c68e64', pants: '#1c1c22', beard: true, lens: '#1a1a24', hairStyle: 'bun' },
    perk: { type: 'fire', value: 0.85 }, unlock: { type: 'ptc', price: 60 } },
  { id: 'char-kernel', name: 'Kernel', bio: 'La mascotte en personne ! Dandine vite entre les projectiles.', kind: 'sprite',
    sprite: { poses: { repos: 'assets/pingouin.png' }, height: 118, facing: 'front', waddle: true, noFace: true },
    perk: { type: 'speed', value: 1.08 }, unlock: { type: 'penguin' } },
  { id: 'char-hacker', name: 'Le Hacker', bio: 'Repenti après sa défaite… mais toujours rapide sur la gâchette.', kind: 'sprite',
    sprite: { poses: { repos: 'assets/bosses/hacker_repos.png', attaque1: 'assets/bosses/hacker_attaque1.png', attaque2: 'assets/bosses/hacker_attaque2.png', touche: 'assets/bosses/hacker_touche.png' }, height: 148, facing: 'right', noFace: true },
    perk: { type: 'fire', value: 0.85 }, unlock: { type: 'boss', boss: 2 } },
  { id: 'char-robot', name: 'Robot Chevalier', bio: 'Le gardien final, reprogrammé pour vous servir. Blindé.', kind: 'sprite',
    sprite: { poses: { repos: 'assets/bosses/robot_repos.png', attaque1: 'assets/bosses/robot_attaque1.png', attaque2: 'assets/bosses/robot_attaque2.png', touche: 'assets/bosses/robot_touche.png' }, height: 150, facing: 'right', noFace: true },
    perk: { type: 'heart', value: 1 }, unlock: { type: 'boss', boss: 3 } },
];

export const getCharacter = (id: string | undefined) => CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];

export function perkLabel(p: Perk): string {
  switch (p.type) {
    case 'heart': return `+${p.value} cœur en combat`;
    case 'speed': return `Vitesse +${Math.round((p.value - 1) * 100)} %`;
    case 'fire': return `Cadence de tir +${Math.round((1 / p.value - 1) * 100)} %`;
    case 'guard': return `Bouclier +${Math.round((p.value - 1) * 100)} %`;
    default: return 'Polyvalent (aucun bonus)';
  }
}

export const perkValue = (id: string | undefined, type: Perk['type'], fallback: number) => {
  const p = getCharacter(id).perk;
  return p.type === type ? (p as { value: number }).value : fallback;
};
