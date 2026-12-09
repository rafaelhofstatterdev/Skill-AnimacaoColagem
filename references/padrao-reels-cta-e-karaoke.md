# Padrão Validado de Reels: Voz Humana, Karaokê 1 Linha e Endcard CTA

Regras de direção de arte, legenda e arquitetura validadas em produção (`7/7 PASS`) para peças verticais editoriais (`@urafazitos` / Documentário Retrô 2.5D).

---

## 1. Fluxo de Locução (Sem TTS Sintético por Padrão)

Não gere narração robótica (TTS) embutida no vídeo, salvo pedido explícito do usuário:

1. **Cenário A — Usuário ainda vai gravar a voz:**
   - Rode `scripts/generate_audio.py --no-voice ...` (gera trilha em Ré menor + SFX/foley sincronizados em `-21.0 dBFS` com headroom limpo, preservando `audio_timing.json`).
   - Entregue o vídeo com trilha/SFX + o roteiro minutado por ato e janela de tempo (`start_sec → end_sec`) para o usuário gravar a própria locução.
2. **Cenário B — Usuário enviou o áudio gravado (`.mp3`, `.m4a`, `.mp4`, `.wav`):**
   - Rode `scripts/mix_human_voice.py --audio voz.mp4 --beat-starts ... --out-wav out/audio.wav --out-ts src/subtitlesData.ts`.
   - O script transcreve palavra por palavra com `mlx_whisper` (`faster-whisper` como fallback), gera `KARAOKE_LINES` em no máximo 1 linha, trata a voz (`-16.8 dBFS`), aplica *sidechain ducking* na trilha e insere micro-dips pré-corte de `50 ms` + `whip`/`thud` para passar `G7` (`sync >= 78%`) sem distorcer a fala.

---

## 2. Legenda Karaokê Limpa (Máximo 1 Linha + Destaque Ocre)

Use [../templates/engine/karaoke.ts](../templates/engine/karaoke.ts) exatamente com estas regras:

| Elemento | Padrão Obrigatório | Proibido |
| :--- | :--- | :--- |
| **Quebra de linha** | **Máximo 1 linha única** (`≤ 23` chars ou `≤ 4` palavras; *auto-shrink* abaixo se necessário para caber em `620 px`) | 2 linhas empilhadas ou quebra no meio da palavra |
| **Cor base** | Branco limpo `#FFFFFF` em caixa alta (`Barlow Condensed 800`, base `44 px`, min `28 px`) | — |
| **Highlight palavra ativa** | **Ocre `#D99A00`** + escala sutil `1.03×` | Azul, neon saturado ou fundo colorido por palavra |
| **Fundo e contorno** | **Texto flutuando direto na cena**, contorno escuro suave (`lineWidth = 3.6`, `rgba(12,9,5,0.90)`) e sombra leve (`shadowBlur = 9`) | **Sem caixa/pílula preta atrás**, **sem sombra laranja/granito** |
| **Posição & Cadência** | `y = 1045` (em `720×1280`), mantendo placas/ribbons `Z4` em `cy ≤ 215`; chamar **após** `applyPostProcess` com tempo quantizado a `12 fps` | Deixar placa ou selo cruzar `y = 980–1100` |

---

## 3. Tela Final / Endcard CTA (Sem Excesso de Molduras)

> **Tempo:** o cartão entra durante a última frase da narração e o vídeo termina logo após a última palavra — nada de silêncio no fim (nem no começo: o vídeo abre na primeira palavra).

O protagonista da tela final é o **motivo para seguir o perfil (proposta de valor)** — nunca o logotipo ou molduras decorativas:

1. **Zero excesso de molduras:**
   - **Proibido:** caixa externa de cartão, borda retangular ao redor da foto, bloco colorido deslocado atrás do retrato, selo superior de código (`T.01`), linha de citação de fonte bibliográfica e frase genérica (*"Salva e segue"* / *"Salva para não esquecer"*).
2. **Fotografia recortada P&B integrada ao palco:**
   - **Fonte obrigatória:** sempre o retrato oficial `retrato-rafael-ocre.webp` do segundo cérebro (`design-systems/rafazitos/assets/`). Nenhuma outra foto.
   - Gere o recorte transparente com [../scripts/cutout_portrait.py](../scripts/cutout_portrait.py) (`640×640` RGBA P&B com fade suave nos últimos `14%` da base dos ombros).
   - Componha diretamente sobre o fundo iluminado pelo *spotlight* (`y ≈ -255`, largura `~370 px`, halo radial quente sutil atrás da silhueta e `applyZShadow`), sem borda nem bloco retangular.
3. **Hierarquia 100% em `Barlow Condensed` (CTA protagonista):**
   - Headline direta de valor em 2 linhas (`Gelo #F2EEE4` + destaque **`Ocre #D99A00`**, `58–66 px` ExtraBold — ex.: *"ENTENDA POR QUE O BRASIL / É ASSIM DE VERDADE."*).
   - Sublinha de proposta de valor/frequência (`27 px` Bold, ex.: *"HISTÓRIA E ECONOMIA SEM ENROLAÇÃO · TODA SEMANA"*).
   - Único botão de ação limpo em **`Ocre #D99A00`** (`340×56`, texto **`Carvão #25282A`**, ex.: `SEGUE O @URAFAZITOS`).
   - Assinatura/logo **discreto e pequeno** abaixo do botão (`w = 155 px`, `globalAlpha = 0.85`), nunca competindo com o CTA.
4. **Implementação:** [../templates/engine/endCard.ts](../templates/engine/endCard.ts) (`drawEndCard`), validado no exemplo `examples/colonizacao-locucao-humana` (manchete "ENTENDA POR QUE O BRASIL / É ASSIM DE VERDADE." e botão grande "SEGUE O @URAFAZITOS" como CTA principal, sem linha de apoio).
5. **Câmera no beat final (`holdEnd = true`):**
   - Assenta suavemente na entrada e **não** faz *whip-out* no último segundo, permitindo leitura limpa do CTA até o último quadro (`y` livre acima da última frase da legenda em `y = 1045`).

---

## 4. Calibração 2.5D para Vídeos Longos (`60s–120s`)

Parâmetros validados em peças de 60s e 101s para atingir `7/7 PASS`:
- **Geometria 2.5D:** `FOCAL_25D = 500`, `Z0 = -560`, `Z1 = -185`, `Z2 = 0`, `Z3 = +140`, `Z4 = +200` → garante `G4 mean_parallax_std >= 1.5 px`.
- **Movimento contínuo:** pan de `~ -106 → +108 px` dentro de cada beat (`2.4–3.8s`) + `whips ±350/±520 px` nas trocas de beat → garante `G3 p90_speed >= 155 px/s`.
- **Equilíbrio de textura (`G6`) com legenda flutuante:** `Z0` com desfoque de profundidade suave (`blur(2.65px)` em pergaminho claro e `blur(2.05px)` em madeira escura) + contorno da legenda em `3.6 px` mantém `laplacian_var ∈ [1050, 1200]` sem perder nitidez nos cutouts e no texto.
- **Contraste contínuo entre beats (`G2`):** alterne `woodDesk` ↔ `parchmentFactory` entre beats consecutivos com *white flashes* nos grandes pivôs narrativos.
