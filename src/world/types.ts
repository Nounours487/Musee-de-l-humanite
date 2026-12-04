import type * as THREE from 'three';
import type { Input } from '../core/input';
import type { Store } from '../core/state';
import type { Location } from '../data/progression';
import type { Engine } from '../render/engine';
import type { PlayerSprite } from '../render/player';
import type { Box2 } from '../render/roomBuilder';
import type { UI } from '../ui/ui';

export interface Interactable {
  pos: THREE.Vector3;
  radius: number;
  label: string | (() => string);
  action: () => void | Promise<void>;
}

export interface SceneHandle {
  group: THREE.Group;
  colliders: Box2[];
  interactables: Interactable[];
  spawn: THREE.Vector3;
  spawnFacing: { x: number; y: number };
  /** Combat : les flèches servent à tirer, pas à se déplacer */
  combat?: boolean;
  /** Bornes de déplacement (par défaut la salle entière) */
  bounds?: Box2;
  /** Salle à l'envers : caméra retournée, commandes corrigées pour rester jouable */
  flipped?: boolean;
  update?(dt: number, t: number): void;
  onKey?(code: string): void;
  hud(): string;
  onEnter?(): void | Promise<void>;
  dispose?(): void;
  /** Cinématique d'arrivée : porte à ouvrir (0..1), point de départ derrière la porte, chemin à suivre */
  entrance?: { setOpen: (k: number) => void; from: THREE.Vector3; path: THREE.Vector3[]; focus: THREE.Vector3 };
}

/** API exposée aux scènes. */
export interface GameApi {
  engine: Engine;
  input: Input;
  store: Store;
  ui: UI;
  player: PlayerSprite;
  playerPos: THREE.Vector3;
  goTo(loc: Location, from?: 'front' | 'back'): Promise<void>;
  failToCheckpoint(reason: string): Promise<void>;
  applyCosmetics(): void;
}
