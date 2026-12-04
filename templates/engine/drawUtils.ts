import { clamp01, pseudoNoise1D } from "./timing";
import type { LightVec } from "./types";

export const FONTS = {
  editorial: '"Didot", "Baskerville", "Georgia", serif',
  typewriter: '"American Typewriter", "Courier New", monospace',
  condensed: '"Copperplate", "Baskerville", "Georgia", serif',
};

export const PALETTE = {
  parchmentLight: "#E7BD91",
  parchmentMid: "#C7A982",
  woodBase: "#6E5033",
  inkDark: "#1A1008",
  crimsonAccent: "#962420",
  crimsonBright: "#B32B24",
  goldAged: "#D8AB71",
  flashCream: "#F4F1EA",
};

export function applyZShadow(
  ctx: CanvasRenderingContext2D,
  zDepth: number,
  surfaceZ = -300,
  light: LightVec = { lx: -0.35, ly: -0.85 },
  intensity = 1.0
): void {
  const h = Math.max(20, zDepth - surfaceZ);
  ctx.shadowColor = `rgba(10, 6, 2, ${(0.52 * intensity).toFixed(2)})`;
  ctx.shadowBlur = Math.max(8, h * 0.075);
  ctx.shadowOffsetX = h * 0.045 * -light.lx;
  ctx.shadowOffsetY = h * 0.068 * -light.ly;
}

export function clearShadow(ctx: CanvasRenderingContext2D): void {
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}

/**
 * Desenha placa de papel rasgado com bordas fractais determinísticas, sombra dupla e textura interna.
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
    fill = "#DEC096",
    borderColor = "#5E4128",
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
    // Topo (esq -> dir)
    for (let i = 0; i <= stepsX; i++) {
      const t = i / stepsX;
      const x = -hw + t * w;
      const y = -hh + pseudoNoise1D(seed + i * 1.7) * jaggedAmp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    // Direita (cima -> baixo)
    for (let i = 1; i <= stepsY; i++) {
      const t = i / stepsY;
      const x = hw + pseudoNoise1D(seed + 100 + i * 2.1) * jaggedAmp;
      const y = -hh + t * h;
      ctx.lineTo(x, y);
    }
    // Base (dir -> esq)
    for (let i = 1; i <= stepsX; i++) {
      const t = i / stepsX;
      const x = hw - t * w;
      const y = hh + pseudoNoise1D(seed + 200 + i * 1.9) * jaggedAmp;
      ctx.lineTo(x, y);
    }
    // Esquerda (baixo -> cima)
    for (let i = 1; i < stepsY; i++) {
      const t = i / stepsY;
      const x = -hw + pseudoNoise1D(seed + 300 + i * 2.3) * jaggedAmp;
      const y = hh - t * h;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  // Sombra projetada realista
  applyZShadow(ctx, zDepth, -280, light, 1.0);
  tracePath();
  ctx.fillStyle = fill;
  ctx.fill();
  clearShadow(ctx);

  // Degradê sutil de desgaste e borda queimada
  const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  grad.addColorStop(0, "rgba(255, 244, 224, 0.16)");
  grad.addColorStop(0.55, "rgba(0, 0, 0, 0)");
  grad.addColorStop(1, "rgba(45, 25, 10, 0.22)");
  tracePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = 1.6;
  ctx.strokeStyle = borderColor;
  ctx.stroke();
  ctx.restore();
}

/**
 * Desenha um alfinete vermelho 3D com sombra inclinada sobre o papel.
 */
export function drawRedPin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1.0,
  light: LightVec = { lx: -0.35, ly: -0.85 }
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Sombra da agulha e cabeça
  ctx.fillStyle = "rgba(10, 6, 2, 0.55)";
  ctx.beginPath();
  ctx.ellipse(-light.lx * 9, -light.ly * 11, 10, 8, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Pino metálico curto
  ctx.strokeStyle = "#8C8375";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-2, 7);
  ctx.stroke();

  // Cabeça do alfinete carmim
  const g = ctx.createRadialGradient(-3, -4, 1, 0, 0, 11);
  g.addColorStop(0, "#E24E42");
  g.addColorStop(0.55, "#A3221B");
  g.addColorStop(1, "#4F0D0A");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -1, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#360705";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Brilho especular
  ctx.fillStyle = "rgba(255, 238, 220, 0.72)";
  ctx.beginPath();
  ctx.arc(-3.5, -4.5, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Desenha fio/barbante vermelho conectando dois alfinetes com animação progressiva (0..1).
 */
export function drawRedString(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  progress: number,
  sagPx = 18
): void {
  const p = clamp01(progress);
  if (p <= 0.01) return;

  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 + sagPx;

  ctx.save();
  ctx.lineCap = "round";
  // Sombra do barbante
  ctx.strokeStyle = "rgba(10, 6, 2, 0.42)";
  ctx.lineWidth = 4.0;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const t = (i / 24) * p;
    const bx = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2;
    const by = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * my + t * t * y2 + 4;
    if (i === 0) ctx.moveTo(bx, by);
    else ctx.lineTo(bx, by);
  }
  ctx.stroke();

  // Fio vermelho principal
  ctx.strokeStyle = "#A62820";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const t = (i / 24) * p;
    const bx = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2;
    const by = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * my + t * t * y2;
    if (i === 0) ctx.moveTo(bx, by);
    else ctx.lineTo(bx, by);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Mini-recorte de jornal histórico com cabeçalho, linhas e alfinete.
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
    showPin?: boolean;
  }
): void {
  const { cx, cy, w, h, rotDeg, headline, subline, seed, showPin = true } = opts;

  drawTornPaperCard(ctx, {
    cx,
    cy,
    w,
    h,
    rotDeg,
    fill: "#DFC8A2",
    borderColor: "#4E3822",
    seed,
    zDepth: 95,
    jaggedAmp: 2.5,
  });

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotDeg * Math.PI) / 180);

  // Linha editorial superior
  ctx.strokeStyle = "#3A2816";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, -h * 0.25);
  ctx.lineTo(w * 0.42, -h * 0.25);
  ctx.stroke();

  ctx.fillStyle = "#1E140B";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${Math.round(h * 0.22)}px ${FONTS.editorial}`;
  ctx.fillText(headline, 0, -h * 0.04);

  ctx.fillStyle = "#8B1E1B";
  ctx.font = `700 ${Math.round(h * 0.14)}px ${FONTS.typewriter}`;
  ctx.fillText(subline, 0, h * 0.22);

  // Mini barras simulando colunas de jornal
  ctx.fillStyle = "rgba(42, 28, 16, 0.28)";
  ctx.fillRect(-w * 0.40, h * 0.34, w * 0.36, 3);
  ctx.fillRect(w * 0.04, h * 0.34, w * 0.36, 3);

  ctx.restore();

  if (showPin) {
    const rad = (rotDeg * Math.PI) / 180;
    const pinX = cx + Math.sin(rad) * (h * 0.38);
    const pinY = cy - Math.cos(rad) * (h * 0.38);
    drawRedPin(ctx, pinX, pinY, 0.92);
  }
}

/**
 * Faixa de papel curvada 2.5D atravessando a cena (referência Zipper "then ignored it").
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
  }
): void {
  const { cx, cy, w, h, text, revealProgress, archPx = 28 } = opts;
  const p = clamp01(revealProgress);
  if (p <= 0.01) return;

  ctx.save();
  ctx.translate(cx, cy);

  // Clip horizontal de revelação da esquerda para direita
  const visW = w * p;
  ctx.beginPath();
  ctx.rect(-w / 2 - 20, -h - archPx - 30, visW + 40, h * 2 + archPx * 2 + 60);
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

  applyZShadow(ctx, 160, -280, { lx: -0.35, ly: -0.85 }, 1.15);
  drawShape();
  const grad = ctx.createLinearGradient(-hw, 0, hw, 0);
  grad.addColorStop(0, "#B89365");
  grad.addColorStop(0.5, "#ECD0A4");
  grad.addColorStop(1, "#A88255");
  ctx.fillStyle = grad;
  ctx.fill();
  clearShadow(ctx);

  ctx.strokeStyle = "#4A301A";
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Texto acompanhando ligeira curvatura por caractere
  ctx.fillStyle = "#180F08";
  ctx.font = `700 ${Math.round(h * 0.56)}px ${FONTS.editorial}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const chars = text.split("");
  const totalSpan = w * 0.82;
  for (let i = 0; i < chars.length; i++) {
    const u = chars.length > 1 ? i / (chars.length - 1) - 0.5 : 0;
    const chX = u * totalSpan;
    const chY = -archPx * 0.45 * (1 - 4 * u * u) - 2;
    const slope = u * 0.22;
    ctx.save();
    ctx.translate(chX, chY);
    ctx.rotate(slope);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Sublinhado vermelho desenhado à mão com progressão 0..1.
 */
export function drawHandUnderline(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y: number,
  width: number,
  progress: number,
  color = "#962420"
): void {
  const p = clamp01(progress);
  if (p <= 0.01) return;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 6.5;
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
 * Selo de cera carmim em relevo (referência Zipper B04).
 */
export function drawWaxSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  label: string,
  scale = 1.0
): void {
  if (scale <= 0.01) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  applyZShadow(ctx, 130, -280, { lx: -0.35, ly: -0.85 }, 1.0);
  ctx.beginPath();
  const lobes = 18;
  for (let i = 0; i <= lobes; i++) {
    const ang = (i / lobes) * Math.PI * 2;
    const r = radius * (1 + pseudoNoise1D(777 + i) * 0.09);
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(-radius * 0.25, -radius * 0.25, 2, 0, 0, radius);
  g.addColorStop(0, "#B83329");
  g.addColorStop(0.65, "#871D17");
  g.addColorStop(1, "#4D0E0B");
  ctx.fillStyle = g;
  ctx.fill();
  clearShadow(ctx);

  // Aro interno gravado
  ctx.strokeStyle = "rgba(235, 190, 140, 0.42)";
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#E8C89B";
  ctx.font = `700 ${Math.round(radius * 0.44)}px ${FONTS.editorial}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 0, 1);

  ctx.restore();
}
