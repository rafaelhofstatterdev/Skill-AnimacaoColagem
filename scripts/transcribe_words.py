#!/usr/bin/env python3
"""
Transcreve a locução com timestamps por palavra (faster-whisper) para a legenda karaokê.

Uso:
  python scripts/transcribe_words.py --audio narracao.m4a --out src/doc25d/words.json [--model medium]

Saída: lista JSON [{"w": "palavra", "s": 0.20, "e": 0.52}, ...]. Os índices são estáveis:
sufixos clíticos separados pelo Whisper ("produzi" + "-la") são unidos à palavra anterior e o
slot vazio é mantido (w = ""), para que índices usados nos beats continuem valendo.
Requer: pip install faster-whisper numpy, e ffmpeg no PATH.
"""
import argparse
import json
import subprocess
from pathlib import Path

import numpy as np


def load_pcm16k(path: Path) -> np.ndarray:
    # Decodifica com ffmpeg (aceita mp3/mp4/m4a/wav, inclusive extensão trocada).
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
        stdout=subprocess.PIPE, check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--audio", type=Path, required=True)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--model", default="medium")
    p.add_argument("--language", default="pt")
    a = p.parse_args()

    from faster_whisper import WhisperModel

    model = WhisperModel(a.model, device="cpu", compute_type="int8")
    segs, _ = model.transcribe(load_pcm16k(a.audio), language=a.language, word_timestamps=True, vad_filter=True)
    words = []
    for s in segs:
        for w in s.words:
            words.append({"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)})

    out = []
    for w in words:
        if w["w"].startswith("-") and out:
            out[-1]["w"] += w["w"]
            out[-1]["e"] = w["e"]
            out.append({"w": "", "s": w["s"], "e": w["e"]})
        else:
            out.append(w)

    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    # Lista índice:palavra@início para mapear beats a palavras
    print(" ".join(f'{i}:{w["w"]}@{w["s"]}' for i, w in enumerate(out) if w["w"]))
    print(f"[words] {len(out)} palavras -> {a.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
