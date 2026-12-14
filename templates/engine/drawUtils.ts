import { clamp01, pseudoNoise1D } from "./timing";
import type { LightVec } from "./types";
import { drawTapeStrip } from "./stages";

/**
 * Peças de colagem no mundo do Centro (direção visual do @urafazitos, 2026-12-12).
 * Paleta fechada carvão / ocre / gelo / granito; canto vivo; sombra dura sem desfoque;
 * sem degradê, brilho, 3D, sépia, pergaminho, madeira ou alfinete vermelho.
 * Fixação: fita crepe (drawTape) ou golpe de granito (drawGranitoLine).
 */

export const FONTS = {
  manchete: '"Barlow Condensed", "Avenir Next Condensed", "Helvetica Neue", sans-serif',
  texto: '"Barlow", "Avenir Next", "Helvetica Neue", sans-serif',
  caneta: '"Caveat Brush", "Marker Felt", cursive',
};

export const PALETTE = {
  carvao: "#25282A",
  superficie: "#33373A",
  tintaSuave: "#8E9396",
  geloSombra: "#D9D4C8",
  gelo: "#F2EEE4",
  ocre: "#D99A00",
  granito: "#A94732",
  granitoTexto: "#EC8D75", // granito como texto sobre carvão
  flash: "#F2EEE4",
};

/** Sombra dura (sem desfoque) cujo deslocamento cresce com a distância Z até a superfície. */
export function applyZShadow(
  ctx: CanvasRenderingContext2D,
  zDepth: number,
  surfaceZ = -300,
  light: LightVec = { lx: -0.35, ly: -0.85 },
  intensity = 1.0
): void {
  const h = Math.max(20, zDepth - surfaceZ);
  ctx.shadowColor = `rgba(20, 22, 23, ${Math.min(0.9, 0.62 * intensity).toFixed(2)})`;
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = Math.round(h * 0.028 * -light.lx * 2);
  ctx.shadowOffsetY = Math.round(h * 0.028 * -light.ly * 1.2);
}

export function clearShadow(ctx: CanvasRenderingContext2D): void {
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}

/**
 * Placa de papel rasgado (lambe-lambe) com bordas fractais determinísticas e sombra dura.
 * Cor chapada, sem degradê. Padrão: papel gelo com fio carvão.
 */
export function drawTornPaperCard(
  ctx: CanvasRenderingContext2D,
  opts: {
    cx: number;
    cy: number;
    w: number;
    h: number;
    rotDeg?: number;
    fill?: string;
    borderColor?: string;
    seed?: number;
    zDepth?: number;
    light?: LightVec;
    jaggedAmp?: number;
  }
): void {
  const {
    cx,
    cy,
    w,
    h,
    rotDeg = 0,
    fill = PALETTE.gelo,
    borderColor = "rgba(37, 40, 42, 0.35)",
    seed = 42,
    zDepth = 120,
    light = { lx: -0.35, ly: -0.85 },
    jaggedAmp = 4.2,
  } = opts;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotDeg * Math.PI) / 180);

  const hw = w / 2;
  const hh = h / 2;
  const stepsX = Math.max(14, Math.round(w / 14));
  const stepsY = Math.max(6, Math.round(h / 12));

  const tracePath = () => {
    ctx.beginPath();
    for (let i = 0; i <= stepsX; i++) {
      const t = i / stepsX;
      const x = -hw + t * w;
      const y = -hh + pseudoNoise1D(seed + i * 1.7) * jaggedAmp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = 1; i <= stepsY; i++) {
      const t = i / stepsY;
      ctx.lineTo(hw + pseudoNoise1D(seed + 100 + i * 2.1) * jaggedAmp, -hh + t * h);
    }
    for (let i = 1; i <= stepsX; i++) {
      const t = i / stepsX;
      ctx.lineTo(hw - t * w, hh + pseudoNoise1D(seed + 200 + i * 1.9) * jaggedAmp);
    }
    for (let i = 1; i < stepsY; i++) {
      const t = i / stepsY;
      ctx.lineTo(-hw + pseudoNoise1D(seed + 300 + i * 2.3) * jaggedAmp, hh - t * h);
    }
    ctx.closePath();
  };

  applyZShadow(ctx, zDepth, -280, light, 1.0);
  tracePath();
  ctx.fillStyle = fill;
  ctx.fill();
  clearShadow(ctx);

  ctx.lineWidth = 1.4;
  ctx.strokeStyle = borderColor;
  ctx.stroke();
  ctx.restore();
}

/**
 * Fita crepe prendendo um recorte (substitui o alfinete vermelho). `x, y` = centro da fita.
 */
export function drawTape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1.0,
  _light: LightVec = { lx: -0.35, ly: -0.85 },
  rotDeg = -8
): void {
  ctx.save();
  drawTapeStrip(ctx, x, y, 78 * scale, 24 * scale, (rotDeg * Math.PI) / 180, 0.9);
  ctx.restore();
}

/**
 * Golpe de granito ligando dois pontos, revelado de 0 a 1 (substitui o barbante vermelho).
 * Traço grosso, ponta viva e sombra dura. `sagPx` mantido por compatibilidade (curva leve).
 */
export function drawGranitoLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  progress: number,
  sagPx = 0
): void {
  const p = clamp01(progress);
  if (p <= 0.01) return;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 + sagPx * 0.3;

  const trace = (dx: number, dy: number) => {
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const t = (i / 24) * p;
      const bx = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2 + dx;
      const by = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * my + t * t * y2 + dy;
      if (i === 0) ctx.moveTo(bx, by);
      else ctx.lineTo(bx, by);
    }
    ctx.stroke();
  };

  ctx.save();
  ctx.lineCap = "butt";
  ctx.lineJoin = "miter";
  ctx.lineWidth = 7;
  ctx.strokeStyle = "rgba(20, 22, 23, 0.55)";
  trace(4, 4);
  ctx.strokeStyle = PALETTE.granito;
  trace(0, 0);
  ctx.restore();
}

/**
 * Recorte de jornal em papel gelo, manchete em Barlow Condensed e fita no topo.
 */
export function drawArchivalClipping(
  ctx: CanvasRenderingContext2D,
  opts: {
    cx: number;
    cy: number;
    w: number;
    h: number;
    rotDeg: number;
    headline: string;
    subline: string;
    seed: number;
    showPin?: boolean; // nome antigo mantido: liga a fita
  }
): void {
  const { cx, cy, w, h, rotDeg, headline, subline, seed, showPin = true } = opts;

  drawTornPaperCard(ctx, { cx, cy, w, h, rotDeg, fill: PALETTE.gelo, seed, zDepth: 95, jaggedAmp: 2.5 });

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotDeg * Math.PI) / 180);

  ctx.fillStyle = PALETTE.carvao;
  ctx.fillRect(-w * 0.42, -h * 0.27, w * 0.84, 3);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${Math.round(h * 0.24)}px ${FONTS.manchete}`;
  ctx.fillText(headline.toUpperCase(), 0, -h * 0.04);

  ctx.fillStyle = PALETTE.granito;
  ctx.font = `600 ${Math.round(h * 0.14)}px ${FONTS.texto}`;
  ctx.fillText(subline, 0, h * 0.22);

  ctx.fillStyle = "rgba(37, 40, 42, 0.3)";
  ctx.fillRect(-w * 0.4, h * 0.34, w * 0.36, 3);
  ctx.fillRect(w * 0.04, h * 0.34, w * 0.36, 3);
  ctx.restore();

  if (showPin) {
    const rad = (rotDeg * Math.PI) / 180;
    drawTape(ctx, cx + Math.sin(rad) * (h * 0.46), cy - Math.cos(rad) * (h * 0.46), 0.8, undefined, rotDeg - 6);
  }
}

/**
 * Faixa curvada 2.5D atravessando a cena: bloco ocre chapado com texto carvão.
 */
export function drawCurvedRibbon(
  ctx: CanvasRenderingContext2D,
  opts: {
    cx: number;
    cy: number;
    w: number;
    h: number;
    text: string;
    revealProgress: number;
    archPx?: number;
    fill?: string;
    ink?: string;
  }
): void {
  const { cx, cy, w, h, text, revealProgress, archPx = 28, fill = PALETTE.ocre, ink = PALETTE.carvao } = opts;
  const p = clamp01(revealProgress);
  if (p <= 0.01) return;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.rect(-w / 2 - 20, -h - archPx - 30, w * p + 40, h * 2 + archPx * 2 + 60);
  ctx.clip();

  const hw = w / 2;
  const hh = h / 2;
  const drawShape = () => {
    ctx.beginPath();
    ctx.moveTo(-hw, -hh + archPx * 0.35);
    ctx.quadraticCurveTo(0, -hh - archPx, hw, -hh + archPx * 0.35);
    ctx.lineTo(hw - 10, hh + archPx * 0.35);
    ctx.quadraticCurveTo(0, hh - archPx, -hw + 10, hh + archPx * 0.35);
    ctx.closePath();
  };

  applyZShadow(ctx, 160, -280, { lx: -0.35, ly: -0.85 }, 1.1);
  drawShape();
  ctx.fillStyle = fill;
  ctx.fill();
  clearShadow(ctx);

  ctx.fillStyle = ink;
  ctx.font = `700 ${Math.round(h * 0.58)}px ${FONTS.manchete}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const chars = text.toUpperCase().split("");
  const totalSpan = w * 0.82;
  for (let i = 0; i < chars.length; i++) {
    const u = chars.length > 1 ? i / (chars.length - 1) - 0.5 : 0;
    ctx.save();
    ctx.translate(u * totalSpan, -archPx * 0.45 * (1 - 4 * u * u) - 2);
    ctx.rotate(u * 0.22);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Sublinhado de caneta com progressão 0..1. Padrão ocre (a palavra que precisa saltar).
 */
export function drawHandUnderline(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y: number,
  width: number,
  progress: number,
  color: string = PALETTE.ocre
): void {
  const p = clamp01(progress);
  if (p <= 0.01) return;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * p;
    const px = x0 + t * width;
    const py = y + Math.sin(t * Math.PI) * -4 + pseudoNoise1D(900 + i) * 1.3;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Selo de sinalização: círculo chapado (granito por padrão) com aro e rótulo em Barlow Condensed.
 * Substitui o selo de cera (sem relevo, brilho nem degradê).
 */
export function drawSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  label: string,
  scale = 1.0,
  fill: string = PALETTE.granito,
  ink: string = PALETTE.gelo
): void {
  if (scale <= 0.01) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  applyZShadow(ctx, 130, -280, { lx: -0.35, ly: -0.85 }, 1.0);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  clearShadow(ctx);

  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.font = `700 ${Math.round(radius * 0.5)}px ${FONTS.manchete}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 0, 1);
  ctx.restore();
}
