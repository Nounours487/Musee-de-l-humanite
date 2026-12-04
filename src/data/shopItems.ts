/** Catalogue du shop (extensible : ajouter une entrée + gérer son effet là où il s'applique). */
export interface ShopItem {
  id: string;
  name: string;
  description: string;
  price: number;
  icon: string;
}

export const SHOP_ITEMS: ShopItem[] = [
  { id: 'skip', name: 'Passe-Épreuve', description: "Franchit une porte sans faire l'épreuve.", price: 60, icon: '🎟️' },
  { id: 'hint', name: 'Indice', description: 'Aide pendant une épreuve (retire des choix, révèle des lettres…).', price: 20, icon: '💡' },
  { id: 'heart', name: 'Cœur bonus', description: 'Un cœur de plus pour le prochain boss.', price: 30, icon: '❤️' },
  { id: 'double', name: 'Double PTC', description: 'Les PTC gagnés sont doublés jusqu’à la fin de la prochaine salle.', price: 25, icon: '✨' },
  { id: 'bandage', name: 'Bandage', description: 'Combat de boss : touche B pour récupérer 1 cœur.', price: 15, icon: '🩹' },
  { id: 'trousse', name: 'Trousse de réanimation', description: 'Combat de boss : vous relève automatiquement avec 2 cœurs si vous tombez.', price: 45, icon: '🧰' },
  { id: 'reveal', name: 'Boussole à cartes', description: 'Collecte : révèle quelle réussite cache la carte de la salle.', price: 15, icon: '🧭' },
];
