# Skill-AnimacaoColagem (`animacao-colagem`)

Skill completa e portável para agentes de código (Antigravity, Claude Code, Codex) criarem **animações verticais em código no estilo Documentário Retrô 2.5D / Colagem Analógica** (cadência `12 fps` sobre master `30 fps`, 6 camadas `Z0`–`Z5`, *Z-interleaving*, *whip-pans* com motion blur direcional, iluminação de *spotlight*/vinheta, locução sincronizada e auditoria quantitativa automática em 7 gates).

## Estrutura do Repositório

```text
Skill-AnimacaoColagem/
├── SKILL.md                               # Instruções principais e runbook operacional
├── references/
│   ├── biblia-estilo-documentario-25d.md  # DNA visual, câmera, luz, som e matemática 2.5D
│   ├── roteiro-e-ritmo.md                 # Estrutura narrativa, prompts de assets e tipografia
│   └── gates-de-qualidade.md              # Gates G1-G7 e guia de calibração/troubleshooting
├── scripts/
│   ├── prepare_assets.py                  # Padronização 9:16, recorte anti-halo e grão 12fps
│   ├── generate_audio.py                  # TTS pt-BR (macOS say) + trilha ducked + SFX sincronizados
│   ├── render_video.mjs                   # Vite preview + Playwright headless + FFmpeg CRF 16
│   ├── verify_video.py                    # Auditoria G1-G7 + pranchas timeline e whip 1-frame
│   └── analyze_reference.py               # Análise quadro a quadro de vídeos de referência
└── templates/
    ├── audio-script.example.json          # Schema declarativo de narração, dips e foley
    └── engine/                            # Motor TypeScript Opção A pronto para uso
```

## Pré-requisitos

- **Node.js 20+** (`vite`, `typescript`, `playwright-core` e Chromium headless)
- **Python 3.10+** (`numpy`, `pillow`)
- **FFmpeg / FFprobe** no `PATH`
- **macOS `say`** (para locução pt-BR nativa via voz `Luciana`, ou substituir a etapa TTS mantendo o formato WAV 48 kHz)

## Instalação como Skill Global (Antigravity / `.agents`)

```bash
git clone https://github.com/rafaelhofstatterdev/Skill-AnimacaoColagem.git ~/Documents/Codigos/Skill-AnimacaoColagem
ln -sfn ~/Documents/Codigos/Skill-AnimacaoColagem ~/.agents/skills/animacao-colagem
ln -sfn ~/Documents/Codigos/Skill-AnimacaoColagem ~/.gemini/config/skills/animacao-colagem
```

## Uso Rápido

1. Copie `templates/engine/` para seu projeto e gere/prepare os assets com `scripts/prepare_assets.py`.
2. Gere áudio + timings reais com `scripts/generate_audio.py --script-json templates/audio-script.example.json ...`.
3. Compile com `tsc` + `vite build` e renderize com `node scripts/render_video.mjs ...`.
4. Audite o MP4 final com `python scripts/verify_video.py --video out/video.mp4 --out-dir out` até obter **7/7 PASS** nos Gates `G1–G7`.
