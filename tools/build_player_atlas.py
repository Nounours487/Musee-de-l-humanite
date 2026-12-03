"""Construit l'atlas du joueur (fond transparent) à partir des planches de docs/references.

Usage : python3 tools/build_player_atlas.py
Sortie : public/assets/player/atlas.png + atlas.json
"""
import json
from PIL import Image
import numpy as np

SRC = {"front": "docs/references/player_front.webp", "back": "docs/references/player_back.webp"}
SCALE = 0.5
ROWS = [(40, 362), (385, 700), (700, 1004)]
# découpage horizontal (coordonnées dans la planche 1024 px)
COLS = {
    0: [(40, 222), (235, 415), (430, 610), (620, 800), (805, 990)],
    1: [(30, 365), (365, 690), (690, 1010)],
    2: [(30, 350), (350, 680), (680, 1010)],
}
NAMES = {
    "front": [["front_0", "front_1", "front_2", "side_f_0", "side_f_1"],
              ["attack_0", "attack_1", "attack_2"],
              ["hit_0", "hit_1", "hit_2"]],
    "back": [["back_0", "back_side_0", "back_side_1", "back_side_2", "back_side_3"],
             None, None],
}


def remove_bg(img):
    """Rend transparent le fond noir relié aux bords (les contours sombres internes sont conservés)."""
    arr = np.array(img.convert("RGB")).astype(int)
    dark = arr.max(axis=2) < 38
    bg = np.zeros_like(dark)
    bg[0, :] = dark[0, :]; bg[-1, :] = dark[-1, :]; bg[:, 0] = dark[:, 0]; bg[:, -1] = dark[:, -1]
    while True:
        grown = bg.copy()
        grown[1:, :] |= bg[:-1, :]; grown[:-1, :] |= bg[1:, :]
        grown[:, 1:] |= bg[:, :-1]; grown[:, :-1] |= bg[:, 1:]
        grown &= dark
        if (grown == bg).all():
            break
        bg = grown
    rgba = np.dstack([arr, np.where(bg, 0, 255)]).astype(np.uint8)
    return Image.fromarray(rgba, "RGBA")


frames = []
for key, path in SRC.items():
    sheet = remove_bg(Image.open(path))
    for r, (y0, y1) in enumerate(ROWS):
        names = NAMES[key][r]
        if not names:
            continue
        for c, (x0, x1) in enumerate(COLS[r]):
            crop = sheet.crop((x0, y0, x1, y1))
            a = np.array(crop)
            alpha = a[:, :, 3] > 0
            ys, xs = np.where(alpha)
            bx0, bx1, by0, by1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
            crop = crop.crop((bx0, by0, bx1, by1))
            a = np.array(crop).astype(int)
            red = (a[:, :, 0] > 140) & (a[:, :, 1] < 90) & (a[:, :, 2] < 90) & (a[:, :, 3] > 0)
            ry, rx = np.where(red)
            anchor = float(rx.mean()) if len(rx) else crop.width / 2
            w, h = int(crop.width * SCALE), int(crop.height * SCALE)
            crop = crop.resize((w, h), Image.NEAREST)
            frames.append({"name": names[c], "img": crop, "anchor": anchor * SCALE / w})

# empaquetage simple en lignes
PAD = 2
atlas_w = 1024
x = y = row_h = 0
for f in frames:
    w, h = f["img"].size
    if x + w + PAD > atlas_w:
        x, y, row_h = 0, y + row_h + PAD, 0
    f["x"], f["y"] = x, y
    x += w + PAD
    row_h = max(row_h, h)
atlas_h = y + row_h
atlas = Image.new("RGBA", (atlas_w, atlas_h), (0, 0, 0, 0))
meta = {"width": atlas_w, "height": atlas_h, "frames": {}}
for f in frames:
    atlas.paste(f["img"], (f["x"], f["y"]))
    w, h = f["img"].size
    meta["frames"][f["name"]] = {"x": f["x"], "y": f["y"], "w": w, "h": h, "anchorX": round(f["anchor"], 4)}
atlas.save("public/assets/player/atlas.png")
with open("public/assets/player/atlas.json", "w") as fh:
    json.dump(meta, fh, indent=1)
print("atlas", atlas_w, atlas_h, len(frames), "frames")
