/**
 * Les 205 réussites (2006–2046), importées du PDF par tools/import_pdf.py → achievements.data.json.
 * Ordre : 5 réussites par année, la salle n correspond à l'année 2005 + n.
 */
import data from './achievements.data.json';
import type { Achievement, Category, FakeEvent } from './types';

export const CATEGORIES: Category[] = ['Santé', 'Espace', 'Climat', 'Numérique', 'Énergie', 'Transport', 'Société', 'Science'];

export const ACHIEVEMENTS: Achievement[] = (data as Array<Achievement & { image: string | null }>).map((a) => ({
  id: a.id, title: a.title, shortName: a.shortName, year: a.year, category: a.category,
  description: a.description, image: a.image ?? undefined,
}));

const BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

export function getAchievement(id: string): Achievement {
  const a = BY_ID.get(id);
  if (!a) throw new Error(`Réussite inconnue : ${id}`);
  return a;
}

export const achievementsOfYear = (year: number) => ACHIEVEMENTS.filter((a) => a.year === year);

/** Faux souvenirs de l'aile « Trouver l'erreur » (une par année, 2021–2025), plausibles mais jamais arrivés. */
const FAKES: Record<number, FakeEvent> = {
  2021: { year: 2021, category: 'Transport', title: "Premier vol commercial d'un avion supersonique silencieux en Europe", description: "Aucun avion supersonique commercial n'a volé en Europe en 2021 : le Concorde est à la retraite depuis 2003." },
  2022: { year: 2022, category: 'Société', title: 'La France remporte la Coupe du monde au Qatar', description: "Faux ! La France s'incline en finale face à l'Argentine, aux tirs au but, le 18 décembre 2022." },
  2023: { year: 2023, category: 'Espace', title: 'Première naissance à bord de la Station spatiale internationale', description: "Aucun enfant n'est jamais né dans l'espace." },
  2024: { year: 2024, category: 'Espace', title: 'La vie microbienne confirmée sur Mars', description: "Le rover Perseverance a trouvé des indices intrigants, mais aucune vie n'a été confirmée sur Mars." },
  2025: { year: 2025, category: 'Santé', title: 'Éradication officielle du paludisme dans le monde', description: 'Le paludisme recule, mais il tue encore plusieurs centaines de milliers de personnes par an.' },
};

/** Faux souvenir d'une année (générique hors de l'aile Intrus). */
export function fakeEventFor(year: number): FakeEvent {
  return FAKES[year] ?? { year, category: 'Science', title: 'Invention du téléporteur domestique', description: "Ce souvenir n'a jamais existé." };
}
