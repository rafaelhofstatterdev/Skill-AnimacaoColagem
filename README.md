# Skill-AnimacaoColagem (`animacao-colagem`)

Skill completa e portável para agentes de código (Antigravity, Claude Code, Codex) criarem **animações verticais em código no estilo Documentário Retrô 2.5D / Colagem Analógica** (cadência `12 fps` sobre master `30 fps`, 6 camadas `Z0`–`Z5`, *Z-interleaving*, *whip-pans* com motion blur direcional, iluminação de *spotlight*/vinheta, área segura anti-corte, imagens históricas reais, locução humana com legendas karaokê 1-linha em Ocre sem caixa preta, endcard CTA integrado sem molduras extras e auditoria automática em 7 gates).

## Estrutura do Repositório

```text
Skill-AnimacaoColagem/
├── SKILL.md                                     # Instruções principais e runbook operacional
├── references/
│   ├── biblia-estilo-documentario-25d.md        # DNA visual, câmera, luz, som e matemática 2.5D
│   ├── padrao-reels-cta-e-karaoke.md            # Padrão voz humana, karaokê 1-linha e endcard CTA
│   ├── roteiro-e-ritmo.md                       # Estrutura narrativa, prompts de assets e tipografia
│   └── gates-de-qualidade.md                    # Gates G1-G7 e guia de calibração/troubleshooting
├── scripts/
│   ├── fetch_commons.py                         # Busca de imagens reais no Wikimedia Commons + créditos
│   ├── prepare_assets.py                        # Padronização 9:16, recorte anti-halo e grão 12fps
│   ├── stylize_photo.py                   # Foto real -> recorte editorial (sépia/P&B, borda de papel)
│   ├── cutout_portrait.py                       # Recorte P&B transparente com fade nos ombros (endcard)
│   ├── transcribe_words.py                      # Extração pura de timestamps por palavra
│   ├── mix_human_voice.py                       # Whisper word-timestamps + karaokê 1-linha + mix trilha/SFX
│   ├── generate_audio.py                        # Trilha + SFX (--no-voice padrão ou TTS opcional)
│   ├── render_video.mjs                         # Vite preview + Playwright headless + FFmpeg CRF 16
│   ├── verify_video.py                          # Auditoria G1-G7 + pranchas timeline e whip 1-frame
│   └── analyze_reference.py                     # Análise quadro a quadro e pranchas panorâmicas
└── templates/
    ├── audio-script.example.json                # Schema declarativo de narração, dips e foley
    └── engine/                                  # Motor TypeScript Opção A + karaoke.ts + safeFrame.ts
```

Exemplo completo: [`examples/colonizacao-locucao-humana/`](./examples/colonizacao-locucao-humana/) (101 s, locução humana, foto real, cartão final sem moldura).

## Pré-requisitos

- **Node.js 20+** (`vite`, `typescript`, `playwright-core` e Chromium headless)
- **Python 3.10+** (`numpy`, `pillow`; e `mlx_whisper` ou `faster_whisper` para legendagem/mixagem da voz gravada)
- **FFmpeg / FFprobe** no `PATH`

## Instalação como Skill Global (Antigravity / `.agents`)

```bash
git clone https://github.com/rafaelhofstatterdev/Skill-AnimacaoColagem.git ~/Documents/Codigos/Skill-AnimacaoColagem
ln -sfn ~/Documents/Codigos/Skill-AnimacaoColagem ~/.agents/skills/animacao-colagem
ln -sfn ~/Documents/Codigos/Skill-AnimacaoColagem ~/.gemini/config/skills/animacao-colagem
```

## Fluxos de Produção Rápidos

- **Com áudio gravado pelo criador (padrão Reels):**
  1. Busque imagens históricas reais com `scripts/fetch_commons.py` e recorte o retrato P&B do endcard com `scripts/cutout_portrait.py`.
  2. Transcreva (1 linha karaokê em branco `#FFFFFF` + Ocre `#D99A00` sem caixa preta) e mixe voz + trilha + SFX com `scripts/mix_human_voice.py`.
  3. Monte as cenas com `templates/engine/` (`karaoke.ts` + `safeFrame.ts` + endcard CTA sem molduras), renderize via `scripts/render_video.mjs` e audite **7/7 PASS** em `scripts/verify_video.py`.
- **Sem áudio gravado ainda:**
  1. Gere trilha + SFX com `scripts/generate_audio.py --no-voice ...` e entregue o vídeo acompanhado do roteiro minutado.
