import type { BossDef } from './types';

/**
 * Boss PLACEHOLDER (une seule phase chacun). Les vrais boss seront fournis plus tard :
 * il suffit de modifier ces entrées (nom, PV, patterns, sprite).
 */
export const BOSSES: BossDef[] = [
  { id: 'boss-1', name: "L'Oubli", subtitle: 'Gardien de la salle 10', hp: 60, speed: 1.6, color: '#8a7bd8',
    patterns: ['radial', 'aimed'], attackDelay: 1.6, rewardPtc: 40, unlockCosmetic: 'hoodie-violet' },
  { id: 'boss-2', name: 'La Désinformation', subtitle: 'Gardienne de la salle 20', hp: 85, speed: 1.9, color: '#d86b3a',
    patterns: ['aimed', 'spiral', 'charge'], attackDelay: 1.4, rewardPtc: 50, unlockCosmetic: 'hoodie-noir' },
  { id: 'boss-3', name: "L'Indifférence", subtitle: 'Gardienne de la salle 30', hp: 110, speed: 2.1, color: '#4aa3a0',
    patterns: ['spiral', 'rain', 'radial'], attackDelay: 1.25, rewardPtc: 60, unlockCosmetic: 'aura-numerique' },
  { id: 'boss-4', name: 'Le Grand Effacement', subtitle: 'Gardien de 2046', hp: 140, speed: 2.4, color: '#c23a5a',
    patterns: ['radial', 'aimed', 'spiral', 'charge', 'rain'], attackDelay: 1.1, rewardPtc: 80, unlockCosmetic: 'hoodie-arcenciel' },
];
