---
name: animacao-colagem
description: >-
  Use this skill whenever the user asks to create, reproduce, or animate a vertical
  video, reel, short, or motion graphics piece in the 2.5D documentary / analog
  collage style for @urafazitos (paper cutouts on lambe-lambe walls, gelo paper and
  charcoal plates, masking tape and granite strokes, B&W halftone photos, hard light,
  Z-interleaved typography behind cutouts, 12fps-on-30fps stop-motion cadence,
  calm anti-vertigo camera with gentle pan/zoom and no aggressive whip-pans or flashes).
  Covers scriptwriting, Wikimedia/editorial real images, asset generation/matting,
  portrait P&B cutout integration, TypeScript Canvas 2.5D engine with safe-frame
  guards, human-voice transcription/mixing + 1-line floating gelo/ocre karaoke
  subtitles (Barlow 600, sentence case), CTA-first frameless endcards, Playwright + FFmpeg rendering, and
  automated quality gates (G1-G7).
---

# Animação Documentário Retrô 2.5D (Colagem Analógica em Código)

Skill completa e auditável para produzir vídeos verticais (`9:16`) no estilo **Documentário Retrô 2.5D / Colagem Analógica** usando a stack determinística **TypeScript + Vite + HTML5 Canvas 2.5D + Playwright + FFmpeg + Python**.

> **Direção visual e ritmo do @urafazitos (decisões de Rafael em 2026-12-12 e 2026-12-14) — prevalecem sobre referências antigas.**
> - **Mundo do Centro (2026-12-12):** cenário em parede de lambe-lambe (`lambeWall`), papel gelo `#F2EEE4` (`papelGelo`) e chapa carvão `#25282A` (`chapaCarvao`), procedurais em [stages.ts](./templates/engine/stages.ts). Fotos sempre em P&B de alto contraste com retícula ([stylize_photo.py](./scripts/stylize_photo.py)). Fixação com fita crepe (`drawTape`) ou golpe de granito `#A94732` (`drawGranitoLine`), sombra dura sem desfoque (`applyZShadow`), sem vinheta quente e sem tinta sépia. Legenda em gelo `#F2EEE4`, **Barlow 600 em caixa de frase**, contorno carvão fino, sem caixa atrás, palavra falada em ocre `#D99A00`.
> - **Ritmo calmo & anti-labirintite (2026-12-14 — novo padrão oficial):** mantenha as informações **mais tempo na tela** em blocos temáticos de **`4.0–7.5 s`** acumulando elementos gradualmente na cena, e mexa **bem menos a câmera**: **`rotDeg = 0` sempre**, **sem *whip-pans* agressivos**, **sem *flashes* brancos**, **sem micro-drift senoidal contínuo** em `camera25d.ts`. Use apenas deriva suave de câmera (`±12–26 px` ao longo do bloco) com zoom lento (`0.992 → 1.018`), paralaxe sutil (`FOCAL = 920`, `Z0 = -300`, `Z1 = -100`, `Z2 = 0`, `Z3 = +65`, `Z4 = +95`) e entradas suaves em `easeOutCubic` (`20 px` vertical sem giro). Priorize sempre conforto visual e leitura.

## Parâmetros Invariantes do Estilo

| Pilar | Especificação Obrigatória | Referência |
| :--- | :--- | :--- |
| **Formato & Cadência** | `720×1280` (ou `1080×1920`), master `30 fps` com **`posterizeFrame(f, 30, 12)`** (`12 fps` real, `hold ∈ [48%, 92%]`, `lag_3 > lag_1`) | [Bíblia de Estilo](./references/biblia-estilo-documentario-25d.md) |
| **Enquadramento & Área Segura** | Composição centralizada; nenhum elemento cortado em nenhum quadro. Conteúdo em `x ∈ [40, 680]`, `y ∈ [64, 975]`. Use `fitCameraToSafeArea(...)` e `layoutProblems(...)` de `safeFrame.ts` | [safeFrame.ts](./templates/engine/safeFrame.ts) |
| **Voz, Tempo & Pontas** | Sem TTS sintético por padrão: `--no-voice` + roteiro minutado ou áudio real via `mix_human_voice.py`. **Zero silêncio nas pontas** (`--trim-start` na 1ª palavra; endcard entra na última frase). Suporte a `--speed` (ex. `1.13` para respeitar teto de `≤ 89 s` em Reels). Blocos temáticos de `4.0–7.5 s`, *motif loop* no final | [Padrão Reels & CTA](./references/padrao-reels-cta-e-karaoke.md) |
| **Legenda Karaokê** | **Máximo 1 linha** (`≤ 23` chars / `≤ 4` pal.), texto gelo `#F2EEE4` em **Barlow 600, caixa de frase**, flutuando direto na cena abaixo de `y=975` (`y=1045–1062`), palavra falada em **Ocre `#D99A00`**, contorno carvão fino, **sem caixa nem sombra borrada** | [karaoke.ts](./templates/engine/karaoke.ts) · [karaokeSubs.ts](./templates/engine/karaokeSubs.ts) |
| **Imagens Reais** | Pessoa, obra, lugar ou objeto real citado na narração → buscar imagem real ([fetch_commons.py](./scripts/fetch_commons.py) ou web) e tratar em P&B com retícula sobre papel gelo, borda rasgada ([stylize_photo.py](./scripts/stylize_photo.py)), registrando créditos | [fetch_commons.py](./scripts/fetch_commons.py) |
| **Arquitetura 2.5D Calma** | `FOCAL = 920`, `Z0 = -300` (palco `getStage`, `blur 2.2px` em `lambeWall`, `1.0px` nos demais) → `Z1 = -100` (título atrás) → `Z2 = 0` (cutout/foto) → `Z3 = +65` (fita/golpe de granito/seta) → `Z4 = +95` (placas/ribbons) → `Z5` luz dura/grão `12fps`, sem vinheta | [Bíblia de Estilo](./references/biblia-estilo-documentario-25d.md) |
| **Endcard CTA** | **Sem excesso de molduras**; retrato oficial (`MemoriaIA/design-systems/rafazitos/assets/retrato-rafael-ocre.webp`) recortado em P&B ([cutout_portrait.py](./scripts/cutout_portrait.py)) sobre véu carvão com sombra dura, 100% **`Barlow Condensed`**, logo pequeno/discreto (`~155px`) e **CTA "SEGUE O @URAFAZITOS"** protagonista, entrando na última frase | [Padrão Reels & CTA](./references/padrao-reels-cta-e-karaoke.md) |
| **Câmera & Transições** | **Padrão calmo (2026-12-14):** `rotDeg = 0` sempre, sem *whip-pans* e sem *flashes* brancos; deriva lateral suave `±12–26 px` (`p90_speed <= 45 px/s`, `whips <= 1.2 / 10s`), zoom lento `0.992 → 1.018`, entradas suaves em `easeOutCubic` (`20 px` vertical sem giro) | [Gates e Troubleshooting](./references/gates-de-qualidade.md) |
| **Luz, Cor & Textura** | Luz dura, **sem vinheta** e **sem viés quente**; paleta fechada `@urafazitos` (carvão `#25282A`, ocre `#D99A00`, gelo `#F2EEE4`, granito `#A94732`), **zero azul, zero branco puro**: `G5` = `R-B ∈ [-8, 30]`, `vig ≥ 0.80`, `Y ∈ [45, 190]`, azul `≤ 0.5%`, branco puro `≤ 1%`; `G6` = `laplacian_var ∈ [700, 1600]` | [Gates e Troubleshooting](./references/gates-de-qualidade.md) |
| **Áudio & Sync AV** | Trilha contínua Ré menor com *ducking* + SFX suaves (`--calm-sfx`: `paper` + `thud` moderado nos cortes, sem *whips* altos), `silêncio ≤ 1.0%`, `sync evento↔onset ≥ 78%` | [Gates e Troubleshooting](./references/gates-de-qualidade.md) |

---

## Decisões Validadas com o Usuário

1. **Imagens reais sem pedir permissão:** sempre que ajudar (pessoa, obra, lugar ou objeto real citado), buscar imagem real na internet (`fetch_commons.py`, `--wikipedia pt`, ou web) e aplicar `stylize_photo.py` (P&B com retícula, borda rasgada), desenhada no `Z2` com fita crepe no topo e sombra dura. Licença restrita/fair use: avisar antes de publicar. Para pessoas pouco conhecidas, preferir busca pelo nome completo no Wikimedia Commons.
2. **Nada cortado, nunca:** composição centralizada; conteúdo a `~90%` (`CS = 0.9`) do layout nominal; `fitCameraToSafeArea` como rede de segurança. Inspecionar pranchas de meio e fim de cada cena antes do render.
3. **Legenda karaokê:** 1 linha, `Barlow 600` em caixa de frase, gelo `#F2EEE4` com destaque em ocre `#D99A00`, contorno carvão fino, faixa própria abaixo de `y = 975`, desenhada depois do pós-processamento. Conferir `words.json` contra a fala real (atenção a termos técnicos como `"ex ante"` / `"ex post"`, valores em `"R$"`/`"%"` e eventuais alucinações do Whisper no silêncio final).
4. **Cartão final:** sempre usar o retrato oficial do cofre (`MemoriaIA/design-systems/rafazitos/assets/retrato-rafael-ocre.webp`) recortado em P&B com `cutout_portrait.py`; sem molduras; manchete de valor em 2 linhas (gelo + ocre); **botão grande "SEGUE O @URAFAZITOS" como CTA principal**; **sem linha de apoio**, sem código "T.01", sem fonte, sem "salva e segue", sem eco da tese; logo pequeno (`~155 px`, `alpha 0.85`). Entra durante a última frase falada (mantendo `SUBS_K.draw` ativo abaixo de `y = 975`).
5. **Zero silêncio nas pontas:** cortar o silêncio inicial antes da 1ª palavra (`--trim-start`) e encerrar logo após o fim do cartão final (~3.5–4.0 s após a última frase).
6. **Ritmo calmo / anti-labirintite (2026-12-14):** blocos temáticos longos (`4.0–7.5 s`) com acúmulo progressivo de elementos no mesmo quadro, sem troca rápida a cada 2 s, sem rotação de câmera, sem *whip-pans* e sem *flashes* brancos.

---

## Runbook Passo a Passo

### Passo 0 — Setup do Projeto de Vídeo
1. Copie o motor base de [./templates/engine/](./templates/engine/) para o repositório alvo (`doc25d.html`, `vite.doc25d.config.ts` e `src/doc25d/`, incluindo `karaoke.ts` / `karaokeSubs.ts` e `safeFrame.ts`).
2. Garanta dependências instaladas:
   - Node: `typescript`, `vite`, `playwright-core` (com Chromium do cache Playwright, Chrome ou Edge).
   - Python: `numpy`, `pillow`, `opencv-python-headless` + `ffmpeg`/`ffprobe`; e `mlx_whisper` (Apple Silicon) ou `faster_whisper` quando houver áudio gravado pelo usuário.

### Passo 1 — Roteiro, Cenas Temáticas e Fluxo de Voz
Leia [./references/roteiro-e-ritmo.md](./references/roteiro-e-ritmo.md) e [./references/padrao-reels-cta-e-karaoke.md](./references/padrao-reels-cta-e-karaoke.md):
1. Agrupe o roteiro em **cenas temáticas de `4.0–7.5 s`** alternando palcos `Z0` escuros (`lambeWall`, `chapaCarvao`) e claro (`papelGelo`) de [stages.ts](./templates/engine/stages.ts), definindo o **prop de *motif loop***. Cada cena acumula seus elementos conforme as cláusulas são faladas, e o elemento âncora entra no corte (`d: -0.15` na primeira palavra da cena) para nunca abrir quadro vazio.
2. Mantenha todo conteúdo dentro de `x ∈ [40, 680]`, `y ∈ [64, 975]` para nunca colidir com a legenda karaokê (`y = 1045–1062`).
3. Escolha o modo de áudio:
   - **Com narração enviada pelo usuário (padrão Reels):** meça o silêncio inicial antes da 1ª palavra (`--trim-start`), aplique `--speed` se o vídeo precisar caber num teto (ex. `1.13` para `≤ 89 s`) e mapeie `beats.json` nas entradas das cenas temáticas.
   - **Sem narração gravada ainda:** crie `audio_script.json` a partir de [./templates/audio-script.example.json](./templates/audio-script.example.json) e rode `generate_audio.py --no-voice`.

### Passo 2 — Buscar Imagens Reais e Recortar Retrato P&B
1. Busque fotos/gravuras reais citadas na narração com [./scripts/fetch_commons.py](./scripts/fetch_commons.py) registrando `*.credits.json`, e trate com [./scripts/stylize_photo.py](./scripts/stylize_photo.py) (`--frame torn`).
2. Prepare texturas neutras e eventuais cutouts sobre `#FFFFFF` com [./scripts/prepare_assets.py](./scripts/prepare_assets.py).
3. Recorte o retrato oficial (`retrato-rafael-ocre.webp`) em P&B transparente com [./scripts/cutout_portrait.py](./scripts/cutout_portrait.py) e inspecione visualmente os PNGs gerados.

### Passo 3 — Áudio & Legenda Karaokê (1 Linha + Ocre)
- **Fluxo A — Com narração enviada pelo usuário:**
  1. Transcreva (ou rode `mix_human_voice.py` com `--trim-start` e `--speed`) e **audite** `words.json` corrigindo termos técnicos e removendo eventuais alucinações finais no silêncio.
  2. Mixe com `mix_human_voice.py` (com `--skip-stt` se já auditou o JSON; `--calm-sfx` já é o padrão):
     ```bash
     python scripts/mix_human_voice.py \
       --audio path/to/narracao.mp4 \
       --trim-start 0.98 \
       --speed 1.13 \
       --beat-starts 0,4.0,8.2,... \
       --out-wav out/audio_mix.wav \
       --out-ts src/subtitlesData.ts \
       --out-json out/words.json
     ```
- **Fluxo B — Trilha + SFX sem voz sintética:**
  ```bash
  python scripts/generate_audio.py \
    --script-json audio_script.json \
    --out-wav out/audio_trilha_sfx.wav \
    --out-timing out/audio_timing.json \
    --no-voice
  ```

### Passo 4 — Montar Cenas 2.5D Calmas, Legenda Limpa e Endcard CTA
1. Configure `FOCAL = 920`, `Z0 = -300`, `Z1 = -100`, `Z2 = 0`, `Z3 = +65`, `Z4 = +95`, câmera com `rotDeg = 0`, deriva suave `±12–26 px`, zoom `0.992 → 1.018`, `flashAlpha = 0`, entradas em `easeOutCubic` sem giro, e valide `layoutProblems` (`layout: []`).
2. Desenhe a legenda (`KaraokeSubs` ou `drawKaraokeSubtitle`) **após** `applyPostProcess(...)` com tempo quantizado a `12 fps`.
3. No **beat final (Endcard CTA)** faça-o entrar na última frase falada (mantendo `SUBS_K.draw(ctx, tSec)` ativo em `y = 1062`), com `drawEndCard(...)` de [endCard.ts](./templates/engine/endCard.ts) e câmera estável.

### Passo 5 — Renderizar em Headless (`12fps/30fps`) + FFmpeg
```bash
npx tsc --noEmit && npx vite build --config vite.doc25d.config.ts
node scripts/render_video.mjs \
  --html doc25d.html \
  --audio out/audio_mix.wav \
  --out out/video_final.mp4 \
  --frames-dir out/frames \
  --beat-cuts 0,120,248,...
```
*(No Windows, se necessário, suba o servidor Vite separado e passe `--no-server --port 4173` para `render_video.mjs` / `stills.mjs`.)*

### Passo 6 — Auditoria Automática (Gates `G1–G7`) e Inspeção Visual
Rode [./scripts/verify_video.py](./scripts/verify_video.py) no MP4 final:
```bash
python scripts/verify_video.py --video out/video_final.mp4 --out-dir out
```
1. Exija **`7/7 PASS`** nos Gates `G1–G7` calibrados para o padrão calmo + Centro (guia em [./references/gates-de-qualidade.md](./references/gates-de-qualidade.md)).
2. Gere uma prancha panorâmica completa (com `analyze_reference.extract_exact_frames` + `build_grid_image`) + um frame em resolução cheia do endcard e **inspecione visualmente** todas as pranchas:
   - Legenda karaokê sempre em 1 linha única, Barlow 600 gelo em caixa de frase, sem caixa nem sombra borrada, sem encostar em placas/endcard.
   - Nada fora do sistema: sem madeira, pergaminho, sépia, alfinete, vinheta, branco puro ou azul; ocre nunca como texto sobre papel gelo.
   - Endcard sem molduras extras, foto P&B recortada limpa e CTA protagonista legível.
   - Nenhum texto ou objeto cortado fora da área segura e nenhuma sobreposição entre elementos acumulados na cena.
