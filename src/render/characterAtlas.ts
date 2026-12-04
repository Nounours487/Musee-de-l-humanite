import type { CharacterDef } from '../data/characters';

/** Construit l'atlas d'un personnage jouable et mesure la tête de chaque frame (pour ajuster chapeaux et accessoires). */

export interface FrameMeta { x: number; y: number; w: number; h: number; anchorX: number }
export interface AtlasMeta { width: number; height: number; frames: Record<string, FrameMeta> }
/** Tête dans une frame (en pixels de la frame) : haut du crâne, centre horizontal, largeur. */
export interface HeadMetric { top: number; cx: number; w: number }
export interface CharAtlas { canvas: HTMLCanvasElement; meta: AtlasMeta; heads: Record<string, HeadMetric> }

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}

/** Mesure la tête d'une frame : premier rang opaque, puis la plus large "bande" de pixels sur le haut du crâne. */
export function measureHead(data: Uint8ClampedArray, W: number, f: FrameMeta): HeadMetric {
  const run = (y: number) => {
    let best = 0, bestStart = 0, cur = 0, curStart = 0, gap = 0;
    for (let x = 0; x < f.w; x++) {
      const a = data[((f.y + y) * W + f.x + x) * 4 + 3];
      if (a > 40) { if (cur === 0) curStart = x; cur += 1 + gap; gap = 0; }
      else if (cur > 0 && gap < 1) gap++;
      else { if (cur > best) { best = cur; bestStart = curStart; } cur = 0; gap = 0; }
      if (cur > best) { best = cur; bestStart = curStart; }
    }
    return { len: best, start: bestStart };
  };
  let top = 0;
  while (top < f.h - 1 && run(top).len < 3) top++;
  const band = Math.max(6, Math.round(f.h * 0.14));
  let w = 0, cx = f.w * f.anchorX, sumC = 0, n = 0;
  for (let y = top + 2; y < Math.min(f.h, top + band); y++) {
    const r = run(y);
    if (r.len > w) w = r.len;
    if (r.len >= 3) { sumC += r.start + r.len / 2; n++; }
  }
  if (n) cx = sumC / n;
  return { top, cx, w: Math.max(w, 10) };
}

export function measureAll(c: HTMLCanvasElement, meta: AtlasMeta): Record<string, HeadMetric> {
  const data = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data;
  const out: Record<string, HeadMetric> = {};
  for (const [k, f] of Object.entries(meta.frames)) out[k] = measureHead(data, c.width, f);
  return out;
}

function hsv(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6; else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return [h, max ? d / max : 0, max];
}
const hex = (s: string): [number, number, number] => { const n = parseInt(s.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** couleur cible modulée par la luminosité relative du pixel source */
const shade = (t: [number, number, number], v: number, ref: number): [number, number, number] => {
  const k = Math.min(1.35, v / ref);
  return [Math.min(255, t[0] * k), Math.min(255, t[1] * k), Math.min(255, t[2] * k)];
};

function rng(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

/** Variante du visiteur : recolore cheveux / peau / barbe / pantalon / verres et ajoute une coiffure. */
function buildAtlasLook(def: CharacterDef, base: HTMLImageElement, meta: AtlasMeta): CharAtlas {
  const [c, ctx] = makeCanvas(meta.width, meta.height);
  ctx.drawImage(base, 0, 0);
  const heads = measureAll(c, meta);
  const look = def.look!;
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const hair = look.hair === 'base' ? null : hex(look.hair);
  const skin = look.skin === 'base' ? null : hex(look.skin);
  const pants = look.pants === 'base' ? null : hex(look.pants);
  const lens = look.lens ? hex(look.lens) : null;
  for (const [name, f] of Object.entries(meta.frames)) {
    const hd = heads[name];
    const back = name.startsWith('back');
    const hairEnd = hd.top + hd.w * (back ? 1.15 : 0.6);
    const beardA = hd.top + hd.w * 0.95, beardB = hd.top + hd.w * 1.5;
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const i = ((f.y + y) * c.width + f.x + x) * 4;
      if (d[i + 3] === 0) continue;
      const [h, s, v] = hsv(d[i], d[i + 1], d[i + 2]);
      const nearHead = Math.abs(x - hd.cx) < hd.w * 0.75;
      const hairLike = h >= 27 && h <= 58 && s >= 0.42 && v >= 0.25;
      const skinLike = h >= 4 && h < 30 && s >= 0.18 && s <= 0.62 && v >= 0.45;
      let o: [number, number, number] | null = null;
      if (y <= beardA && nearHead && hairLike && (y < hairEnd || !skinLike)) { if (hair) o = shade(hair, v, 0.85); }
      else if (y > beardA && y < beardB && nearHead && (hairLike || (h >= 22 && h < 32 && s > 0.6 && v < 0.55))) {
        if (look.beard) { if (hair) o = shade(hair, v, 0.85); } else o = shade(skin ?? [244, 175, 123], Math.max(v, 0.8), 0.96);
      } else if (skinLike) { if (skin) o = shade(skin, v, 0.96); }
      else if (lens && h >= 160 && h <= 205 && s >= 0.12 && v >= 0.6 && y < beardA && nearHead) o = shade(lens, v, 0.9);
      else if (pants && y > f.h * 0.55 && h >= 180 && h <= 235 && v < 0.5 && s > 0.12) o = shade(pants, v, 0.28);
      if (o) { d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; }
    }
  }
  ctx.putImageData(img, 0, 0);
  // coiffures qui changent la silhouette
  const style = look.hairStyle;
  if (style && style !== 'spiky') {
    const hc = look.hair === 'base' ? '#c89a3a' : look.hair;
    const [r, g, b] = hex(hc);
    for (const [name, f] of Object.entries(meta.frames)) {
      const hd = heads[name];
      const back = name.startsWith('back');
      const X = f.x + hd.cx, T = f.y + hd.top, W = hd.w;
      ctx.save();
      ctx.beginPath(); ctx.rect(f.x, f.y, f.w, f.h); ctx.clip();
      const blob = (path: () => void, front: boolean) => {
        ctx.globalCompositeOperation = front ? 'source-over' : 'destination-over';
        ctx.fillStyle = hc; path(); ctx.fill();
        // texture : quelques mèches plus sombres / plus claires
        const rnd = rng(name.length * 97 + 13);
        ctx.save(); path(); ctx.clip();
        for (let k = 0; k < 60; k++) {
          const dark = rnd() < 0.6;
          ctx.fillStyle = `rgb(${r * (dark ? 0.7 : 1.25)},${g * (dark ? 0.7 : 1.25)},${b * (dark ? 0.7 : 1.25)})`;
          ctx.fillRect(f.x + rnd() * f.w, f.y + rnd() * f.h * 0.5, 2, 2);
        }
        ctx.restore();
        ctx.strokeStyle = `rgb(${r * 0.45},${g * 0.45},${b * 0.45})`; ctx.lineWidth = 1.5;
        ctx.globalCompositeOperation = front ? 'source-over' : 'destination-over';
        path(); ctx.stroke();
      };
      if (style === 'afro') {
        blob(() => { ctx.beginPath(); ctx.ellipse(X, T + W * 0.42, W * 0.86, W * 0.66, 0, 0, Math.PI * 2); }, false);
      } else if (style === 'bun') {
        blob(() => { ctx.beginPath(); ctx.arc(X + (back ? 0 : W * 0.05), T - W * 0.08, W * 0.27, 0, Math.PI * 2); }, back);
      } else if (style === 'long') {
        blob(() => { ctx.beginPath(); ctx.roundRect(X - W * 0.58, T + W * 0.25, W * 1.16, W * 1.45, W * 0.25); }, false);
        if (back) blob(() => { ctx.beginPath(); ctx.roundRect(X - W * 0.47, T + W * 0.7, W * 0.94, W * 1.0, W * 0.3); }, true);
      }
      ctx.restore();
    }
  }
  return { canvas: c, meta, heads: measureAll(c, meta) };
}

const imgCache = new Map<string, Promise<HTMLImageElement>>();
function loadImg(src: string): Promise<HTMLImageElement> {
  let p = imgCache.get(src);
  if (!p) {
    p = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = import.meta.env.BASE_URL + src; });
    imgCache.set(src, p);
  }
  return p;
}

/** Personnage "sprite" : compose un atlas avec les mêmes noms de frames que le visiteur à partir de ses poses. */
async function buildSpriteLook(def: CharacterDef): Promise<CharAtlas> {
  const sp = def.sprite!;
  const keys = ['repos', 'attaque1', 'attaque2', 'touche'] as const;
  const imgs: Partial<Record<(typeof keys)[number], HTMLImageElement>> = {};
  for (const k of keys) { const src = sp.poses[k] ?? sp.poses.repos; imgs[k] = await loadImg(src); }
  const H = sp.height;
  const sizes = keys.map((k) => Math.round((imgs[k]!.width * H) / imgs[k]!.height));
  const [c, ctx] = makeCanvas(sizes.reduce((a, b) => a + b + 2, 0), H);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const rect: Record<string, FrameMeta> = {};
  let x = 0;
  keys.forEach((k, i) => {
    const w = sizes[i];
    ctx.save();
    if (sp.facing === 'left') { ctx.translate(x + w, 0); ctx.scale(-1, 1); ctx.drawImage(imgs[k]!, 0, 0, w, H); }
    else ctx.drawImage(imgs[k]!, x, 0, w, H);
    ctx.restore();
    // ancre = centre des pieds (pixels opaques du bas)
    const data = ctx.getImageData(x, Math.floor(H * 0.88), w, Math.ceil(H * 0.12)).data;
    let sx = 0, n = 0;
    for (let p = 0; p < data.length; p += 4) if (data[p + 3] > 60) { sx += (p / 4) % w; n++; }
    rect[k] = { x, y: 0, w, h: H, anchorX: n ? sx / n / w : 0.5 };
    x += w + 2;
  });
  const frames: Record<string, FrameMeta> = {};
  const map: Record<string, (typeof keys)[number]> = {
    front_0: 'repos', front_1: 'repos', front_2: 'repos', side_f_0: 'repos', side_f_1: 'repos', back_0: 'repos',
    back_side_0: 'repos', back_side_1: 'repos', back_side_2: 'repos', back_side_3: 'repos',
    attack_0: 'attaque1', attack_1: 'attaque2', attack_2: 'attaque2', hit_0: 'touche', hit_1: 'touche', hit_2: 'touche',
  };
  for (const [name, k] of Object.entries(map)) frames[name] = { ...rect[k] };
  const meta: AtlasMeta = { width: c.width, height: c.height, frames };
  return { canvas: c, meta, heads: measureAll(c, meta) };
}

const cache = new Map<string, Promise<CharAtlas>>();
export function characterAtlas(def: CharacterDef, base: HTMLImageElement, baseMeta: AtlasMeta): Promise<CharAtlas> {
  let p = cache.get(def.id);
  if (!p) {
    p = def.kind === 'sprite' ? buildSpriteLook(def) : Promise.resolve(buildAtlasLook(def, base, baseMeta));
    cache.set(def.id, p);
  }
  return p;
}
