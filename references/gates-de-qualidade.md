# Gates de Qualidade (`G1–G7`) e Troubleshooting Validado

Todos os vídeos gerados pela skill devem passar pela auditoria determinística de `scripts/verify_video.py`, recalibrada em **2026-12-14** para o **padrão calmo anti-labirintite no mundo do Centro**.

---

## 1. Tabela dos 7 Gates Obrigatórios (Padrão Calmo + Centro)

| Gate | Métrica Medida | Faixa Aprovada | O que Garante |
| :--- | :--- | :--- | :--- |
| **`G1` Cadência Real** | `hold_pct` e `MAD_ACF(lag_3)` vs `lag_1` | `hold ∈ [48%, 92%]` e `lag_3 > lag_1` | Cadência stop-motion real de `12 fps` sobre timeline `30 fps` (passos `+2/+3`), permitindo câmera calma sem tremulação. |
| **`G2` Ritmo de Leitura** | `asl_sec` e `beats_per_10s` | `ASL ∈ [3.8s, 7.5s]` ou `≤ 2.8 beats/10s` | Blocos temáticos longos o bastante para o espectador ler e absorver a cena com calma, acumulando elementos na tela. |
| **`G3` Câmera Estável** | `p90_speed_px_s` e `whip_peak_count` | `p90 ≤ 45.0 px/s` e `whips ≤ 1.2 / 10s` | Câmera suave sem *whip-pans* agressivos e sem rotação (evita labirintite e tontura). |
| **`G4` Profundidade Sutil** | `mean_parallax_std_px` | `∈ [0.3, 1.5] px` (em `720p`) | Separação 2.5D confortável entre planos sem causar desconforto visual. |
| **`G5` Luz & Paleta do Centro** | `mean_warm_cool_rb`, `mean_vignette_ratio`, `mean_luma`, `max_blue_pct`, `max_pure_white_pct` | `R-B ∈ [-8, 30]`; `vig ≥ 0.80`; `Y ∈ [45, 190]`; azul `≤ 0.5%`; branco puro `≤ 1%` (por beat) | Cor neutra da paleta carvão·ocre·gelo·granito: sem viés quente ou sépia, sem vinheta, nada de azul e nada de branco `#FFFFFF`. |
| **`G6` Textura** | `mean_laplacian_var` | `∈ [700, 1600]` | Nitidez de luz dura e retícula sem virar serrilhado digital. |
| **`G7` Áudio & Sync AV** | `visual_event_to_onset_sync_pct`, `silence_pct_lt_neg38` | `sync ≥ 78%`; `silêncio ≤ 1.0%` | Cortes e entradas de elementos casam com transientes sonoros (`±0.20s`), sem buracos de silêncio nas pontas ou no meio. |

---

## 2. Guia de Diagnóstico e Correções Testadas em Produção

1. **`G2` reprovou (`ASL < 3.8s` — cortes rápidos demais):**
   - *Causa:* cortes a cada frase curta ou cláusula (`2–3 s`) cansam a visão e deixam pouco tempo de leitura.
   - *Correção:* agrupe frases relacionadas em **cenas temáticas de `4.0–7.5 s`** e faça os novos cartões/ícones/fotos entrarem acumulando na mesma composição.
2. **`G3` reprovou (`p90_speed > 45 px/s` ou `whips > 1.2 / 10s`):**
   - *Causa:* *whip-pans* entre beats, pans longos rápidos ou `rotDeg != 0`.
   - *Correção:* use câmera calma (`rotDeg = 0` sempre, `x: -dir*26 -> -dir*12 -> +dir*12`, `zoom: 0.992 -> 1.018`, `y: 0 -> -6`), remova o micro-drift senoidal de `camera25d.ts` e deixe `flashAlpha = 0`.
3. **`G4` fora da faixa (`mean_parallax_std > 1.5 px` ou `< 0.3 px`):**
   - *Correção:* use `FOCAL = 920`, `Z0 = -300`, `Z1 = -100`, `Z2 = 0`, `Z3 = +65`, `Z4 = +95` (medido em produção: `~0.7 px`).
4. **`G5` reprovou (mundo do Centro, 2026-12-12):**
   - *`vig < 0.80`:* sobrou vinheta. Tire `vignetteMode`/`vignetteStrength` do `applyPostProcess` (o padrão é `"none"`).
   - *`R-B > 30`:* entrou cor quente. Confira fotos (`stylize_photo.py` em mono) e remova tintas quentes.
   - *Azul `> 0.5%`:* algum asset ou ícone tem azul. A paleta não tem azul: troque.
   - *Branco puro `> 1%`:* substitua `#FFFFFF` por `#F2EEE4` em todos os ícones, placas e legendas.
5. **`G6` reprovou por `laplacian_var > 1600`:**
   - *Correção:* aumente o desfoque do palco (`getStage("lambeWall", seed, 2.2–2.6)`) antes de mexer em legenda ou recortes.
6. **`G7` reprovou (`sync < 78%` ou `silêncio > 1.0%`):**
   - *Correção:* garanta trilha contínua em Ré menor do frame `0` até o último frame (`fade-in <= 0.10s`, `fade-out <= 0.18s`), corte o silêncio inicial da voz (`--trim-start`), e adicione `paper` + `thud` suave nas trocas de cena (`mix_human_voice.py --calm-sfx`).
7. **Checklist de Inspeção Visual:**
   - Legenda karaokê em **1 linha única**, Barlow 600 em caixa de frase, gelo `#F2EEE4` + palavra falada `#D99A00`, contorno carvão, **sem caixa e sem sombra borrada**.
   - Nada de madeira, pergaminho, sépia, alfinete, vinheta, branco puro ou azul; ocre nunca como texto sobre papel gelo.
   - Endcard **sem excesso de molduras**, retrato oficial (`retrato-rafael-ocre.webp`) recortado em P&B integrado ao fundo, logo pequeno e CTA `"SEGUE O @URAFAZITOS"` em `Barlow Condensed`, entrando durante a última frase falada.
   - Nenhuma sobreposição entre elementos acumulados na cena; elemento âncora presente já no início de cada cena (`d: -0.15`).
