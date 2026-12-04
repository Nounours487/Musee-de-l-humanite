import * as THREE from 'three';

/** Vue isométrique : caméra orthographique, élévation 30°, azimut 45°. */
export const ISO_ELEVATION = Math.PI / 6;
export const SCREEN_RIGHT = new THREE.Vector3(1, 0, -1).normalize();
export const SCREEN_UP = new THREE.Vector3(-1, 0, -1).normalize();
/** Facteur pour compenser l'écrasement vertical des billboards verticaux. */
export const BILLBOARD_Y = 1 / Math.cos(ISO_ELEVATION);

/** Taille d'un « gros pixel » à l'écran (rendu basse résolution agrandi). */
const PIXEL = 2;

export class Engine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.OrthographicCamera;
  private viewW = 18.5;
  private viewH = 14.6;
  private target = new THREE.Vector3(0, 1.1, 0);

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene.background = new THREE.Color('#000000');
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    const d = 30;
    this.camera.position.set(
      this.target.x + d * Math.cos(ISO_ELEVATION) * Math.SQRT1_2,
      this.target.y + d * Math.sin(ISO_ELEVATION),
      this.target.z + d * Math.cos(ISO_ELEVATION) * Math.SQRT1_2,
    );
    this.camera.lookAt(this.target);
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  private readonly home = new THREE.Vector3(0, 1.1, 0);
  /** Cadrage de la caméra (cinématiques, arrivée en salle) : point visé et zoom. */
  setView(target: THREE.Vector3 | null, zoom = 1): void {
    const t = target ?? this.home;
    const off = this.camera.position.clone().sub(this.target);
    this.target.copy(t);
    this.camera.position.copy(t).add(off);
    this.camera.lookAt(this.target);
    this.camera.zoom = zoom;
    this.camera.updateProjectionMatrix();
  }

  /** Retourne l'image de 180° (salle à l'envers). */
  setFlipped(flipped: boolean): void {
    this.camera.up.set(0, flipped ? -1 : 1, 0);
    this.camera.lookAt(this.target);
  }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(Math.ceil(w / PIXEL), Math.ceil(h / PIXEL), false);
    this.renderer.domElement.style.width = `${w}px`;
    this.renderer.domElement.style.height = `${h}px`;
    const aspect = w / h;
    let vh = this.viewH;
    if (vh * aspect < this.viewW) vh = this.viewW / aspect;
    const vw = vh * aspect;
    this.camera.left = -vw / 2;
    this.camera.right = vw / 2;
    this.camera.top = vh / 2;
    this.camera.bottom = -vh / 2;
    this.camera.updateProjectionMatrix();
  }

  /** Coordonnées écran (px CSS) d'un point 3D. */
  toScreen(p: THREE.Vector3): { x: number; y: number } {
    const v = p.clone().project(this.camera);
    return { x: ((v.x + 1) / 2) * window.innerWidth, y: ((1 - v.y) / 2) * window.innerHeight };
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }
}

/** Convertit un vecteur écran (x droite, y haut) en direction monde sur le sol. */
export function screenToWorld(x: number, y: number): THREE.Vector3 {
  return SCREEN_RIGHT.clone().multiplyScalar(x).add(SCREEN_UP.clone().multiplyScalar(y));
}
