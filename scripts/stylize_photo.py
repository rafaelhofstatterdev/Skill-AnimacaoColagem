#!/usr/bin/env python3
"""
Trata uma foto real no estilo editorial da colagem (recorte de papel colado na mesa).

Uso:
  python scripts/stylize_photo.py --in raw/caio.jpg --out public/doc25d/assets/caio_cutout.png \
      --tone sepia --frame torn --crop 0.1,0.05,0.9,0.85 --size 900

--tone   mono  : P&B de alto contraste sobre papel claro (padrão para retratos de marca)
         sepia : duotone tinta sépia → pergaminho (padrão para personagens históricos)
--frame  border: borda reta de papel (polaroide/foto de arquivo)
         torn  : borda rasgada irregular
         oval  : medalhão oval (retrato antigo)
         none  : só o tratamento de cor
--crop   x0,y0,x1,y1 em fração da imagem (enquadre o rosto: olhos ~40% da altura)
Saída: PNG RGBA com fundo transparente fora do papel, pronto para drawImage no Z2.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

INK = np.array([36, 22, 11], np.float32)
PAPER = np.array([232, 214, 178], np.float32)
MONO_PAPER = np.array([236, 230, 214], np.float32)


def tone(img: Image.Image, mode: str, seed: int) -> Image.Image:
    g = ImageOps.grayscale(img)
    g = ImageOps.autocontrast(g, cutoff=1.5)
    a = np.asarray(g, np.float32) / 255.0
    a = np.clip((a - 0.5) * (1.25 if mode == "mono" else 1.1) + 0.5, 0, 1)  # contraste
    rng = np.random.default_rng(seed)
    a = np.clip(a + rng.normal(0, 0.035, a.shape), 0, 1)  # grão de impressão
    paper = MONO_PAPER if mode == "mono" else PAPER
    ink = np.array([20, 18, 16], np.float32) if mode == "mono" else INK
    rgb = ink[None, None] * (1 - a[..., None]) + paper[None, None] * a[..., None]
    out = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
    return out.filter(ImageFilter.GaussianBlur(0.5))


def frame_mask(w: int, h: int, kind: str, seed: int) -> Image.Image:
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    if kind == "oval":
        d.ellipse([4, 4, w - 4, h - 4], fill=255)
    elif kind == "torn":
        rng = np.random.default_rng(seed)
        pts = []
        amp = max(6, int(min(w, h) * 0.018))
        steps = 60
        for i in range(steps):
            pts.append((i / steps * w, amp + rng.uniform(-amp, amp)))
        for i in range(steps):
            pts.append((w - amp + rng.uniform(-amp, amp), i / steps * h))
        for i in range(steps):
            pts.append((w - i / steps * w, h - amp + rng.uniform(-amp, amp)))
        for i in range(steps):
            pts.append((amp + rng.uniform(-amp, amp), h - i / steps * h))
        d.polygon(pts, fill=255)
    else:
        d.rectangle([0, 0, w, h], fill=255)
    return m


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--in", dest="src", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--tone", choices=["mono", "sepia"], default="sepia")
    ap.add_argument("--frame", choices=["border", "torn", "oval", "none"], default="border")
    ap.add_argument("--crop", default="")
    ap.add_argument("--size", type=int, default=900, help="lado maior da foto tratada (px)")
    ap.add_argument("--seed", type=int, default=7)
    a = ap.parse_args()

    img = Image.open(a.src).convert("RGB")
    if a.crop:
        x0, y0, x1, y1 = (float(v) for v in a.crop.split(","))
        W, H = img.size
        img = img.crop((int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)))
    k = a.size / max(img.size)  # reduz ou amplia (fotos de verbete costumam ter ~200 px)
    img = img.resize((round(img.width * k), round(img.height * k)), Image.LANCZOS)
    photo = tone(img, a.tone, a.seed)

    if a.frame == "none":
        out = photo.convert("RGBA")
    else:
        pad = max(14, int(min(photo.size) * 0.045))
        W, H = photo.width + 2 * pad, photo.height + 2 * pad
        rim = tuple(int(v) for v in (MONO_PAPER if a.tone == "mono" else PAPER + 8))
        sheet = Image.new("RGB", (W, H), rim)
        sheet.paste(photo, (pad, pad))
        ImageDraw.Draw(sheet).rectangle([pad - 1, pad - 1, pad + photo.width, pad + photo.height], outline=(60, 45, 30), width=1)
        out = sheet.convert("RGBA")
        out.putalpha(frame_mask(W, H, a.frame, a.seed))

    a.out.parent.mkdir(parents=True, exist_ok=True)
    out.save(a.out, optimize=True)
    print(f"[photo] {a.src.name} -> {a.out} ({out.width}x{out.height}, {a.tone}, {a.frame})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
