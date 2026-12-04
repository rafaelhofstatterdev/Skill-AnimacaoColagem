---
name: animacao-colagem
description: >-
  Use this skill whenever the user asks to create, reproduce, or animate a vertical
  video, reel, short, or motion graphics piece in the retro 2.5D documentary / analog
  collage style (paper cutouts, wood/parchment desks, red pushpins and string,
  Z-interleaved typography behind cutouts, 12fps-on-30fps stop-motion cadence,
  whip-pans with directional blur, or EarnEdits/Vox/Johnny Harris editorial motion).
  Covers scriptwriting, asset generation/matting, TypeScript Canvas 2.5D engine,
  pt-BR TTS + continuous audio/foley sync, Playwright + FFmpeg rendering, and
  automated quality gates (G1-G7).
---

# Animação Documentário Retrô 2.5D (Colagem Analógica em Código)

Skill completa e auditável para produzir vídeos verticais (`9:16`) no estilo **Documentário Retrô 2.5D / Colagem Analógica** usando a stack determinística **TypeScript + Vite + HTML5 Canvas 2.5D + Playwright + FFmpeg + Python**.

## Parâmetros Invariantes do Estilo

| Pilar | Especificação Obrigatória | Referência |
| :--- | :--- | :--- |
| **Formato & Cadência** | `720×1280` (ou `1080×1920`), master `30 fps` com **`posterizeFrame(f, 30, 12)`** (`12 fps` real, `hold ∈ [48%, 65%]`, pico ACF em `lag_3`) | [Bíblia de Estilo](./references/biblia-estilo-documentario-25d.md) |
| **Roteiro & Ritmo** | `2.15–2.95 WPS`, cláusulas curtas (`4.5–7.5` pal.), `≥2` âncoras numéricas, `≥2` marcadores de contraste, *motif loop* no final | [Roteiro e Ritmo](./references/roteiro-e-ritmo.md) |
| **Arquitetura 2.5D** | 6 planos (`Z0` palco → `Z1` fundo/título atrás do sujeito → `Z2` cutout → `Z3` alfinetes/fio/selo → `Z4` placas rasgadas/ribbons → `Z5` spotlight/vinheta/grão `12fps`) | [Bíblia de Estilo](./references/biblia-estilo-documentario-25d.md) |
| **Câmera & Transições** | `slow_push_in` / `pull_out` (`6–12%/s`), `desk_pan_25d`, `whip_pan` (`1000–2800 px/s` + blur direcional + RGB split), *white flash* ou *particle dissolve* | [Bíblia de Estilo](./references/biblia-estilo-documentario-25d.md) |
| **Luz, Cor & Textura** | Viés quente `R-B ∈ [35, 58]`, vinheta radial `0.35–0.78`, acento único carmim (`#962420`), `blur(0.55px)` pré-grão + `laplacian_var ∈ [700, 1250]` | [Gates e Troubleshooting](./references/gates-de-qualidade.md) |
| **Áudio & Sync AV** | 3 trilhas (locução + cama contínua com *ducking* + SFX), `silêncio ≤ 1.0%`, `sync evento↔onset ≥ 78%`, master `-19.2 dBFS` | [Bíblia de Estilo](./references/biblia-estilo-documentario-25d.md) |
| **Enquadramento & Área Segura** | Composição centralizada; nenhum elemento cortado em nenhum quadro (exceto whips). Conteúdo em `x ∈ [40, 680]`, `y ∈ [64, 975]`. Use `fitCameraToSafeArea(...)` de [safeFrame.ts](./templates/engine/safeFrame.ts) em todo beat e `layoutProblems(...)` antes do render. **Enquadramento vence o G3** | [safeFrame.ts](./templates/engine/safeFrame.ts) |
| **Legenda Karaokê** | 1 linha só, até 5 palavras, palavra ativa em **ocre `#D08A2A`**, faixa própria abaixo de `y=975` (nada atrás dela), tempos por palavra de [transcribe_words.py](./scripts/transcribe_words.py) | [karaokeSubs.ts](./templates/engine/karaokeSubs.ts) |
| **Imagens Reais** | Pessoa, obra, lugar ou objeto real citado na narração → buscar imagem real ([fetch_commons.py](./scripts/fetch_commons.py) ou web) e tratar no estilo editorial (recorte com borda de papel, sépia, grão). Nunca trocar por ícone genérico. Registrar créditos | [fetch_commons.py](./scripts/fetch_commons.py) |

---

## Runbook Passo a Passo

### Passo 0 — Setup do Projeto de Vídeo
1. Copie o motor base de [./templates/engine/](./templates/engine/) para o repositório alvo (`doc25d.html`, `vite.doc25d.config.ts` e `src/doc25d/`).
2. Garanta dependências instaladas:
   - Node: `typescript`, `vite`, `playwright-core` (com Chromium instalado no cache Playwright ou `/Applications/Google Chrome.app`).
   - Python: `numpy`, `pillow` + binários `ffmpeg` e `ffprobe`.

### Passo 0b — Locução Humana e Legenda
Se houver locução gravada, transcreva com tempos por palavra e ancore cada beat no índice da palavra:
```bash
python scripts/transcribe_words.py --audio narracao.mp3 --out src/doc25d/words.json
```

### Passo 1 — Roteiro, Cláusulas e Mapeamento Visual
Leia [./references/roteiro-e-ritmo.md](./references/roteiro-e-ritmo.md) e estruture o roteiro em beats de `2.5–3.5s` (`ASL`):
1. Defina **palco `Z0`** (madeira escura, pergaminho industrial, parede rachada ou feltro verde) e o **prop de *motif loop*** que abre o vídeo e reaparece no desfecho.
2. Escreva cláusulas curtas (`4.5–7.5` palavras) convertendo cada ideia em objeto tátil (livro caindo, contador de anos atrás do objeto, recortes de jornal com alfinetes vermelhos e barbante, faixa curvada 2.5D, selo de cera, correntes rompidas).
3. Crie o JSON de áudio seguindo [./templates/audio-script.example.json](./templates/audio-script.example.json).

### Passo 2 — Gerar Ilustrações e Preparar Cutouts/Texturas
1. Gere os backdrops (`9:16`) e os cutouts isolados sobre **fundo branco puro `#FFFFFF`** usando os templates de prompt em [./references/roteiro-e-ritmo.md](./references/roteiro-e-ritmo.md).
2. Processe os PNGs crus (`raw/`) para `public/doc25d/assets/` com [./scripts/prepare_assets.py](./scripts/prepare_assets.py):
   ```bash
   python scripts/prepare_assets.py \
     --raw-dir public/doc25d/raw \
     --out-dir public/doc25d/assets \
     --backdrop wood_desk_bg.png:0.0 \
     --backdrop parchment_factory_bg.png:0.045 \
     --cutout manifesto_book.png \
     --cutout worker_cutout.png \
     --cutout broken_chains_emblem.png:enclosed_white
   ```
   - Use `:0.045` em pergaminhos gerados com borda preta externa.
   - Use `:enclosed_white` apenas em objetos com furos internos vazados (elos de corrente, engrenagens) sem partes brancas opacas internas.
3. Inspecione os cutouts gerados para confirmar ausência de halo branco.

### Passo 3 — Sintetizar Locução, Trilha Contínua e SFX
Execute [./scripts/generate_audio.py](./scripts/generate_audio.py) a partir do JSON de roteiro:
```bash
python scripts/generate_audio.py \
  --script-json audio_script.json \
  --out-wav out/audio_10s.wav \
  --out-timing out/audio_timing.json \
  --voice Luciana
```
- Confira em `out/audio_timing.json` se todas as cláusulas terminam antes do frame de corte/flash do beat seguinte.
- Para locução humana gravada depois, passe `--no-voice` (gera só trilha + SFX/foley em `-21 dBFS` com headroom limpo, preservando `out/audio_timing.json` para leitura).
- Para garantir `sync ≥ 78%`, inclua `dips_sec` (`~80–90ms` antes dos grandes cortes) e pares `whip` + `thud` alinhados aos picos visuais.

### Passo 4 — Montar as Cenas 2.5D em Código
Adapte [./templates/engine/sceneExample.ts](./templates/engine/sceneExample.ts) usando os blocos de [./templates/engine/drawUtils.ts](./templates/engine/drawUtils.ts), [./templates/engine/camera25d.ts](./templates/engine/camera25d.ts) e [./templates/engine/postFx.ts](./templates/engine/postFx.ts):
1. Posicione ao menos um título/contador principal em **`Z1` (atrás de `Z2`)** para *Z-interleaving* real.
2. Mantenha `Z0` com `drawSeamlessBackdrop(...)` (flancos espelhados) para nunca expor fundo preto durante `whip_pan`.
3. Alinhe cortes de beat em múltiplos exatos do passo `12 fps` em `30 fps` (ex.: frames `0`, `100`, `200`).
4. Aplique `applyPostProcess(...)` com suavidade óptica `blur(0.55px)` pré-grão e grão `12 fps` (`grainIndexForFrame`).

### Passo 5 — Renderizar em Headless (`12fps/30fps`) + FFmpeg
Execute o build TypeScript/Vite e renderize via [./scripts/render_video.mjs](./scripts/render_video.mjs):
```bash
npx tsc --noEmit && npx vite build --config vite.doc25d.config.ts
node scripts/render_video.mjs \
  --html doc25d.html \
  --audio out/audio_10s.wav \
  --out out/video_final.mp4 \
  --frames-dir out/frames \
  --beat-cuts 0,100,200
```

### Passo 6 — Auditoria Automática (Gates `G1–G7`) e Inspeção Visual
Rode [./scripts/verify_video.py](./scripts/verify_video.py) no MP4 final:
```bash
python scripts/verify_video.py --video out/video_final.mp4 --out-dir out
```
1. Exija **`7/7 PASS`** nos Gates `G1–G7` (detalhes e correções testadas em [./references/gates-de-qualidade.md](./references/gates-de-qualidade.md)).
2. **Inspecione visualmente** `out/verification_timeline.png` e `out/verification_whip_strip.png`:
   - Nenhum texto tocando ou cortando bordas laterais (`padding ≥ 36px` em `720px`).
   - Alfinetes vermelhos sem sobrepor letras.
   - Motion blur direcional + RGB split visíveis no whip, sem bordas pretas expostas.

### Passo 7 — Engenharia Reversa de Novas Referências (Opcional)
Se o usuário fornecer um novo vídeo de referência `.mp4`/`.vtt`, analise-o quadro a quadro antes de codificar com [./scripts/analyze_reference.py](./scripts/analyze_reference.py):
```bash
python scripts/analyze_reference.py --video ref.mp4 --vtt ref.vtt --out-dir ref_analysis
```
