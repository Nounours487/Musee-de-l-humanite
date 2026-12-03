import type { BossDef } from './types';

/**
 * Les 4 gardiens (une seule phase chacun). PV et difficulté croissants : modifier hp / speed / attackDelay / patterns.
 * Sprites : public/assets/bosses/<sprite>_{repos,attaque1,attaque2,touche}.png (tools/build_sprites.py).
 */
export const BOSSES: BossDef[] = [
  {
    id: 'boss-1', name: 'Edward Snowden', subtitle: 'Gardien de la salle 10 · 2015', sprite: 'snowden', facing: 'right', arena: 'surveillance',
    lore: "Le lanceur d'alerte a tout vu passer par ses serveurs. Pour lui, vos souvenirs sont des données comme les autres… et il compte bien les chiffrer à jamais.",
    hp: 60, speed: 1.5, color: '#3dff9a', patterns: ['aimed', 'radial'], attackDelay: 1.7, rewardPtc: 40, unlockCosmetic: 'hoodie-violet',
  },
  {
    id: 'boss-2', name: 'Donald Trump', subtitle: 'Gardien de la salle 20 · 2025', sprite: 'trump', facing: 'left', arena: 'estrade',
    lore: "Sur son estrade dorée, sous les flashs des médias, il n'a qu'une idée : réécrire l'Histoire à sa façon. Vos souvenirs ? « Fake news ! »",
    hp: 90, speed: 1.8, color: '#ffc23a', patterns: ['aimed', 'rain', 'charge'], attackDelay: 1.45, rewardPtc: 50, unlockCosmetic: 'hoodie-noir',
  },
  {
    id: 'boss-3', name: 'Le Hacker', subtitle: 'Gardien de la salle 30 · 2035', sprite: 'hacker', facing: 'right', arena: 'cyber',
    lore: "Un hacker d'Anonymous tente de détourner l'IA mondiale pour prendre le contrôle d'Internet. S'il gagne, l'avenir sera réécrit ligne de code par ligne de code.",
    hp: 120, speed: 2.1, color: '#5aff3a', patterns: ['spiral', 'aimed', 'rain', 'radial'], attackDelay: 1.25, rewardPtc: 60, unlockCosmetic: 'aura-numerique',
  },
  {
    id: 'boss-4', name: 'Le Robot Chevalier', subtitle: 'Gardien final · 2046', sprite: 'robot', facing: 'right', arena: 'armurerie',
    lore: "Une IA a pris le contrôle des robots. Son champion, un chevalier d'acier en armure futuriste, garde la dernière porte du musée. Derrière lui : l'avenir de l'Humanité.",
    hp: 160, speed: 2.2, color: '#b45cff', patterns: ['charge', 'radial', 'aimed', 'spiral', 'rain'], attackDelay: 1.45, rewardPtc: 80, unlockCosmetic: 'hoodie-arcenciel',
    // Bouclier d'énergie frontal : se lève au début puis à 70 % et 35 % des PV. Contournez-le ou brisez-le.
    shield: { hp: 14, thresholds: [1, 0.7, 0.35], turnSpeed: 1.1, color: '#3ad2ff' },
  },
];
