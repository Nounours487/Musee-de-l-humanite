/**
 * Clavier PC. On utilise `event.code` (position physique) : KeyW/KeyA/KeyS/KeyD
 * correspondent aux touches Z/Q/S/D d'un clavier AZERTY.
 */
export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();

  constructor() {
    window.addEventListener('keydown', (e) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
  }

  isDown(code: string): boolean {
    return this.down.has(code);
  }

  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  /** Vecteur de déplacement en espace écran (x vers la droite, y vers le haut). */
  move(withArrows: boolean): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.isDown('KeyW') || (withArrows && this.isDown('ArrowUp'))) y += 1;
    if (this.isDown('KeyS') || (withArrows && this.isDown('ArrowDown'))) y -= 1;
    if (this.isDown('KeyA') || (withArrows && this.isDown('ArrowLeft'))) x -= 1;
    if (this.isDown('KeyD') || (withArrows && this.isDown('ArrowRight'))) x += 1;
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }

  /** Direction de tir (flèches) en espace écran, ou null. */
  shoot(): { x: number; y: number } | null {
    if (this.isDown('ArrowUp')) return { x: 0, y: 1 };
    if (this.isDown('ArrowDown')) return { x: 0, y: -1 };
    if (this.isDown('ArrowLeft')) return { x: -1, y: 0 };
    if (this.isDown('ArrowRight')) return { x: 1, y: 0 };
    return null;
  }

  endFrame(): void {
    this.pressed.clear();
  }

  clear(): void {
    this.down.clear();
    this.pressed.clear();
  }
}
