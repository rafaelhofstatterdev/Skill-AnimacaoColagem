#!/usr/bin/env python3
"""
Extrai recorte transparente de retrato sobre fundo sólido uniforme, aplicando
conversão P&B editorial de alto contraste (padrão padrão) e fade suave na base dos ombros
para integrar a fotografia diretamente ao palco sem molduras ou blocos retangulares.
"""

from __future__ import annotations

import argparse
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Recorta retrato em P&B transparente sem moldura para endcards 2.5D.")
    p.add_argument("--input", type=Path, required=True, help="Imagem de entrada (fundo sólido uniforme)")
    p.add_argument("--out", type=Path, required=True, help="PNG RGBA de saída")
    p.add_argument("--size", type=int, default=640, help="Dimensão quadrada de saída em px (padrão: 640)")
    p.add_argument("--dist-hard", type=float, default=34.0, help="Limiar interno de distância RGB ao fundo (padrão: 34)")
    p.add_argument("--dist-soft", type=float, default=96.0, help="Limiar externo para rampa suave capilar (padrão: 96)")
    p.add_argument("--fade-bottom", type=float, default=0.14, help="Fração inferior com fade vertical (padrão: 0.14)")
    p.add_argument("--bw", dest="bw", action="store_true", default=True, help="Converte para P&B editorial (padrão)")
    p.add_argument("--color", dest="bw", action="store_false", help="Mantém cores originais no sujeito")
    return p.parse_args()


def main() -> int:
    args = parse_args()
    if not args.input.exists():
        raise FileNotFoundError(f"Imagem não encontrada: {args.input}")

    size = max(64, int(args.size))
    img = Image.open(args.input).convert("RGB").resize((size, size), Image.Resampling.LANCZOS)
    arr = np.asarray(img, dtype=np.float32)
    h, w, _ = arr.shape

    pad = max(8, size // 26)
    corners = np.vstack([
        arr[:pad, :pad].reshape(-1, 3),
        arr[:pad, -pad:].reshape(-1, 3),
        arr[h // 3 : h // 3 + pad * 2, :pad].reshape(-1, 3),
        arr[h // 3 : h // 3 + pad * 2, -pad:].reshape(-1, 3),
    ])
    bg_rgb = np.median(corners, axis=0)

    diff = arr - bg_rgb[None, None, :]
    dist = np.sqrt(np.sum(diff ** 2, axis=2))

    # BFS a partir das bordas topo/laterais preserva reflexos internos no rosto/roupa
    is_bg_cand = dist < float(args.dist_soft)
    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    for x in range(w):
        if is_bg_cand[0, x]:
            visited[0, x] = True
            q.append((0, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg_cand[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(visited, 0.0, 255.0).astype(np.float32)
    span = max(1.0, float(args.dist_soft) - float(args.dist_hard))
    edge_band = visited & (dist > float(args.dist_hard))
    alpha[edge_band] = np.clip((dist[edge_band] - float(args.dist_hard)) / span, 0.0, 1.0) * 210.0

    alpha_img = Image.fromarray(np.clip(alpha, 0, 255).astype(np.uint8), mode="L").filter(ImageFilter.GaussianBlur(0.8))
    alpha = np.asarray(alpha_img, dtype=np.float32)

    fade_frac = float(np.clip(args.fade_bottom, 0.0, 0.45))
    if fade_frac > 0.0:
        fade_start = int(h * (1.0 - fade_frac))
        if fade_start < h:
            ramp = np.linspace(1.0, 0.0, h - fade_start, dtype=np.float32)[:, None]
            alpha[fade_start:, :] *= ramp

    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    if args.bw:
        luma = 0.299 * r + 0.587 * g + 0.114 * b
        norm = np.clip(luma / 255.0, 0.0, 1.0)
        s_curve = norm * norm * (3.0 - 2.0 * norm)
        pb = np.clip(s_curve * 255.0 * 1.04, 8.0, 246.0)
        rgb_out = np.stack([
            np.clip(pb * 1.02, 0, 255),
            np.clip(pb * 1.00, 0, 255),
            np.clip(pb * 0.93, 0, 255),
        ], axis=2)
    else:
        rgb_out = arr

    out_rgba = np.concatenate([rgb_out, np.clip(alpha, 0, 255)[..., None]], axis=2).astype(np.uint8)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(out_rgba, mode="RGBA").save(args.out, format="PNG", optimize=True)
    print(f"[cutout] Salvo recorte P&B em {args.out} ({w}x{h} RGBA)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
