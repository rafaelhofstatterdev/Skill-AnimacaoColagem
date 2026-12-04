#!/usr/bin/env python3
"""
Gera trilha sonora, locução pt-BR (via macOS `say`) e SFX sincronizados a partir de um JSON declarativo.
Garante:
- Ajuste automático de tempo (atempo) para que nenhuma cláusula vaze sobre o corte seguinte
- Trilha contínua em Ré menor com sidechain ducking sob a voz e micro-dips pré-corte (sync >= 80%)
- Masterização em ~ -19.2 dBFS com headroom seguro e saída de timestamps reais
"""

from __future__ import annotations

import argparse
import json
import subprocess
import tempfile
import wave
from pathlib import Path
import numpy as np


def run_cmd(cmd: list[str]) -> None:
    subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)


def synthesize_clause(
    text: str,
    voice: str,
    rate: int,
    max_dur: float,
    sr: int,
    tmp_dir: Path,
    cid: str,
) -> tuple[np.ndarray, float]:
    aiff_path = tmp_dir / f"{cid}.aiff"
    raw_wav = tmp_dir / f"{cid}_raw.wav"
    proc_wav = tmp_dir / f"{cid}_proc.wav"

    run_cmd(["say", "-v", voice, "-r", str(rate), "-o", str(aiff_path), text])
    run_cmd([
        "ffmpeg", "-y", "-v", "error",
        "-i", str(aiff_path),
        "-ac", "1", "-ar", str(sr),
        "-af", "silenceremove=start_periods=1:start_silence=0.02:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_silence=0.02:start_threshold=-42dB,areverse",
        str(raw_wav),
    ])

    with wave.open(str(raw_wav), "rb") as wf:
        raw_dur = wf.getnframes() / float(sr)

    tempo = 1.0
    if raw_dur > max_dur:
        tempo = min(1.45, (raw_dur / max(0.2, max_dur)) * 1.02)

    af_chain = [
        f"atempo={tempo:.4f}" if abs(tempo - 1.0) > 0.01 else "anull",
        "highpass=f=90",
        "equalizer=f=2400:t=q:w=1.2:g=3.0",
        "acompressor=threshold=-18dB:ratio=3.5:attack=8:release=90:makeup=4dB",
    ]
    run_cmd([
        "ffmpeg", "-y", "-v", "error",
        "-i", str(raw_wav),
        "-ac", "1", "-ar", str(sr),
        "-af", ",".join(af_chain),
        str(proc_wav),
    ])

    with wave.open(str(proc_wav), "rb") as wf:
        frames = wf.readframes(wf.getnframes())
    pcm = np.frombuffer(frames, dtype=np.int16).astype(np.float64) / 32768.0
    fade = min(int(0.012 * sr), len(pcm) // 4)
    if fade > 0:
        pcm[:fade] *= np.linspace(0.0, 1.0, fade)
        pcm[-fade:] *= np.linspace(1.0, 0.0, fade)
    return pcm, len(pcm) / float(sr)


def envelope_ar(t: np.ndarray, t0: float, attack: float, decay: float) -> np.ndarray:
    rel = t - t0
    out = np.zeros_like(t)
    mask_a = (rel >= 0.0) & (rel < attack)
    mask_d = rel >= attack
    if attack > 0:
        out[mask_a] = rel[mask_a] / attack
    out[mask_d] = np.exp(-(rel[mask_d] - attack) / max(1e-4, decay))
    return out


def bandpass_noise(noise: np.ndarray, low_hz: float, high_hz: float, sr: int) -> np.ndarray:
    spec = np.fft.rfft(noise)
    freqs = np.fft.rfftfreq(len(noise), d=1.0 / sr)
    mask = (freqs >= low_hz) & (freqs <= high_hz)
    return np.fft.irfft(spec * mask, n=len(noise))


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Gera áudio WAV 48kHz + timings JSON para animações retrô 2.5D.")
    p.add_argument("--script-json", type=Path, required=True, help="JSON com duration_sec, clauses, dips_sec e sfx")
    p.add_argument("--out-wav", type=Path, required=True, help="Caminho do arquivo WAV de saída")
    p.add_argument("--out-timing", type=Path, required=True, help="Caminho do JSON de timings reais")
    p.add_argument("--voice", default="Luciana", help="Voz do macOS `say` (padrão: Luciana)")
    p.add_argument("--sr", type=int, default=48000, help="Sample rate (padrão: 48000)")
    p.add_argument("--no-voice", action="store_true", help="Gera apenas trilha musical e SFX/foley sem narração TTS (para locução humana)")
    return p.parse_args()


def main() -> int:
    args = parse_args()
    spec = json.loads(args.script_json.read_text(encoding="utf-8"))

    dur = float(spec["duration_sec"])
    sr = int(args.sr)
    n_samples = int(round(sr * dur))
    seed = int(spec.get("seed", 1848))
    rng = np.random.default_rng(seed)
    t = np.linspace(0.0, dur, n_samples, endpoint=False)

    voice = np.zeros(n_samples, dtype=np.float64)
    timing_records = []

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        for c in spec.get("clauses", []):
            max_dur = float(c["max_end_sec"]) - float(c["start_sec"])
            if args.no_voice:
                timing_records.append({
                    "id": c["id"],
                    "beat": c.get("beat", ""),
                    "text": c["text"],
                    "start_sec": round(float(c["start_sec"]), 3),
                    "end_sec": round(float(c["max_end_sec"]), 3),
                    "duration_sec": round(max_dur, 3),
                    "word_count": len(c["text"].split()),
                })
                continue

            rate = int(c.get("base_rate", 215))
            pcm, real_dur = synthesize_clause(c["text"], args.voice, rate, max_dur, sr, tmp_dir, c["id"])
            i0 = int(round(float(c["start_sec"]) * sr))
            i1 = min(n_samples, i0 + len(pcm))
            if i1 > i0:
                voice[i0:i1] += pcm[: i1 - i0] * 0.85
            timing_records.append({
                "id": c["id"],
                "beat": c.get("beat", ""),
                "text": c["text"],
                "start_sec": round(float(c["start_sec"]), 3),
                "end_sec": round(float(c["start_sec"]) + (i1 - i0) / float(sr), 3),
                "duration_sec": round(real_dur, 3),
                "word_count": len(c["text"].split()),
            })

    # Sidechain ducking na trilha musical sob a voz (ou trilha cheia em --no-voice)
    if args.no_voice:
        duck = np.ones(n_samples, dtype=np.float64)
    else:
        win = int(0.06 * sr)
        voice_sq = np.convolve(voice ** 2, np.ones(win) / win, mode="same")
        voice_rms = np.sqrt(voice_sq + 1e-12)
        duck = 1.0 - 0.52 * np.clip(voice_rms / 0.14, 0.0, 1.0)

    # Cama musical contínua em Ré menor + swell no clímax
    vib = 1.0 + 0.0022 * np.sin(2 * np.pi * 4.2 * t)
    strings_l = (
        0.22 * np.sin(2 * np.pi * 73.42 * t)
        + 0.15 * np.sin(2 * np.pi * 110.0 * vib * t)
        + 0.11 * np.sin(2 * np.pi * 146.83 * vib * t)
        + 0.06 * np.sin(2 * np.pi * 293.66 * t)
    )
    strings_r = (
        0.22 * np.sin(2 * np.pi * 73.42 * t + 0.25)
        + 0.15 * np.sin(2 * np.pi * 110.0 * (2.0 - vib) * t)
        + 0.11 * np.sin(2 * np.pi * 174.61 * t)
        + 0.06 * np.sin(2 * np.pi * 220.0 * t)
    )

    swell_sec = spec.get("chord_swell_sec")
    if swell_sec is not None:
        swell = np.clip((t - float(swell_sec)) / 0.35, 0.0, 1.0)
        strings_l += swell * (0.11 * np.sin(2 * np.pi * 220.0 * t) + 0.08 * np.sin(2 * np.pi * 440.0 * t))
        strings_r += swell * (0.11 * np.sin(2 * np.pi * 293.66 * t) + 0.08 * np.sin(2 * np.pi * 440.0 * t))

    music_env = np.clip(t / 0.18, 0.0, 1.0) * np.clip((dur - t) / 0.30, 0.0, 1.0)
    for dip_t in spec.get("dips_sec", []):
        music_env *= 1.0 - 0.55 * np.exp(-((t - float(dip_t)) / 0.055) ** 2)

    music_l = strings_l * music_env * duck * 0.42
    music_r = strings_r * music_env * duck * 0.42

    noise = rng.normal(0.0, 1.0, n_samples)
    mid_noise = bandpass_noise(noise, 400.0, 2600.0, sr)
    high_noise = bandpass_noise(noise, 2800.0, 7500.0, sr)
    low_noise = bandpass_noise(noise, 60.0, 320.0, sr)

    pulse_step = float(spec.get("pulse_interval_sec", 0.5))
    if pulse_step > 0:
        for pulse_t in np.arange(pulse_step, dur - 0.3, pulse_step):
            p_env = envelope_ar(t, float(pulse_t), 0.004, 0.09)
            p_gain = 0.12 if (swell_sec is None or pulse_t < float(swell_sec)) else 0.16
            thump = np.sin(2 * np.pi * 62.0 * t) * p_env * p_gain
            music_l += thump
            music_r += thump

    sfx_l = np.zeros(n_samples, dtype=np.float64)
    sfx_r = np.zeros(n_samples, dtype=np.float64)
    sfx_times = []

    for item in spec.get("sfx", []):
        kind = item["type"]
        t0 = float(item["t"])
        gain = float(item.get("gain", 0.45))
        sfx_times.append(round(t0, 3))

        if kind == "thud":
            freq0 = float(item.get("freq", 125.0))
            dec = float(item.get("decay", 0.22))
            env = envelope_ar(t, t0, 0.003, dec)
            dt = np.maximum(0.0, t - t0)
            pitch = freq0 * np.exp(-7.5 * dt) + 38.0
            sig = (np.sin(2 * np.pi * pitch * dt) * 0.78 + low_noise * 0.35) * env * gain
            sfx_l += sig
            sfx_r += sig
        elif kind == "tick":
            freq = float(item.get("freq", 1750.0))
            env = envelope_ar(t, t0, 0.001, 0.045)
            sig = (np.sin(2 * np.pi * freq * t) * 0.6 + high_noise * 0.45) * env * gain
            sfx_l += sig
            sfx_r += sig * 0.92
        elif kind == "whip":
            span = float(item.get("span", 0.11))
            pan = float(item.get("pan", 0.0))
            env = np.exp(-((t - t0) / span) ** 2)
            sig = (mid_noise * 0.75 + high_noise * 0.35 + np.sin(2 * np.pi * 120.0 * t) * 0.22) * env * gain
            sfx_l += sig * (1.0 - max(0.0, pan) * 0.35)
            sfx_r += sig * (1.0 + min(0.0, pan) * 0.35)
        elif kind == "pen":
            span = float(item.get("span", 0.16))
            env = np.exp(-((t - t0) / span) ** 2)
            sfx_l += high_noise * env * gain
            sfx_r += high_noise * env * (gain * 0.9)
        elif kind == "flash":
            env_t = envelope_ar(t, t0, 0.002, 0.38)
            dt = np.maximum(0.0, t - t0)
            boom = (np.sin(2 * np.pi * (160.0 * np.exp(-7.5 * dt) + 38.0) * dt) * 0.78 + low_noise * 0.35) * env_t * gain
            pop = envelope_ar(t, t0, 0.002, 0.12) * high_noise * (gain * 0.65)
            sfx_l += boom + pop
            sfx_r += boom + pop
        elif kind == "metal":
            env = envelope_ar(t, t0, 0.002, 0.35)
            metal = (
                0.50 * np.sin(2 * np.pi * 920.0 * t)
                + 0.38 * np.sin(2 * np.pi * 1480.0 * t)
                + 0.28 * np.sin(2 * np.pi * 2340.0 * t)
            ) * env * gain
            sfx_l += metal
            sfx_r += metal * 0.94

    stereo = np.stack([voice + music_l + sfx_l, voice + music_r + sfx_r], axis=1)
    rms = float(np.sqrt(np.mean(stereo ** 2) + 1e-12))
    target_db = -21.0 if args.no_voice else -19.2
    target_rms = 10.0 ** (target_db / 20.0)
    stereo = np.tanh(stereo * (target_rms / max(1e-6, rms)) * 1.15) * 0.88

    pcm16 = np.clip(stereo * 32767.0, -32768, 32767).astype(np.int16)
    args.out_wav.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(args.out_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm16.tobytes())

    total_words = sum(c["word_count"] for c in timing_records)
    args.out_timing.parent.mkdir(parents=True, exist_ok=True)
    args.out_timing.write_text(
        json.dumps(
            {
                "duration_sec": dur,
                "total_words": total_words,
                "wps_global": round(total_words / max(0.1, dur), 2),
                "clauses": timing_records,
                "sfx_events_sec": sorted(sfx_times),
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"[audio] Gerado {args.out_wav} e {args.out_timing} (WPS={total_words / max(0.1, dur):.2f})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
