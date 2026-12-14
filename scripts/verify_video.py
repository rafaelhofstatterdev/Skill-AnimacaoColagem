#!/usr/bin/env python3
"""
Auditoria automática de qualidade (Gates G1-G7) e geração de pranchas visuais
para vídeos da colagem 2.5D do @urafazitos (mundo do Centro, 2026-12-12).
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS_DIR))

import analyze_reference as ar  # noqa: E402


def evaluate_gates(metrics: dict) -> list[dict]:
    cad = metrics["cadence"]
    ed = metrics["editing"]
    cg = metrics["camera_global"]
    gl = metrics["global_light"]
    au = metrics["audio"]

    dur_10s = max(0.1, metrics["technical"]["duration_sec"] / 10.0)
    whips_per_10s = cg["whip_peak_count"] / dur_10s

    return [
        {
            "gate": "G1. Cadência Real (12fps/30fps)",
            "measured": f"hold={cad['hold_pct']}%, MAD_ACF(lag_3)={cad['mad_autocorr']['lag_3']} > lag_1={cad['mad_autocorr']['lag_1']}",
            "target": "hold ∈ [48%, 92%] & lag_3 > lag_1",
            "passed": (48.0 <= cad["hold_pct"] <= 92.0) and (cad["mad_autocorr"]["lag_3"] > cad["mad_autocorr"]["lag_1"]),
        },
        {
            "gate": "G2. Ritmo de Leitura (Blocos Calmos)",
            "measured": f"ASL={ed['asl_sec']}s ({ed['beat_count']} beats, {ed['beats_per_10s']}/10s)",
            "target": "ASL ∈ [3.8s, 7.5s] (ou <= 2.8 beats/10s)",
            "passed": (3.8 <= ed["asl_sec"] <= 7.5) or (ed["beats_per_10s"] <= 2.8),
        },
        {
            "gate": "G3. Câmera Estável (Anti-Labirintite)",
            "measured": f"p90_speed={cg['p90_speed_px_s']} px/s, whips={cg['whip_peak_count']} ({whips_per_10s:.1f}/10s)",
            "target": "p90 <= 45.0 px/s & whips <= 1.2 / 10s",
            "passed": (cg["p90_speed_px_s"] <= 45.0) and (whips_per_10s <= 1.2),
        },
        {
            "gate": "G4. Profundidade 2.5D Sutil",
            "measured": f"mean_parallax_std={cg['mean_parallax_std_px']} px, p90={cg['p90_parallax_std_px']} px",
            "target": "mean_parallax_std ∈ [0.3, 1.5] px",
            "passed": 0.3 <= cg["mean_parallax_std_px"] <= 1.5,
        },
        {
            # Mundo do Centro (2026-12-12): cor neutra (sem viés quente/sépia), sem vinheta, sem azul, sem branco puro.
            "gate": "G5. Luz & Paleta do Centro",
            "measured": (
                f"R-B={gl['mean_warm_cool_rb']}, vig={gl['mean_vignette_ratio']}, Y={gl['mean_luma']}, "
                f"azul_max={gl.get('max_blue_pct')}%, branco_puro_max={gl.get('max_pure_white_pct')}%"
            ),
            "target": "R-B ∈ [-8, 30]; vig >= 0.80; Y ∈ [45, 190]; azul <= 0.5%; branco puro <= 1%",
            "passed": (
                (-8.0 <= gl["mean_warm_cool_rb"] <= 30.0)
                and (gl["mean_vignette_ratio"] >= 0.80)
                and (45.0 <= gl["mean_luma"] <= 190.0)
                and (gl.get("max_blue_pct", 0.0) <= 0.5)
                and (gl.get("max_pure_white_pct", 0.0) <= 1.0)
            ),
        },
        {
            # Recalibrado em 2026-12-12: luz dura, sombra dura e retícula deixam a imagem mais nítida que as referências.
            "gate": "G6. Textura (Laplaciano)",
            "measured": f"laplacian_var={gl['mean_laplacian_var']}",
            "target": "laplacian_var ∈ [700, 1600]",
            "passed": 700.0 <= gl["mean_laplacian_var"] <= 1600.0,
        },
        {
            "gate": "G7. Áudio & Sincronia AV",
            "measured": (
                f"sync={au.get('visual_event_to_onset_sync_pct')}%, "
                f"silêncio={au.get('silence_pct_lt_neg38')}%, mean={au.get('mean_dbfs')}dBFS"
                if au.get("has_audio")
                else "sem áudio"
            ),
            "target": "sync >= 78% & silêncio <= 1.0%",
            "passed": bool(
                au.get("has_audio")
                and au.get("visual_event_to_onset_sync_pct") is not None
                and au["visual_event_to_onset_sync_pct"] >= 78.0
                and au["silence_pct_lt_neg38"] <= 1.0
            ),
        },
    ]


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Audita um MP4 contra os 7 gates da colagem 2.5D do @urafazitos.")
    p.add_argument("--video", type=Path, required=True, help="Caminho do MP4 renderizado")
    p.add_argument("--out-dir", type=Path, default=Path("out"), help="Diretório de saída do JSON e pranchas")
    p.add_argument("--whip-frame", type=int, default=None, help="Frame central opcional da tira 1-frame de whip")
    return p.parse_args()


def main() -> int:
    args = parse_args()
    if not args.video.exists():
        raise FileNotFoundError(f"Vídeo não encontrado: {args.video}")

    args.out_dir.mkdir(parents=True, exist_ok=True)
    metrics, frames_flow, lap_vars, cam, mads = ar.run_full_analysis(args.video)
    gates = evaluate_gates(metrics)
    metrics["gates"] = gates

    out_json = args.out_dir / "metrics.json"
    out_timeline = args.out_dir / "verification_timeline.png"
    out_whip = args.out_dir / "verification_whip_strip.png"
    out_json.write_text(json.dumps(metrics, ensure_ascii=False, indent=2), encoding="utf-8")

    tech = metrics["technical"]
    fps = tech["fps"] or 30.0
    n_frames = tech["nb_frames_decoded"]
    orig_w, orig_h = tech["width"], tech["height"]

    step_05 = max(1, int(round(0.5 * fps)))
    tl_indices = list(range(0, n_frames, step_05))[:20]

    # Se --whip-frame não informado, centrar no maior pico de movimento detectado
    if args.whip_frame is not None:
        center_whip = args.whip_frame
    elif metrics["camera_global"]["whip_peaks"]:
        best_w = max(metrics["camera_global"]["whip_peaks"], key=lambda w: w["peak_speed_px_s"])
        center_whip = int(best_w["peak_frame"])
    else:
        center_whip = max(10, n_frames // 3)

    w_start = max(0, min(n_frames - 20, center_whip - 10))
    whip_indices = list(range(w_start, min(n_frames, w_start + 20)))

    full_frames = ar.extract_exact_frames(args.video, tl_indices + whip_indices, orig_w, orig_h)

    tl_cells = []
    for f_idx in tl_indices:
        p_idx = min(max(0, f_idx - 1), len(cam["cam_pan_x_px_s"]) - 1)
        lm = ar.frame_light_metrics(frames_flow[f_idx], float(lap_vars[f_idx]))
        lbl = (
            f"t={f_idx/fps:04.1f}s F{f_idx:04d} | "
            f"p({cam['cam_pan_x_px_s'][p_idx]:+.0f},{cam['cam_pan_y_px_s'][p_idx]:+.0f}) "
            f"z:{cam['zoom_pct_s'][p_idx]:+.0f}% | Y:{lm['luma_mean']:.0f} v:{lm['vignette_corner_to_center_ratio']:.2f}"
        )
        tl_cells.append((full_frames[f_idx], lbl))
    ar.build_grid_image(
        tl_cells,
        cols=4,
        cell_w=360,
        title=f"{args.video.stem} — Timeline 0.5s ({metrics['editing']['beat_count']} beats, ASL={metrics['editing']['asl_sec']}s)",
        out_path=out_timeline,
    )

    whip_cells = []
    for f_idx in whip_indices:
        p_idx = f_idx - 1
        mad_v = float(mads[p_idx]) if 0 <= p_idx < len(mads) else 0.0
        px_v = float(cam["cam_pan_x_px_s"][p_idx] / fps) if 0 <= p_idx < len(cam["cam_pan_x_px_s"]) else 0.0
        py_v = float(cam["cam_pan_y_px_s"][p_idx] / fps) if 0 <= p_idx < len(cam["cam_pan_y_px_s"]) else 0.0
        z_v = float(cam["zoom_pct_s"][p_idx] / fps) if 0 <= p_idx < len(cam["zoom_pct_s"]) else 0.0
        lbl = f"F{f_idx:04d} {f_idx/fps:06.3f}s d:{mad_v:4.1f} p({px_v:+.1f},{py_v:+.1f}) z:{z_v:+.2f}%"
        whip_cells.append((full_frames[f_idx], lbl))
    ar.build_grid_image(
        whip_cells,
        cols=5,
        cell_w=320,
        title=f"{args.video.stem} — Tira 1-Frame Whip (F{w_start:04d}-F{whip_indices[-1]:04d})",
        out_path=out_whip,
    )

    print(f"=== GATES DE QUALIDADE ({args.video.name}) ===")
    all_ok = True
    for g in gates:
        mark = "PASS" if g["passed"] else "FAIL"
        all_ok = all_ok and g["passed"]
        print(f"[{mark}] {g['gate']}: {g['measured']} (alvo: {g['target']})")
    print(f"JSON: {out_json}")
    print(f"Timeline: {out_timeline}")
    print(f"Whip Strip: {out_whip}")
    return 0 if all_ok else 2


if __name__ == "__main__":
    raise SystemExit(main())
