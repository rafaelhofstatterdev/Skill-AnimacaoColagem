# Roteiro, Ritmo, Prompts de Assets e Tipografia

Guia operacional para estruturar o texto falado, transformar cada cláusula em cena física 2.5D e gerar ilustrações compatíveis com o pipeline de recorte e composição.

---

## 1. Estrutura Narrativa por Duração

| Duração | Nº de Beats | Total de Palavras (`2.2–2.9 WPS`) | Curva Dramática |
| :--- | :--- | :--- | :--- |
| **`10s` (`300f`)** | `3` beats principais (com `1` whip interno = `5–6` sub-beats medidos) | `24 – 30` palavras (`4` cláusulas) | **B1 (`0–3.3s`) Hook + Ano** → **B2 (`3.3–6.7s`) Conflito + Virada ("Mas...")** → **B3 (`6.7–10.0s`) Síntese + Motif Loop** |
| **`30s` (`900f`)** | `8 – 10` beats | `70 – 88` palavras | Pergunta/Fato absurdo → Contexto histórico → Escassez/Conflito → Virada com data → Consequência + Flash → Loop no cenário inicial |
| **`45–50s` (`1350–1500f`)** | `13 – 15` beats | `95 – 115` palavras | Hook físico → Âncora temporal → Escalada de ação (`3` micro-cenas no mesmo palco) → *"Mas aqui está a parte louca"* → Morph/Enumeração → Linha do tempo comparativa → Fecho |

### Regras de Escrita
1. **Cláusulas de `4.5 a 7.5` palavras:** cada pausa ou vírgula corresponde a uma mudança de câmera, entrada de placa ou alfinete.
2. **Mapeamento Substantivo → Objeto Tátil:** nunca deixe texto sem ancoragem física:
   - *Ano/Século* → contador rolante em `Z1` atrás de objeto + sublinhado vermelho ou selo de cera.
   - *Exploração / Dados / Evidências* → 3 recortes de jornal (`drawArchivalClipping`) presos por alfinetes vermelhos e conectados com barbante vermelho (`drawRedString`).
   - *Virada / Contradição ("Mas...", "Ignoraram")* → faixa de papel curvada 2.5D (`drawCurvedRibbon`) varrendo o sujeito + troca de palavra gigante atrás (`Z1`).
   - *Ruptura / Libertação* → emblema central com pulso de escala + partículas douradas/carmim + placa rasgada com dois alfinetes.
3. **Motif Loop Obrigatório:** o objeto ou palco de abertura (ex.: o livreto vermelho na bancada de madeira) **deve reaparecer** no beat final em escala menor ou integrado ao encerramento para fechar o arco visual.

---

## 2. Templates de Prompts para `image-generator`

Sempre gere os fundos (`9:16`) separados dos objetos/personagens (`1:1` ou `3:4` em **fundo `#FFFFFF` puro**). Evite estilo cartoon moderno ou vetorial chapado; exija estética de **gravura de época pintada / fotografia documental analógica quente**.

### Template A — Backdrop Bancada de Madeira (`9:16`)
> Vertical 9:16 top-down photograph/illustration for a retro analog documentary collage backdrop: rustic horizontal dark aged wooden workbench planks (`#3B2818`, `#5C3E24`, `#22160D`) with rich wood grain, subtle dark ink stains, warm tungsten spotlight illumination in the center fading smoothly to darker vignette edges. Tactile vintage editorial texture, warm sepia-amber color temperature, NO text, NO objects on top of the wood, NO logos.

### Template B — Backdrop Pergaminho com Gravura (`9:16`)
> Vertical 9:16 aged warm sepia-cream fibrous parchment paper (`#D5B78E` to `#B89668`) with subtle coffee stains, clean open lighter center for collage cutouts, and faint 19th-century sepia woodcut engraving etching in the lower and outer margins depicting `[TEMA: ex. industrial smokestacks and gears / nautical maps]`. Full-bleed edge-to-edge paper without black outer borders, NO text, NO numbers.
*(Nota: se a imagem gerada vier com borda preta nas pontas, use `--backdrop nome.png:0.045` no `prepare_assets.py`.)*

### Template C — Cutout de Objeto / Emblema (`1:1` sobre `#FFFFFF`)
> Square 1:1 isolated prop illustration for 2.5D paper cutout animation: vintage 19th-century `[DESCRIÇÃO DO OBJETO]` rendered in painted woodcut / analog documentary collage style with rich tactile texture and warm sepia/crimson/gold tones (`#8B1E1B`, `#D8AB71`, `#2D1D11`).
> CRITICAL: Centered cleanly with generous margin inside the frame on a PURE SOLID WHITE (`#FFFFFF`) background. NO drop shadows on the white background, NO readable text, NO cropped edges.
*(Nota: se o objeto tiver furos internos vazados — como elos de corrente ou aros — e não tiver partes brancas opacas internas, passe `--cutout nome.png:enclosed_white` no `prepare_assets.py`.)*

### Template D — Cutout de Personagem Histórico (`3:4` sobre `#FFFFFF`)
> Vertical 3:4 isolated portrait cutout illustration for 2.5D documentary animation: waist-up portrait of `[PERSONAGEM]` in vintage painted engraving / archival collage style (warm sepia-amber tones, tactile etched shading, subtle crimson accent, NOT modern cartoon or anime). Centered with generous margin on all sides on a PURE SOLID WHITE (`#FFFFFF`) background. NO drop shadow on the background, NO text, NO frame.

---

## 3. Tipografia Offline e Hierarquia

Ordem de fallback testada para renderização nítida em Canvas/Playwright no macOS (sem depender de internet no render headless):

| Papel | Pilha `font-family` | Cor Padrão | Uso |
| :--- | :--- | :--- | :--- |
| **Editorial Dramática (`editorial`)** | `"Didot", "Baskerville", "Georgia", serif` | `#962420` (carmim) ou `#E7BD91` (creme-ouro) ou `#1A1008` | Anos gigantes, títulos `Z1` atrás do sujeito, placas finais |
| **Máquina de Escrever (`typewriter`)** | `"American Typewriter", "Courier New", monospace` | `#1A1008` ou `#8B1E1B` | Etiquetas de contexto, datas, sublinhas de recortes de jornal |
| **Display Condensada (`condensed`)** | `"Copperplate", "Baskerville", "Georgia", serif` | `#1A1008` / `#D8AB71` | Carimbos, emblemas e rodapés |
