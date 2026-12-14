# Skill-AnimacaoColagem (`animacao-colagem`)

Skill completa e portável para agentes de código (Antigravity, Claude Code, Codex) criarem **animações verticais em código em colagem 2.5D no mundo do Centro do @urafazitos** — com **ritmo calmo anti-labirintite (padrão oficial desde 2026-12-14)**: cadência `12 fps` sobre master `30 fps`, 6 camadas `Z0`–`Z5` com paralaxe sutil (`FOCAL=920`), câmera estável sem rotação nem *whip-pans* agressivos, blocos temáticos de `4.0–7.5 s` para leitura confortável, palcos de lambe-lambe / papel gelo / chapa carvão desenhados em código, luz dura sem vinheta, paleta carvão·ocre·gelo·granito, área segura anti-corte, fotos reais em P&B com retícula, locução humana sem silêncio nas pontas (`--trim-start`, `--speed` opcional para teto `≤ 89 s` em Reels) com legenda karaokê 1-linha em Barlow 600 gelo + destaque ocre, endcard CTA sem molduras e auditoria automática em 7 gates.

## Estrutura do Repositório

```text
Skill-AnimacaoColagem/
├── SKILL.md                                     # Instruções principais e runbook operacional
├── references/
│   ├── biblia-estilo-documentario-25d.md        # DNA visual, câmera, luz, som e matemática 2.5D
│   ├── padrao-reels-cta-e-karaoke.md            # Padrão voz humana, karaokê 1-linha e endcard CTA
│   ├── roteiro-e-ritmo.md                       # Estrutura narrativa, prompts de assets e tipografia
│   └── gates-de-qualidade.md                    # Gates G1-G7 (padrão calmo + Centro) e calibração
├── scripts/
│   ├── fetch_commons.py                         # Busca de imagens reais no Wikimedia Commons + créditos
│   ├── prepare_assets.py                        # Padronização 9:16, recorte anti-halo e grão 12fps
│   ├── stylize_photo.py                         # Foto real -> P&B com retícula, papel gelo, borda rasgada
│   ├── cutout_portrait.py                       # Recorte P&B transparente com fade nos ombros (endcard)
│   ├── transcribe_words.py                      # Extração pura de timestamps por palavra
│   ├── mix_human_voice.py                       # Whisper word-timestamps + trim/speed + karaokê + mix calmo
│   ├── generate_audio.py                        # Trilha + SFX (--no-voice padrão ou TTS opcional)
│   ├── render_video.mjs                         # Vite preview + Playwright headless + FFmpeg CRF 16
│   ├── verify_video.py                          # Auditoria G1-G7 + pranchas timeline e whip 1-frame
│   └── analyze_reference.py                     # Análise quadro a quadro e pranchas panorâmicas
└── templates/
    ├── audio-script.example.json                # Schema declarativo de narração, dips e foley
    └── engine/                                  # Motor TypeScript + stages.ts (palcos) + karaoke.ts + safeFrame.ts
```

Exemplo histórico de referência: [`examples/colonizacao-locucao-humana/`](./examples/colonizacao-locucao-humana/) (101 s, locução humana, foto real, cartão final sem moldura; migrado para o mundo do Centro em 2026-12-12, antes da suavização anti-labirintite de 2026-12-14).

## Pré-requisitos

- **Node.js 20+** (`vite`, `typescript`, `playwright-core` e Chromium/Chrome/Edge headless)
- **Python 3.10+** (`numpy`, `pillow`, `opencv-python-headless`; e `mlx_whisper` ou `faster_whisper` para legendagem/mixagem da voz gravada)
- **FFmpeg / FFprobe** no `PATH`

## Instalação como Skill Global (Antigravity / `.agents` / Claude)

```bash
git clone https://github.com/rafaelhofstatterdev/Skill-AnimacaoColagem.git ~/Documents/Codigos/Skill-AnimacaoColagem
ln -sfn ~/Documents/Codigos/Skill-AnimacaoColagem ~/.agents/skills/animacao-colagem
ln -sfn ~/Documents/Codigos/Skill-AnimacaoColagem ~/.gemini/config/skills/animacao-colagem
```

## Fluxos de Produção Rápidos

- **Com áudio gravado pelo criador (padrão Reels):**
  1. Busque imagens históricas/reais com `scripts/fetch_commons.py` e recorte o retrato oficial (`retrato-rafael-ocre.webp`) em P&B com `scripts/cutout_portrait.py`.
  2. Transcreva (1 linha karaokê em gelo `#F2EEE4`, Barlow 600 em caixa de frase, palavra falada em Ocre `#D99A00`, sem caixa) e mixe voz (cortando silêncio inicial com `--trim-start` e ajustando `--speed` se precisar de teto `≤ 89s`) + trilha + SFX suaves (`--calm-sfx` padrão) com `scripts/mix_human_voice.py`.
  3. Monte 16–20 cenas temáticas calmas (`4.0–7.5 s`) com `templates/engine/` (`rotDeg = 0`, deriva suave `±12–26 px`, sem *whip-pans* e sem *flashes* brancos, endcard CTA sem molduras entrando na última frase), renderize via `scripts/render_video.mjs` e audite **7/7 PASS** em `scripts/verify_video.py`.
- **Sem áudio gravado ainda:**
  1. Gere trilha + SFX com `scripts/generate_audio.py --no-voice ...` e entregue o vídeo acompanhado do roteiro minutado.
