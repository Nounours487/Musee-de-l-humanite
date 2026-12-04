"""Sprites des boss et de la mascotte : fond noir retiré (flood fill depuis les bords), recadrage, réduction.

Usage : python3 tools/build_sprites.py
Entrées : docs/references/bosses/<boss>_<pose>.jpg, docs/references/pingouin_kps.png
Sorties : public/assets/bosses/<boss>_<pose>.png, public/assets/pingouin.png
"""
import os
import numpy as np
from PIL import Image, ImageFilter

BOSSES = ["snowden", "trump", "hacker", "robot"]
POSES = ["repos", "attaque1", "attaque2", "touche"]
OUT = "public/assets/bosses"
H = 320  # hauteur finale (px)


def _grow(m):
    g = m.copy()
    g[1:, :] |= m[:-1, :]; g[:-1, :] |= m[1:, :]; g[:, 1:] |= m[:, :-1]; g[:, :-1] |= m[:, 1:]
    return g


def remove_bg(img, thr=42, seal=0):
    """Fond noir relié aux bords → transparent.
    seal > 0 : épaissit d'abord les contours non noirs de `seal` px pour boucher les fuites
    (personnages vêtus de noir, comme le Hacker), puis rend la bande ajoutée au fond."""
    arr = np.array(img.convert("RGB")).astype(int)
    dark0 = arr.max(axis=2) < thr
    wall = ~dark0
    for _ in range(seal):
        wall = _grow(wall)
    dark = ~wall
    bg = np.zeros_like(dark)
    bg[0, :] = dark[0, :]; bg[-1, :] = dark[-1, :]; bg[:, 0] = dark[:, 0]; bg[:, -1] = dark[:, -1]
    while True:
        g = _grow(bg) & dark
        if (g == bg).all():
            break
        bg = g
    for _ in range(seal):
        bg = _grow(bg) & dark0
    alpha = Image.fromarray(np.where(bg, 0, 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))
    rgba = img.convert("RGB").copy()
    rgba.putalpha(alpha)
    return rgba


# Réglages par boss : (seuil du noir, épaisseur de colmatage). Le Hacker porte un sweat noir.
SETTINGS = {"hacker": (30, 4)}


def crop_alpha(im, pad=4):
    a = np.array(im)[:, :, 3] > 0
    ys, xs = np.where(a)
    return im.crop((max(0, xs.min() - pad), max(0, ys.min() - pad), xs.max() + pad, ys.max() + pad))


os.makedirs(OUT, exist_ok=True)
for b in BOSSES:
    for p in POSES:
        im = Image.open(f"docs/references/bosses/{b}_{p}.jpg")
        im.thumbnail((600, 600))
        thr, seal = SETTINGS.get(b, (42, 0))
        im = crop_alpha(remove_bg(im, thr, seal))
        w = round(im.width * H / im.height)
        im.resize((w, H), Image.LANCZOS).save(f"{OUT}/{b}_{p}.png", optimize=True)
        print(b, p, w, H)

# Mascotte : partie haute du logo (bouclier + pingouin), sans le texte.
logo = Image.open("docs/references/pingouin_kps.png").convert("RGB")
top = logo.crop((0, 0, logo.width, int(logo.height * 0.62)))
peng = crop_alpha(remove_bg(top))
peng.thumbnail((256, 256), Image.LANCZOS)
peng.save("public/assets/pingouin.png", optimize=True)
print("pingouin", peng.size)
