export interface KaraokeWord {
  text: string;
  start: number;
  end: number;
}

export interface KaraokeLine {
  start: number;
  end: number;
  words: KaraokeWord[];
}

export interface KaraokeStyleOptions {
  canvasW?: number;
  y?: number;
  maxWidth?: number;
  fontFamily?: string;
  baseFontSize?: number;
  minFontSize?: number;
  baseWordGap?: number;
  highlightColor?: string;
  baseColor?: string;
  strokeColor?: string;
  lineWidth?: number;
  shadowBlur?: number;
}

function findActiveLine(timeSec: number, lines: KaraokeLine[]): KaraokeLine | null {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (timeSec >= line.start - 0.05 && timeSec <= line.end + 0.08) {
      return line;
    }
    if (i + 1 < lines.length) {
      const next = lines[i + 1];
      const gap = next.start - line.end;
      if (gap > 0 && gap < 0.20 && timeSec > line.end && timeSec < next.start - 0.04) {
        return line;
      }
    }
  }
  return null;
}

/**
 * Legenda karaokê limpa estritamente em 1 linha única (sem caixa escura e sem sombra colorida):
 * texto gelo (#F2EEE4) em Barlow 600, caixa de frase, com destaque da palavra ativa em Ocre (#D99A00)
 * (decisão de Rafael, 2026-12-12),
 * contorno escuro fino e sombra suave. Chame APÓS applyPostProcess sobre tempo quantizado 12fps.
 */
export function drawKaraokeSubtitle(
  ctx: CanvasRenderingContext2D,
  timeSec: number,
  lines: KaraokeLine[],
  opts: KaraokeStyleOptions = {}
): void {
  const line = findActiveLine(timeSec, lines);
  if (!line || line.words.length === 0) return;

  const {
    canvasW = 720,
    y = 1045,
    maxWidth = 620,
    fontFamily = '"Barlow", system-ui, sans-serif',
    baseFontSize = 44,
    minFontSize = 28,
    baseWordGap = 12,
    highlightColor = "#D99A00",
    baseColor = "#F2EEE4",
    strokeColor = "rgba(37, 40, 42, 0.92)",
    lineWidth = 3.6,
    shadowBlur = 9,
  } = opts;

  const wordsUpper = line.words.map((w) => ({
    ...w,
    label: w.text,
  }));

  ctx.save();
  ctx.font = `600 ${baseFontSize}px ${fontFamily}`;
  const baseWidths = wordsUpper.map((w) => ctx.measureText(w.label).width);
  const rawTotalW =
    baseWidths.reduce((acc, v) => acc + v, 0) +
    baseWordGap * Math.max(0, wordsUpper.length - 1);

  const scaleFit = rawTotalW > maxWidth ? maxWidth / rawTotalW : 1.0;
  const fontSize = Math.max(minFontSize, Math.floor(baseFontSize * scaleFit));
  const wordGap = Math.max(7, Math.round(baseWordGap * scaleFit));

  ctx.font = `600 ${fontSize}px ${fontFamily}`;
  const widths = wordsUpper.map((w) => ctx.measureText(w.label).width);
  const totalTextW =
    widths.reduce((acc, v) => acc + v, 0) +
    wordGap * Math.max(0, wordsUpper.length - 1);

  let activeIdx = -1;
  for (let i = 0; i < wordsUpper.length; i++) {
    if (timeSec >= wordsUpper[i].start - 0.03) {
      activeIdx = i;
    }
  }
  if (activeIdx < 0) activeIdx = 0;

  let cursorX = (canvasW - totalTextW) / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";

  for (let i = 0; i < wordsUpper.length; i++) {
    const w = wordsUpper[i];
    const ww = widths[i];
    const cx = cursorX + ww / 2;
    const isActive = i === activeIdx;

    ctx.save();
    ctx.translate(cx, y);
    if (isActive) {
      ctx.scale(1.03, 1.03);
    }

    ctx.shadowColor = "rgba(0, 0, 0, 0.78)";
    ctx.shadowBlur = shadowBlur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = strokeColor;
    ctx.strokeText(w.label, 0, 0);

    ctx.shadowColor = "transparent";
    ctx.fillStyle = isActive ? highlightColor : baseColor;
    ctx.fillText(w.label, 0, 0);
    ctx.restore();

    cursorX += ww + wordGap;
  }

  ctx.restore();
}
