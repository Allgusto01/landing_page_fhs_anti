"""Gera os frames leves (720px, WebP, metade dos frames) usados no celular.
Uso (na pasta do site, onde está Camera_orbits/):
    pip install pillow
    python otimizar_frames.py
"""
from pathlib import Path
from PIL import Image

SRC, DST, W = Path("Camera_orbits"), Path("Camera_orbits_mobile"), 720
DST.mkdir(exist_ok=True)
files = sorted(SRC.glob("ezgif-frame-*.jpg"))[::2]   # 001, 003, 005 ... 149
for k, f in enumerate(files, 1):
    im = Image.open(f).convert("RGB")
    if im.width > W:
        im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
    im.save(DST / f"m-{k:03d}.webp", "WEBP", quality=72, method=6)
print(len(files), "frames gerados em", DST)
