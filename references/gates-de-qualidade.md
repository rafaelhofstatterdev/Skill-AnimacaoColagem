# Gates de Qualidade (`G1–G7`) e Troubleshooting Validado

Todos os vídeos gerados pela skill devem passar pela auditoria determinística de `scripts/verify_video.py`, baseada diretamente nas medições dos 3 vídeos de referência.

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

Estes ajustes foram validados empiricamente ao levar um vídeo real de `3/7` para `7/7 PASS`:

1. **`G3` reprovou (`p90_speed_px_s < 140 px/s`):**
   - *Causa:* com `~60%` dos quadros em *hold* (`speed = 0`), o percentil 90 exige que boa parte dos `~40%` de quadros ativos tenha deslocamento contínuo, não apenas nos *whips*.
   - *Correção:* evite keyframes quase estáticos entre entradas e saídas. Dê amplitude contínua de `desk_pan_25d` (`~80–160 px` no beat) e `slow_push_in` / `slow_pull_out` (`1.06 → 1.30 → 0.91`), não apenas `1.00 → 1.04`.
2. **`G5` reprovou por vinheta alta (`vig > 0.78` em cenas de pergaminho claro):**
   - *Causa:* pergaminhos claros possuem cantos naturalmente luminosos; um raio `rOuter = 0.78 * H` quase não escurece os cantos superiores (`vig` local chega a `1.60+`).
   - *Correção:* em cenas claras (`parchment`), feche a vinheta para `rInner = 0.26 * W`, `rOuter = 0.58 * H` e `vignetteStrength = 0.76–0.78` (parando em `0.50` com `0.44 * strength`). Em cenas escuras (`wood_desk`), adicione um *spot cone* suave no centro (`alpha = 0.26`) se `Y < 50`.
3. **`G6` reprovou por `laplacian_var > 1250`:**
   - *Causa:* ilustrações de gravura em alta resolução combinadas com render CRF 16 e grão forte geram energia de alta frequência bem acima dos vídeos comprimidos de referência (`871–1074`).
   - *Correção:* aplique suavização óptica pré-grão (`ctx.filter = "blur(0.55px)"` no buffer composto da cena antes de desenhar o grão `12 fps`), opcionalmente `blur(0.85px)` no `Z0` distante, e mantenha `grain` em `overlay` com `alpha = 0.05` e `paperFiber` em `multiply` com `alpha = 0.11`.
4. **`G7` reprovou por `sync < 78%`:**
   - *Causa:* quando a voz já está falando exatamente no instante de um *whip* ou corte, o RMS de áudio já está alto e o transiente do SFX não gera salto `>= 3.5 dB`.
   - *Correção:* adicione um micro-dip de `80–90 ms` (`-55%`) na trilha musical `60–100 ms` antes de cada corte/whip principal e dispare um par `whip + thud` firme logo após o dip.
5. **Problemas Visuais Comuns Detectados na Inspeção das Pranchas:**
   - *Texto cortado nas bordas laterais:* reduza títulos gigantes em `Z1` de `112–138px` para `92–116px` em `720px` de largura.
   - *Alfinete sobrepondo letras em placas rasgadas:* aumente a largura da placa em `+40px` ou mova os pinos para `±(w/2 - 28)`.
   - *Sujeito entrando atrasado / borda espelhada visível após whip:* não comece `B2_CAM` em `x = -420` por `9` frames; comece em `x = -250` assentando em `7–8` frames.
   - *Corte de beat caindo no meio de um hold de `12 fps`:* alinhe os índices de corte de beat em múltiplos exatos do passo `2.5` (`F000`, `F100`, `F200`, `F300`, etc.) e force o script de render a não reutilizar o PNG anterior quando mudar de beat.
