/**
 * Skins : changent l'apparence de TOUT le personnage (corps, peau, vêtements), appliqués par-dessus la couleur du sweat.
 * Chaque skin est un filtre pixel appliqué à l'atlas du joueur (voir render/player.ts).
 */

export interface SkinDef {
  id: string;
  name: string;
  /** description courte affichée au vestiaire */
  desc: string;
  /** couleur d'aperçu (pastille) */
  swatch: string;
  /** opacité du personnage (fantôme) */
  opacity?: number;
}

export const SKINS: SkinDef[] = [
  { id: 'skin-normal', name: 'Visiteur', desc: 'L’apparence d’origine.', swatch: 'linear-gradient(135deg,#f0c8a0,#c8282a)' },
  { id: 'skin-retro', name: 'Rétro 8-bit', desc: '4 teintes vertes de console portable.', swatch: 'linear-gradient(135deg,#9bbc0f,#0f380f)' },
  { id: 'skin-zombie', name: 'Zombie', desc: 'Peau verdâtre, vêtements délavés.', swatch: 'linear-gradient(135deg,#8fbf6a,#4a5a3a)' },
  { id: 'skin-glace', name: 'Statue de glace', desc: 'Gelé de la tête aux pieds.', swatch: 'linear-gradient(135deg,#ffffff,#7ad7ff 60%,#2a6ac8)' },
  { id: 'skin-fantome', name: 'Fantôme', desc: 'Translucide et bleuté… Bouh !', swatch: 'linear-gradient(135deg,#e8f4ff,#9ab8e0)', opacity: 0.62 },
  { id: 'skin-ombre', name: 'Ombre', desc: 'Une silhouette noire au contour violet.', swatch: 'linear-gradient(135deg,#1a1024,#b45cff)' },
  { id: 'skin-robot', name: 'Robot métal', desc: 'Acier poli et reflets bleutés.', swatch: 'linear-gradient(135deg,#e6ecf2,#7a8aa0 50%,#3a4a60)' },
  { id: 'skin-neon', name: 'Néon', desc: 'Contours lumineux façon cyber 2046.', swatch: 'linear-gradient(135deg,#ff3fd2,#3ad8ff)' },
  { id: 'skin-dore', name: 'Statue dorée', desc: 'Le visiteur devient une œuvre d’art.', swatch: 'linear-gradient(135deg,#fff3b0,#e0b02a 50%,#7a5200)' },
];

export const getSkin = (id: string | undefined) => SKINS.find((s) => s.id === id);

const lum = (r: number, g: number, b: number) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function ramp(stops: [number, number, number][], t: number): [number, number, number] {
  t = Math.max(0, Math.min(1, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(t));
  const k = t - i;
  return [lerp(stops[i][0], stops[i + 1][0], k), lerp(stops[i][1], stops[i + 1][1], k), lerp(stops[i][2], stops[i + 1][2], k)];
}
const isSkinTone = (r: number, g: number, b: number) => r > 120 && r > g && g > b && r - b > 30 && r - b < 150 && g > 70;

/** Applique le filtre du skin sur le canvas (modifié sur place). */
export function applySkin(c: HTMLCanvasElement, id: string | undefined): HTMLCanvasElement {
  if (!id || id === 'skin-normal' || !getSkin(id)) return c;
  const ctx = c.getContext('2d')!;
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const W = c.width, H = c.height;
  const alphaAt = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : d[(y * W + x) * 4 + 3]);
  // bord = pixel opaque voisin d'un pixel transparent (2 px)
  const edge = (x: number, y: number) => {
    for (let k = 1; k <= 2; k++) if (!alphaAt(x - k, y) || !alphaAt(x + k, y) || !alphaAt(x, y - k) || !alphaAt(x, y + k)) return true;
    return false;
  };
  const needEdge = id === 'skin-ombre' || id === 'skin-neon';
  const src = needEdge ? new Uint8ClampedArray(d) : d;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (src[i + 3] === 0) continue;
    const r = src[i], g = src[i + 1], b = src[i + 2];
    const L = lum(r, g, b);
    let o: [number, number, number] = [r, g, b];
    switch (id) {
      case 'skin-retro': {
        const pal: [number, number, number][] = [[15, 56, 15], [48, 98, 48], [139, 172, 15], [155, 188, 15]];
        o = pal[Math.min(3, Math.floor(L * 4))];
        break;
      }
      case 'skin-zombie':
        if (isSkinTone(r, g, b)) o = [r * 0.45, g * 0.9 + 35, b * 0.45];
        else { const m = (r + g + b) / 3; o = [lerp(r, m, 0.6) * 0.75, lerp(g, m, 0.5) * 0.95 + 18, lerp(b, m, 0.6) * 0.7]; }
        break;
      case 'skin-glace': o = ramp([[20, 50, 110], [70, 150, 220], [170, 225, 255], [255, 255, 255]], L * 1.15); break;
      case 'skin-fantome': o = ramp([[60, 80, 140], [160, 190, 235], [240, 248, 255]], L * 1.2 + 0.1); break;
      case 'skin-ombre': o = edge(x, y) ? [180, 92, 255] : [18 + L * 30, 12 + L * 18, 30 + L * 40]; break;
      case 'skin-robot': {
        const q = Math.round(L * 5) / 5; // aplats métalliques
        o = ramp([[40, 50, 70], [110, 125, 150], [200, 210, 225], [250, 252, 255]], q * 1.1);
        break;
      }
      case 'skin-neon': {
        if (edge(x, y)) { const t = y / H; o = [lerp(255, 58, t), lerp(63, 216, t), lerp(210, 255, t)]; }
        else o = [12 + L * 40, 8 + L * 30, 30 + L * 60];
        break;
      }
      case 'skin-dore': o = ramp([[90, 55, 0], [190, 130, 20], [240, 195, 60], [255, 245, 180]], L * 1.2); break;
    }
    d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2];
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
