#!/usr/bin/env python3
"""
Motor reutilizável de análise determinística quadro a quadro para vídeos no estilo
Documentário Retrô 2.5D. Pode ser executado diretamente via CLI (--video, --out-dir)
ou importado por `verify_video.py`.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import re
import subprocess
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw, ImageFont


FLOW_W = 180
FLOW_H = 320


def run_cmd(cmd: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)


def parse_fps(rate_str: str) -> float:
    if "/" in rate_str:
        num, den = rate_str.split("/", 1)
        den_f = float(den)
        return float(num) / den_f if den_f else 30.0
    return float(rate_str)


def probe_video(video_path: Path) -> dict[str, Any]:
    cmd = [
        "ffprobe",
        "-v", "error",
        "-show_format",
        "-show_streams",
        "-of", "json",
        str(video_path),
    ]
    res = run_cmd(cmd)
    data = json.loads(res.stdout.decode("utf-8"))
    vstream = next((s for s in data.get("streams", []) if s.get("codec_type") == "video"), {})
    astream = next((s for s in data.get("streams", []) if s.get("codec_type") == "audio"), {})
    fmt = data.get("format", {})

    fps = parse_fps(vstream.get("avg_frame_rate") or vstream.get("r_frame_rate") or "30/1")
    duration = float(fmt.get("duration") or vstream.get("duration") or 0.0)
    nb_frames = int(vstream["nb_frames"]) if str(vstream.get("nb_frames", "")).isdigit() else int(round(duration * fps))
    width = int(vstream.get("width", 0))
    height = int(vstream.get("height", 0))

    return {
        "width": width,
        "height": height,
        "aspect_ratio": round(width / height, 4) if height else 0.0,
        "fps": round(fps, 4),
        "duration_sec": round(duration, 3),
        "nb_frames_reported": nb_frames,
        "video_codec": vstream.get("codec_name", ""),
        "audio_codec": astream.get("codec_name", ""),
        "audio_sample_rate": int(astream.get("sample_rate", 0)) if astream.get("sample_rate") else 0,
        "bitrate_kbps": int(int(fmt.get("bit_rate", 0)) / 1000) if fmt.get("bit_rate") else 0,
    }


def decode_scaled_frames(video_path: Path, target_w: int, target_h: int) -> np.ndarray:
    cmd = [
        "ffmpeg",
        "-v", "error",
        "-i", str(video_path),
        "-vf", f"scale={target_w}:{target_h}:flags=area",
        "-f", "rawvideo",
        "-pix_fmt", "rgb24",
        "-",
    ]
    res = run_cmd(cmd)
    raw = res.stdout
    frame_bytes = target_w * target_h * 3
    n_frames = len(raw) // frame_bytes
    arr = np.frombuffer(raw[: n_frames * frame_bytes], dtype=np.uint8)
    return arr.reshape((n_frames, target_h, target_w, 3))


def parse_vtt_time(ts_str: str) -> float:
    parts = ts_str.strip().replace(",", ".").split(":")
    if len(parts) == 3:
        h, m, s = parts
        return int(h) * 3600 + int(m) * 60 + float(s)
    if len(parts) == 2:
        m, s = parts
        return int(m) * 60 + float(s)
    return float(parts[0])


def analyze_vtt_script(vtt_path: Path, duration_sec: float) -> dict[str, Any]:
    if not vtt_path.exists():
        return {"has_subtitles": False}

    text = vtt_path.read_text(encoding="utf-8", errors="ignore")
    blocks = re.split(r"\n\s*\n", text)
    cues: list[dict[str, Any]] = []
    seen_texts: set[str] = set()

    for blk in blocks:
        lines = [ln.strip() for ln in blk.splitlines() if ln.strip()]
        ts_idx = next((i for i, ln in enumerate(lines) if "-->" in ln), None)
        if ts_idx is None:
            continue
        ts_raw = lines[ts_idx].split(" align:")[0].strip()
        start_s, end_s = [parse_vtt_time(p) for p in ts_raw.split("-->")]
        caption = re.sub(r"<[^>]+>", "", " ".join(lines[ts_idx + 1 :])).strip()
        caption = re.sub(r"\s+", " ", caption)
        if not caption:
            continue
        key = f"{round(start_s, 2)}|{caption}"
        if key in seen_texts:
            continue
        seen_texts.add(key)
        words = re.findall(r"[A-Za-z0-9À-ÖØ-öø-ÿ'’-]+", caption)
        dur = max(0.05, end_s - start_s)
        cues.append({
            "idx": len(cues) + 1,
            "start_sec": round(start_s, 3),
            "end_sec": round(end_s, 3),
            "duration_sec": round(dur, 3),
            "word_count": len(words),
            "wps": round(len(words) / dur, 2),
            "text": caption,
        })

    full_text = " ".join(c["text"] for c in cues)
    all_words = re.findall(r"[A-Za-z0-9À-ÖØ-öø-ÿ'’-]+", full_text)
    sentences = [s.strip() for s in re.split(r"[.!?]+", full_text) if s.strip()]
    clauses = [s.strip() for s in re.split(r"[.!?,;—–-]+", full_text) if s.strip()]
    pauses = [round(max(0.0, cues[i]["start_sec"] - cues[i - 1]["end_sec"]), 3) for i in range(1, len(cues))]
    spoken_span = (cues[-1]["end_sec"] - cues[0]["start_sec"]) if cues else duration_sec

    return {
        "has_subtitles": True,
        "cue_count": len(cues),
        "total_words": len(all_words),
        "wps_total_duration": round(len(all_words) / max(0.1, duration_sec), 2),
        "wps_spoken_span": round(len(all_words) / max(0.1, spoken_span), 2),
        "sentence_count": len(sentences),
        "words_per_sentence": round(len(all_words) / max(1, len(sentences)), 2),
        "clause_count": len(clauses),
        "words_per_clause": round(len(all_words) / max(1, len(clauses)), 2),
        "avg_pause_sec": round(float(np.mean(pauses)), 3) if pauses else 0.0,
        "full_transcript": full_text,
        "cues": cues,
    }


def phase_corr_block_batch(
    cur_blocks: np.ndarray,
    prev_blocks: np.ndarray,
    hann_2d: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    k, bh, bw = cur_blocks.shape
    a = (prev_blocks - prev_blocks.mean(axis=(1, 2), keepdims=True)) * hann_2d
    b = (cur_blocks - cur_blocks.mean(axis=(1, 2), keepdims=True)) * hann_2d

    fa = np.fft.fft2(a, axes=(1, 2))
    fb = np.fft.fft2(b, axes=(1, 2))
    cross = fb * np.conj(fa)
    mag = np.abs(cross)
    norm_cross = np.where(mag > 1e-7, cross / (mag + 1e-7), 0.0)
    corr = np.fft.ifft2(norm_cross, axes=(1, 2)).real

    dx_out = np.zeros(k, dtype=np.float32)
    dy_out = np.zeros(k, dtype=np.float32)

    for i in range(k):
        c = corr[i]
        flat_idx = int(np.argmax(c))
        py, px = divmod(flat_idx, bw)
        ym, yp = (py - 1) % bh, (py + 1) % bh
        xm, xp = (px - 1) % bw, (px + 1) % bw

        denom_y = 2.0 * (c[ym, px] - 2.0 * c[py, px] + c[yp, px])
        sub_y = float(np.clip((c[ym, px] - c[yp, px]) / denom_y, -0.5, 0.5)) if abs(denom_y) > 1e-7 else 0.0
        denom_x = 2.0 * (c[py, xm] - 2.0 * c[py, px] + c[py, xp])
        sub_x = float(np.clip((c[py, xm] - c[py, xp]) / denom_x, -0.5, 0.5)) if abs(denom_x) > 1e-7 else 0.0

        sy = py + sub_y
        sx = px + sub_x
        if sy > bh / 2.0:
            sy -= bh
        if sx > bw / 2.0:
            sx -= bw
        dx_out[i] = sx
        dy_out[i] = sy

    return dx_out, dy_out


def compute_camera_and_parallax(
    frames_flow_rgb: np.ndarray,
    orig_w: int,
    orig_h: int,
    fps: float,
) -> dict[str, Any]:
    n, h, w, _ = frames_flow_rgb.shape
    gray = (
        0.2126 * frames_flow_rgb[..., 0]
        + 0.7152 * frames_flow_rgb[..., 1]
        + 0.0722 * frames_flow_rgb[..., 2]
    ).astype(np.float32)

    bh = h // 3
    bw = w // 3
    row_slices = [slice(r * bh, (r + 1) * bh) for r in range(3)]
    col_slices = [slice(c * bw, (c + 1) * bw) for c in range(3)]

    hann_2d = (np.hanning(bh).astype(np.float32)[:, None] * np.hanning(bw).astype(np.float32)[None, :])[None, :, :]
    cx_frame, cy_frame = w / 2.0, h / 2.0
    rx = np.zeros(9, dtype=np.float32)
    ry = np.zeros(9, dtype=np.float32)
    idx_b = 0
    for r in range(3):
        for c in range(3):
            rx[idx_b] = (c + 0.5) * bw - cx_frame
            ry[idx_b] = (r + 0.5) * bh - cy_frame
            idx_b += 1
    r2_sum = float(np.sum(rx ** 2 + ry ** 2))
    scale_x = orig_w / w
    scale_y = orig_h / h

    n_pairs = max(0, n - 1)
    cam_pan_x_px_s = np.zeros(n_pairs, dtype=np.float32)
    cam_pan_y_px_s = np.zeros(n_pairs, dtype=np.float32)
    zoom_pct_s = np.zeros(n_pairs, dtype=np.float32)
    rot_deg_s = np.zeros(n_pairs, dtype=np.float32)
    parallax_std_px = np.zeros(n_pairs, dtype=np.float32)
    global_speed_px_s = np.zeros(n_pairs, dtype=np.float32)

    def extract_blocks(img_2d: np.ndarray) -> np.ndarray:
        blocks = np.empty((9, bh, bw), dtype=np.float32)
        k = 0
        for rs in row_slices:
            for cs in col_slices:
                blocks[k] = img_2d[rs, cs]
                k += 1
        return blocks

    prev_blocks = extract_blocks(gray[0])
    for t in range(1, n):
        cur_blocks = extract_blocks(gray[t])
        vx, vy = phase_corr_block_batch(cur_blocks, prev_blocks, hann_2d)

        med_vx = float(np.median(vx))
        med_vy = float(np.median(vy))
        dvx = vx - med_vx
        dvy = vy - med_vy

        k_zoom = float(np.sum(dvx * rx + dvy * ry) / r2_sum)
        theta_rad = float(np.sum(-dvx * ry + dvy * rx) / r2_sum)

        res_x = (dvx - (k_zoom * rx - theta_rad * ry)) * scale_x
        res_y = (dvy - (k_zoom * ry + theta_rad * rx)) * scale_y
        res_mag = np.sqrt(res_x ** 2 + res_y ** 2)

        pan_x_s = -med_vx * scale_x * fps
        pan_y_s = -med_vy * scale_y * fps
        idx = t - 1
        cam_pan_x_px_s[idx] = pan_x_s
        cam_pan_y_px_s[idx] = pan_y_s
        zoom_pct_s[idx] = k_zoom * 100.0 * fps
        rot_deg_s[idx] = float(np.degrees(theta_rad) * fps)
        parallax_std_px[idx] = float(np.std(res_mag))
        global_speed_px_s[idx] = float(math.hypot(pan_x_s, pan_y_s))
        prev_blocks = cur_blocks

    return {
        "cam_pan_x_px_s": cam_pan_x_px_s,
        "cam_pan_y_px_s": cam_pan_y_px_s,
        "zoom_pct_s": zoom_pct_s,
        "rot_deg_s": rot_deg_s,
        "parallax_std_px": parallax_std_px,
        "global_speed_px_s": global_speed_px_s,
    }


def detect_whip_peaks(cam: dict[str, np.ndarray], mads: np.ndarray, fps: float) -> list[dict[str, Any]]:
    speed = cam["global_speed_px_s"]
    pan_x = cam["cam_pan_x_px_s"]
    pan_y = cam["cam_pan_y_px_s"]
    zoom = cam["zoom_pct_s"]
    if len(speed) < 5:
        return []

    thresh_speed = max(float(np.mean(speed) + 2.0 * np.std(speed)), 25.0 * fps)
    thresh_mad = float(np.mean(mads) + 2.0 * np.std(mads))

    peaks: list[dict[str, Any]] = []
    min_dist = max(4, int(round(0.25 * fps)))
    i = 1
    while i < len(speed) - 1:
        is_local = (speed[i] >= speed[i - 1]) and (speed[i] >= speed[i + 1])
        is_strong = (speed[i] > thresh_speed) or (mads[i] > thresh_mad and speed[i] > 12.0 * fps)
        if is_local and is_strong:
            if peaks and (i - peaks[-1]["peak_frame"]) < min_dist:
                if speed[i] > peaks[-1]["peak_speed_px_s"]:
                    peaks.pop()
                else:
                    i += 1
                    continue
            px_v, py_v, z_v = float(pan_x[i]), float(pan_y[i]), float(zoom[i])
            if abs(z_v) * 6.0 > max(abs(px_v), abs(py_v)) and abs(z_v) > 25.0:
                direction = "zoom_in" if z_v > 0 else "zoom_out"
            elif abs(px_v) >= abs(py_v):
                direction = "right" if px_v > 0 else "left"
            else:
                direction = "down" if py_v > 0 else "up"

            peaks.append({
                "peak_frame": int(i + 1),
                "peak_sec": round((i + 1) / fps, 3),
                "peak_speed_px_s": round(float(speed[i]), 1),
                "peak_mad": round(float(mads[i]), 2),
                "pan_x_px_s": round(px_v, 1),
                "pan_y_px_s": round(py_v, 1),
                "zoom_pct_s": round(z_v, 1),
                "direction": direction,
            })
            i += min_dist
            continue
        i += 1

    return peaks


def autocorr_lags(series: np.ndarray, max_lag: int = 6) -> dict[str, float]:
    if len(series) <= max_lag + 2:
        return {f"lag_{k}": 0.0 for k in range(1, max_lag + 1)}
    x = series.astype(np.float64) - np.mean(series)
    denom = float(np.sum(x * x))
    if denom < 1e-9:
        return {f"lag_{k}": 0.0 for k in range(1, max_lag + 1)}
    return {f"lag_{k}": round(float(np.sum(x[:-k] * x[k:])) / denom, 3) for k in range(1, max_lag + 1)}


def analyze_cadence_and_boil(mads: np.ndarray, lap_frames: np.ndarray) -> dict[str, Any]:
    if len(mads) < 6:
        return {"dominant_cadence": "too_short"}
    hold_pct = float((mads < 1.2).mean() * 100.0)
    mad_acf = autocorr_lags(mads, 6)
    hf_diff = np.abs(np.diff(lap_frames, axis=0)).mean(axis=(1, 2))
    hf_acf = autocorr_lags(hf_diff, 6)

    if hold_pct > 55.0:
        dom = "hold_or_static"
    elif mad_acf["lag_3"] > mad_acf["lag_1"] + 0.12:
        dom = "posterized_10_12fps"
    else:
        dom = "smooth_or_hybrid"

    return {
        "mean_mad": round(float(mads.mean()), 2),
        "median_mad": round(float(np.median(mads)), 2),
        "hold_pct": round(hold_pct, 1),
        "mad_autocorr": mad_acf,
        "hf_boil_autocorr": hf_acf,
        "dominant_cadence": dom,
    }


def compute_laplacian_series(frames_flow_rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    gray = (
        0.2126 * frames_flow_rgb[..., 0]
        + 0.7152 * frames_flow_rgb[..., 1]
        + 0.0722 * frames_flow_rgb[..., 2]
    ).astype(np.float32)
    lap = (
        -4.0 * gray[:, 1:-1, 1:-1]
        + gray[:, :-2, 1:-1]
        + gray[:, 2:, 1:-1]
        + gray[:, 1:-1, :-2]
        + gray[:, 1:-1, 2:]
    )
    return lap[:, ::2, ::2], np.var(lap, axis=(1, 2))


def compute_color_hist(frame_rgb: np.ndarray, bins: int = 8) -> np.ndarray:
    q = (frame_rgb.astype(np.int32) * bins) // 256
    flat = q[..., 0] * (bins * bins) + q[..., 1] * bins + q[..., 2]
    hist = np.bincount(flat.ravel(), minlength=bins ** 3).astype(np.float32)
    s = hist.sum()
    return hist / s if s > 0 else hist


def dominant_hex_colors(frame_rgb: np.ndarray, k: int = 6) -> list[dict[str, Any]]:
    img = Image.fromarray(frame_rgb).resize((96, 170), Image.Resampling.BILINEAR)
    quant = img.quantize(colors=k, method=Image.Quantize.MEDIANCUT)
    palette = quant.getpalette()[: k * 3]
    counts = np.bincount(np.array(quant).ravel(), minlength=k)
    total = float(counts.sum()) or 1.0
    out = []
    for idx in np.argsort(-counts):
        if counts[idx] == 0:
            continue
        r, g, b = palette[idx * 3 : idx * 3 + 3]
        out.append({"hex": f"#{r:02X}{g:02X}{b:02X}", "share": round(float(counts[idx] / total), 3)})
    return out


def frame_light_metrics(frame_rgb: np.ndarray, lap_var: float) -> dict[str, float]:
    f = frame_rgb.astype(np.float32)
    h, w, _ = f.shape
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
    p5 = float(np.percentile(luma, 5))
    p95 = float(np.percentile(luma, 95))

    ch, cw = max(1, int(round(0.20 * h))), max(1, int(round(0.20 * w)))
    corners = np.concatenate([
        luma[:ch, :cw].ravel(),
        luma[:ch, -cw:].ravel(),
        luma[-ch:, :cw].ravel(),
        luma[-ch:, -cw:].ravel(),
    ])
    center_luma = float(luma[int(0.30 * h) : int(0.70 * h), int(0.30 * w) : int(0.70 * w)].mean())
    vignette_ratio = float(corners.mean()) / max(1.0, center_luma)

    # Paleta do @urafazitos (2026-12-12): nada de azul e nada de branco puro.
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    sat = (mx - mn) / np.maximum(mx, 1.0)
    blue = (b > r + 18) & (b >= g) & (sat > 0.25) & (mx > 40)
    pure_white = (mn >= 250)

    return {
        "luma_mean": round(float(luma.mean()), 2),
        "luma_p5": round(p5, 2),
        "luma_p95": round(p95, 2),
        "contrast_range": round(p95 - p5, 2),
        "shadow_crush_pct": round(float((luma < 25.0).mean() * 100.0), 2),
        "warm_cool_rb": round(float((r - b).mean()), 2),
        "vignette_corner_to_center_ratio": round(vignette_ratio, 3),
        "laplacian_var": round(float(lap_var), 2),
        "blue_pct": round(float(blue.mean() * 100.0), 3),
        "pure_white_pct": round(float(pure_white.mean() * 100.0), 3),
    }


def segment_beats(
    frames_rgb: np.ndarray,
    cam: dict[str, Any],
    whip_peaks: list[dict[str, Any]],
    lap_vars: np.ndarray,
    fps: float,
) -> tuple[list[dict[str, Any]], np.ndarray]:
    n = len(frames_rgb)
    mads = np.zeros(max(0, n - 1), dtype=np.float32)
    hist_diffs = np.zeros(max(0, n - 1), dtype=np.float32)
    hists = [compute_color_hist(frames_rgb[0])]

    for i in range(1, n):
        mads[i - 1] = float(np.abs(frames_rgb[i].astype(np.int16) - frames_rgb[i - 1].astype(np.int16)).mean())
        cur_hist = compute_color_hist(frames_rgb[i])
        hist_diffs[i - 1] = float(0.5 * np.abs(cur_hist - hists[-1]).sum())
        hists.append(cur_hist)

    min_gap_frames = max(6, int(round(0.25 * fps)))
    candidates: list[tuple[int, str]] = [(0, "start")]
    for idx in range(len(mads)):
        f_idx = idx + 1
        mad, hdiff = float(mads[idx]), float(hist_diffs[idx])
        if (hdiff > 0.30 and mad > 12.0) or (hdiff > 0.44 and mad > 7.5) or (mad > 38.0):
            candidates.append((f_idx, "hard_cut"))

    for wp in whip_peaks:
        pf = wp["peak_frame"]
        pre, post = max(0, pf - 6), min(n - 1, pf + 6)
        if float(0.5 * np.abs(hists[post] - hists[pre]).sum()) > 0.28:
            candidates.append((pf, f"whip_{wp['direction']}"))

    candidates.sort(key=lambda x: x[0])
    cut_frames: list[tuple[int, str]] = [candidates[0]]
    for f_idx, kind in candidates[1:]:
        if f_idx - cut_frames[-1][0] < min_gap_frames:
            if kind == "hard_cut" and cut_frames[-1][1].startswith("whip"):
                cut_frames[-1] = (f_idx, f"{cut_frames[-1][1]}+cut")
            continue
        cut_frames.append((f_idx, kind))

    n_pairs = len(mads)
    beats: list[dict[str, Any]] = []
    for b_idx, (start_f, trans_type) in enumerate(cut_frames):
        end_f = (cut_frames[b_idx + 1][0] - 1) if (b_idx + 1 < len(cut_frames)) else (n - 1)
        mid_f = (start_f + end_f) // 2
        sl_end = min(n_pairs, max(start_f + 1, end_f))
        sl_start = min(start_f, max(0, sl_end - 1))
        sl = slice(sl_start, sl_end)

        beats.append({
            "beat_id": b_idx + 1,
            "entry_transition": trans_type,
            "start_frame": int(start_f),
            "end_frame": int(end_f),
            "mid_frame": int(mid_f),
            "start_sec": round(start_f / fps, 3),
            "end_sec": round((end_f + 1) / fps, 3),
            "duration_sec": round((end_f - start_f + 1) / fps, 3),
            "camera": {
                "mean_speed_px_s": round(float(np.mean(cam["global_speed_px_s"][sl])), 1) if n_pairs else 0.0,
                "max_speed_px_s": round(float(np.max(cam["global_speed_px_s"][sl])), 1) if n_pairs else 0.0,
                "mean_parallax_std_px": round(float(np.mean(cam["parallax_std_px"][sl])), 2) if n_pairs else 0.0,
            },
            "light": frame_light_metrics(frames_rgb[mid_f], float(lap_vars[mid_f])),
            "palette": dominant_hex_colors(frames_rgb[mid_f], k=6),
        })

    return beats, mads


def analyze_audio_design(video_path: Path, event_secs: list[float]) -> dict[str, Any]:
    cmd = ["ffmpeg", "-v", "error", "-i", str(video_path), "-ac", "1", "-ar", "16000", "-f", "s16le", "-"]
    try:
        res = run_cmd(cmd)
    except subprocess.CalledProcessError:
        return {"has_audio": False}

    pcm = np.frombuffer(res.stdout, dtype=np.int16).astype(np.float32) / 32768.0
    if len(pcm) < 1600:
        return {"has_audio": False}

    win_50 = 800
    n_bins = len(pcm) // win_50
    rms_50 = np.sqrt(np.mean(pcm[: n_bins * win_50].reshape((n_bins, win_50)) ** 2, axis=1) + 1e-12)
    db_50 = 20.0 * np.log10(rms_50)
    silent_mask = db_50 < -38.0

    onsets_sec: list[float] = []
    for i in range(1, len(db_50)):
        if db_50[i] - db_50[i - 1] >= 3.5 and db_50[i] > -26.0:
            t_s = round(i * 0.05, 2)
            if not onsets_sec or (t_s - onsets_sec[-1]) >= 0.15:
                onsets_sec.append(t_s)

    non_zero_events = [e for e in event_secs if e > 0.1]
    synced = sum(1 for ev in non_zero_events if any(abs(ev - o) <= 0.20 for o in onsets_sec))
    sync_pct = round(synced / max(1, len(non_zero_events)) * 100.0, 1) if non_zero_events else None

    return {
        "has_audio": True,
        "mean_dbfs": round(float(db_50.mean()), 2),
        "max_dbfs": round(float(db_50.max()), 2),
        "dynamic_range_db": round(float(np.percentile(db_50, 95) - np.percentile(db_50, 10)), 2),
        "silence_pct_lt_neg38": round(float(silent_mask.mean() * 100.0), 1),
        "onset_count": len(onsets_sec),
        "onsets_sec": onsets_sec,
        "visual_event_to_onset_sync_pct": sync_pct,
    }


def extract_exact_frames(video_path: Path, frame_indices: list[int], orig_w: int, orig_h: int) -> dict[int, Image.Image]:
    unique_sorted = sorted(set(i for i in frame_indices if i >= 0))
    if not unique_sorted:
        return {}
    needed = set(unique_sorted)
    max_idx = unique_sorted[-1]
    cmd = ["ffmpeg", "-v", "error", "-i", str(video_path), "-frames:v", str(max_idx + 1), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    assert proc.stdout is not None
    frame_bytes = orig_w * orig_h * 3
    out: dict[int, Image.Image] = {}
    idx = 0
    while idx <= max_idx:
        chunk = proc.stdout.read(frame_bytes)
        if len(chunk) < frame_bytes:
            break
        if idx in needed:
            arr = np.frombuffer(chunk, dtype=np.uint8).reshape((orig_h, orig_w, 3)).copy()
            out[idx] = Image.fromarray(arr)
        idx += 1
    proc.stdout.close()
    proc.wait()
    return out


def get_font(size: int = 14) -> ImageFont.ImageFont:
    for c in [
        "/System/Library/Fonts/Supplemental/Menlo.ttc",
        "/System/Library/Fonts/Menlo.ttc",
        "/System/Library/Fonts/Helvetica.ttc",
    ]:
        if os.path.exists(c):
            try:
                return ImageFont.truetype(c, size=size)
            except Exception:
                pass
    return ImageFont.load_default()


def build_grid_image(
    cells: list[tuple[Image.Image, str]],
    cols: int,
    cell_w: int,
    title: str,
    out_path: Path,
) -> None:
    if not cells:
        return
    font = get_font(12)
    title_font = get_font(18)
    sample_w, sample_h = cells[0][0].size
    cell_h = int(round(cell_w * sample_h / max(1, sample_w)))
    header_h, pad, top_banner = 24, 8, 38
    rows = math.ceil(len(cells) / cols)
    canvas = Image.new("RGB", (cols * cell_w + (cols + 1) * pad, top_banner + rows * (cell_h + header_h + pad) + pad), (14, 15, 18))
    draw = ImageDraw.Draw(canvas)
    draw.text((pad, 9), title, fill=(238, 226, 200), font=title_font)

    for idx, (img, label) in enumerate(cells):
        r, c = divmod(idx, cols)
        x = pad + c * (cell_w + pad)
        y = top_banner + r * (cell_h + header_h + pad)
        draw.rectangle([x, y, x + cell_w, y + header_h], fill=(28, 30, 36))
        draw.text((x + 5, y + 5), label, fill=(230, 232, 238), font=font)
        canvas.paste(img.resize((cell_w, cell_h), Image.Resampling.LANCZOS), (x, y + header_h))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, format="PNG", optimize=True)


def run_full_analysis(video_path: Path, vtt_path: Path | None = None) -> tuple[dict[str, Any], np.ndarray, np.ndarray, dict[str, Any], np.ndarray]:
    tech = probe_video(video_path)
    fps = tech["fps"] or 30.0
    orig_w, orig_h = tech["width"], tech["height"]

    frames_flow = decode_scaled_frames(video_path, FLOW_W, FLOW_H)
    n_frames = len(frames_flow)
    tech["nb_frames_decoded"] = n_frames

    cam = compute_camera_and_parallax(frames_flow, orig_w, orig_h, fps)
    lap_sub, lap_vars = compute_laplacian_series(frames_flow)

    raw_mads = np.zeros(max(0, n_frames - 1), dtype=np.float32)
    for i in range(1, n_frames):
        raw_mads[i - 1] = float(np.abs(frames_flow[i].astype(np.int16) - frames_flow[i - 1].astype(np.int16)).mean())

    whip_peaks = detect_whip_peaks(cam, raw_mads, fps)
    beats, mads = segment_beats(frames_flow, cam, whip_peaks, lap_vars, fps)
    cadence = analyze_cadence_and_boil(mads, lap_sub)

    durations = [b["duration_sec"] for b in beats]
    event_secs = sorted(set([b["start_sec"] for b in beats] + [w["peak_sec"] for w in whip_peaks]))
    audio_stats = analyze_audio_design(video_path, event_secs)
    script_stats = analyze_vtt_script(vtt_path, tech["duration_sec"]) if vtt_path else {"has_subtitles": False}

    metrics = {
        "technical": tech,
        "script": script_stats,
        "editing": {
            "beat_count": len(beats),
            "asl_sec": round(float(np.mean(durations)), 3),
            "beats_per_10s": round(len(beats) / max(0.1, tech["duration_sec"] / 10.0), 2),
        },
        "camera_global": {
            "median_speed_px_s": round(float(np.median(cam["global_speed_px_s"])), 1),
            "p90_speed_px_s": round(float(np.percentile(cam["global_speed_px_s"], 90)), 1),
            "max_speed_px_s": round(float(np.max(cam["global_speed_px_s"])), 1),
            "mean_parallax_std_px": round(float(np.mean(cam["parallax_std_px"])), 2),
            "p90_parallax_std_px": round(float(np.percentile(cam["parallax_std_px"], 90)), 2),
            "whip_peak_count": len(whip_peaks),
            "whip_peaks": whip_peaks,
        },
        "cadence": cadence,
        "global_light": {
            "mean_luma": round(float(np.mean([b["light"]["luma_mean"] for b in beats])), 2),
            "mean_contrast_range": round(float(np.mean([b["light"]["contrast_range"] for b in beats])), 2),
            "mean_warm_cool_rb": round(float(np.mean([b["light"]["warm_cool_rb"] for b in beats])), 2),
            "mean_vignette_ratio": round(float(np.mean([b["light"]["vignette_corner_to_center_ratio"] for b in beats])), 3),
            "mean_laplacian_var": round(float(np.mean([b["light"]["laplacian_var"] for b in beats])), 2),
            "max_blue_pct": round(float(np.max([b["light"].get("blue_pct", 0.0) for b in beats])), 3),
            "max_pure_white_pct": round(float(np.max([b["light"].get("pure_white_pct", 0.0) for b in beats])), 3),
        },
        "audio": audio_stats,
        "beats": beats,
    }
    return metrics, frames_flow, lap_vars, cam, mads


def main() -> int:
    p = argparse.ArgumentParser(description="Analisa um vídeo de referência quadro a quadro.")
    p.add_argument("--video", type=Path, required=True)
    p.add_argument("--vtt", type=Path, default=None)
    p.add_argument("--out-dir", type=Path, required=True)
    args = p.parse_args()

    args.out_dir.mkdir(parents=True, exist_ok=True)
    metrics, frames_flow, lap_vars, cam, mads = run_full_analysis(args.video, args.vtt)
    (args.out_dir / "metrics.json").write_text(json.dumps(metrics, ensure_ascii=False, indent=2), encoding="utf-8")

    tech = metrics["technical"]
    fps = tech["fps"] or 30.0
    n_frames = tech["nb_frames_decoded"]
    step_05 = max(1, int(round(0.5 * fps)))
    tl_indices = list(range(0, n_frames, step_05))[:40]
    full_frames = extract_exact_frames(args.video, tl_indices, tech["width"], tech["height"])
    tl_cells = []
    for f_idx in tl_indices:
        p_idx = min(max(0, f_idx - 1), len(cam["cam_pan_x_px_s"]) - 1)
        lm = frame_light_metrics(frames_flow[f_idx], float(lap_vars[f_idx]))
        lbl = f"t={f_idx/fps:04.1f}s F{f_idx:04d} | p({cam['cam_pan_x_px_s'][p_idx]:+.0f},{cam['cam_pan_y_px_s'][p_idx]:+.0f}) | Y:{lm['luma_mean']:.0f} v:{lm['vignette_corner_to_center_ratio']:.2f}"
        tl_cells.append((full_frames[f_idx], lbl))
    build_grid_image(tl_cells, cols=4, cell_w=360, title=f"{args.video.stem} — Timeline 0.5s", out_path=args.out_dir / "timeline_05s.png")
    print(f"[analyze_reference] Salvo {args.out_dir / 'metrics.json'} e timeline_05s.png")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
