# Gates de Qualidade (`G1–G7`) e Troubleshooting Validado

Todos os vídeos gerados pela skill devem passar pela auditoria determinística de `scripts/verify_video.py`, baseada diretamente nas medições dos 3 vídeos de referência e validada em peças de 10s, 60s e 101s.

---

## 1. Tabela dos 7 Gates Obrigatórios

| Gate | Métrica Medida | Faixa Aprovada | O que Garante |
| :--- | :--- | :--- | :--- |
| **`G1` Cadência Real** | `hold_pct` e `MAD_ACF(lag_3)` vs `lag_1` | `hold ∈ [48%, 65%]` e `lag_3 > lag_1` | Cadência stop-motion real de `12 fps` sobre timeline `30 fps` (passos `+2/+3`). |
| **`G2` Ritmo de Beats** | `asl_sec` e `beats_per_10s` | `ASL ∈ [2.4s, 3.8s]` ou `≥ 2.5 beats/10s` | Ritmo ágil de atenção sem planos mortos longos. |
| **`G3` Dinâmica & Whips** | `p90_speed_px_s` e `whip_peak_count` | `p90 ≥ 140 px/s` e `≥ 3 whips / 10s` | Câmera viva nos trechos de explicação + transições rápidas com impacto. |
| **`G4` Profundidade 2.5D** | `mean_parallax_std_px` | `≥ 1.4 px` (em `720p`) | Separação visível entre planos `Z0`, `Z1`, `Z2`, `Z3` e `Z4`. |
| **`G5` Luz, Cor & Vinheta** | `mean_warm_cool_rb`, `mean_vignette_ratio`, `mean_luma` | `R-B ∈ [35, 58]`; `vig ∈ [0.35, 0.78]`; `Y ∈ [70, 130]` | Temperatura âmbar/sépia fiel, contraste centro-borda dramático sem estourar nem apagar. |
| **`G6` Textura Analógica** | `mean_laplacian_var` | `∈ [700, 1250]` | Equilíbrio entre textura de papel/grão orgânico e suavidade óptica de película. |
| **`G7` Áudio & Sync AV** | `visual_event_to_onset_sync_pct`, `silence_pct_lt_neg38` | `sync ≥ 78%`; `silêncio ≤ 1.0%` | Pelo menos 4 em cada 5 cortes/whips casam com um transiente sonoro (`±0.20s`), sem buracos de silêncio. |

---

## 2. Guia de Diagnóstico e Correções Testadas em Produção

1. **`G3` reprovou (`p90_speed_px_s < 140 px/s`) em vídeos de 60s–120s:**
   - *Causa:* com `~60%` dos quadros em *hold* (`speed = 0`), beats de `3–4s` com pans curtos (`±60 px`) derrubam o `p90` para `~125–135 px/s`.
   - *Correção:* use `makeBeatCamera` com deslocamento contínuo de `-106 → +108 px` durante o beat e `settleF = 7–9` frames, além de `whips ±350 / ±520 px` nas entradas/saídas.
2. **`G4` reprovou (`mean_parallax_std_px < 1.4 px`):**
   - *Causa:* `focalDistance = 920` com `Z0 = -350` gera fator diferencial pequeno (`0.46`) se os *whips* forem curtos.
   - *Correção:* encurte `FOCAL_25D = 500`, recue o fundo para `Z0 = -560` (`pf = 0.47`) e traga `Z3/Z4` para `+140 / +200` (`pf = 1.67`), elevando o diferencial de paralaxe para `1.20` (`G4 ~1.5–1.7 px`).
3. **`G5` reprovou por vinheta alta (`vig > 0.78` em cenas de pergaminho claro):**
   - *Correção:* em cenas claras (`parchment`), feche a vinheta para `rInner = 0.26 * W`, `rOuter = 0.58 * H` e `vignetteStrength = 0.74–0.78`. Em madeira escura (`wood`), adicione *spot cone* suave (`alpha = 0.25`) para manter `Y ∈ [95, 118]`.
4. **`G6` reprovou por `laplacian_var > 1250` (especialmente com legendas brancas flutuantes):**
   - *Causa:* contorno grosso (`lineWidth ≥ 5px`) em legenda branca pura somado a pergaminho nítido adiciona energia de alta frequência acima de `1250`.
   - *Correção:* mantenha o contorno da legenda karaokê fino (`lineWidth = 3.6px` + `shadowBlur = 9`) e aumente o desfoque de profundidade em `Z0` (`blur(2.65px)` no pergaminho e `blur(2.05px)` na madeira). Isso leva `laplacian_var` para `~1100–1180` preservando cortes e texto perfeitamente nítidos.
5. **`G7` reprovou por `sync < 78%` com narração humana contínua ou no modo `--no-voice`:**
   - *Causa:* fala humana contínua em `-16 dBFS` mantém o RMS alto entre 50 ms bins consecutivos, mascarando *whips* e *thuds* internos se eles estiverem fracos (`gain < 0.5`).
   - *Correção:* use micro-dip pré-corte de `50 ms` (`width = 0.028s`) tanto na trilha quanto na atenuação de respiração (`-55%`) imediatamente antes do corte (`b_t - 0.07s`), seguido de `whip` curto (`0.05s`) + `thud` percussivo (`attack = 0.001s, decay = 0.14s`) em `scripts/mix_human_voice.py`.
6. **Checklist de Inspeção Visual:**
   - Legenda karaokê em **1 linha única**, branco `#FFFFFF` + ativo `#D99A00`, **sem caixa preta e sem sombra laranja**.
   - Endcard **sem excesso de molduras**, retrato P&B recortado integrado ao fundo, logo pequeno e CTA com proposta de valor em `Barlow Condensed`.
   - Sem *whip-out* no último beat (`holdEnd = true`), para o CTA permanecer estável até o último quadro.
