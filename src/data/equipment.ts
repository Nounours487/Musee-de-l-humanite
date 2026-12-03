/** Armes et armures (achetées une fois au shop, équipées dans l'inventaire — touche I). */
export interface Weapon {
  id: string;
  name: string;
  icon: string;
  description: string;
  price: number;
  /** dégâts par projectile */
  damage: number;
  /** délai entre deux tirs (s) */
  cooldown: number;
  /** vitesse des projectiles */
  speed: number;
  /** durée de vie des projectiles (s) : portée = speed × life */
  life: number;
  /** nombre de projectiles par tir et écart angulaire */
  pellets: number;
  spread: number;
  /** taille et couleur des projectiles */
  size: number;
  color: string;
}

export const WEAPONS: Weapon[] = [
  { id: 'pistolet', name: 'Pistolet à souvenirs', icon: '🔫', price: 0, description: 'Arme de base : polyvalente.',
    damage: 1, cooldown: 0.26, speed: 10, life: 0.9, pellets: 1, spread: 0, size: 0.18, color: '#3dff8a' },
  { id: 'mitraillette', name: 'Mitraillette à idées', icon: '💨', price: 50, description: 'Cadence très rapide, légère dispersion.',
    damage: 1, cooldown: 0.11, speed: 11, life: 0.75, pellets: 1, spread: 0.12, size: 0.14, color: '#7ad7ff' },
  { id: 'fusil', name: 'Fusil à pompe historique', icon: '💥', price: 60, description: '5 plombs en éventail, courte portée.',
    damage: 1, cooldown: 0.6, speed: 9, life: 0.42, pellets: 5, spread: 0.55, size: 0.15, color: '#ffd23a' },
  { id: 'laser', name: 'Laser quantique', icon: '⚡', price: 75, description: 'Tirs perçants très rapides et longue portée.',
    damage: 2, cooldown: 0.38, speed: 18, life: 0.7, pellets: 1, spread: 0, size: 0.13, color: '#ff4bd8' },
  { id: 'canon', name: 'Canon à encyclopédies', icon: '📚', price: 90, description: 'Lent mais dévastateur : 5 dégâts par boulet.',
    damage: 5, cooldown: 1.0, speed: 7, life: 1.2, pellets: 1, spread: 0, size: 0.34, color: '#ff8a3a' },
];

export interface Armor {
  id: string;
  name: string;
  icon: string;
  description: string;
  price: number;
  /** points de bouclier au début de chaque combat (absorbent un coup chacun) */
  shields: number;
  /** probabilité d'esquiver complètement un coup */
  dodge: number;
}

export const ARMORS: Armor[] = [
  { id: 'aucune', name: 'Aucune armure', icon: '👕', price: 0, description: 'Juste votre sweat.', shields: 0, dodge: 0 },
  { id: 'carton', name: 'Gilet en carton recyclé', icon: '📦', price: 35, description: '+1 point de bouclier par combat.', shields: 1, dodge: 0 },
  { id: 'kevlar', name: 'Gilet en kevlar', icon: '🦺', price: 70, description: '+2 points de bouclier, 10 % d’esquive.', shields: 2, dodge: 0.1 },
  { id: 'exo', name: 'Exosquelette 2039', icon: '🤖', price: 120, description: '+4 points de bouclier, 15 % d’esquive.', shields: 4, dodge: 0.15 },
];

export const getWeapon = (id: string) => WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];
export const getArmor = (id: string) => ARMORS.find((a) => a.id === id) ?? ARMORS[0];
