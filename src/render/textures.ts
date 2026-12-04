import * as THREE from 'three';
import { makeRng } from '../core/rng';
import type { Achievement, Category } from '../data/types';

/** Textures procédurales en canvas, filtrage « pixel art ». */
function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

export function toTexture(c: HTMLCanvasElement | HTMLImageElement, repeat?: [number, number]): THREE.Texture {
  const t = new THREE.Texture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  t.needsUpdate = true;
  return t;
}

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * f)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * f)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

const cache = new Map<string, THREE.Texture>();
function cached(key: string, make: () => THREE.Texture): THREE.Texture {
  let t = cache.get(key);
  if (!t) {
    t = make();
    cache.set(key, t);
  }
  return t;
}

export function floorTexture(): THREE.Texture {
  return cached('floor', () => {
    const [c, ctx] = canvas(128, 128);
    const rnd = makeRng(7);
    const ph = 8;
    for (let y = 0; y < 128; y += ph) {
      let x = -Math.floor(rnd() * 40);
      while (x < 128) {
        const len = 28 + Math.floor(rnd() * 36);
        const f = 0.85 + rnd() * 0.25;
        ctx.fillStyle = shade('#b8763e', f);
        ctx.fillRect(x, y, len, ph);
        ctx.fillStyle = shade('#b8763e', f * 1.08);
        ctx.fillRect(x, y, len, 1);
        for (let k = 0; k < 3; k++) {
          ctx.fillStyle = shade('#b8763e', f * 0.9);
          ctx.fillRect(x + Math.floor(rnd() * len), y + 2 + Math.floor(rnd() * 4), 4 + Math.floor(rnd() * 6), 1);
        }
        ctx.fillStyle = '#6e4122';
        ctx.fillRect(x + len - 1, y, 1, ph);
        x += len;
      }
      ctx.fillStyle = '#7a4826';
      ctx.fillRect(0, y + ph - 1, 128, 1);
    }
    return toTexture(c, [3, 3]);
  });
}

export function wallTexture(base: string): THREE.Texture {
  return cached('wall' + base, () => {
    const [c, ctx] = canvas(128, 64);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 128, 64);
    const rnd = makeRng(base.length * 31);
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = shade(base, 1.08 + rnd() * 0.12);
      ctx.globalAlpha = 0.35;
      const x = rnd() * 128;
      const w = 10 + rnd() * 30;
      ctx.fillRect(x, 0, w, 64);
    }
    ctx.globalAlpha = 1;
    return toTexture(c, [2, 1]);
  });
}

export function wainscotTexture(): THREE.Texture {
  return cached('wainscot', () => {
    const [c, ctx] = canvas(32, 32);
    ctx.fillStyle = '#7a4524';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#8f5530';
    ctx.fillRect(4, 5, 24, 22);
    ctx.fillStyle = '#5a311a';
    ctx.fillRect(4, 26, 24, 1);
    ctx.fillRect(27, 5, 1, 22);
    ctx.fillStyle = '#a5643a';
    ctx.fillRect(4, 5, 24, 1);
    ctx.fillRect(4, 5, 1, 22);
    return toTexture(c, [12, 1]);
  });
}

export function doorTexture(): THREE.Texture {
  return cached('door', () => {
    const [c, ctx] = canvas(32, 64);
    ctx.fillStyle = '#6b3b1f';
    ctx.fillRect(0, 0, 32, 64);
    const panel = (x: number, y: number, w: number, h: number) => {
      ctx.fillStyle = '#7f4a28';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#4c2914';
      ctx.fillRect(x, y + h - 1, w, 1);
      ctx.fillRect(x + w - 1, y, 1, h);
      ctx.fillStyle = '#9a5c34';
      ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
      ctx.fillStyle = '#5a3119';
      for (let i = 0; i < 4; i++) ctx.fillRect(x + 5 + i * 2, y + 5 + ((i * 3) % (h - 10)), 2, 2);
    };
    panel(4, 4, 24, 26);
    panel(4, 34, 24, 26);
    ctx.fillStyle = '#d8b04a';
    ctx.fillRect(26, 32, 2, 3);
    return toTexture(c);
  });
}

export function rugTexture(main: string, accent: string): THREE.Texture {
  return cached('rug' + main + accent, () => {
    const [c, ctx] = canvas(48, 32);
    ctx.fillStyle = shade(main, 0.7);
    ctx.fillRect(0, 0, 48, 32);
    ctx.fillStyle = main;
    ctx.fillRect(2, 2, 44, 28);
    ctx.fillStyle = accent;
    ctx.fillRect(4, 4, 40, 1);
    ctx.fillRect(4, 27, 40, 1);
    ctx.fillRect(4, 4, 1, 24);
    ctx.fillRect(43, 4, 1, 24);
    ctx.fillRect(20, 12, 8, 8);
    ctx.fillStyle = shade(main, 0.75);
    ctx.fillRect(22, 14, 4, 4);
    ctx.fillStyle = accent;
    for (const [x, y] of [[10, 9], [36, 9], [10, 21], [36, 21], [16, 15], [31, 15]]) ctx.fillRect(x, y, 2, 2);
    return toTexture(c);
  });
}

export const CATEGORY_COLORS: Record<Category, string> = {
  'Santé': '#c84a5a', 'Espace': '#3a4ec8', 'Climat': '#3a9a5a', 'Numérique': '#2aa8b8',
  'Énergie': '#e0a020', 'Transport': '#8a5ac8', 'Société': '#d8763a', 'Science': '#5a7a9a',
};

function drawIcon(ctx: CanvasRenderingContext2D, cat: Category, cx: number, cy: number): void {
  ctx.fillStyle = '#fff6e0';
  ctx.strokeStyle = '#fff6e0';
  ctx.lineWidth = 6;
  ctx.beginPath();
  switch (cat) {
    case 'Santé': ctx.fillRect(cx - 10, cy - 30, 20, 60); ctx.fillRect(cx - 30, cy - 10, 60, 20); return;
    case 'Espace': ctx.moveTo(cx, cy - 36); ctx.lineTo(cx + 16, cy + 20); ctx.lineTo(cx - 16, cy + 20); ctx.fill(); ctx.fillRect(cx - 24, cy + 14, 48, 8); return;
    case 'Climat': ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx, cy - 30); ctx.lineTo(cx, cy + 30); ctx.stroke(); return;
    case 'Numérique': for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) ctx.fillRect(cx - 30 + i * 22, cy - 30 + j * 22, 16, 16); return;
    case 'Énergie': ctx.moveTo(cx + 8, cy - 36); ctx.lineTo(cx - 18, cy + 4); ctx.lineTo(cx, cy + 4); ctx.lineTo(cx - 8, cy + 36); ctx.lineTo(cx + 18, cy - 6); ctx.lineTo(cx, cy - 6); ctx.fill(); return;
    case 'Transport': ctx.arc(cx - 18, cy + 14, 12, 0, Math.PI * 2); ctx.arc(cx + 18, cy + 14, 12, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(cx - 32, cy - 16, 64, 22); return;
    case 'Société': for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(cx + i * 22, cy - 10, 9, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(cx + i * 22 - 10, cy + 2, 20, 26); } return;
    case 'Science': ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(cx, cy, 34, 12, 0.5, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.ellipse(cx, cy, 34, 12, -0.5, 0, Math.PI * 2); ctx.stroke(); return;
  }
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number): void {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y);
      line = w;
      y += lh;
    } else line = test;
  }
  ctx.fillText(line, x, y);
}

const placeholderCache = new Map<string, HTMLCanvasElement>();

/** Visuel placeholder d'une réussite (sans l'année, pour ne pas gâcher la Datation). */
export function placeholderImage(a: Pick<Achievement, 'id' | 'title' | 'category'>): HTMLCanvasElement {
  const key = a.id + a.title;
  const hit = placeholderCache.get(key);
  if (hit) return hit;
  const [c, ctx] = canvas(256, 256);
  const col = CATEGORY_COLORS[a.category];
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, shade(col, 1.15));
  grad.addColorStop(1, shade(col, 0.55));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  ctx.globalAlpha = 0.15;
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 256; i += 16) ctx.fillRect(i, 0, 1, 256);
  ctx.globalAlpha = 1;
  drawIcon(ctx, a.category, 128, 100);
  ctx.fillStyle = '#fff6e0';
  ctx.textAlign = 'center';
  ctx.font = '600 22px Fredoka, sans-serif';
  wrapText(ctx, a.title, 128, 178, 230, 26);
  ctx.font = '700 14px "Nunito Variable", sans-serif';
  ctx.fillText(a.category.toUpperCase(), 128, 236);
  placeholderCache.set(key, c);
  return c;
}

const imageCache = new Map<string, Promise<HTMLCanvasElement | HTMLImageElement>>();

/** Image réelle de la réussite si fournie, sinon placeholder. */
export function achievementImage(a: Achievement): Promise<HTMLCanvasElement | HTMLImageElement> {
  if (!a.image) return Promise.resolve(placeholderImage(a));
  let p = imageCache.get(a.image);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(placeholderImage(a));
      img.src = import.meta.env.BASE_URL + a.image;
    });
    imageCache.set(a.image!, p);
  }
  return p;
}

export function achievementImageUrl(a: Achievement): string {
  return a.image ? import.meta.env.BASE_URL + a.image : placeholderImage(a).toDataURL();
}

export function labelTexture(text: string, color = '#fff0c8', bg = 'rgba(32,16,8,0.92)'): THREE.Texture {
  // haute résolution + police lisible (Fredoka), taille réduite automatiquement si le texte est long
  const [c, ctx] = canvas(512, 96);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#d9b25a';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 506, 90);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = 48;
  ctx.font = `600 ${size}px Fredoka, sans-serif`;
  while (ctx.measureText(text).width > 470 && size > 20) { size -= 2; ctx.font = `600 ${size}px Fredoka, sans-serif`; }
  ctx.fillStyle = '#000a';
  ctx.fillText(text, 257, 52);
  ctx.fillStyle = color;
  ctx.fillText(text, 256, 49);
  const t = toTexture(c);
  t.magFilter = THREE.LinearFilter; // texte : filtrage lissé (pas de pixels crénelés)
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  return t;
}
