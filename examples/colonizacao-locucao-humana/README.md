# Exemplo: "O sentido da colonização" (101 s, locução humana)

Vídeo completo de 37 beats + cartão final, feito a partir de uma narração gravada.

- `beats.json`: índice da palavra (em `words.json`, de `scripts/transcribe_words.py`) onde cada beat começa.
- `scene.ts`: beats declarativos (`card`, `icon`, `photo`, `clip`, `stamp`, `arrow`...), cada elemento entra na palavra `aw`.
  A câmera usa `maxPan` (pan de -A a +A sem cortar nada) + `fitCameraToSafeArea`; o conteúdo é desenhado a 90% (`CS`) para sobrar folga.
- `icons.ts`: recortes de papel desenhados em código (mapa do Brasil, caravela, sacas, engrenagens...).
- `main.ts`: carrega fundos, fotos tratadas (`stylize_photo.py`, `cutout_portrait.py`), assinatura e Barlow Condensed.
- `stills.mjs`: renderiza quadros avulsos (`node stills.mjs 120,340`) e imprime `layoutProblems`; sem argumentos, tira o meio de cada beat.

Inspeção obrigatória antes do render: quadros `corte + 9` e `corte_seguinte − 14` de cada beat (as duas pontas do pan).
