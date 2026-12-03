/** Modèle de données du musée. Les vraies réussites remplaceront les placeholders sans toucher au reste du code. */
export type Category =
  | 'Santé' | 'Espace' | 'Climat' | 'Numérique' | 'Énergie' | 'Transport' | 'Société' | 'Science';

export interface QuizQuestion {
  question: string;
  choices: string[];
  /** index de la bonne réponse dans `choices` */
  answer: number;
}

export interface Achievement {
  id: string;            // "a-001"
  title: string;         // titre affiché
  /** Mot (ou nom court) utilisé pour l'anagramme */
  shortName: string;
  year: number;          // 2006–2046
  category: Category;
  description: string;
  /** Chemin relatif à /public (ex : "assets/achievements/a-001.webp"). Absent = visuel placeholder généré. */
  image?: string;
  /** Question de quiz dédiée (sinon générée automatiquement) */
  quiz?: QuizQuestion;
}

/** Événement qui n'est jamais arrivé (mécanique « Intrus »). */
export interface FakeEvent {
  title: string;
  year: number;
  category: Category;
  description: string;
}

export interface RoomDef {
  index: number;          // 1..40
  block: number;          // 0..7
  roomInBlock: number;    // 0..4
  theme: string;
  achievementIds: [string, string, string, string, string];
  fakeEvent: FakeEvent;
  /** Mécanique « Collecte » : index (0..4) de la réussite qui cache la carte */
  cardExhibit: number;
}

export interface BossDef {
  id: string;
  name: string;
  subtitle: string;
  hp: number;
  speed: number;
  color: string;
  /** Sprite fourni plus tard (chemin relatif à /public). Absent = boss placeholder dessiné. */
  sprite?: string;
  patterns: BossPattern[];
  /** Temps (s) entre deux attaques */
  attackDelay: number;
  rewardPtc: number;
  unlockCosmetic?: string;
}

export type BossPattern = 'radial' | 'aimed' | 'spiral' | 'charge' | 'rain';
