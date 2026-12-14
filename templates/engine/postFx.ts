import { grainIndexForFrame } from "./timing";
import type { DocAssets } from "./types";

export interface PostFxOptions {
  vxPxPerSec: number;
  vyPxPerSec: number;
  /**
   * Mundo do Centro (2026-12-12): luz dura, SEM vinheta. Padrão "none".
   * "standard"/"tight_spotlight" ficam só para reproduzir vídeos antigos; não use em vídeo novo.
   */
  vignetteMode?: "none" | "standard" | "tight_spotlight";
  vignetteStrength?: number; // só com vignetteMode legado
  flashAlpha: number;       // 0..1
  /** Recorte de luz dura (borda viva, luz neutra gelo), para destacar o centro sem escurecer cantos. */
  spotCones?: Array<{ xPct: number; yPct: number; spreadRad: number; alpha: number }>;
  /** Removido: o viés quente sépia-âmbar não existe mais. Ignorado se passado. */
  warmTintAlpha?: number;
}

let fxBuffer: HTMLCanvasElement | null = null;
let chBuffer: HTMLCanvasElement | null = null;

function ensureBuffer(buf: HTMLCanvasElement | null, w: number, h: number): HTMLCanvasElement {
  if (!buf) {
    buf = document.createElement("canvas");
  }
  if (buf.width !== w || buf.height !== h) {
    buf.width = w;
    buf.height = h;
  }
  return buf;
}

export function applyPostProcess(
  ctx: CanvasRenderingContext2D,
  frame: number,
  assets: DocAssets,
  opts: PostFxOptions
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const speed = Math.hypot(opts.vxPxPerSec, opts.vyPxPerSec);

  // 1. Motion Blur Direcional + Aberração Cromática RGB nos picos de whip-pan
  if (speed > 480) {
    fxBuffer = ensureBuffer(fxBuffer, w, h);
    chBuffer = ensureBuffer(chBuffer, w, h);
    const fxCtx = fxBuffer.getContext("2d")!;
    const chCtx = chBuffer.getContext("2d")!;

    fxCtx.clearRect(0, 0, w, h);
    fxCtx.drawImage(ctx.canvas, 0, 0);

    const norm = Math.min(1, (speed - 480) / 2100);
    const ux = opts.vxPxPerSec / speed;
    const uy = opts.vyPxPerSec / speed;
    const maxShift = 18 * norm;

    ctx.save();
    ctx.globalAlpha = 0.28 * norm;
    const taps = [-1.0, -0.5, 0.5, 1.0];
    for (const s of taps) {
      ctx.drawImage(fxBuffer, ux * maxShift * s, uy * maxShift * s);
    }

    // Eco deslocado no pico do whip. Antes era "lighter" (soma de luz), que estourava o papel gelo
    // em branco puro; agora é sobreposição normal, que fica dentro da paleta.
    if (norm > 0.25) {
      const splitPx = 5.5 * norm;
      chCtx.clearRect(0, 0, w, h);
      chCtx.drawImage(fxBuffer, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.16 * norm;
      ctx.drawImage(chBuffer, ux * splitPx, uy * splitPx);
      ctx.drawImage(chBuffer, -ux * splitPx, -uy * splitPx);
    }
    ctx.restore();
  }

  // 1b. Suavidade óptica de película (antes do grão) para alinhar textura à referência 720p (~900-1150 Laplaciano)
  fxBuffer = ensureBuffer(fxBuffer, w, h);
  const softCtx = fxBuffer.getContext("2d")!;
  softCtx.clearRect(0, 0, w, h);
  softCtx.drawImage(ctx.canvas, 0, 0);
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.filter = "blur(0.55px)";
  ctx.drawImage(fxBuffer, 0, 0);
  ctx.filter = "none";
  ctx.restore();

  // 2. Cones de Spotlight Cenital (quando configurados, ex: Beat 3)
  if (opts.spotCones && opts.spotCones.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const cone of opts.spotCones) {
      const sx = cone.xPct * w;
      const sy = cone.yPct * h;
      // Luz dura: cone de borda viva, cor neutra (gelo), intensidade chapada
      ctx.fillStyle = `rgba(242, 238, 228, ${(cone.alpha * 0.45).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.arc(sx, sy, h * 1.15, Math.PI / 2 - cone.spreadRad, Math.PI / 2 + cone.spreadRad);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. Vinheta: desligada por padrão (mundo do Centro). Só roda no modo legado explícito.
  const vMode = opts.vignetteMode ?? "none";
  const vStrength = opts.vignetteStrength ?? 0;
  if (vMode !== "none" && vStrength > 0) {
  ctx.save();
  const rInner = vMode === "tight_spotlight" ? w * 0.20 : w * 0.26;
  const rOuter = vMode === "tight_spotlight" ? h * 0.54 : h * 0.58;
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.46, rInner, w * 0.5, h * 0.48, rOuter);
  vig.addColorStop(0, "rgba(37, 40, 42, 0)");
  vig.addColorStop(0.50, `rgba(37, 40, 42, ${(vStrength * 0.44).toFixed(3)})`);
  vig.addColorStop(1, `rgba(30, 32, 34, ${vStrength.toFixed(3)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  }

  // 4. Textura de papel neutra (multiply leve). Sem tinta quente: a cor vem só da paleta.
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = 0.08;
  ctx.drawImage(assets.paperFiber, 0, 0, w, h);
  ctx.restore();

  // 5. Grão Analógico 16mm travado em 12fps (paper boil determinístico)
  const gIdx = grainIndexForFrame(frame, 30, 12, assets.grains.length);
  const grainImg = assets.grains[gIdx];
  if (grainImg) {
    ctx.save();
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = 0.05;
    ctx.drawImage(grainImg, 0, 0, w, h);
    ctx.restore();
  }

  // 6. Flash Branco de Câmera (ex: transição B02 -> B03)
  if (opts.flashAlpha > 0.005) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, opts.flashAlpha);
    ctx.fillStyle = "#F2EEE4"; // flash em gelo
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}
