# Roteiro, Ritmo, Prompts de Assets e Tipografia

Guia operacional para estruturar o texto falado, transformar cada cláusula em cena física 2.5D e gerar ilustrações compatíveis com o pipeline de recorte e composição.

---

## 1. Estrutura Narrativa por Duração (Ritmo Calmo 2026-12-14)

| Duração | Nº de Cenas Temáticas (`ASL 4.0–7.5 s`) | Total de Palavras (`2.2–3.1 WPS`) | Curva Dramática |
| :--- | :--- | :--- | :--- |
| **`10s` (`300f`)** | `2 – 3` cenas acumulativas | `24 – 30` palavras | **C1 (`0–5.0s`) Hook + Dado** → **C2 (`5.0–10.0s`) Virada + Motif Loop** |
| **`30s` (`900f`)** | `5 – 7` cenas | `70 – 88` palavras | Pergunta/Fato concreto → Contexto → Conflito → Virada → Loop no cenário inicial |
| **`60–89s` (`1800–2670f`)** | `12 – 18` cenas + Endcard | `150 – 285` palavras | Hook → Cenário cotidiano → Conceito → Problema → Exemplo concreto → Síntese + Motif Loop → Endcard na última frase |

### Regras de Escrita e Acúmulo Visual
1. **Blocos temáticos de `4.0 a 7.5` segundos:** agrupe 2–3 cláusulas conectadas na mesma cena para que o espectador leia e absorva cada ideia com conforto, sem cortes frenéticos.
2. **Entrada progressiva sem poluir:** o elemento âncora entra no corte (`d: -0.15` na primeira palavra da cena) e os cartões/conectores complementares vão entrando suavemente (`easeOutCubic`) em posições livres dentro de `x ∈ [40, 680]`, `y ∈ [64, 975]`.
3. **Mapeamento Substantivo → Objeto Tátil:** nunca deixe texto sem ancoragem física:
   - *Ano/Século* → contador rolante em `Z1` atrás de objeto + sublinhado de caneta ocre ou selo chapado (`drawSeal`).
   - *Exploração / Dados / Evidências* → 3 recortes de jornal (`drawArchivalClipping`) presos com fita crepe e ligados por golpes de granito (`drawGranitoLine`).
   - *Virada / Contradição ("Mas...", "Ignoraram")* → faixa ocre curvada 2.5D (`drawCurvedRibbon`) varrendo o sujeito + troca de palavra gigante atrás (`Z1`).
   - *Ruptura / Libertação* → emblema central com pulso de escala + placa rasgada presa com duas fitas.
3. **Motif Loop Obrigatório:** o objeto ou palco de abertura (ex.: o livreto na parede de lambe) **deve reaparecer** no beat final em escala menor ou integrado ao encerramento para fechar o arco visual.
4. **Palco por função:** `lambeWall` para rua, povo e conflito; `papelGelo` para documento, dado e conceito; `chapaCarvao` para manchete e virada. Alterne palco claro e escuro entre beats vizinhos.

---

## 2. Fundos e Recortes (mundo do Centro, 2026-12-12)

**Fundos:** não gere fundo em gerador de imagem. Os três palcos (`lambeWall`, `papelGelo`, `chapaCarvao`) saem prontos de `getStage()` em `templates/engine/stages.ts`. Se quiser um fundo fotográfico próprio (ex.: foto real de uma parede de lambe), passe em `prepare_assets.py --backdrop`: ele vira P&B neutro.

**Pessoas, obras, lugares e objetos reais:** use foto real (`fetch_commons.py`) tratada em P&B com retícula (`stylize_photo.py`). É a regra; ilustração é exceção.

**Objetos e emblemas sem foto:** colagem de foto real em P&B com retícula sobre bloco chapado (ocre, granito ou gelo), ou ícone preenchido de sinalização desenhado em código (`icons.ts`). Se precisar gerar no image-generator, use o template abaixo e trate o resultado com `stylize_photo.py`.

### Template A — Objeto para colagem (`1:1` sobre `#FFFFFF`)
> Square 1:1 isolated real-world photograph of `[OBJETO]`, documentary press photo, hard direct light, high contrast, black and white, centered with generous margin on a PURE SOLID WHITE (`#FFFFFF`) background. NO drop shadow on the background, NO text, NO gradient, NO 3D render, NO cartoon, NO sepia.
*(Depois: `prepare_assets.py --cutout nome.png` para tirar o branco e `stylize_photo.py` se quiser a retícula. Objeto vazado (corrente, aro): `--cutout nome.png:enclosed_white`.)*

### Template B — Personagem sem foto livre (`3:4` sobre `#FFFFFF`)
> Vertical 3:4 waist-up black and white documentary portrait of `[PERSONAGEM]`, press photo look, hard light, high contrast, centered with generous margin on a PURE SOLID WHITE (`#FFFFFF`) background. NO text, NO frame, NO sepia, NOT cartoon or painting.
*(Prefira sempre a foto real do verbete; avise quando a licença for restrita.)*

---

## 3. Tipografia Offline e Hierarquia

Fontes do sistema do Rafazitos (`FONTS` em `drawUtils.ts`). Carregue os TTF com `FontFace` antes do primeiro quadro (a skill não instala fontes; os arquivos estão em `MemoriaIA/design-systems/rafazitos/assets/fonts/`, ver `design-systems/FONTES.md`):

| Papel | Fonte | Cor Padrão | Uso |
| :--- | :--- | :--- | :--- |
| **Manchete (`FONTS.manchete`)** | Barlow Condensed 700, caixa alta | Gelo ou ocre no palco escuro; carvão no papel gelo | Anos gigantes, títulos `Z1` atrás do sujeito, placas, carimbos, botão |
| **Texto (`FONTS.texto`)** | Barlow 400/600, caixa de frase | Carvão no papel; gelo no escuro | Etiquetas, sublinhas de recortes, legenda karaokê (600) |
| **Caneta (`FONTS.caneta`)** | Caveat Brush, ocre, −6° | Ocre | Opcional: no máximo uma anotação por vídeo |

Nunca itálico, Didot, Baskerville, máquina de escrever ou Copperplate.
