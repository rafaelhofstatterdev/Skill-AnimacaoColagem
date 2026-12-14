#!/usr/bin/env python3
"""
Prepara assets para o motor de colagem 2.5D (mundo do Centro, @urafazitos, 2026-12-12):
- Os palcos padrão (lambeWall, papelGelo, chapaCarvao) são procedurais (templates/engine/stages.ts) e não precisam
  de imagem. `--backdrop` só serve para um fundo fotográfico próprio (ex.: foto real de parede de lambe), que é
  padronizado em 9:16 e convertido para P&B neutro (sem viés quente; madeira e pergaminho estão fora do sistema)
- Remove fundo branco sólido (#FFFFFF) de cutouts via flood-fill a partir das bordas + anti-halo
- Suporta `:enclosed_white` para objetos vazados (correntes, engrenagens) sem áreas brancas opacas
- Gera textura fibrosa `paper_fiber_overlay.png` e 12 frames de grão 16mm `grain_00..11.png` (12 fps)
"""

from __future__ import annotations

import argparse
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def neutral_grade_rgb(arr: np.ndarray, target_rb: float | None = None, strength: float = 0.45) -> np.ndarray:
    """Sem alvo: devolve a imagem como está. Com alvo: aproxima a média R-B dele (use 0..10 para neutro)."""
    if target_rb is None:
        return arr.astype(np.uint8)
    f = arr.astype(np.float32)
    cur_rb = float((f[..., 0] - f[..., 2]).mean())
    delta = (target_rb - cur_rb) * strength
    f[..., 0] = np.clip(f[..., 0] + delta * 0.55, 0, 255)
    f[..., 1] = np.clip(f[..., 1] + delta * 0.10, 0, 255)
    f[..., 2] = np.clip(f[..., 2] - delta * 0.45, 0, 255)
    return f.astype(np.uint8)


def prepare_backdrop(
    src_path: Path,
    dst_path: Path,
    target_w: int = 1080,
    target_h: int = 1920,
    crop_margin_pct: float = 0.0,
    target_rb: float | None = None,
) -> None:
    img = Image.open(src_path).convert("RGB")
    sw, sh = img.size
    if crop_margin_pct > 0:
        mx = int(round(sw * crop_margin_pct))
        my = int(round(sh * crop_margin_pct))
        img = img.crop((mx, my, sw - mx, sh - my))
        sw, sh = img.size

    scale = max(target_w / sw, target_h / sh)
    nw, nh = int(round(sw * scale)), int(round(sh * scale))
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
    x0 = (nw - target_w) // 2
    y0 = (nh - target_h) // 2
    cropped = resized.crop((x0, y0, x0 + target_w, y0 + target_h))
    # Fundo fotográfico vira P&B neutro: a cor do vídeo vem dos blocos da paleta, não da foto.
    gray = np.array(cropped.convert("L"), dtype=np.float32)
    graded = neutral_grade_rgb(np.stack([gray, gray, gray], axis=-1), target_rb=target_rb, strength=0.45)
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(graded).save(dst_path, format="PNG", optimize=True)


def remove_white_bg_floodfill(
    src_path: Path,
    dst_path: Path,
    max_dim: int = 1100,
    remove_enclosed_white: bool = False,
    target_rb: float = 42.0,
) -> dict[str, int | float]:
    """Remove fundo branco/claro conectado às bordas com anti-halo suave."""
    img = Image.open(src_path).convert("RGBA")
    arr = np.array(img)
    h, w, _ = arr.shape
    rgb = arr[..., :3].astype(np.int16)

    cmax = rgb.max(axis=-1)
    cmin = rgb.min(axis=-1)
    chroma = cmax - cmin
    luma = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]

    bg_candidate = (cmin >= 205) & (chroma <= 34) & (luma >= 212)
    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    for x in range(w):
        if bg_candidate[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if bg_candidate[h - 1, x] and not visited[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if bg_candidate[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if bg_candidate[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and bg_candidate[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    if remove_enclosed_white:
        enclosed_white = (cmin >= 228) & (chroma <= 22) & (luma >= 232)
        visited = visited | enclosed_white

    alpha = np.where(visited, 0, 255).astype(np.uint8)
    alpha_img = Image.fromarray(alpha, mode="L").filter(ImageFilter.GaussianBlur(radius=1.0))
    alpha_arr = np.clip((np.array(alpha_img, dtype=np.float32) - 55.0) * (255.0 / 185.0), 0.0, 255.0).astype(np.uint8)

    graded_rgb = neutral_grade_rgb(arr[..., :3], target_rb=target_rb, strength=0.35)
    edge_mask = (alpha_arr > 0) & (alpha_arr < 220)
    for ch in range(3):  # anti-halo neutro (escurece a borda por igual, sem puxar para o quente)
        graded_rgb[edge_mask, ch] = np.clip(graded_rgb[edge_mask, ch].astype(np.int16) - 28, 0, 255).astype(np.uint8)

    out_rgba = np.dstack([graded_rgb, alpha_arr])
    ys, xs = np.where(alpha_arr > 10)
    if len(ys) == 0 or len(xs) == 0:
        raise RuntimeError(f"Cutout vazio após remoção de fundo em {src_path}")
    y0 = max(0, int(ys.min()) - 12)
    y1 = min(h, int(ys.max()) + 13)
    x0 = max(0, int(xs.min()) - 12)
    x1 = min(w, int(xs.max()) + 13)

    cropped = Image.fromarray(out_rgba[y0:y1, x0:x1], mode="RGBA")
    cw, ch = cropped.size
    if max(cw, ch) > max_dim:
        sc = max_dim / max(cw, ch)
        cropped = cropped.resize((int(round(cw * sc)), int(round(ch * sc))), Image.Resampling.LANCZOS)

    dst_path.parent.mkdir(parents=True, exist_ok=True)
    cropped.save(dst_path, format="PNG", optimize=True)
    return {
        "width": cropped.width,
        "height": cropped.height,
        "opaque_pct": round(float((alpha_arr > 128).mean() * 100.0), 1),
    }


def generate_analog_textures(out_dir: Path, w: int = 720, h: int = 1280, seed: int = 1848) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(seed)

    base = np.full((h, w, 3), [242.0, 238.0, 228.0], dtype=np.float32)  # gelo
    fine = rng.normal(0.0, 9.5, (h, w, 1)).astype(np.float32)
    h_fibers = rng.normal(0.0, 4.0, (h, 1, 1)).astype(np.float32)
    v_fibers = rng.normal(0.0, 3.0, (1, w, 1)).astype(np.float32)
    paper = np.clip(base + fine + h_fibers + v_fibers, 165, 252).astype(np.uint8)
    paper_img = Image.fromarray(paper, mode="RGB")

    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    for _ in range(18):
        cx = int(rng.integers(0, w))
        cy = int(rng.integers(0, h))
        rx = int(rng.integers(35, 160))
        ry = int(rng.integers(35, 160))
        a = int(rng.integers(6, 16))
        draw.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(37, 40, 42, a))  # manchas carvão, nunca café
    overlay = overlay.filter(ImageFilter.GaussianBlur(radius=28))
    paper_final = Image.alpha_composite(paper_img.convert("RGBA"), overlay).convert("RGB")
    paper_final.save(out_dir / "paper_fiber_overlay.png", format="PNG", optimize=True)

    for idx in range(12):
        g = rng.normal(128.0, 22.0, (h, w)).astype(np.float32)
        coarse = rng.normal(0.0, 14.0, (h // 2, w // 2))
        coarse_up = np.repeat(np.repeat(coarse, 2, axis=0), 2, axis=1)
        g = np.clip(g + coarse_up, 20, 235).astype(np.uint8)
        rgb = np.stack([g, g, g], axis=-1)  # grão neutro
        img = Image.fromarray(rgb, mode="RGB")
        d = ImageDraw.Draw(img)
        for _ in range(int(rng.integers(5, 11))):
            px = int(rng.integers(20, w - 20))
            py = int(rng.integers(20, h - 20))
            pr = int(rng.integers(1, 3))
            tone = int(rng.choice([45, 215]))
            d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=(tone, tone, tone))
        if idx % 3 == 0:
            sx = int(rng.integers(40, w - 40))
            sy0 = int(rng.integers(0, h - 220))
            sy1 = sy0 + int(rng.integers(60, 200))
            d.line([(sx, sy0), (sx + int(rng.integers(-2, 3)), sy1)], fill=(190, 190, 190), width=1)
        img.save(out_dir / f"grain_{idx:02d}.png", format="PNG", optimize=True)


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Prepara backdrops, cutouts e texturas 12fps para o motor 2.5D.")
    p.add_argument("--raw-dir", type=Path, required=True, help="Diretório com imagens brutas")
    p.add_argument("--out-dir", type=Path, required=True, help="Diretório de saída dos assets prontos")
    p.add_argument("--backdrop", action="append", default=[], help="fundo fotográfico opcional: nome_arquivo[:crop_margin_pct] (ex: parede_lambe.jpg:0.03)")
    p.add_argument("--cutout", action="append", default=[], help="nome_arquivo[:enclosed_white] (ex: chains.png:enclosed_white)")
    p.add_argument("--backdrop-width", type=int, default=1080)
    p.add_argument("--backdrop-height", type=int, default=1920)
    p.add_argument("--canvas-width", type=int, default=720)
    p.add_argument("--canvas-height", type=int, default=1280)
    p.add_argument("--target-rb", type=float, default=None, help="opcional: alvo de média R-B (0..10 = neutro); padrão sem ajuste")
    p.add_argument("--seed", type=int, default=1848)
    p.add_argument("--skip-textures", action="store_true")
    return p.parse_args()


def main() -> int:
    args = parse_args()

    for spec in args.backdrop:
        parts = spec.split(":", 1)
        fname = parts[0]
        crop_pct = float(parts[1]) if len(parts) > 1 else 0.0
        src = args.raw_dir / fname
        dst = args.out_dir / (Path(fname).stem + ".png")
        prepare_backdrop(
            src,
            dst,
            target_w=args.backdrop_width,
            target_h=args.backdrop_height,
            crop_margin_pct=crop_pct,
            target_rb=args.target_rb,
        )
        print(f"[assets] Backdrop {dst.name} ({args.backdrop_width}x{args.backdrop_height}, crop={crop_pct})")

    for spec in args.cutout:
        parts = spec.split(":", 1)
        fname = parts[0]
        rm_enc = len(parts) > 1 and parts[1].strip().lower() in ("enclosed_white", "1", "true")
        src = args.raw_dir / fname
        stem = Path(fname).stem
        out_name = stem if stem.endswith("_cutout") else f"{stem}_cutout"
        dst = args.out_dir / f"{out_name}.png"
        info = remove_white_bg_floodfill(
            src,
            dst,
            remove_enclosed_white=rm_enc,
            target_rb=args.target_rb,
        )
        print(f"[assets] Cutout {dst.name}: {info}")

    if not args.skip_textures:
        generate_analog_textures(args.out_dir, w=args.canvas_width, h=args.canvas_height, seed=args.seed)
        print(f"[assets] Textura fibrosa e 12 frames de grão 12fps gerados em {args.out_dir}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
