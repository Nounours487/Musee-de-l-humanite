import { ACHIEVEMENTS, makeFakeEvent } from './achievements';
import { makeRng } from '../core/rng';
import { ROOMS_PER_BLOCK, TOTAL_ROOMS } from './progression';
import type { RoomDef } from './types';

/** Noms de salles placeholder (à remplacer librement). */
const THEMES = [
  "L'Aube connectée", 'Les Premiers Pas', 'Le Grand Partage', 'Les Laboratoires', 'Le Souffle Vert',
  'La Ruée vers le Ciel', 'Les Mains Habiles', "L'Ère des Réseaux", 'Les Énergies Libres', 'La Grande Bascule',
  'Les Villes Vivantes', 'Les Océans Retrouvés', 'Le Corps Réparé', 'Les Esprits Ouverts', 'Les Machines Douces',
  'La Mémoire Commune', 'Les Routes Silencieuses', 'Le Jardin du Monde', 'Les Étoiles Proches', 'Le Tournant',
  'Les Savoirs Libres', 'Les Matériaux Nouveaux', "L'Eau pour Tous", 'Les Ateliers du Futur', 'La Lumière Partagée',
  'Les Voyages Lents', 'Les Cités Flottantes', 'Le Génome Ami', "L'Atelier des Rêves", 'La Seconde Renaissance',
  'Les Archives du Ciel', 'Les Forêts Debout', 'La Médecine Joyeuse', "L'Orbite Habitée", 'Les Communs',
  "L'Âge de la Réparation", 'Les Ponts Humains', 'Les Horizons', "L'Avant-Dernière Salle", "Le Seuil de 2046",
];

function build(): RoomDef[] {
  const rooms: RoomDef[] = [];
  for (let i = 1; i <= TOTAL_ROOMS; i++) {
    const ach = ACHIEVEMENTS.slice((i - 1) * 5, i * 5);
    const titles = new Set(ACHIEVEMENTS.map((a) => a.title));
    rooms.push({
      index: i,
      block: Math.floor((i - 1) / ROOMS_PER_BLOCK),
      roomInBlock: (i - 1) % ROOMS_PER_BLOCK,
      theme: THEMES[i - 1] ?? `Salle ${i}`,
      achievementIds: ach.map((a) => a.id) as RoomDef['achievementIds'],
      fakeEvent: makeFakeEvent(i, titles),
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
