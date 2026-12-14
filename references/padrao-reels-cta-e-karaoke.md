# Padrão Validado de Reels: Voz Humana, Ritmo Calmo, Karaokê 1 Linha e Endcard CTA

Regras de direção de arte, legenda, ritmo e arquitetura validadas em produção (`7/7 PASS`) para peças verticais editoriais (`@urafazitos` / Colagem 2.5D no mundo do Centro).

---

## 1. Fluxo de Locução (Sem TTS Sintético por Padrão)

Não gere narração robótica (TTS) embutida no vídeo, salvo pedido explícito do usuário:

1. **Cenário A — Usuário ainda vai gravar a voz:**
   - Rode `scripts/generate_audio.py --no-voice ...` (gera trilha em Ré menor + SFX/foley sincronizados em `-21.0 dBFS` com headroom limpo, preservando `audio_timing.json`).
   - Entregue o vídeo com trilha/SFX + o roteiro minutado por ato e janela de tempo (`start_sec → end_sec`) para o usuário gravar a própria locução.
2. **Cenário B — Usuário enviou o áudio gravado (`.mp3`, `.m4a`, `.mp4`, `.wav`):**
   - Rode `scripts/mix_human_voice.py --audio voz.mp4 --trim-start <s_inicial> --speed <fator> --beat-starts ... --out-wav out/audio.wav --out-ts src/subtitlesData.ts`.
   - O script corta o silêncio inicial (`--trim-start`), aplica velocidade natural opcional (`--speed`, ex. `1.13` quando o Reel precisa respeitar teto como `≤ 89 s`), transcreve palavra por palavra com `mlx_whisper` (`faster-whisper` via PCM ffmpeg como fallback), gera `KARAOKE_LINES` em no máximo 1 linha, trata a voz (`-16.8 dBFS`), aplica *sidechain ducking* na trilha e insere SFX suaves (`--calm-sfx` padrão: `paper` + `thud` moderado nos cortes, sem *whips* agressivos).
   - **Zero silêncio nas pontas:** o vídeo começa imediatamente na primeira palavra (`~0.08–0.12 s`) e o cartão final entra durante a última frase falada (~3.5–4.0 s antes do fim).
   - **Auditoria do texto:** confira `words.json` contra a fala real (atenção a expressões como `"ex ante"` / `"ex post"`, tokens `"R$"` / `"%"` e eventuais repetições do Whisper no silêncio final).

---

## 2. Legenda Karaokê Limpa (Máximo 1 Linha + Destaque Ocre)

Use [../templates/engine/karaoke.ts](../templates/engine/karaoke.ts) ou [../templates/engine/karaokeSubs.ts](../templates/engine/karaokeSubs.ts) exatamente com estas regras (padrão @urafazitos desde 2026-12-12):

| Elemento | Padrão Obrigatório | Proibido |
| :--- | :--- | :--- |
| **Quebra de linha** | **Máximo 1 linha única** (`≤ 23` chars ou `≤ 4` palavras; *auto-shrink* abaixo se necessário para caber em `620 px`) | 2 linhas empilhadas ou quebra no meio da palavra |
| **Cor base** | Gelo `#F2EEE4` em **caixa de frase** (`Barlow 600`, base `44–46 px`, min `28 px`) | Branco puro `#FFFFFF`, caixa alta, Barlow Condensed 800 |
| **Highlight palavra ativa** | **Ocre `#D99A00`** + escala sutil `1.03×` | Azul, neon saturado ou fundo colorido por palavra |
| **Fundo e contorno** | **Texto flutuando direto na cena**, contorno carvão fino (`rgba(37,40,42,0.92)`, `lineWidth 6–7` no `karaokeSubs`) e **sem sombra borrada** | **Sem caixa/pílula atrás**, sem sombra com desfoque, sem sombra laranja/granito |
| **Posição & Cadência** | `y = 1045–1062` (em `720×1280`), mantendo placas/ribbons `Z4` acima de `y = 975`; chamar **após** `applyPostProcess` com tempo quantizado a `12 fps` | Deixar placa ou selo cruzar `y = 980–1100` |

---

## 3. Tela Final / Endcard CTA (Sem Excesso de Molduras)

O protagonista da tela final é o **motivo para seguir o perfil (proposta de valor)** — nunca o logotipo ou molduras decorativas:

1. **Zero excesso de molduras:**
   - **Proibido:** caixa externa de cartão, borda retangular ao redor da foto, bloco colorido deslocado atrás do retrato, selo superior de código (`T.01`), linha de citação de fonte bibliográfica e frase genérica (*"Salva e segue"* / *"Salva para não esquecer"*).
2. **Fotografia oficial recortada P&B integrada ao palco:**
   - Use **sempre** o retrato oficial do cofre `MemoriaIA/design-systems/rafazitos/assets/retrato-rafael-ocre.webp` e gere o recorte transparente com [../scripts/cutout_portrait.py](../scripts/cutout_portrait.py) (`640×640` RGBA P&B com fade suave nos últimos `14%` da base dos ombros).
   - Componha diretamente sobre o palco sob um véu carvão chapado com sombra dura `8px 8px 0`, sem halo quente, sem borda nem bloco retangular.
3. **Hierarquia 100% em `Barlow Condensed` (CTA protagonista):**
   - Headline direta de valor em 2 linhas (`Gelo #F2EEE4` + destaque **`Ocre #D99A00`**, `58–66 px` ExtraBold — ex.: *"ENTENDA ECONOMIA / SEM ENROLAÇÃO."*).
   - Único botão de ação limpo em **`Ocre #D99A00`** (`500×92`, texto **`Carvão #25282A`**, `SEGUE O @URAFAZITOS`), sem linha de apoio.
   - Assinatura/logo **discreto e pequeno** abaixo do botão (`w = 155 px`, `globalAlpha = 0.85`), nunca competindo com o CTA.
4. **Implementação & Entrada na Última Frase:** [../templates/engine/endCard.ts](../templates/engine/endCard.ts) (`drawEndCard`). O cartão final entra durante a última frase falada (mantendo `SUBS_K.draw(ctx, tSec)` ativo em `y = 1062` sem colidir com o botão nem com o logo).
5. **Câmera no beat final (`holdEnd = true`):** assenta suavemente sem rotação (`rotDeg = 0`) e **não** faz *whip-out*.

---

## 4. Calibração 2.5D Calma / Anti-Labirintite (Padrão 2026-12-14)

Parâmetros validados em peças de 60s–100s para conforto visual máximo (`7/7 PASS`):
- **Geometria 2.5D sutil:** `FOCAL = 920`, `Z0 = -300`, `Z1 = -100`, `Z2 = 0`, `Z3 = +65`, `Z4 = +95` → garante `mean_parallax_std ∈ [0.3, 1.5] px` sem causar tontura.
- **Câmera calma e sem rotação:** `rotDeg = 0` em todos os quadros; zero *whip-pans* e zero *flashes* brancos; deriva lateral suave de `±26 → ±12 → ∓12 px` ao longo do bloco (`p90_speed <= 45 px/s`) + zoom lento `0.992 → 1.018`.
- **Blocos temáticos de `4.0–7.5 s`:** em vez de cortar a cada frase curta, agrupe ideias em cenas de ~5 s que vão acumulando cartões/ícones/fotos de forma clara, mantendo as informações legíveis por mais tempo na tela.
- **Entradas suaves de elementos:** `easeOutCubic` em `0.28s` (sem overshoot elástico brusco), deslocamento vertical de `20 px` sem giro durante a entrada.
- **Equilíbrio de textura (`G6`):** `Z0` com desfoque de profundidade pré-calculado (`getStage(kind, seed, 2.2)` na parede de lambe, `1.0` no papel e na chapa).
- **Contraste contínuo entre cenas:** alterne palco escuro (`lambeWall` / `chapaCarvao`) e claro (`papelGelo`) entre cenas consecutivas.
