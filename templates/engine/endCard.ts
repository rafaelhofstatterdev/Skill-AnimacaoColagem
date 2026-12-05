/**
 * Cartão final com CTA, sem molduras (padrão @urafazitos, ver references/padrao-reels-cta-e-karaoke.md).
 *
 * Objetivo: quem vê pensa "vou seguir". O protagonista é a proposta de valor, não a marca.
 * - Retrato do autor recortado em P&B (scripts/cutout_portrait.py) integrado ao palco, com halo quente.
 * - Manchete de valor em 2 linhas (gelo + ocre) e o botão "SEGUE" grande como CTA principal; logo pequeno.
 * - Proibido: cartão/placa, borda na foto, bloco ocre atrás da foto, código "T.01", linha de fonte,
 *   frase genérica ("salva e segue") ou eco da tese do vídeo.
 * - Tudo em Barlow Condensed; tudo acima de y = 975 (área segura). Câmera sem whip-out no fim.
 */
export interface EndCardContent {
  headline: [string, string]; // linha 1 em gelo, linha 2 em ocre
  sub?: string; // opcional: o botão de seguir é o CTA principal, prefira omitir
  button: string; // ex.: "SEGUE O @URAFAZITOS"
  portrait: HTMLImageElement; // recorte P&B com fundo transparente
  signature?: HTMLImageElement; // letreiro/assinatura (fica pequeno)
}

export const END_CARD_COLORS = {
  charcoal: "#25282A",
  ochre: "#D99A00",
  ice: "#F2EEE4",
};

const FONT = `"Barlow Condensed", "Avenir Next Condensed", "Helvetica Neue", sans-serif`;

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
function backOut(t: number, s = 1.5): number {
  const x = clamp01(t) - 1;
  return 1 + (s + 1) * x * x * x + s * x * x;
}
function fit(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxW: number): number {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (ctx.measureText(text).width > maxW && s > 12) {
    s -= 1;
    ctx.font = `${weight} ${s}px ${FONT}`;
  }
  return s;
}

/** `t` = segundos desde o início do beat (quantizado a 12 fps). Coordenadas de tela 720×1280. */
export function drawEndCard(ctx: CanvasRenderingContext2D, t: number, c: EndCardContent, W = 720, H = 1280): void {
  const C = END_CARD_COLORS;
  const cx = W / 2;

  // Escurece o palco para o texto respirar + halo quente atrás do retrato
  ctx.save();
  const dim = ctx.createLinearGradient(0, 0, 0, H);
  dim.addColorStop(0, "rgba(12,8,4,0.15)");
  dim.addColorStop(0.5, "rgba(12,8,4,0.45)");
  dim.addColorStop(1, "rgba(12,8,4,0.6)");
  ctx.fillStyle = dim;
  ctx.fillRect(0, 0, W, H);
  const halo = ctx.createRadialGradient(cx, 360, 40, cx, 380, 330);
  halo.addColorStop(0, "rgba(255,214,150,0.42)");
  halo.addColorStop(1, "rgba(255,214,150,0)");
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // Retrato recortado (sobe e assenta)
  const pP = backOut(t / 0.5, 1.2);
  const pw = 410;
  const ph = (c.portrait.height / c.portrait.width) * pw;
  ctx.save();
  ctx.globalAlpha = clamp01(t / 0.25);
  ctx.translate(cx, 150 + ph / 2 + (1 - pP) * 40);
  ctx.shadowColor = "rgba(8,5,2,0.55)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  ctx.drawImage(c.portrait, -pw / 2, -ph / 2, pw, ph);
  ctx.restore();

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const hard = (fn: () => void) => {
    ctx.save();
    ctx.shadowColor = "rgba(10,7,4,0.85)";
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 4;
    fn();
    ctx.restore();
  };

  // Manchete de valor, 2 linhas
  const lines: Array<[string, string, number, number]> = [
    [c.headline[0], C.ice, 610, 0.45],
    [c.headline[1], C.ochre, 682, 0.65],
  ];
  for (const [text, color, y, delay] of lines) {
    const p = clamp01((t - delay) / 0.25);
    if (p <= 0) continue;
    const size = fit(ctx, text, 800, 66, W - 100);
    ctx.globalAlpha = p;
    ctx.font = `800 ${size}px ${FONT}`;
    ctx.fillStyle = color;
    hard(() => ctx.fillText(text, cx, y + (1 - p) * 14));
  }

  // Linha de apoio
  const pS = clamp01((t - 0.9) / 0.3);
  if (pS > 0 && c.sub) {
    ctx.globalAlpha = pS * 0.92;
    const size = fit(ctx, c.sub, 700, 28, W - 120);
    ctx.font = `700 ${size}px ${FONT}`;
    ctx.fillStyle = C.ice;
    ctx.fillText(c.sub, cx, 748);
  }

  // Botão CTA (único elemento de ação)
  const pB = backOut((t - (c.sub ? 1.15 : 0.95)) / 0.3);
  if (pB > 0) {
    ctx.globalAlpha = 1;
    const pulse = t > 1.8 ? 1 + 0.035 * Math.sin((t - 1.8) * Math.PI * 2 * 0.9) : 1;
    ctx.save();
    ctx.translate(cx, c.sub ? 812 : 790);
    ctx.scale(pB * pulse, pB * pulse);
    const bw = c.sub ? 380 : 500;
    const bh = c.sub ? 64 : 92;
    ctx.fillStyle = "rgba(10,7,4,0.8)";
    ctx.beginPath();
    ctx.roundRect(-bw / 2 + 5, -bh / 2 + 5, bw, bh, 3);
    ctx.fill();
    ctx.fillStyle = C.ochre;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 3);
    ctx.fill();
    const size = fit(ctx, c.button, 800, c.sub ? 34 : 50, bw - 40);
    ctx.font = `800 ${size}px ${FONT}`;
    ctx.fillStyle = C.charcoal;
    ctx.fillText(c.button, 0, 2);
    ctx.restore();
  }

  // Logo pequeno e discreto
  if (c.signature && t > 1.5) {
    ctx.globalAlpha = clamp01((t - 1.5) / 0.3) * 0.85;
    const sw = 155;
    const sh = (c.signature.height / c.signature.width) * sw;
    ctx.drawImage(c.signature, cx - sw / 2, 968 - sh, sw, sh);
  }
  ctx.restore();
}
