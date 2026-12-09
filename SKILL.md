---
name: animacao-colagem
description: >-
  Use this skill whenever the user asks to create, reproduce, or animate a vertical
  video, reel, short, or motion graphics piece in the retro 2.5D documentary / analog
  collage style (paper cutouts, wood/parchment desks, red pushpins and string,
  Z-interleaved typography behind cutouts, 12fps-on-30fps stop-motion cadence,
  whip-pans with directional blur, or EarnEdits/Vox/Johnny Harris editorial motion).
  Covers scriptwriting, Wikimedia/editorial real images, asset generation/matting,
  portrait P&B cutout integration, TypeScript Canvas 2.5D engine with safe-frame
  guards, human-voice transcription/mixing + 1-line floating white/ocre karaoke
  subtitles, CTA-first frameless endcards, Playwright + FFmpeg rendering, and
  automated quality gates (G1-G7).
---

# Animação Documentário Retrô 2.5D (Colagem Analógica em Código)

Skill completa e auditável para produzir vídeos verticais (`9:16`) no estilo **Documentário Retrô 2.5D / Colagem Analógica** usando a stack determinística **TypeScript + Vite + HTML5 Canvas 2.5D + Playwright + FFmpeg + Python**.

## Parâmetros Invariantes do Estilo

| Pilar | Especificação Obrigatória | Referência |
| :--- | :--- | :--- |
| **Formato & Cadência** | `720×1280` (ou `1080×1920`), master `30 fps` com **`posterizeFrame(f, 30, 12)`** (`12 fps` real, `hold ∈ [48%, 65%]`, pico ACF em `lag_3`) | [Bíblia de Estilo](./references/biblia-estilo-documentario-25d.md) |
| **Enquadramento & Área Segura** | Composição centralizada; nenhum elemento cortado em nenhum quadro (exceto *whips*). Conteúdo em `x ∈ [40, 680]`, `y ∈ [64, 975]`. Use `fitCameraToSafeArea(...)` e `layoutProblems(...)` de `safeFrame.ts` | [safeFrame.ts](./templates/engine/safeFrame.ts) |
| **Voz & Roteiro** | Sem TTS sintético por padrão: ou `--no-voice` + roteiro minutado para o usuário gravar, ou áudio real transcrito via `mix_human_voice.py`; beats de `2.4–3.8s`, *motif loop* no final | [Padrão Reels & CTA](./references/padrao-reels-cta-e-karaoke.md) |
| **Legenda Karaokê** | **Máximo 1 linha** (`≤ 23` chars / `≤ 4` pal.), texto branco `#FFFFFF` flutuando direto na cena abaixo de `y=975` (`y=1045`), destaque em **Ocre `#D99A00`**, contorno escuro fino (`3.6px`), **sem caixa preta nem sombra colorida** | [karaoke.ts](./templates/engine/karaoke.ts) |
| **Imagens Reais** | Pessoa, obra, lugar ou objeto real citado na narração → buscar imagem real ([fetch_commons.py](./scripts/fetch_commons.py) ou web) e tratar no estilo editorial (recorte papel/sépia/grão) registrando créditos | [fetch_commons.py](./scripts/fetch_commons.py) |
| **Arquitetura 2.5D** | `FOCAL=500`, `Z0=-560` (blur `2.05–2.65px`) → `Z1=-185` (título atrás) → `Z2=0` (cutout) → `Z3=+140` (fio/pinos) → `Z4=+200` (placas `cy ≤ 215`) → `Z5` spotlight/vinheta/grão `12fps` | [Bíblia de Estilo](./references/biblia-estilo-documentario-25d.md) |
| **Endcard CTA** | **Sem excesso de molduras** (sem cartão, sem borda/bloco na foto, sem selo topo/fonte); retrato **recortado em P&B** integrado ao fundo, 100% **`Barlow Condensed`**, logo pequeno/discreto (`~155px`) e **CTA de proposta de valor** protagonista | [Padrão Reels & CTA](./references/padrao-reels-cta-e-karaoke.md) |
| **Câmera & Transições** | Pans contínuos (`~ -106 → +108 px`), `slow_push_in` / `pull_out`, `whip_pan ±350..520 px` com motion blur direcional + RGB split, *white flash* (exceto `holdEnd` no beat final) | [Padrão Reels & CTA](./references/padrao-reels-cta-e-karaoke.md) |
| **Luz, Cor & Textura** | Viés quente `R-B ∈ [35, 58]`, vinheta radial `0.35–0.78`, `laplacian_var ∈ [700, 1250]`; zero azul na paleta `@urafazitos` (`#25282A`, `#D99A00`, `#F2EEE4`, `#A94732`) | [Gates e Troubleshooting](./references/gates-de-qualidade.md) |
| **Áudio & Sync AV** | Trilha Ré menor com *ducking* + micro-dip pré-corte + SFX (`whip`/`thud`/`flash`), `silêncio ≤ 1.0%`, `sync evento↔onset ≥ 78%` | [Gates e Troubleshooting](./references/gates-de-qualidade.md) |

---

## Decisões Validadas com o Usuário (v3 aprovada, 2026-12-04)

Regras fechadas no vídeo "O sentido da colonização" (101 s, locução humana, versão aprovada como "perfeita"):

1. **Imagens reais sem pedir permissão:** sempre que ajudar (pessoa, obra, lugar ou objeto real citado), buscar imagem real na internet (`fetch_commons.py`, `--wikipedia pt`, ou web) e aplicar o estilo aprovado: `stylize_photo.py --tone sepia --frame torn`, desenhada no `Z2` com alfinete vermelho no topo, sombra na mesa e entrada caindo (`easeOutBack`). Licença restrita/fair use: avisar antes de publicar.
2. **Nada cortado, nunca:** composição centralizada; conteúdo a `~90%` do layout nominal; pan de cada beat de `-A` a `+A` com `maxPan(...)`; `fitCameraToSafeArea` só como rede de segurança. Inspecionar `corte + 9` e `corte_seguinte − 14` de todos os beats antes do render.
3. **Legenda karaokê:** 1 linha, palavra ativa em ocre `#D99A00`, faixa própria abaixo de `y = 975`, desenhada depois do pós-processamento.
4. **Cartão final:** sem molduras; retrato do autor recortado em P&B (`cutout_portrait.py`) integrado à mesa com halo quente; manchete de valor em 2 linhas (gelo + ocre); **botão grande "SEGUE O @URAFAZITOS" como CTA principal**; **sem linha de apoio**, sem código "T.01", sem fonte, sem "salva e segue", sem eco da tese; logo pequeno (`~155 px`, `alpha 0.85`); câmera assenta e não faz whip-out.
5. **Áudio com locução humana:** narração com `loudnorm I=-16`, sem silêncio nas pontas (ver regras 8–9; o antigo `apad` de ~4 s após a última palavra foi abolido), trilha `--no-voice` com `duration_sec` do vídeo inteiro, *sidechain* sob a voz, `whip`+`thud` em todo corte e `thud` nas entradas do cartão final.
6. **Gates:** enquadramento vence o G3. O cartão final parado pode levar o G1 a `~65.7%` de hold: aceitável, reporte ao usuário em vez de mexer no cartão.

### Decisões de 2026-12-09 (vídeo "Ajuste fiscal", 92.6 s)

7. **Retrato do cartão final é SEMPRE o oficial:** `retrato-rafael-ocre.webp` do segundo cérebro (`G:\Meu Drive\MemoriaIA\design-systems/rafazitos/assets/retrato-rafael-ocre.webp`, ou `design-systems/rafazitos/assets/` no cofre), recortado em P&B com `cutout_portrait.py`. Nunca usar outra foto (frames da gravação, recortes de thumbnails etc.).
8. **Zero silêncio nas pontas:** o vídeo começa **na primeira palavra** e termina **logo após a última** (substitui o `apad` de ~4 s da regra 5). Corte a narração com `ffmpeg -ss <1ª palavra − 0.12 s> -to <fim da última + 0.15 s>` (fades de 30 ms/150 ms), desloque os timestamps de `words.json` e passe `--duration` = duração cortada ao `mix_human_voice.py`.
9. **Cartão final entra durante a última frase falada:** `END_CARD_START` = início da última frase (ex.: "e criar condições..."), `END_CARD_SEC` = fim do áudio − `END_CARD_START` (~3–4 s); a frase deixa de ter beat próprio e a legenda karaokê continua sobre o cartão (`SUBS_K.draw` após o pós-processamento do cartão).
10. **Quando o vídeo é só "fonte de áudio":** extraia o áudio (`ffmpeg -vn`), descarte a imagem; transcreva com `transcribe_words.py` e junte tokens partidos pelo Whisper ("R" "$" "78" → "R$ 78", "30" "%" → "30%") mantendo slots vazios para não deslocar índices.
11. **Busca de foto de pessoa:** use o nome completo (`"Luiz Inácio Lula da Silva"`, não `"Lula"` — que retorna o molusco) e confira a imagem antes de estilizar.

Implementação de referência de todas as regras: [examples/colonizacao-locucao-humana/](./examples/colonizacao-locucao-humana/).

---

## Runbook Passo a Passo

### Passo 0 — Setup do Projeto de Vídeo
1. Copie o motor base de [./templates/engine/](./templates/engine/) para o repositório alvo (`doc25d.html`, `vite.doc25d.config.ts` e `src/doc25d/`, incluindo `karaoke.ts` e `safeFrame.ts`).
2. Garanta dependências instaladas:
   - Node: `typescript`, `vite`, `playwright-core` (com Chromium instalado no cache Playwright ou `/Applications/Google Chrome.app`).
   - Python: `numpy`, `pillow` + `ffmpeg`/`ffprobe`; e `mlx_whisper` ou `faster_whisper` quando houver áudio gravado pelo usuário.

### Passo 1 — Roteiro, Beats e Fluxo de Voz
Leia [./references/roteiro-e-ritmo.md](./references/roteiro-e-ritmo.md) e [./references/padrao-reels-cta-e-karaoke.md](./references/padrao-reels-cta-e-karaoke.md):
1. Estruture em beats de `2.4–3.8s` alternando palcos `Z0` (`woodDesk` ↔ `parchmentFactory`) e definindo o **prop de *motif loop***.
2. Mantenha todo conteúdo dentro de `x ∈ [40, 680]`, `y ∈ [64, 975]` (`placas/ribbons Z4` em `cy ≤ 215`) para nunca colidir com a legenda karaokê (`y = 1045`).
3. Escolha o modo de áudio:
   - **Sem narração gravada ainda:** crie `audio_script.json` a partir de [./templates/audio-script.example.json](./templates/audio-script.example.json) e rode com `--no-voice`, entregando o roteiro minutado junto com o vídeo.
   - **Com narração enviada pelo usuário:** mapeie os `beat_starts` a partir dos timestamps reais da fala.

### Passo 2 — Buscar Imagens Reais, Gerar Ilustrações e Recortar Retrato P&B
1. Busque fotos/gravuras reais citadas na narração com [./scripts/fetch_commons.py](./scripts/fetch_commons.py) registrando créditos.
   - Sem foto no Commons: use a imagem principal do verbete da Wikipédia (`--wikipedia pt`); se ainda faltar, busque na web. Licença "Conteúdo restrito"/fair use em `*.credits.json`: avise o usuário antes de publicar.
   - Trate a foto no estilo editorial com [./scripts/stylize_photo.py](./scripts/stylize_photo.py) (`--tone sepia --frame torn` para personagens históricos; amplia fotos pequenas de verbete):
     ```bash
     python scripts/fetch_commons.py --query "Caio Prado Júnior" --wikipedia pt --pick 0 --out public/doc25d/raw/caio.jpg
     python scripts/stylize_photo.py --in public/doc25d/raw/caio.jpg --out public/doc25d/assets/caio_cutout.png --tone sepia --frame torn --size 560
     ```
2. Prepare backdrops (`9:16`) e cutouts sobre `#FFFFFF` com [./scripts/prepare_assets.py](./scripts/prepare_assets.py):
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
3. Para o endcard integrado ao fundo, extraia o **retrato recortado P&B transparente** (sem borda e sem bloco colorido atrás) com [./scripts/cutout_portrait.py](./scripts/cutout_portrait.py):
   ```bash
   python scripts/cutout_portrait.py \
     --input path/to/retrato-fundo-solido.webp \
     --out public/doc25d/assets/retrato_cutout_pb.png
   ```
4. Inspecione os PNGs gerados para confirmar ausência de halo branco/ocre nos recortes e cabelo.

### Passo 3 — Áudio & Legenda Karaokê (1 Linha + Ocre)
- **Fluxo A — Com narração enviada pelo usuário (padrão recomendado para Reels):**
  Execute [./scripts/mix_human_voice.py](./scripts/mix_human_voice.py) (ou apenas [./scripts/transcribe_words.py](./scripts/transcribe_words.py) se for mixar separado):
  ```bash
  python scripts/mix_human_voice.py \
    --audio path/to/narracao.mp4 \
    --beat-starts 0,4.3,8.2,... \
    --flashes 58.0,85.2 \
    --out-wav out/audio_mix.wav \
    --out-ts src/subtitlesData.ts \
    --out-json out/words.json
  ```
- **Fluxo B — Trilha + SFX sem voz sintética (usuário vai gravar depois):**
  Execute [./scripts/generate_audio.py](./scripts/generate_audio.py) com `--no-voice`:
  ```bash
  python scripts/generate_audio.py \
    --script-json audio_script.json \
    --out-wav out/audio_trilha_sfx.wav \
    --out-timing out/audio_timing.json \
    --no-voice
  ```
  *(Use sem `--no-voice` apenas quando o usuário pedir explicitamente narração TTS sintética).*

### Passo 4 — Montar Cenas 2.5D, Legenda Limpa e Endcard CTA
Seguindo [./references/padrao-reels-cta-e-karaoke.md](./references/padrao-reels-cta-e-karaoke.md):
1. Configure `FOCAL_25D = 500`, `Z0 = -560` (`blur(2.05px–2.65px)`), `Z1 = -185`, `Z2 = 0`, `Z3 = +140`, `Z4 = +200`, pans contínuos (`~ -106 → +108 px`) + whips (`±350..520 px`) e valide com `fitCameraToSafeArea` / `layoutProblems` de [safeFrame.ts](./templates/engine/safeFrame.ts).
2. Nos beats com legenda, renderize `drawKaraokeSubtitle(ctx, posterizeFrame(f, 30, 12) / 30, KARAOKE_LINES)` de [karaoke.ts](./templates/engine/karaoke.ts) **após** `applyPostProcess(...)` — texto branco `#FFFFFF`, destaque em **Ocre `#D99A00`**, contorno escuro fino, **sem caixa preta nem sombra laranja**, máximo 1 linha.
3. No **beat final (Endcard CTA)** use `holdEnd = true` (sem *whip-out*), retrato P&B recortado integrado diretamente ao palco iluminado, 100% `Barlow Condensed`, proposta de valor forte explicando **por que seguir** + botão limpo em `#D99A00` + logo pequeno/discreto (`~155 px`), **zero excesso de molduras**.
   - Template pronto: `drawEndCard(ctx, t, { headline: [linha1, linha2Ocre], button, portrait, signature })` (sem `sub`: o botão SEGUE é o CTA principal) de [endCard.ts](./templates/engine/endCard.ts).
4. **Movimento sem cortar nada:** planeje o pan de cada beat com `maxPan(boxes, zoomFinal, "x")` de [safeFrame.ts](./templates/engine/safeFrame.ts) (a câmera vai de `-A` a `+A`) e desenhe o conteúdo a `~90%` do layout nominal para sobrar folga. Nunca use só `fitCameraToSafeArea` para "salvar" um layout apertado: ele puxa a câmera para o centro e congela o beat (G1/G3 falham).
5. Exemplo completo e testado: [examples/colonizacao-locucao-humana/](./examples/colonizacao-locucao-humana/).

### Windows
`render_video.mjs` e `stills.mjs` procuram Chromium/Chrome/Edge em Windows, macOS e Linux (ou `CHROME_PATH`) e sobem o `vite preview` com `shell: true`. Se o preview não responder, suba-o à mão (`npx vite preview --port 4179 --strictPort`) e rode com `--no-server`. No Windows, rode `verify_video.py` com `PYTHONIOENCODING=utf-8`.

### Passo 5 — Renderizar em Headless (`12fps/30fps`) + FFmpeg
```bash
npx tsc --noEmit && npx vite build --config vite.config.ts
node scripts/render_video.mjs \
  --html doc25d.html \
  --audio out/audio_mix.wav \
  --out out/video_final.mp4 \
  --frames-dir out/frames \
  --beat-cuts 0,345,618,...
```

### Passo 6 — Auditoria Automática (Gates `G1–G7`) e Inspeção Visual
Rode [./scripts/verify_video.py](./scripts/verify_video.py) no MP4 final:
```bash
python scripts/verify_video.py --video out/video_final.mp4 --out-dir out
```
1. Exija **`7/7 PASS`** nos Gates `G1–G7` (guia de calibração em [./references/gates-de-qualidade.md](./references/gates-de-qualidade.md)).
2. Gere uma prancha panorâmica completa (com `analyze_reference.extract_exact_frames` + `build_grid_image`) + um frame em resolução cheia do endcard e **inspecione visualmente** todas as pranchas:
   - Legenda karaokê sempre em 1 linha única, sem caixa preta nem sombra colorida, sem encostar em placas/endcard.
   - Endcard sem molduras extras, foto P&B recortada limpa e CTA protagonista legível.
   - Nenhum texto ou objeto cortado fora da área segura; motion blur limpo nos whips.

### Passo 7 — Engenharia Reversa de Novas Referências (Opcional)
Se o usuário fornecer um novo vídeo de referência `.mp4`/`.vtt`, analise-o antes de codificar com [./scripts/analyze_reference.py](./scripts/analyze_reference.py):
```bash
python scripts/analyze_reference.py --video ref.mp4 --vtt ref.vtt --out-dir ref_analysis
```
