import { COSMETICS } from '../data/cosmetics';
import { blockOf, checkpointOf, type Location } from '../data/progression';

const KEY = 'musee-humanite-save-v1';

export interface SaveData {
  version: 1;
  /** Lieu à reprendre depuis le Hub */
  resume: Location;
  checkpointRoom: number;
  clearedRooms: number[];
  /** Réussites inspectées (ids) */
  inspected: string[];
  /** Salles dont la carte « Collecte » a été trouvée */
  cards: number[];
  ptc: number;
  inventory: Record<string, number>;
  owned: string[];
  equipped: { hoodie: string; aura: string; hat?: string; skin?: string; accessory?: string; character?: string };
  bossesDefeated: number[];
  /** Effet « Double PTC » : salle jusqu'à laquelle il est actif */
  doublePtcUntilRoom: number;
  bonusHearts: number;
  completed: boolean;
  /** Salles où la Boussole a révélé la carte */
  revealed: number[];
  /** Blocs dont les règles ont été présentées */
  introsSeen: number[];
  /** Mode libre : à chaque porte, choisir entre relever le défi ou passer à la salle suivante */
  freeMode: boolean;
  /** Armes et armures possédées / équipées */
  weapons: string[];
  weapon: string;
  armors: string[];
  armor: string;
  /** Succès débloqués (ids, voir data/successes.ts) */
  successes: string[];
  /** Suivi de la partie en cours, pour les succès « sans shop » / « sans casino » */
  run: { shop: boolean; casino: boolean };
}

function fresh(): SaveData {
  return {
    version: 1,
    resume: { kind: 'room', index: 1 },
    checkpointRoom: 1,
    clearedRooms: [],
    inspected: [],
    cards: [],
    ptc: 0,
    inventory: {},
    owned: COSMETICS.filter((c) => c.unlock.type === 'free').map((c) => c.id),
    equipped: { hoodie: 'hoodie-rouge', aura: 'aura-aucune', hat: 'hat-aucun', skin: 'skin-normal', accessory: 'acc-aucun', character: 'char-max' },
    bossesDefeated: [],
    doublePtcUntilRoom: 0,
    bonusHearts: 0,
    completed: false,
    revealed: [],
    introsSeen: [],
    freeMode: false,
    weapons: ['pistolet'],
    weapon: 'pistolet',
    armors: ['aucune'],
    armor: 'aucune',
    successes: [],
    run: { shop: false, casino: false },
  };
}

type Listener = () => void;

export class Store {
  data: SaveData;
  private listeners: Listener[] = [];
  /** Salle courante (pour l'effet Double PTC) */
  currentRoom = 0;

  constructor() {
    this.data = fresh();
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SaveData;
        if (parsed.version === 1) {
          this.data = { ...fresh(), ...parsed };
          // ancienne sauvegarde en cours de partie : on ne sait pas si le shop / casino ont servi → prudence
          if (!parsed.run) this.data.run = { shop: this.hasProgress(), casino: this.hasProgress() };
        }
      }
    } catch {
      /* sauvegarde corrompue : on repart de zéro */
    }
  }

  onChange(l: Listener): void {
    this.listeners.push(l);
  }

  save(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* stockage indisponible */
    }
    this.listeners.forEach((l) => l());
  }

  reset(): void {
    this.data = fresh();
    this.save();
  }

  hasProgress(): boolean {
    return this.data.clearedRooms.length > 0 || this.data.inspected.length > 0;
  }

  /** Ajoute des PTC (doublés si le bonus est actif). Renvoie le montant réellement ajouté. */
  addPtc(amount: number): number {
    const doubled = this.currentRoom > 0 && this.currentRoom <= this.data.doublePtcUntilRoom;
    const real = doubled ? amount * 2 : amount;
    this.data.ptc += real;
    this.save();
    return real;
  }

  /** Achat chez Marcel (shop) : compte pour le succès « sans shop ». */
  shopBuy(amount: number): boolean {
    if (!this.spendPtc(amount)) return false;
    this.data.run.shop = true;
    this.save();
    return true;
  }

  /** Mise au casino : compte pour le succès « sans casino ». */
  bet(amount: number): boolean {
    if (!this.spendPtc(amount)) return false;
    this.data.run.casino = true;
    this.save();
    return true;
  }

  spendPtc(amount: number): boolean {
    if (this.data.ptc < amount) return false;
    this.data.ptc -= amount;
    this.save();
    return true;
  }

  itemCount(id: string): number {
    return this.data.inventory[id] ?? 0;
  }

  addItem(id: string, n = 1): void {
    this.data.inventory[id] = this.itemCount(id) + n;
    this.save();
  }

  useItem(id: string): boolean {
    if (this.itemCount(id) <= 0) return false;
    this.data.inventory[id] -= 1;
    this.save();
    return true;
  }

  isCleared(room: number): boolean {
    return this.data.clearedRooms.includes(room);
  }

  markCleared(room: number): void {
    if (!this.isCleared(room)) this.data.clearedRooms.push(room);
    this.save();
  }

  isInspected(id: string): boolean {
    return this.data.inspected.includes(id);
  }

  /** Renvoie true si c'est la première inspection. */
  markInspected(id: string): boolean {
    if (this.isInspected(id)) return false;
    this.data.inspected.push(id);
    this.save();
    return true;
  }

  /** Retour au dernier checkpoint : la progression du bloc courant est remise à zéro. */
  resetToCheckpoint(): number {
    const cp = this.data.checkpointRoom;
    const block = blockOf(cp);
    this.data.clearedRooms = this.data.clearedRooms.filter((r) => r < cp);
    this.data.cards = this.data.cards.filter((r) => blockOf(r) !== block);
    this.data.resume = { kind: 'room', index: cp };
    this.save();
    return cp;
  }

  setCheckpoint(room: number): void {
    this.data.checkpointRoom = checkpointOf(room);
    this.save();
  }
}
