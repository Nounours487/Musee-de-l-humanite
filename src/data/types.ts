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
  index: number;          // 1..41
  year: number;           // 2006..2046
  block: number;          // 0..7
  roomInBlock: number;    // 0..5
  theme: string;
  achievementIds: [string, string, string, string, string];
  fakeEvent: FakeEvent;
  /** Mécanique « Collecte » : index (0..4) de la réussite qui cache la carte */
  cardExhibit: number;
}

export type BossPose = 'repos' | 'attaque1' | 'attaque2' | 'touche';
export type ArenaTheme = 'surveillance' | 'estrade' | 'cyber' | 'armurerie';

export interface BossDef {
  id: string;
  name: string;
  subtitle: string;
  /** Texte d'introduction (lore) */
  lore: string;
  hp: number;
  speed: number;
  /** Couleur des projectiles / lumière */
  color: string;
  /** Préfixe des sprites : assets/bosses/<sprite>_<pose>.png. Absent = boss placeholder dessiné. */
  sprite?: string;
  /** Sens dans lequel regarde le personnage sur les images d'origine */
  facing: 'left' | 'right';
  arena: ArenaTheme;
  patterns: BossPattern[];
  /** Temps (s) entre deux attaques */
  attackDelay: number;
  rewardPtc: number;
  unlockCosmetic?: string;
  /** Bouclier directionnel (boss final) : se lève aux seuils de PV (fractions), à briser ou à contourner. */
  shield?: { hp: number; thresholds: number[]; turnSpeed: number; color: string };
}

/**
 * Attaques des boss. Les attaques "télégraphiées" affichent un avertissement avant de frapper :
 * laser (ligne rouge → rayon), zone (cercle qui se remplit → éclair), drop (ombre → objet qui tombe),
 * shockwave (onde au sol avec trous), wall (pare-feu avec un trou signalé en vert), charge (flèche au sol → ruée).
 */
export type BossPattern = 'radial' | 'aimed' | 'spiral' | 'charge' | 'rain' | 'laser' | 'zone' | 'drop' | 'shockwave' | 'wall';
