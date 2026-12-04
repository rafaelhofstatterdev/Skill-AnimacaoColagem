# Bíblia do Estilo — Documentário Retrô 2.5D (Colagem Analógica)

Especificação visual, espacial, cinemática, óptica e sonora derivada da análise quadro a quadro de três referências verticais de alta performance (*Vikings* `49.7s`, *Zipper* `40.2s`, *Mona Lisa* `30.4s`, todas em `720×1280` `9:16` a `30 fps` master) e validada em código via pipeline Opção A.

---

## 1. Benchmarks Medidos nas Referências

| Métrica | `Vikings` | `Zipper` | `Mona Lisa` | Faixa Alvo |
| :--- | :--- | :--- | :--- | :--- |
| **Container / Cadência Real** | `30 fps` / **`10–12 fps`** (`hold=59.4%`) | `30 fps` / **`12 fps`** (`hold=57.2%`) | `30 fps` / **`12 fps`** (`hold=59.3%`) | Master `30 fps` com **`posterizeFrame(f, 30, 12)`** |
| **Autocorrelação (`MAD_ACF`)** | `lag_3 = 0.436 > lag_1 = -0.162` | `lag_3 = 0.294 > lag_1 = -0.224` | `lag_3 = 0.285 > lag_1 = -0.060` | `lag_3 > lag_1` |
| **Ritmo de Beats (`ASL`)** | `15` beats (`ASL=3.31s`, `3.0/10s`) | `13` beats (`ASL=3.09s`, `3.2/10s`) | `9` beats (`ASL=3.38s`, `3.0/10s`) | `2.4–3.8s` (ou `≥2.5 beats/10s`) |
| **Velocidade Câmera (`p90` / `max`)** | `179.0 / 2761.2 px/s` (`20 whips`) | `271.8 / 1954.4 px/s` (`22 whips`) | `369.4 / 3177.3 px/s` (`20 whips`) | `p90 ≥ 140 px/s`, `≥ 3 whips/10s` |
| **Paralaxe 2.5D (`std`)** | `med=1.65 px`, `p90=3.73 px` | `med=2.14 px`, `p90=6.38 px` | `med=2.52 px`, `p90=7.40 px` | `mean ≥ 1.4 px` (em `720p`) |
| **Luminância Média (`Y`)** | `114.76` (pergaminho claro) | `90.08` (bancada média) | `81.45` (madeira/museu) | `70 – 130` |
| **Temperatura (`R - B`)** | `+46.16` | `+43.95` | `+41.17` | **`+35 a +58`** |
| **Vinheta (cantos/centro)** | `0.716` (até `0.136` no íris) | `0.565` (até `0.178`) | `0.541` (até `0.054` no museu) | **`0.35 – 0.78`** (padrão) |
| **Textura (`Laplacian Var`)** | `871.68` | `1017.47` | `1074.04` | **`700 – 1250`** |
| **Áudio (`mean / sync / silêncio`)** | `-20.0 dBFS` / `80.6%` / `0.1%` | `-19.0 dBFS` / `84.6%` / `0.1%` | `-19.3 dBFS` / `87.0%` / `0.0%` | `sync ≥ 78%`, `silêncio ≤ 1.0%` |

---

## 2. Regras Invariantes do Estilo

1. **Cadência Stop-Motion Editorial (`12 fps` sobre `30 fps`):**
   - Toda a composição (câmera, cutouts, ribbons, *paper boil* e até os *whip-pans*) atualiza em degraus quantizados de `+2/+3` frames (`step = 30 / 12 = 2.5`), produzindo `~57–61%` de quadros idênticos em `30 fps`.
   - **Nunca** renderize câmera lisa em 30fps ou 60fps: a sensação tátil de colagem analógica depende dessa quantização uniforme.
2. **Arquitetura de 6 Camadas `Z0`–`Z5` (Projeção 2.5D):**
   - `Z0` (`z = -350`, fator de paralaxe `~0.72×`): palco físico contínuo (mesa de tábuas escuras, pergaminho com xilogravura, feltro de alfaiate, parede rachada). Deve ser desenhado com **flancos espelhados** (`drawSeamlessBackdrop`) para nunca mostrar borda preta em *whips*.
   - `Z1` (`z = -140`, `~0.87×`): gravuras de fundo, mapas, **títulos monumentais e contadores posicionados ATRÁS do recorte principal** (*Z-interleaving*).
   - `Z2` (`z = 0`, `1.00×`): sujeito principal recortado (livro, personagem histórico, emblema/moldura), com sombra dupla projetada sobre `Z0`/`Z1`.
   - `Z3` (`z = +90`, `~1.11×`): props táteis e conectores — recortes de jornal, alfinetes vermelhos 3D, barbante vermelho animado, selo de cera, sublinhado à mão.
   - `Z4` (`z = +145`, `~1.19×`): placas de papel rasgado com contorno fractal e faixas curvadas 2.5D (*ribbons*) que atravessam a frente do sujeito.
   - `Z5` (HUD pós-câmera): cones de *spotlight* cenital, vinheta radial, suavidade óptica `blur(0.55px)` pré-grão, overlay fibroso `multiply`, grão `12 fps` `overlay` e *flash* branco de transição.
3. **Palco Contínuo e Zona Segura `9:16`:**
   - Em `720×1280`, mantenha textos críticos e sujeito principal entre `Y = 18%` e `Y = 78%` (`230px` a `1000px`), com margem lateral mínima de `36px` (`width ≤ 648px`).
   - Sempre que possível, faça a câmera deslizar sobre o mesmo palco (ou faça *whip* interno entre duas áreas do mesmo cenário) antes de cortar.

---

## 3. Câmera e Transições (Parâmetros Calibrados em `720×1280`)

*Se renderizar em `1080×1920`, multiplique deslocamentos em `px` e velocidades em `px/s` por `1.5×`.*

| Movimento | Parâmetros | Easing | Uso |
| :--- | :--- | :--- | :--- |
| **`slow_push_in` / `pull_out`** | Zoom `±6% a ±12% / s`, pan `40–110 px/s` | `linear` / `easeOutCubic` | Construir tensão ou abrir o quadro final |
| **`desk_pan_25d`** | `80–220 px/s` em X/Y | `easeOutCubic` | Navegar entre objeto, contador e placa no mesmo palco |
| **`whip_pan`** | **`1000–2800 px/s`** em `8–12 frames` (`30fps`) | `easeInOutExpo` | Transição rápida entre beats ou virada interna |
| **`snap_zoom`** | Pulso `±100% / s` em `8–15 frames` | `easeOutCubic` / `easeOutBack` | Entrada pós-flash ou impacto de ruptura |
| **`handheld_drift`** | Senoides determinísticas `~1.0 px` (`0.3 Hz`) | Contínuo | Evitar sensação de imagem digital estática |
| **`dampedPendulum`** | `±2° a ±3.5°`, `0.75–1.1 Hz` | Senoide amortecida | Objetos pendurados, emblemas ou impulso pós-impacto |

### Efeitos Ópticos Acoplados à Velocidade
- **Motion blur direcional:** ativo quando `speed > 480 px/s`, com multi-amostragem ao longo do vetor unitário `(vx/speed, vy/speed)` até `18 px` de deslocamento.
- **Aberração cromática (RGB split):** ativa quando `norm > 0.25`, deslocando canais com `lighter` em `±5.5 px * norm`.
- **Flash branco de câmera (`white_flash`):** rampa crescente nos últimos `5` frames do beat anterior (`alpha -> 0.96` em `#F4F1EA`) e decaimento exponencial nos primeiros `9` frames do beat seguinte.

---

## 4. Iluminação, Vinheta, Sombras e Cor

1. **Luz Direcional e Sombra Dupla (`applyZShadow`):**
   - Luz padrão vinda de cima (`lx = -0.35`, `ly = -0.85`).
   - Deslocamento e desfoque crescem proporcionalmente à altura `(zDepth - surfaceZ)`:
     - `shadowBlur = max(8, height * 0.075)`
     - `shadowOffsetX = height * 0.045 * (-lx)`
     - `shadowOffsetY = height * 0.068 * (-ly)`
     - Cor: `rgba(10, 6, 2, 0.52)` (preto quente, nunca `#000000` neutro).
2. **Vinheta Radial (`rInner`, `rOuter`):**
   - Modo padrão (`standard`): `rInner = 0.26 * W`, `rOuter = 0.58 * H`, `vignetteStrength = 0.56–0.78` (use `0.75–0.78` em fundos de pergaminho claro para impedir cantos claros estourando `vig > 0.80`).
   - Modo spotlight (`tight_spotlight`): `rInner = 0.20 * W`, `rOuter = 0.54 * H`, `vignetteStrength = 0.72–0.80` + 2 cones superiores (`rgba(255, 212, 148, 0.26)` em `screen`).
3. **Paleta Canônica:**
   - **Pergaminho claro:** `#E7BD91`, `#E5C69B`, `#DFC8A2`, `#C7A982`
   - **Madeira / Terra:** `#6E5033`, `#5E4128`, `#423320`
   - **Tinta / Sombra quente:** `#1A1008`, `#0C0803`
   - **Acento único Carmim:** `#962420` (títulos/selos), `#B32B24` (sublinhados/faíscas), `#A62820` (fios/alfinetes)
   - **Dourado envelhecido:** `#D8AB71`
4. **Textura Analógica e Suavidade Óptica:**
   - Antes do grão, aplicar suavidade óptica `blur(0.55px)` na cena composta para eliminar serrilhados digitais e manter `laplacian_var` dentro de `[700, 1250]`.
   - Sobrepor `paper_fiber_overlay.png` em `multiply` (`alpha = 0.11`), tint quente `#C88A48` em `soft-light` (`alpha = 0.12–0.14`) e `grain_XX.png` em `overlay` (`alpha = 0.05`) indexado a `12 fps`.

---

## 5. Arquitetura Sonora em 3 Trilhas

1. **Locução (`150–3000 Hz`):** voz firme e presente (`highpass 90 Hz`, leve boost `2.4 kHz +3 dB`, compressão `3.5:1`), sem vazar sobre os cortes.
2. **Cama Musical Contínua (`20–150 Hz` + harmônicos):** mantém `silence_pct_lt_neg38 ≤ 1.0%`; aplica **sidechain ducking** (`-5 dB` sob a voz) e **micro-dips de ~90 ms (`-55%`) imediatamente antes dos cortes principais** para destacar o ataque dos transientes.
3. **Foley & SFX Sincronizados (`±0.10s` do evento visual):**
   - `thud` grave (`110–160 Hz -> 38 Hz`) em quedas de livros/botas e cortes.
   - `tick` seco (`1400–1950 Hz`) em contadores de anos e alfinetes.
   - `whip` passa-banda (`400–2600 Hz`) nos `whip_pan`.
   - `pen` (ruído filtrado `2.8–7.5 kHz`) em sublinhados à mão.
   - `flash` (`thud` + estalo agudo) no pico do flash branco.
   - `metal` (harmônicos `920 / 1480 / 2340 Hz`) em quebras de corrente/objetos metálicos.
   - Masterização alvo: **`-19.2 dBFS`** com limitador suave `tanh`.
