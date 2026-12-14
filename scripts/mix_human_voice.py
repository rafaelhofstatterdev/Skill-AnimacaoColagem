#!/usr/bin/env python3
"""
Transcreve narração humana com timestamps por palavra (mlx_whisper / faster-whisper),
gera blocos karaokê estritamente de 1 linha (`subtitlesData.ts`) e mixa:
- voz humana limpa (~ -16.8 dBFS com corte de silêncio inicial e ajuste opcional de velocidade)
- trilha atmosférica contínua em Ré menor com sidechain ducking
- SFX / foley sincronizados aos beat_starts (`--calm-sfx` padrão desde 2026-12-14, ou `--energetic-sfx`).
"""

from __future__ import annotations

import argparse
import json
import math
import subprocess
import tempfile
import wave
from pathlib import Path
import numpy as np


def probe_duration_sec(audio_path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(audio_path),
        ],
        text=True,
    ).strip()
    return float(out)


def parse_csv_floats(raw: str) -> list[float]:
    if not raw.strip():
        return []
    return [float(x.strip()) for x in raw.split(",") if x.strip()]


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Transcreve voz humana (1-linha karaokê) e mixa trilha + SFX 2.5D.")
    p.add_argument("--audio", type=Path, required=True, help="Arquivo de áudio/vídeo com a narração humana")
    p.add_argument("--beat-starts", required=True, help="Lista CSV de tempos (s) de início dos beats (ex: 0,4.5,9.4,...)")
    p.add_argument("--out-wav", type=Path, required=True, help="WAV 48kHz stereo final mixado")
    p.add_argument("--out-ts", type=Path, required=True, help="Arquivo TypeScript de saída com KARAOKE_LINES")
    p.add_argument("--out-json", type=Path, default=None, help="JSON opcional com words + lines (também lido com --skip-stt)")
    p.add_argument("--flashes", default="", help="Lista CSV opcional de tempos (s) de flash")
    p.add_argument("--duration", type=float, default=None, help="Duração alvo em segundos (padrão: arredondado para 12fps acima do áudio)")
    p.add_argument("--trim-start", type=float, default=0.0, help="Segundos iniciais de silêncio a cortar da gravação (padrão: 0.0)")
    p.add_argument("--speed", type=float, default=1.0, help="Fator de velocidade atempo na voz e timestamps (ex: 1.13 para <= 89s)")
    p.add_argument("--calm-sfx", dest="calm_sfx", action="store_true", default=True, help="SFX suaves sem whips altos (padrão 2026-12-14)")
    p.add_argument("--energetic-sfx", dest="calm_sfx", action="store_false", help="SFX legados com whip + micro-dip forte")
    p.add_argument("--skip-stt", action="store_true", help="Pula Whisper e reutiliza words de --out-json já auditado")
    p.add_argument("--fps", type=int, default=30, help="FPS do master de vídeo (padrão: 30)")
    p.add_argument("--sr", type=int, default=48000, help="Sample rate (padrão: 48000)")
    p.add_argument("--language", default="pt", help="Idioma do Whisper (padrão: pt)")
    p.add_argument("--whisper-repo", default="mlx-community/whisper-large-v3-turbo", help="Modelo mlx_whisper ou faster-whisper")
    p.add_argument("--max-chars", type=int, default=23, help="Máximo de caracteres por linha karaokê (padrão: 23)")
    p.add_argument("--max-words", type=int, default=4, help="Máximo de palavras por linha karaokê (padrão: 4)")
    return p.parse_args()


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


def transcribe_words(audio_path: Path, language: str, repo: str, trim_start: float = 0.0, speed: float = 1.0) -> list[dict]:
    words: list[dict] = []
    with tempfile.TemporaryDirectory() as tmp:
        stt_src = audio_path
        if trim_start > 0.0:
            stt_wav = Path(tmp) / "stt_trimmed.wav"
            subprocess.run(
                ["ffmpeg", "-y", "-v", "error", "-ss", f"{trim_start:.6f}", "-i", str(audio_path), "-ac", "1", "-ar", "16000", str(stt_wav)],
                check=True,
            )
            stt_src = stt_wav

        try:
            import mlx_whisper  # type: ignore

            print(f"[stt] Transcrevendo via mlx_whisper ({repo})...")
            res = mlx_whisper.transcribe(
                str(stt_src),
                path_or_hf_repo=repo,
                language=language,
                word_timestamps=True,
            )
            for seg in res.get("segments", []):
                for w in seg.get("words", []):
                    txt = (w.get("word") or "").strip()
                    if txt:
                        st = max(0.02, float(w["start"]) / speed)
                        en = max(st + 0.04, float(w["end"]) / speed)
                        words.append({"text": txt, "start": round(st, 3), "end": round(en, 3)})
        except ImportError:
            from faster_whisper import WhisperModel  # type: ignore

            fw_model = repo.split("/")[-1].replace("faster-whisper-", "").replace("whisper-", "")
            print(f"[stt] mlx_whisper ausente; transcrevendo via faster_whisper ({fw_model})...")
            model = WhisperModel(fw_model, compute_type="int8")
            # PCM via ffmpeg: evita incompatibilidades do PyAV (ex.: Windows) ao abrir o arquivo
            _pcm = np.frombuffer(
                subprocess.run(
                    ["ffmpeg", "-v", "error", "-i", str(stt_src), "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                    stdout=subprocess.PIPE,
                    check=True,
                ).stdout,
                np.int16,
            ).astype(np.float32) / 32768.0
            segments, _ = model.transcribe(_pcm, language=language, word_timestamps=True)
            for seg in segments:
                for w in (seg.words or []):
                    txt = (w.word or "").strip()
                    if txt:
                        st = max(0.02, float(w.start) / speed)
                        en = max(st + 0.04, float(w.end) / speed)
                        words.append({"text": txt, "start": round(st, 3), "end": round(en, 3)})

    for i in range(1, len(words)):
        if words[i]["start"] < words[i - 1]["end"]:
            mid = round(0.5 * (words[i]["start"] + words[i - 1]["end"]), 3)
            words[i - 1]["end"] = max(round(words[i - 1]["start"] + 0.04, 3), mid)
            words[i]["start"] = mid
            words[i]["end"] = max(round(words[i]["start"] + 0.04, 3), words[i]["end"])
    return words


def build_single_line_chunks(words: list[dict], max_chars: int, max_words: int) -> list[dict]:
    lines: list[dict] = []
    cur: list[dict] = []

    def flush() -> None:
        nonlocal cur
        if not cur:
            return
        lines.append({
            "start": cur[0]["start"],
            "end": cur[-1]["end"],
            "words": cur,
        })
        cur = []

    for w in words:
        if cur:
            prev = cur[-1]
            gap = w["start"] - prev["end"]
            cand_text = " ".join(x["text"] for x in cur) + " " + w["text"]
            prev_hard = prev["text"].endswith((".", "?", "!", ":", ";"))
            prev_soft = prev["text"].endswith(",")
            if (
                prev_hard
                or gap >= 0.28
                or len(cand_text) > max_chars
                or len(cur) >= max_words
                or (prev_soft and len(cur) >= 2)
            ):
                flush()
        cur.append(w)
    flush()
    return lines


def write_subtitles_ts(lines: list[dict], out_ts: Path) -> None:
    out_ts.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(lines, ensure_ascii=False, indent=2)
    content = (
        "import type { KaraokeLine } from \"./karaoke\";\n\n"
        f"export const KARAOKE_LINES: KaraokeLine[] = {payload};\n"
    )
    out_ts.write_text(content, encoding="utf-8")


def mix_audio(
    src_audio: Path,
    out_wav: Path,
    dur_sec: float,
    sr: int,
    beat_starts: list[float],
    flashes: list[float],
    trim_start: float = 0.0,
    speed: float = 1.0,
    calm_sfx: bool = True,
) -> None:
    n_samples = int(round(sr * dur_sec))
    t = np.linspace(0.0, dur_sec, n_samples, endpoint=False)

    af_parts = []
    if abs(speed - 1.0) > 1e-3:
        af_parts.append(f"atempo={speed:.4f}")
    af_parts.extend([
        "highpass=f=80",
        "equalizer=f=2400:t=q:w=1.2:g=2.5",
        "acompressor=threshold=-20dB:ratio=3:attack=8:release=100:makeup=5dB",
        "afade=t=in:st=0:d=0.04",
        f"apad=whole_dur={dur_sec:.6f}",
    ])

    with tempfile.TemporaryDirectory() as tmp:
        voice_wav = Path(tmp) / "voice_clean.wav"
        cmd = ["ffmpeg", "-y", "-v", "error"]
        if trim_start > 0.0:
            cmd.extend(["-ss", f"{trim_start:.6f}"])
        cmd.extend([
            "-i", str(src_audio),
            "-ac", "2", "-ar", str(sr),
            "-af", ",".join(af_parts),
            str(voice_wav),
        ])
        subprocess.run(cmd, check=True)
        with wave.open(str(voice_wav), "rb") as wf:
            raw = wf.readframes(wf.getnframes())

    voice_stereo = np.frombuffer(raw, dtype=np.int16).astype(np.float64).reshape(-1, 2) / 32768.0
    if len(voice_stereo) < n_samples:
        voice_stereo = np.vstack([voice_stereo, np.zeros((n_samples - len(voice_stereo), 2), dtype=np.float64)])
    else:
        voice_stereo = voice_stereo[:n_samples]

    voice_mono = voice_stereo.mean(axis=1)
    active = voice_mono[np.abs(voice_mono) > 0.012]
    voice_rms_active = float(np.sqrt(np.mean(active ** 2))) if len(active) else 0.1
    target_v_rms = 10.0 ** (-16.8 / 20.0)
    voice_stereo = np.tanh(voice_stereo * (target_v_rms / max(1e-4, voice_rms_active))) * 0.92
    voice_l, voice_r = voice_stereo[:, 0], voice_stereo[:, 1]

    win = int(0.08 * sr)
    voice_sq = np.convolve((0.5 * (voice_l + voice_r)) ** 2, np.ones(win) / win, mode="same")
    voice_rms = np.sqrt(voice_sq + 1e-12)
    duck = 1.0 - 0.68 * np.clip(voice_rms / 0.10, 0.0, 1.0)

    if not calm_sfx:
        # Micro-dip de 50ms antes dos cortes no modo energético
        pre_cut_att = np.ones(n_samples, dtype=np.float64)
        for b_t in beat_starts:
            if b_t <= 0.15:
                continue
            dip_t = b_t - 0.07
            pre_cut_att *= 1.0 - 0.55 * np.exp(-((t - dip_t) / 0.028) ** 2)
        voice_l *= pre_cut_att
        voice_r *= pre_cut_att

    vib = 1.0 + 0.0020 * np.sin(2 * np.pi * 3.8 * t)
    strings_l = (
        0.20 * np.sin(2 * np.pi * 73.42 * t)
        + 0.14 * np.sin(2 * np.pi * 110.0 * vib * t)
        + 0.10 * np.sin(2 * np.pi * 146.83 * vib * t)
        + 0.05 * np.sin(2 * np.pi * 293.66 * t)
    )
    strings_r = (
        0.20 * np.sin(2 * np.pi * 73.42 * t + 0.25)
        + 0.14 * np.sin(2 * np.pi * 110.0 * (2.0 - vib) * t)
        + 0.10 * np.sin(2 * np.pi * 174.61 * t)
        + 0.05 * np.sin(2 * np.pi * 220.0 * t)
    )
    if not calm_sfx:
        for f_t in flashes:
            swell = np.clip((t - f_t) / 0.45, 0.0, 1.0)
            strings_l += 0.06 * swell * np.sin(2 * np.pi * 220.0 * t)
            strings_r += 0.06 * swell * np.sin(2 * np.pi * 293.66 * t)

    music_env = np.clip(t / 0.10, 0.0, 1.0) * np.clip((dur_sec - t) / 0.18, 0.0, 1.0)
    if not calm_sfx:
        for b_t in beat_starts:
            if b_t <= 0.15:
                continue
            dip_t = b_t - 0.075
            music_env *= 1.0 - 0.72 * np.exp(-((t - dip_t) / 0.032) ** 2)

    music_l = strings_l * music_env * duck * (0.34 if calm_sfx else 0.32)
    music_r = strings_r * music_env * duck * (0.34 if calm_sfx else 0.32)

    if not calm_sfx:
        for pulse_t in np.arange(0.5, dur_sec - 0.3, 0.5):
            p_env = envelope_ar(t, float(pulse_t), 0.004, 0.09)
            thump = np.sin(2 * np.pi * 62.0 * t) * p_env * 0.08 * duck
            music_l += thump
            music_r += thump

    rng = np.random.default_rng(1942)
    noise = rng.normal(0.0, 1.0, n_samples)
    mid_noise = bandpass_noise(noise, 500.0, 2200.0, sr)
    high_noise = bandpass_noise(noise, 2800.0, 7500.0, sr)
    low_noise = bandpass_noise(noise, 60.0, 320.0, sr)

    sfx_l = np.zeros(n_samples, dtype=np.float64)
    sfx_r = np.zeros(n_samples, dtype=np.float64)
    flash_set = {round(f, 2) for f in flashes}

    for idx, b_t in enumerate(beat_starts):
        if calm_sfx:
            if b_t < 0.05:
                continue
            p_env = np.exp(-((t - b_t) / 0.04) ** 2)
            paper_sig = mid_noise * p_env * 0.24
            t_env = envelope_ar(t, b_t + 0.01, 0.003, 0.14)
            dt = np.maximum(0.0, t - (b_t + 0.01))
            thud_sig = (np.sin(2 * np.pi * (110.0 * np.exp(-7.0 * dt) + 38.0) * dt) * 0.7 + low_noise * 0.25) * t_env * 0.38
            sfx_l += paper_sig + thud_sig
            sfx_r += paper_sig + thud_sig
            continue

        if b_t < 0.05:
            env = envelope_ar(t, 0.08, 0.001, 0.16)
            dt = np.maximum(0.0, t - 0.08)
            sig = (np.sin(2 * np.pi * (135.0 * np.exp(-7.5 * dt) + 38.0) * dt) * 0.78 + low_noise * 0.38) * env * 0.72
            sfx_l += sig
            sfx_r += sig
            continue

        pan = 0.35 if idx % 2 == 0 else -0.35
        w_t = b_t - 0.08
        w_env = np.exp(-((t - w_t) / 0.05) ** 2)
        w_sig = (mid_noise * 0.75 + high_noise * 0.35 + np.sin(2 * np.pi * 120.0 * t) * 0.22) * w_env * 0.74
        sfx_l += w_sig * (1.0 - max(0.0, pan) * 0.35)
        sfx_r += w_sig * (1.0 + min(0.0, pan) * 0.35)

        t_env = envelope_ar(t, b_t + 0.01, 0.001, 0.14)
        dt = np.maximum(0.0, t - (b_t + 0.01))
        t_sig = (np.sin(2 * np.pi * (135.0 * np.exp(-7.5 * dt) + 38.0) * dt) * 0.78 + low_noise * 0.38) * t_env * 0.72
        sfx_l += t_sig
        sfx_r += t_sig

        if round(b_t, 2) in flash_set:
            f_pop = envelope_ar(t, b_t, 0.002, 0.14) * high_noise * 0.55
            sfx_l += f_pop
            sfx_r += f_pop

    stereo = np.stack([voice_l + music_l + sfx_l, voice_r + music_r + sfx_r], axis=1)
    stereo = np.tanh(stereo * 1.02) * 0.92
    pcm16 = np.clip(stereo * 32767.0, -32768, 32767).astype(np.int16)

    out_wav.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm16.tobytes())
    rms_final = float(20.0 * np.log10(np.sqrt(np.mean(stereo ** 2) + 1e-12)))
    print(f"[audio] Mix salvo em {out_wav} (mean={rms_final:.2f} dBFS, dur={dur_sec:.3f}s, calm_sfx={calm_sfx})")


def main() -> int:
    args = parse_args()
    if not args.audio.exists():
        raise FileNotFoundError(f"Áudio de entrada não encontrado: {args.audio}")

    src_dur = max(0.1, (probe_duration_sec(args.audio) - args.trim_start) / args.speed)
    if args.duration is not None:
        dur_sec = float(args.duration)
    else:
        total_frames = int(math.ceil(src_dur * args.fps))
        dur_sec = total_frames / float(args.fps)

    beat_starts = parse_csv_floats(args.beat_starts)
    flashes = parse_csv_floats(args.flashes)

    if args.skip_stt and args.out_json is not None and args.out_json.exists():
        loaded = json.loads(args.out_json.read_text(encoding="utf-8"))
        words = loaded.get("words", [])
        if words and "w" in words[0]:
            words = [{"text": x["w"], "start": x["s"], "end": x["e"]} for x in words if x.get("w")]
        print(f"[stt] --skip-stt: reutilizadas {len(words)} palavras de {args.out_json}")
    else:
        words = transcribe_words(args.audio, args.language, args.whisper_repo, trim_start=args.trim_start, speed=args.speed)

    lines = build_single_line_chunks(words, args.max_chars, args.max_words)
    write_subtitles_ts(lines, args.out_ts)
    print(f"[stt] {len(words)} palavras -> {len(lines)} linhas karaokê (máx 1 linha) salvas em {args.out_ts}")

    if args.out_json is not None and not args.skip_stt:
        args.out_json.parent.mkdir(parents=True, exist_ok=True)
        args.out_json.write_text(
            json.dumps({"duration_sec": round(dur_sec, 6), "words": words, "lines": lines}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

    mix_audio(
        args.audio,
        args.out_wav,
        dur_sec,
        args.sr,
        beat_starts,
        flashes,
        trim_start=args.trim_start,
        speed=args.speed,
        calm_sfx=args.calm_sfx,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
