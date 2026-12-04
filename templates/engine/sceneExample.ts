import { applyLayerTransform, sampleCamera25D } from "./camera25d";
import {
  FONTS,
  PALETTE,
  applyZShadow,
  clearShadow,
  drawArchivalClipping,
  drawCurvedRibbon,
  drawHandUnderline,
  drawRedPin,
  drawRedString,
  drawTornPaperCard,
  drawWaxSeal,
} from "./drawUtils";
import { applyPostProcess } from "./postFx";
import {
  clamp01,
  dampedPendulumDeg,
  easeOutBack,
  easeOutCubic,
  posterizeFrame,
  pseudoNoise1D,
} from "./timing";
import type { CameraKeyframe, DocAssets, LightVec } from "./types";

const W = 720;
const H = 1280;
const DEFAULT_LIGHT: LightVec = { lx: -0.35, ly: -0.85 };

/**
 * Desenha fundo com repetição espelhada nas bordas para nunca expor preto em whip-pans rápidos.
 */
function drawSeamlessBackdrop(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  scaleMult = 1.06
): void {
  const dw = W * scaleMult;
  const dh = H * scaleMult;
  const x0 = -dw / 2;
  const y0 = -dh / 2;

  ctx.drawImage(img, x0, y0, dw, dh);

  // Flancos espelhados esquerda/direita
  ctx.save();
  ctx.scale(-1, 1);
  ctx.drawImage(img, -(x0), y0, dw, dh);         // esquerda (espelhada)
  ctx.drawImage(img, -(x0 + 2 * dw), y0, dw, dh); // direita (espelhada)
  ctx.restore();

  // Topo e base espelhados
  ctx.save();
  ctx.scale(1, -1);
  ctx.drawImage(img, x0, -(y0), dw, dh);
  ctx.drawImage(img, x0, -(y0 + 2 * dh), dw, dh);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// BEAT 1 (F000 - F098 | 0.00s - 3.27s): BANCADA 1848
// "Em mil oitocentos e quarenta e oito, um livreto abalou o mundo."
// ---------------------------------------------------------------------------
const B1_CAM: CameraKeyframe[] = [
  { frameOffset: 0, x: -118, y: -88, zoom: 0.93, rotDeg: -1.4, easing: "linear" },
  { frameOffset: 26, x: -24, y: -16, zoom: 1.04, rotDeg: 0.0, easing: "easeOutCubic" },
  { frameOffset: 86, x: 64, y: 38, zoom: 1.20, rotDeg: 0.9, easing: "linear" },
  { frameOffset: 99, x: 520, y: -22, zoom: 1.08, rotDeg: 2.0, easing: "easeInOutExpo" },
];

function renderBeat1(ctx: CanvasRenderingContext2D, globalFrame: number, assets: DocAssets): void {
  const qf = posterizeFrame(globalFrame, 30, 12);
  const cam = sampleCamera25D(globalFrame, B1_CAM);

  // Z0: Bancada de madeira escura (-350)
  ctx.save();
  applyLayerTransform(ctx, cam, -350, W, H);
  drawSeamlessBackdrop(ctx, assets.woodDesk, 1.12);
  ctx.restore();

  // Z1: Esboço de relógio/engrenagem + Contador monumental 1818 -> 1836 -> 1848 ATRÁS do livreto!
  ctx.save();
  applyLayerTransform(ctx, cam, -140, W, H);

  // Anel de engrenagem/bússola sutil em tinta sépia na madeira
  ctx.strokeStyle = "rgba(231, 189, 145, 0.14)";
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(0, -175, 220, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.arc(0, -175, 195, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Contador rolante sincronizado aos ticks sonoros (1.00s=F30, 1.35s=F40, 1.70s=F51)
  let yearText = "1818";
  let yearColor = "#D8AB71";
  let yearScale = 1.0;
  if (qf >= 50) {
    yearText = "1848";
    yearColor = PALETTE.crimsonBright;
    const popT = clamp01((qf - 50) / 8);
    yearScale = 0.88 + 0.16 * easeOutBack(popT);
  } else if (qf >= 40) {
    yearText = "1836";
    yearColor = "#E7BD91";
    yearScale = 0.98;
  } else if (qf >= 28) {
    yearText = "1824";
    yearColor = "#C7A982";
  }

  ctx.save();
  ctx.translate(0, -178);
  ctx.scale(yearScale, yearScale);
  applyZShadow(ctx, -140, -350, DEFAULT_LIGHT, 0.9);
  ctx.fillStyle = yearColor;
  ctx.font = `700 176px ${FONTS.editorial}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(yearText, 0, 0);
  // Contorno sutil para separar da madeira escura
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = "rgba(20, 10, 4, 0.72)";
  ctx.strokeText(yearText, 0, 0);
  clearShadow(ctx);
  ctx.restore();
  ctx.restore();

  // Z2: Livreto vermelho-carmim caindo na mesa (F000-F015) com sombra dupla
  ctx.save();
  applyLayerTransform(ctx, cam, 0, W, H);
  const dropP = easeOutBack(clamp01(qf / 15), 1.35);
  const bookY = -260 + 345 * dropP; // pousa em y=+85 sobrepondo levemente a base de "1848"
  const bookScale = 1.24 - 0.24 * clamp01(qf / 14);
  const bookRot = (-6 + 6 * clamp01(qf / 15)) * (Math.PI / 180);

  ctx.save();
  ctx.translate(8, bookY);
  ctx.rotate(bookRot);
  ctx.scale(bookScale, bookScale);
  const bw = 470;
  const bh = (assets.manifestoBook.height / assets.manifestoBook.width) * bw;
  applyZShadow(ctx, 0, -350, DEFAULT_LIGHT, 1.25);
  ctx.drawImage(assets.manifestoBook, -bw / 2, -bh / 2, bw, bh);
  clearShadow(ctx);
  ctx.restore();
  ctx.restore();

  // Z3: Sublinhado vermelho animado sob "1848" + Etiqueta superior "UM LIVRETO"
  ctx.save();
  applyLayerTransform(ctx, cam, 80, W, H);
  if (qf >= 57) {
    const ulP = clamp01((qf - 57) / 18);
    drawHandUnderline(ctx, -165, -92, 330, ulP, PALETTE.crimsonBright);
  }
  if (qf >= 40) {
    const pCard1 = easeOutBack(clamp01((qf - 40) / 10));
    ctx.save();
    ctx.translate(-15, -315);
    ctx.scale(pCard1, pCard1);
    drawTornPaperCard(ctx, {
      cx: 0,
      cy: 0,
      w: 320,
      h: 64,
      rotDeg: -1.8,
      fill: "#E5C69B",
      seed: 11,
      zDepth: 85,
    });
    ctx.fillStyle = PALETTE.inkDark;
    ctx.font = `700 28px ${FONTS.typewriter}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("UM LIVRETO", 0, 1);
    drawRedPin(ctx, -135, -18, 0.85, DEFAULT_LIGHT);
    ctx.restore();
  }
  ctx.restore();

  // Z4: Placa inferior "ABALOU O MUNDO" (entra em 2.15s = F64)
  ctx.save();
  applyLayerTransform(ctx, cam, 145, W, H);
  if (qf >= 64) {
    const pCard2 = easeOutBack(clamp01((qf - 64) / 10));
    ctx.save();
    ctx.translate(0, 315);
    ctx.scale(pCard2, pCard2);
    drawTornPaperCard(ctx, {
      cx: 0,
      cy: 0,
      w: 445,
      h: 78,
      rotDeg: 1.4,
      fill: "#DFBE92",
      seed: 29,
      zDepth: 145,
    });
    ctx.fillStyle = PALETTE.crimsonAccent;
    ctx.font = `700 34px ${FONTS.editorial}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ABALOU O MUNDO", 0, 2);
    ctx.restore();
  }
  ctx.restore();

  // Z5: Pós-processamento (spotlight suave para elevar luminância do centro da madeira)
  applyPostProcess(ctx, globalFrame, assets, {
    vxPxPerSec: cam.vxPxPerSec,
    vyPxPerSec: cam.vyPxPerSec,
    vignetteMode: "standard",
    vignetteStrength: 0.56,
    flashAlpha: 0,
    warmTintAlpha: 0.12,
    spotCones: [{ xPct: 0.5, yPct: -0.08, spreadRad: 0.68, alpha: 0.26 }],
  });
}

// ---------------------------------------------------------------------------
// BEAT 2 (F100 - F199 | 3.33s - 6.67s): FÁBRICA 16H & DESPERTAR OPERÁRIO
// "Fábricas exigiam dezesseis horas por dia. Mas a classe trabalhadora despertou."
// ---------------------------------------------------------------------------
const B2_CAM: CameraKeyframe[] = [
  { frameOffset: 0, x: -250, y: 18, zoom: 1.04, rotDeg: -1.4, easing: "linear" },
  { frameOffset: 8, x: -16, y: 20, zoom: 1.01, rotDeg: 0.0, easing: "easeOutCubic" },
  { frameOffset: 50, x: 18, y: -24, zoom: 1.10, rotDeg: 0.6, easing: "linear" },
  // Whip interno na virada ("Mas a classe trabalhadora despertou" ~5.10s = lf 53)
  { frameOffset: 58, x: 210, y: 14, zoom: 1.15, rotDeg: -1.5, easing: "easeInOutExpo" },
  { frameOffset: 65, x: 0, y: -12, zoom: 1.16, rotDeg: 0.0, easing: "easeOutCubic" },
  { frameOffset: 99, x: 0, y: -36, zoom: 1.30, rotDeg: 0.6, easing: "linear" },
];

function renderBeat2(ctx: CanvasRenderingContext2D, globalFrame: number, assets: DocAssets): void {
  const localF = globalFrame - 100;
  const qf = posterizeFrame(localF, 30, 12);
  const cam = sampleCamera25D(localF, B2_CAM);
  const isTurnPhase = qf >= 56; // >= 5.17s

  // Z0: Pergaminho com chaminés e engrenagens (-340) + leve suavidade óptica de profundidade (DOF)
  ctx.save();
  applyLayerTransform(ctx, cam, -340, W, H);
  ctx.filter = "blur(0.85px)";
  drawSeamlessBackdrop(ctx, assets.parchmentFactory, 1.10);
  ctx.filter = "none";
  ctx.restore();

  // Z1: Tipografia gigante ATRÁS do operário (Z-interleaving real!)
  ctx.save();
  applyLayerTransform(ctx, cam, -135, W, H);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (!isTurnPhase) {
    const tIn = clamp01(qf / 12);
    ctx.globalAlpha = 0.90 * tIn;
    ctx.fillStyle = PALETTE.inkDark;
    ctx.font = `700 116px ${FONTS.editorial}`;
    ctx.fillText("16 HORAS", 0, -295);
    ctx.fillStyle = PALETTE.crimsonAccent;
    ctx.font = `700 38px ${FONTS.typewriter}`;
    ctx.fillText("FÁBRICAS · SÉC. XIX", 0, -385);
  } else {
    const tTurn = easeOutBack(clamp01((qf - 56) / 10));
    ctx.save();
    ctx.translate(0, -310);
    ctx.scale(tTurn, tTurn);
    ctx.fillStyle = PALETTE.crimsonAccent;
    ctx.font = `700 94px ${FONTS.editorial}`;
    ctx.fillText("DESPERTOU", 0, 0);
    ctx.restore();
  }
  ctx.restore();

  // Z2: Recorte do Operário (sobe de baixo com mola + pulso dramático na virada)
  ctx.save();
  applyLayerTransform(ctx, cam, 0, W, H);
  const wEnter = easeOutBack(clamp01((qf - 2) / 13), 1.25);
  const turnPunch = isTurnPhase ? 1 + 0.08 * easeOutBack(clamp01((qf - 56) / 10)) : 1.0;
  const breathY = Math.sin((qf / 30) * Math.PI * 1.4) * 3.5;
  const swayDeg = isTurnPhase ? 0.8 + dampedPendulumDeg((qf - 56) / 30, 2.2, 1.1, 1.2) : Math.sin(qf * 0.14) * 0.8;

  const workerW = 540 * turnPunch;
  const workerH = (assets.workerCutout.height / assets.workerCutout.width) * workerW;
  const workerY = 120 + (1 - wEnter) * 420 + breathY;

  ctx.save();
  ctx.translate(0, workerY);
  ctx.rotate((swayDeg * Math.PI) / 180);
  applyZShadow(ctx, 0, -340, DEFAULT_LIGHT, 1.2);
  ctx.filter = "blur(0.45px)";
  ctx.drawImage(assets.workerCutout, -workerW / 2, -workerH / 2, workerW, workerH);
  ctx.filter = "none";
  clearShadow(ctx);
  ctx.restore();
  ctx.restore();

  // Z3: 3 Recortes de jornal + alfinetes vermelhos + fio vermelho animado conectando os 3
  ctx.save();
  applyLayerTransform(ctx, cam, 95, W, H);
  const clipNodes = [
    { x: -205, y: -155, startF: 8, rot: -7, head: "JORNADA", sub: "16 HORAS/DIA", seed: 101 },
    { x: 205, y: -95, startF: 22, rot: 6, head: "SALÁRIOS", sub: "MISÉRIA URBANA", seed: 202 },
    { x: -205, y: 110, startF: 36, rot: 5, head: "UNIÃO", sub: "GREVE GERAL", seed: 303 },
  ];

  // Desenhar fios conectores entre os alfinetes (atrás/sobre os recortes)
  if (qf >= 24) {
    const p12 = clamp01((qf - 24) / 10);
    drawRedString(ctx, -205, -195, 205, -135, p12, 22);
  }
  if (qf >= 38) {
    const p23 = clamp01((qf - 38) / 10);
    drawRedString(ctx, 205, -135, -205, 70, p23, 28);
  }

  for (const node of clipNodes) {
    if (qf < node.startF) continue;
    const sc = easeOutBack(clamp01((qf - node.startF) / 8));
    ctx.save();
    if (isTurnPhase && node.head === "UNIÃO") {
      ctx.globalAlpha = 0.72;
    }
    ctx.translate(node.x, node.y);
    ctx.scale(sc, sc);
    drawArchivalClipping(ctx, {
      cx: 0,
      cy: 0,
      w: 204,
      h: 112,
      rotDeg: node.rot,
      headline: node.head,
      subline: node.sub,
      seed: node.seed,
      showPin: true,
    });
    ctx.restore();
  }
  ctx.restore();

  // Z4: Placa "16 HORAS POR DIA" -> Faixa curvada 2.5D "A CLASSE DESPERTOU"
  ctx.save();
  applyLayerTransform(ctx, cam, 150, W, H);
  if (!isTurnPhase && qf >= 10) {
    const pTag = easeOutBack(clamp01((qf - 10) / 8));
    ctx.save();
    ctx.translate(0, 355);
    ctx.scale(pTag, pTag);
    drawTornPaperCard(ctx, {
      cx: 0,
      cy: 0,
      w: 440,
      h: 74,
      rotDeg: -1.5,
      fill: "#E5C69B",
      seed: 44,
      zDepth: 150,
    });
    ctx.fillStyle = PALETTE.inkDark;
    ctx.font = `700 32px ${FONTS.typewriter}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("EXIGIAM 16 HORAS/DIA", 0, 1);
    ctx.restore();
  }
  if (isTurnPhase) {
    const ribP = clamp01((qf - 56) / 14);
    drawCurvedRibbon(ctx, {
      cx: 0,
      cy: 265,
      w: 610,
      h: 84,
      text: "A CLASSE DESPERTOU",
      revealProgress: ribP,
      archPx: 26,
    });
  }
  ctx.restore();

  // Flash branco crescente nos últimos 5 frames do Beat 2 (F195..F199 = localF 95..99)
  let flashAlpha = 0;
  if (localF >= 95) {
    flashAlpha = clamp01((localF - 94) / 5) * 0.96;
  }

  applyPostProcess(ctx, globalFrame, assets, {
    vxPxPerSec: cam.vxPxPerSec,
    vyPxPerSec: cam.vyPxPerSec,
    vignetteMode: "standard",
    vignetteStrength: 0.78,
    flashAlpha,
    warmTintAlpha: 0.14,
  });
}

// ---------------------------------------------------------------------------
// BEAT 3 (F200 - F299 | 6.67s - 10.00s): LOOP NA BANCADA + CORRENTES ROMPIDAS
// "Nada a perder. Só as próprias correntes."
// ---------------------------------------------------------------------------
const B3_CAM: CameraKeyframe[] = [
  { frameOffset: 0, x: -24, y: 58, zoom: 1.30, rotDeg: -1.4, easing: "linear" },
  { frameOffset: 16, x: -10, y: 26, zoom: 1.06, rotDeg: 0.0, easing: "easeOutCubic" },
  { frameOffset: 42, x: 6, y: 2, zoom: 1.08, rotDeg: 0.4, easing: "linear" },
  // Micro-shake/pulso no estalo das correntes (lf=42 = 8.07s)
  { frameOffset: 46, x: 22, y: 14, zoom: 1.13, rotDeg: -1.2, easing: "easeOutBack" },
  { frameOffset: 56, x: 8, y: -12, zoom: 1.01, rotDeg: 0.0, easing: "easeOutCubic" },
  { frameOffset: 99, x: -18, y: -48, zoom: 0.91, rotDeg: 0.5, easing: "linear" },
];

function renderBeat3(ctx: CanvasRenderingContext2D, globalFrame: number, assets: DocAssets): void {
  const localF = globalFrame - 200;
  const qf = posterizeFrame(localF, 30, 12);
  const cam = sampleCamera25D(localF, B3_CAM);

  // Z0: Loop de Motivo — volta para a mesma bancada de madeira de B01 (-350)
  ctx.save();
  applyLayerTransform(ctx, cam, -350, W, H);
  drawSeamlessBackdrop(ctx, assets.woodDesk, 1.15);
  ctx.restore();

  // Z1: Tipografia Monumental "NADA A PERDER" atrás das correntes e bandeira
  ctx.save();
  applyLayerTransform(ctx, cam, -130, W, H);
  const titleP = easeOutCubic(clamp01((qf - 3) / 14));
  ctx.save();
  ctx.globalAlpha = titleP;
  applyZShadow(ctx, -130, -350, DEFAULT_LIGHT, 1.1);
  ctx.fillStyle = PALETTE.parchmentLight;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 66px ${FONTS.editorial}`;
  ctx.fillText("NADA A", 0, -340);
  ctx.fillStyle = PALETTE.goldAged;
  ctx.font = `700 94px ${FONTS.editorial}`;
  ctx.fillText("PERDER", 0, -252);
  clearShadow(ctx);
  ctx.restore();
  ctx.restore();

  // Z2: Emblema das Correntes Rompidas + Âncora do Livreto na base (motif loop!)
  ctx.save();
  applyLayerTransform(ctx, cam, 0, W, H);

  // Livreto menor na base esquerda (callback visual a B01!)
  const bookW = 240;
  const bookH = (assets.manifestoBook.height / assets.manifestoBook.width) * bookW;
  ctx.save();
  ctx.translate(-155, 365);
  ctx.rotate((-14 * Math.PI) / 180);
  applyZShadow(ctx, 0, -350, DEFAULT_LIGHT, 1.15);
  ctx.drawImage(assets.manifestoBook, -bookW / 2, -bookH / 2, bookW, bookH);
  clearShadow(ctx);
  ctx.restore();

  // Emblema central das correntes quebrando + pulso em lf=42 (8.10s)
  const snapPulse = qf >= 42 ? 1.0 + 0.10 * Math.exp(-(qf - 42) / 9) : 1.0;
  const sway = dampedPendulumDeg(qf / 30, 2.4, 0.75, 0.55);
  const emW = 585 * snapPulse;
  const emH = (assets.brokenChains.height / assets.brokenChains.width) * emW;

  ctx.save();
  ctx.translate(0, -18);
  ctx.rotate((sway * Math.PI) / 180);
  applyZShadow(ctx, 0, -350, DEFAULT_LIGHT, 1.3);
  ctx.drawImage(assets.brokenChains, -emW / 2, -emH / 2, emW, emH);
  clearShadow(ctx);
  ctx.restore();

  // Partículas/faíscas douradas e carmim voando na ruptura (lf >= 42)
  if (qf >= 42 && qf <= 78) {
    const dt = qf - 42;
    const fade = 1 - clamp01(dt / 36);
    ctx.save();
    ctx.globalAlpha = fade;
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + pseudoNoise1D(i * 13) * 0.3;
      const dist = 20 + dt * (6.5 + (i % 4) * 2.2);
      const px = Math.cos(ang) * dist;
      const py = -18 + Math.sin(ang) * dist + dt * dt * 0.08;
      const sz = 4 + (i % 3) * 2.5;
      ctx.fillStyle = i % 2 === 0 ? PALETTE.goldAged : PALETTE.crimsonBright;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang + dt * 0.15);
      ctx.fillRect(-sz / 2, -sz / 2, sz, sz * 0.65);
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();

  // Z3: Selo de cera carmim "1848" + fio conector (lf >= 56 = 8.57s)
  ctx.save();
  applyLayerTransform(ctx, cam, 90, W, H);
  if (qf >= 54) {
    const pSeal = easeOutBack(clamp01((qf - 54) / 9));
    drawRedString(ctx, -100, 320, 175, 355, clamp01((qf - 54) / 12), 18);
    drawWaxSeal(ctx, 175, 355, 52, "1848", pSeal);
  }
  ctx.restore();

  // Z4: Placa rasgada "SÓ AS PRÓPRIAS CORRENTES" (entra em 8.15s = lf 44)
  ctx.save();
  applyLayerTransform(ctx, cam, 145, W, H);
  if (qf >= 44) {
    const pCard = easeOutBack(clamp01((qf - 44) / 10));
    ctx.save();
    ctx.translate(0, 198);
    ctx.scale(pCard, pCard);
    drawTornPaperCard(ctx, {
      cx: 0,
      cy: 0,
      w: 560,
      h: 84,
      rotDeg: -1.2,
      fill: "#E5C69B",
      seed: 88,
      zDepth: 145,
    });
    ctx.fillStyle = PALETTE.crimsonAccent;
    ctx.font = `700 30px ${FONTS.editorial}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SÓ AS PRÓPRIAS CORRENTES", 0, 2);
    drawRedPin(ctx, -252, -26, 0.9, DEFAULT_LIGHT);
    drawRedPin(ctx, 252, -26, 0.9, DEFAULT_LIGHT);
    ctx.restore();
  }

  // Carimbo editorial discreto na base (lf >= 66)
  if (qf >= 66) {
    ctx.globalAlpha = clamp01((qf - 66) / 10) * 0.88;
    ctx.fillStyle = PALETTE.parchmentMid;
    ctx.font = `700 20px ${FONTS.typewriter}`;
    ctx.textAlign = "center";
    ctx.fillText("1848 · ARQUIVO HISTÓRICO 2.5D", 0, 488);
  }
  ctx.restore();

  // Decay do flash branco vindo de Beat 2 (lf 0..9)
  const flashDecay = localF < 10 ? (1 - clamp01(localF / 9)) * 0.92 : 0;

  applyPostProcess(ctx, globalFrame, assets, {
    vxPxPerSec: cam.vxPxPerSec,
    vyPxPerSec: cam.vyPxPerSec,
    vignetteMode: "tight_spotlight",
    vignetteStrength: 0.72,
    flashAlpha: flashDecay,
    warmTintAlpha: 0.12,
    spotCones: [
      { xPct: 0.36, yPct: -0.05, spreadRad: 0.48, alpha: 0.28 },
      { xPct: 0.64, yPct: -0.05, spreadRad: 0.48, alpha: 0.26 },
    ],
  });
}

export function renderDoc25DFrame(
  ctx: CanvasRenderingContext2D,
  frameIndex: number,
  assets: DocAssets
): void {
  const f = Math.max(0, Math.min(299, Math.round(frameIndex)));
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#0C0803";
  ctx.fillRect(0, 0, W, H);

  if (f <= 99) {
    renderBeat1(ctx, f, assets);
  } else if (f <= 199) {
    renderBeat2(ctx, f, assets);
  } else {
    renderBeat3(ctx, f, assets);
  }
}
