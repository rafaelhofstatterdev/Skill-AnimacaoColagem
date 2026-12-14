#!/usr/bin/env python3
"""
Trata uma foto real no estilo editorial da colagem do @urafazitos (mundo do Centro, 2026-12-12):
P&B de alto contraste com retícula de meio-tom, tinta carvão sobre papel gelo, borda rasgada de lambe-lambe.

Uso:
  python scripts/stylize_photo.py --in raw/caio.jpg --out public/doc25d/assets/caio_cutout.png \
      --frame torn --crop 0.1,0.05,0.9,0.85 --size 900

--tone      mono  : P&B de alto contraste, tinta carvão #25282A sobre papel gelo #F2EEE4 (único tom).
                    O sépia foi removido em 2026-12-12 (nunca sépia em vídeo do @urafazitos).
--halftone  liga a retícula de meio-tom (padrão). --no-halftone deixa só o P&B com grão.
--dot       tamanho da célula da retícula em px na saída (padrão: ~1/90 do lado maior, mínimo 5).
--frame     torn  : borda rasgada irregular, papel de lambe (padrão)
            border: borda reta de papel
            none  : só o tratamento de cor
--crop      x0,y0,x1,y1 em fração da imagem (enquadre o rosto: olhos ~40% da altura)
Saída: PNG RGBA com fundo transparente fora do papel, pronto para drawImage no Z2.
Fixe na cena com fita crepe (drawTape) ou golpe de granito, nunca alfinete.
"""
import argparse
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

CARVAO = np.array([37, 40, 42], np.float32)
GELO = np.array([242, 238, 228], np.float32)


def contrast_gray(img: Image.Image, seed: int) -> np.ndarray:
    g = ImageOps.autocontrast(ImageOps.grayscale(img), cutoff=1.5)
    a = np.asarray(g, np.float32) / 255.0
    a = np.clip((a - 0.5) * 1.3 + 0.5, 0, 1)
    rng = np.random.default_rng(seed)
    return np.clip(a + rng.normal(0, 0.03, a.shape), 0, 1)


def halftone(light: np.ndarray, cell: int, angle: float = 45.0) -> np.ndarray:
    """Retícula de pontos: devolve máscara de tinta 0..1 (1 = tinta) do mesmo tamanho."""
    h, w = light.shape
    ss = 3  # supersample para borda limpa
    src = Image.fromarray((light * 255).astype(np.uint8)).rotate(angle, expand=True, fillcolor=255)
    rw, rh = src.size
    arr = np.asarray(src, np.float32) / 255.0
    ink = Image.new("L", (rw * ss, rh * ss), 0)
    d = ImageDraw.Draw(ink)
    for y in range(0, rh, cell):
        for x in range(0, rw, cell):
            dark = 1.0 - float(arr[y:y + cell, x:x + cell].mean())
            if dark < 0.04:
                continue
            r = (cell * ss / 2) * np.sqrt(dark) * 1.18
            cx, cy = (x + cell / 2) * ss, (y + cell / 2) * ss
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
    ink = ink.resize((rw, rh), Image.LANCZOS).rotate(-angle, expand=False)
    left, top = (rw - w) // 2, (rh - h) // 2
    ink = ink.crop((left, top, left + w, top + h))
    return np.asarray(ink, np.float32) / 255.0


def tone(img: Image.Image, seed: int, use_halftone: bool, cell: int) -> Image.Image:
    a = contrast_gray(img, seed)
    ink = halftone(a, cell) if use_halftone else 1.0 - a
    rgb = GELO[None, None] * (1 - ink[..., None]) + CARVAO[None, None] * ink[..., None]
    out = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
    return out if use_halftone else out.filter(ImageFilter.GaussianBlur(0.4))


def frame_mask(w: int, h: int, kind: str, seed: int) -> Image.Image:
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    if kind == "torn":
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
    ap.add_argument("--tone", default="mono")
    ap.add_argument("--halftone", dest="halftone", action="store_true", default=True)
    ap.add_argument("--no-halftone", dest="halftone", action="store_false")
    ap.add_argument("--dot", type=int, default=0, help="célula da retícula (px na saída)")
    ap.add_argument("--frame", choices=["border", "torn", "none"], default="torn")
    ap.add_argument("--crop", default="")
    ap.add_argument("--size", type=int, default=900, help="lado maior da foto tratada (px)")
    ap.add_argument("--seed", type=int, default=7)
    a = ap.parse_args()

    if a.tone != "mono":
        print(f"[photo] --tone {a.tone} não existe mais: o @urafazitos usa só P&B (mono). "
              "Rode de novo com --tone mono (ou sem --tone).", file=sys.stderr)
        return 2

    img = Image.open(a.src).convert("RGB")
    if a.crop:
        x0, y0, x1, y1 = (float(v) for v in a.crop.split(","))
        W, H = img.size
        img = img.crop((int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)))
    k = a.size / max(img.size)  # reduz ou amplia (fotos de verbete costumam ter ~200 px)
    img = img.resize((round(img.width * k), round(img.height * k)), Image.LANCZOS)
    cell = a.dot or max(5, round(max(img.size) / 90))
    photo = tone(img, a.seed, a.halftone, cell)

    if a.frame == "none":
        out = photo.convert("RGBA")
    else:
        pad = max(14, int(min(photo.size) * 0.045))
        W, H = photo.width + 2 * pad, photo.height + 2 * pad
        sheet = Image.new("RGB", (W, H), tuple(int(v) for v in GELO))
        sheet.paste(photo, (pad, pad))
        out = sheet.convert("RGBA")
        out.putalpha(frame_mask(W, H, a.frame, a.seed))

    a.out.parent.mkdir(parents=True, exist_ok=True)
    out.save(a.out, optimize=True)
    ht = f"retícula {cell}px" if a.halftone else "sem retícula"
    print(f"[photo] {a.src.name} -> {a.out} ({out.width}x{out.height}, P&B, {ht}, {a.frame})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
