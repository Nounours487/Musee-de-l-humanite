import { makeRng, pick } from '../core/rng';
import type { Achievement, Category, FakeEvent } from './types';

/**
 * ⚠️ DONNÉES PLACEHOLDER.
 * Pour intégrer les vraies réussites : remplacer `ACHIEVEMENTS` par la liste réelle
 * (200 entrées, 5 par salle, dans l'ordre des salles) — voir docs/INTEGRATION.md.
 * Les images se déposent dans public/assets/achievements/ et se référencent via `image`.
 */
export const CATEGORIES: Category[] = [
  'Santé', 'Espace', 'Climat', 'Numérique', 'Énergie', 'Transport', 'Société', 'Science',
];

const NOUNS: Record<Category, string[]> = {
  'Santé': ['Vaccin', 'Prothèse', 'Greffon', 'Scanner', 'Thérapie', 'Implant', 'Bandage', 'Sérum'],
  'Espace': ['Fusée', 'Satellite', 'Télescope', 'Sonde', 'Station', 'Rover', 'Voile', 'Ascenseur'],
  'Climat': ['Forêt', 'Récif', 'Glacier', 'Barrage', 'Capteur', 'Jardin', 'Filtre', 'Nuage'],
  'Numérique': ['Réseau', 'Puce', 'Robot', 'Logiciel', 'Écran', 'Serveur', 'Casque', 'Codex'],
  'Énergie': ['Batterie', 'Éolienne', 'Panneau', 'Réacteur', 'Turbine', 'Pile', 'Dynamo', 'Fusion'],
  'Transport': ['Train', 'Navire', 'Drone', 'Vélo', 'Dirigeable', 'Tunnel', 'Navette', 'Planeur'],
  'Société': ['Forum', 'Monnaie', 'École', 'Musée', 'Charte', 'Atelier', 'Bibliothèque', 'Festival'],
  'Science': ['Molécule', 'Cristal', 'Atome', 'Laser', 'Génome', 'Aimant', 'Matériau', 'Neurone'],
};

/** Adjectifs [masculin, féminin] */
const ADJS: [string, string][] = [
  ['solaire', 'solaire'], ['quantique', 'quantique'], ['recyclable', 'recyclable'], ['autonome', 'autonome'],
  ['citoyen', 'citoyenne'], ['biosourcé', 'biosourcée'], ['universel', 'universelle'], ['flottant', 'flottante'],
  ['modulaire', 'modulaire'], ['ouvert', 'ouverte'], ['invisible', 'invisible'], ['collectif', 'collective'],
  ['souple', 'souple'], ['lumineux', 'lumineuse'], ['silencieux', 'silencieuse'], ['régénérant', 'régénérante'],
  ['portable', 'portable'], ['partagé', 'partagée'], ['frugal', 'frugale'], ['symbiotique', 'symbiotique'],
];

const FEMININE = new Set([
  'Prothèse', 'Thérapie', 'Fusée', 'Sonde', 'Station', 'Voile', 'Forêt', 'Puce', 'Batterie', 'Éolienne', 'Pile',
  'Dynamo', 'Fusion', 'Navette', 'Monnaie', 'École', 'Charte', 'Bibliothèque', 'Molécule',
]);
const agree = (noun: string, adj: [string, string]) => `${noun} ${FEMININE.has(noun) ? adj[1] : adj[0]}`;

const WHO = [
  'un collectif de lycéens', 'une équipe internationale', 'une inventrice du concours Lépine',
  'un savant un peu fou', 'une coopérative de quartier', 'un hasard heureux en laboratoire',
  'des chercheuses bénévoles', 'un club de makers', 'une start-up associative', 'des étudiants passionnés',
];

function makeAchievement(i: number, rnd: () => number): Achievement {
  const room = Math.floor(i / 5); // 0..39
  const category = CATEGORIES[(i * 3 + room) % CATEGORIES.length];
  const noun = NOUNS[category][(i + room * 2) % 8];
  const adj = ADJS[(i * 7 + room) % ADJS.length];
  const title = agree(noun, adj);
  const year = Math.min(2046, 2006 + room + Math.floor(rnd() * 2));
  const who = pick(WHO, rnd);
  const id = `a-${String(i + 1).padStart(3, '0')}`;
  return {
    id,
    title,
    shortName: noun,
    year,
    category,
    description: `Réussite placeholder n°${i + 1} (${category}). Imaginée par ${who}, cette innovation a marqué l'année ${year}. Le vrai contenu sera intégré plus tard.`,
  };
}

function build(): Achievement[] {
  const rnd = makeRng(2026);
  return Array.from({ length: 200 }, (_, i) => makeAchievement(i, rnd));
}

export const ACHIEVEMENTS: Achievement[] = build();

const BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

export function getAchievement(id: string): Achievement {
  const a = BY_ID.get(id);
  if (!a) throw new Error(`Réussite inconnue : ${id}`);
  return a;
}

/** Génère un événement fictif plausible pour la mécanique Intrus (placeholder). */
export function makeFakeEvent(roomIndex: number, existingTitles: Set<string>): FakeEvent {
  const rnd = makeRng(9000 + roomIndex);
  for (let tries = 0; tries < 50; tries++) {
    const category = pick(CATEGORIES, rnd);
    const title = agree(pick(NOUNS[category], rnd), pick(ADJS, rnd));
    if (existingTitles.has(title)) continue;
    const year = 2006 + roomIndex - 1 + Math.floor(rnd() * 2);
    return {
      title,
      year,
      category,
      description: `Un souvenir trompeur… Cet événement (${category}, ${year}) n'a jamais eu lieu.`,
    };
  }
  return { title: 'Téléporteur domestique', year: 2030, category: 'Science', description: "N'a jamais existé." };
}
