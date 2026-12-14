import { applyLayerTransform, sampleCamera25D } from "./camera25d";
import {
  FONTS, PALETTE, applyZShadow, clearShadow, drawArchivalClipping, drawCurvedRibbon,
  drawHandUnderline, drawTape, drawGranitoLine, drawTornPaperCard, drawSeal,
} from "./drawUtils";
import { drawIcon } from "./icons";
import { getStage, inkFor, type StageKind } from "./stages";
import { applyPostProcess } from "./postFx";
import { clamp01, easeOutBack, easeOutCubic, posterizeFrame, pseudoNoise1D } from "./timing";
import type { CameraKeyframe, DocAssets } from "./types";
import { fitCameraToSafeArea, layoutProblems, maxPan, type SafeBox } from "./safeFrame";
import { KaraokeSubs } from "./karaokeSubs";
import { drawEndCard } from "./endCard";
import WORDS_RAW from "./words.json";
import BEAT_WORDS from "./beats.json";

const W = 720;
const H = 1280;
const FPS = 30;
type Word = { w: string; s: number; e: number };
const WORDS = WORDS_RAW as Word[];
export const AUDIO_SEC = 101.27;
export const END_CARD_START = 101.0; // logo após a última palavra (100.82 s)
export const END_CARD_SEC = 4.0;
export const TOTAL = Math.ceil((END_CARD_START + END_CARD_SEC) * FPS);

export const OCHRE = "#D99A00";

export interface Assets extends DocAssets {
  photos: Record<string, HTMLImageElement>;
  signature: HTMLImageElement;
}

// ---------------------------------------------------------------- elementos
type Bg = StageKind; // lambeWall (rua, escuro) | papelGelo (documento, claro) | chapaCarvao (manchete, escuro)
/** Palco do beat em desenho: decide a tinta do texto solto (carvão no papel gelo; gelo/ocre nos palcos escuros). */
let CUR_BG: Bg = "lambeWall";
type El =
  | { k: "big"; aw: number; d?: number; text: string; y: number; size: number; color?: string }
  | { k: "counter"; aw: number; d?: number; from: number; to: number; dur: number; y: number; size: number }
  | { k: "icon"; aw: number; d?: number; name: string; x: number; y: number; s: number; rot?: number }
  | { k: "card"; aw: number; d?: number; text: string; x: number; y: number; w: number; h: number; rot?: number; size?: number; accent?: boolean; pins?: boolean }
  | { k: "clip"; aw: number; d?: number; head: string; sub: string; x: number; y: number; w: number; h: number; rot?: number }
  | { k: "seal"; aw: number; d?: number; label: string; x: number; y: number; r: number }
  | { k: "string"; aw: number; d?: number; x1: number; y1: number; x2: number; y2: number }
  | { k: "under"; aw: number; d?: number; x: number; y: number; w: number }
  | { k: "arrow"; aw: number; d?: number; x1: number; y1: number; x2: number; y2: number; bend?: number }
  | { k: "cross"; aw: number; d?: number; x: number; y: number; w: number; h: number }
  | { k: "stamp"; aw: number; d?: number; text: string; x: number; y: number; rot?: number; size?: number }
  | { k: "photo"; aw: number; d?: number; key: string; x: number; y: number; h: number; rot?: number }
  | { k: "ribbon"; aw: number; d?: number; text: string; y: number; w: number; h: number };

interface BeatDef { bg: Bg; els: El[]; flashAw?: number }

const big = (aw: number, text: string, y: number, size = 130, color?: string): El => ({ k: "big", aw, text, y, size, color });
const icon = (aw: number, name: string, x: number, y: number, s = 1, rot = 0, d = 0): El => ({ k: "icon", aw, name, x, y, s, rot, d });
const card = (aw: number, text: string, x: number, y: number, w: number, h: number, rot = 0, accent = false, size?: number, d = 0): El =>
  ({ k: "card", aw, text, x, y, w, h, rot, accent, size, d });
const clip = (aw: number, head: string, sub: string, x: number, y: number, w = 440, h = 170, rot = 0): El => ({ k: "clip", aw, head, sub, x, y, w, h, rot });
const seal = (aw: number, label: string, x: number, y: number, r = 56): El => ({ k: "seal", aw, label, x, y, r });
const str = (aw: number, x1: number, y1: number, x2: number, y2: number, d = 0): El => ({ k: "string", aw, x1, y1, x2, y2, d });
const under = (aw: number, x: number, y: number, w: number): El => ({ k: "under", aw, x, y, w });
const arrow = (aw: number, x1: number, y1: number, x2: number, y2: number, bend = -60): El => ({ k: "arrow", aw, x1, y1, x2, y2, bend });
const cross = (aw: number, x: number, y: number, w: number, h: number, d = 0): El => ({ k: "cross", aw, x, y, w, h, d });
const stamp = (aw: number, text: string, x: number, y: number, rot = -10, size = 64): El => ({ k: "stamp", aw, text, x, y, rot, size });
const counter = (aw: number, from: number, to: number, dur: number, y: number, size = 170): El => ({ k: "counter", aw, from, to, dur, y, size });
const ribbon = (aw: number, text: string, y: number, w = 620, h = 86): El => ({ k: "ribbon", aw, text, y, w, h });

const BEATS: BeatDef[] = [
  // 0 — O Brasil não foi criado para os brasileiros.
  { bg: "lambeWall", els: [big(1, "BRASIL", -330, 160, PALETTE.ocre), icon(0, "brazil", 0, -110, 1.05), card(3, "NÃO FOI CRIADO", 0, 170, 440, 78, -1.5), card(6, "PARA OS BRASILEIROS", 0, 262, 540, 74, 1.2, true)] },
  // 1 — Calma, eu vou te explicar.
  { bg: "papelGelo", els: [big(8, "CALMA.", -300, 150, PALETTE.carvao), icon(8, "magnifier", 90, -60, 1.0, -14), card(10, "EU VOU TE EXPLICAR", 0, 230, 500, 80, -1)] },
  // 2 — Imagina que você seja um empresário português
  { bg: "lambeWall", els: [big(13, "IMAGINE", -380, 120, PALETTE.ocre), icon(16, "tophat", 0, -140, 0.95), icon(18, "coinsack", -200, 60, 0.6, -8), icon(19, "coinsack", 205, 70, 0.55, 9), card(18, "EMPRESÁRIO PORTUGUÊS", 0, 230, 560, 80, -1.2, true)] },
  // 3 — há 500 anos
  { bg: "papelGelo", els: [counter(20, 2026, 1526, 0.7, -320, 180), icon(20, "caravel", 0, -40, 1.05), card(21, "HÁ 500 ANOS", 0, 240, 380, 80, 1.5, true)], flashAw: 22 },
  // 4 — e descubra uma terra gigantesca
  { bg: "papelGelo", els: [big(26, "TERRA", -380, 140, PALETTE.carvao), icon(24, "brazil", 0, -90, 1.3), card(27, "GIGANTESCA", 0, 255, 420, 84, -1.5, true)] },
  // 5 — cheia de recursos naturais
  { bg: "lambeWall", els: [icon(28, "brazil", 0, -80, 0.9), icon(30, "tree", -205, -300, 0.55), icon(30, "goldbars", 205, -290, 0.5, 0, 0.15), icon(31, "sugarsack", -215, 90, 0.5, -6), icon(31, "coffeesack", 215, 100, 0.5, 7, 0.15), card(30, "RECURSOS NATURAIS", 0, 270, 520, 78, 1, true)] },
  // 6 — Você tem duas possibilidades.
  { bg: "chapaCarvao", els: [big(34, "DUAS", -390, 120, PALETTE.ocre), card(34, "1", -150, -110, 220, 260, -4, false, 170), card(35, "2", 150, -90, 220, 260, 5, true, 170), card(35, "POSSIBILIDADES", 0, 220, 480, 78, -1)] },
  // 7 — A primeira é construir uma sociedade desenvolvida
  { bg: "papelGelo", els: [card(36, "CAMINHO 1", 0, -430, 340, 70, -2), icon(39, "people", 0, -130, 1.05), card(41, "SOCIEDADE", 0, 170, 400, 78), card(42, "DESENVOLVIDA", 0, 258, 450, 72, 1.5, true)] },
  // 8 — com uma economia diversificada
  { bg: "papelGelo", els: [card(43, "CAMINHO 1", 0, -430, 340, 70, -2), icon(45, "bars", 0, -140, 1.0), card(45, "ECONOMIA", 0, 170, 380, 78, 1), card(46, "DIVERSIFICADA", 0, 258, 460, 72, -1.5, true)] },
  // 9 — cidades e uma população próspera
  { bg: "papelGelo", els: [card(47, "CIDADES", 0, -420, 330, 74, 2), icon(47, "city", 0, -150, 1.1), icon(50, "people", 0, 40, 0.6), card(50, "POPULAÇÃO PRÓSPERA", 0, 250, 540, 80, -1, true)] },
  // 10 — A segunda é produzir aquilo que os europeus querem comprar
  { bg: "lambeWall", els: [card(52, "CAMINHO 2", 0, -440, 340, 70, 2, true), icon(55, "caravel", -110, -130, 0.75), arrow(58, -10, -200, 220, -300, -50), card(59, "EUROPA", 190, -330, 230, 66, 4), card(60, "O QUE ELES QUEREM", 0, 220, 520, 80, -1)] },
  // 11 — gastando o mínimo possível e lucrando o máximo possível
  { bg: "lambeWall", els: [card(64, "CUSTO MÍNIMO", -40, -260, 430, 90, -3), icon(62, "coinsack", 0, -40, 0.75), card(69, "LUCRO MÁXIMO", 30, 200, 460, 96, 2.5, true), under(70, -170, 262, 400)] },
  // 12 — Foi essencialmente essa segunda lógica
  { bg: "chapaCarvao", els: [big(75, "LÓGICA", -400, 130, PALETTE.ocre), card(71, "2", 0, -110, 260, 330, -3, true, 220), stamp(74, "ESCOLHIDA", 0, -110, -12, 58), card(75, "A SEGUNDA LÓGICA", 0, 230, 520, 80, 1)], flashAw: 74 },
  // 13 — que orientou a colonização brasileira
  { bg: "papelGelo", els: [icon(77, "caravel", 0, -230, 0.95), icon(79, "brazil", 0, 0, 0.55), ribbon(79, "COLONIZAÇÃO", 130, 600, 92), card(80, "BRASILEIRA", 0, 270, 360, 70, -1.5, true)] },
  // 14 — Quando a Europa queria açúcar, produzíamos açúcar.
  { bg: "chapaCarvao", els: [card(81, "A EUROPA QUERIA:", 0, -440, 470, 72, -2), icon(85, "sugarsack", 0, -170, 0.95), clip(86, "AÇÚCAR", "SÉCULOS XVI–XVII", 0, 150, 460, 170, -2)] },
  // 15 — Quando queria ouro, extraíamos ouro.
  { bg: "chapaCarvao", els: [card(88, "A EUROPA QUERIA:", 0, -440, 470, 72, 2), icon(90, "goldbars", 0, -170, 1.0), clip(91, "OURO", "SÉCULO XVIII", 0, 150, 440, 170, 2)] },
  // 16 — Quando queria café, produzíamos café.
  { bg: "chapaCarvao", els: [card(93, "A EUROPA QUERIA:", 0, -440, 470, 72, -1.5), icon(95, "coffeesack", 0, -170, 0.95), clip(96, "CAFÉ", "SÉCULO XIX", 0, 150, 440, 170, -1.5)] },
  // 17 — Percebe o padrão?
  { bg: "chapaCarvao", els: [clip(98, "AÇÚCAR", "XVI–XVII", -150, -360, 300, 130, -4), clip(98, "OURO", "XVIII", 150, -170, 300, 130, 3, ), clip(98, "CAFÉ", "XIX", -130, 20, 300, 130, -2), str(99, -150, -412, 150, -222), str(99, 150, -222, -130, -32, 0.2), card(100, "O PADRÃO", 0, 240, 360, 84, 1.5, true), under(100, -130, 290, 260)] },
  // 18 — A economia brasileira era organizada
  { bg: "papelGelo", els: [big(102, "ECONOMIA", -390, 110, PALETTE.carvao), icon(103, "brazil", 0, -110, 0.95), card(105, "ORGANIZADA", 0, 230, 420, 80, -1.2)] },
  // 19 — a partir da necessidade de quem comprava nossos produtos
  { bg: "lambeWall", els: [card(109, "NECESSIDADE DE", 0, -440, 440, 70, -1.5), icon(110, "scale", 0, -130, 1.05), card(112, "QUEM COMPRAVA", 0, 230, 500, 84, 1.5, true)] },
  // 20 — e não da necessidade de quem vivia aqui.
  { bg: "lambeWall", els: [icon(118, "people", 0, -230, 0.9), card(120, "QUEM VIVIA AQUI", 0, 40, 520, 92, -2), cross(122, 0, 40, 500, 110), card(116, "NÃO", 0, 240, 220, 80, 2, true)] },
  // 21 — O historiador Caio Prado Jr.
  { bg: "papelGelo", els: [card(124, "O HISTORIADOR", 0, -440, 420, 70, -2), { k: "photo", aw: 125, key: "caio", x: 0, y: -130, h: 440, rot: -2.5 }, card(125, "CAIO PRADO JÚNIOR", 0, 220, 560, 92, -1.5, true)] },
  // 22 — desenvolveu essa interpretação através de um conceito
  { bg: "lambeWall", els: [icon(128, "book", 0, -140, 1.0), seal(130, "1942", 150, -10, 54), card(130, "UMA INTERPRETAÇÃO", 0, 240, 520, 80, 1)] },
  // 23 — chamado o sentido da colonização.
  { bg: "papelGelo", els: [card(134, "CONCEITO:", 0, -430, 300, 70, -2), big(137, "O SENTIDO", -200, 104, PALETTE.carvao), ribbon(139, "DA COLONIZAÇÃO", 40, 620, 88), under(139, -200, 140, 400)] },
  // 24 — Agora pensa no Brasil de hoje.
  { bg: "lambeWall", els: [counter(140, 1526, 2026, 0.8, -340, 180), icon(143, "brazil", 0, -60, 1.0), card(144, "BRASIL DE HOJE", 0, 250, 480, 84, -1, true)], flashAw: 140 },
  // 25 — Somos grandes exportadores de soja
  { bg: "papelGelo", els: [icon(150, "soy", -140, -150, 0.95), arrow(148, -20, -170, 220, -300, -50), card(148, "EXPORTAMOS", 160, -390, 320, 70, 3), card(150, "SOJA", 0, 200, 260, 90, -1.5, true)] },
  // 26 — mas importamos boa parte dos fertilizantes
  { bg: "papelGelo", els: [card(152, "IMPORTAMOS", -150, -420, 330, 70, -3, true), arrow(152, -230, -330, 10, -180, 60), icon(156, "fertbag", 130, -140, 0.85), card(156, "FERTILIZANTES", 0, 210, 500, 86, 1.2)] },
  // 27 — Exportamos minério de ferro
  { bg: "lambeWall", els: [icon(162, "ore", -120, -150, 0.95), arrow(161, 0, -170, 230, -300, -50), card(161, "EXPORTAMOS", 150, -400, 320, 70, 2), card(164, "MINÉRIO DE FERRO", 0, 210, 520, 84, -1.5, true)] },
  // 28 — mas importamos máquinas sofisticadas
  { bg: "lambeWall", els: [card(166, "IMPORTAMOS", -150, -430, 330, 70, -2, true), arrow(166, -230, -340, 0, -200, 60), icon(167, "machine", 110, -110, 0.85), card(168, "MÁQUINAS SOFISTICADAS", 0, 220, 560, 84, 1)] },
  // 29 — Isso não significa que continuamos sendo uma colônia.
  { bg: "papelGelo", els: [card(174, "NÃO SIGNIFICA", 0, -380, 440, 80, -2), stamp(180, "COLÔNIA", 0, -90, -9, 96), cross(180, 0, -90, 520, 150, 0.25), card(177, "CONTINUAR SENDO", 0, 220, 480, 78, 1.5, true)], flashAw: 180 },
  // 30 — O Brasil desenvolveu indústrias, universidades e tecnologias próprias
  { bg: "chapaCarvao", els: [icon(183, "factory", 150, -350, 0.55), card(184, "INDÚSTRIAS", -110, -330, 340, 74, -3), card(185, "UNIVERSIDADES", 60, -100, 400, 74, 2), card(187, "TECNOLOGIAS", -60, 130, 360, 74, -2, true), str(185, -110, -360, 60, -130), str(187, 60, -130, -60, 100)] },
  // 31 — mas ainda enfrentamos ... dependência econômica.
  { bg: "lambeWall", els: [card(193, "DESAFIO HISTÓRICO", 0, -430, 480, 74, -1.5), icon(196, "chain", 0, -160, 1.0), card(198, "DEPENDÊNCIA", 0, 150, 470, 92, 1.5, true), card(199, "ECONÔMICA", 0, 250, 360, 70, -1)] },
  // 32 — E é justamente por isso que a industrialização é tão importante.
  { bg: "papelGelo", els: [icon(202, "factory", 0, -360, 0.6), icon(207, "gear", -100, -130, 0.75), icon(207, "gear", 115, -50, 0.55, 0.3, 0.12), card(207, "INDUSTRIALIZAÇÃO", 0, 200, 560, 92, -1, true), under(210, -220, 258, 440)] },
  // 33 — Não basta possuir riqueza natural
  { bg: "lambeWall", els: [card(211, "NÃO BASTA", 0, -430, 330, 74, -2, true), icon(214, "goldbars", 0, -150, 1.0), card(214, "RIQUEZA NATURAL", 0, 210, 520, 84, 1.2)] },
  // 34 — é preciso dominar a tecnologia necessária para transformá-la
  { bg: "papelGelo", els: [card(217, "É PRECISO DOMINAR", 0, -430, 500, 74, 1.5), icon(220, "gear", 0, -140, 1.05), card(220, "A TECNOLOGIA", 0, 200, 470, 88, -1.2, true)] },
  // 35 — porque existe uma diferença gigantesca
  { bg: "chapaCarvao", els: [big(228, "≠", -230, 300, PALETTE.granitoTexto), card(228, "UMA DIFERENÇA", 0, 120, 470, 84, -2), card(229, "GIGANTESCA", 0, 225, 420, 84, 1.5, true)] },
  // 36 — entre possuir riqueza e possuir o controle sobre as riquezas que você produz (motif loop)
  { bg: "lambeWall", els: [big(230, "BRASIL", -330, 160, PALETTE.ocre), icon(230, "brazil", 0, -110, 1.05), card(232, "POSSUIR RIQUEZA", 0, 160, 450, 74, -1.5), card(236, "POSSUIR O CONTROLE", 0, 255, 560, 86, 1.2, true), seal(236, "BR", 200, -10, 60)] },
];

// ---------------------------------------------------------------- tempo
const wordStart = (i: number) => WORDS[Math.min(WORDS.length - 1, i)].s;
export const CUT_FRAMES: number[] = (BEAT_WORDS as number[]).map((wi, i) =>
  i === 0 ? 0 : posterizeFrame(Math.round((wordStart(wi) - 0.18) * FPS))
);

CUT_FRAMES.push(posterizeFrame(Math.round(END_CARD_START * FPS)));
const END_BEAT = CUT_FRAMES.length - 1;

function beatAt(f: number): number {
  let b = 0;
  for (let i = 0; i < CUT_FRAMES.length; i++) if (f >= CUT_FRAMES[i]) b = i;
  return b;
}

// Conteúdo 10% menor que o layout nominal: folga para a câmera andar sem cortar nada.
const CS = 0.9;
const ZOOM_END = 1.035;

function beatCamera(b: number, len: number): CameraKeyframe[] {
  const dir = b % 2 === 0 ? 1 : -1;
  const boxes = BEAT_BOXES[b];
  const A = maxPan(boxes, ZOOM_END, "x", 110) * 0.92; // pan lateral de -A a +A
  const B = maxPan(boxes, ZOOM_END, "y", 80) * 0.5;
  const yA = pseudoNoise1D(b * 5.3) > 0 ? -B : B;
  const k: CameraKeyframe[] = [];
  if (b === 0) k.push({ frameOffset: 0, x: -A - 40, y: yA, zoom: 0.97, rotDeg: -1, easing: "linear" });
  else k.push({ frameOffset: 0, x: -dir * 460, y: yA, zoom: 1.02, rotDeg: -dir * 1.8, easing: "linear" });
  k.push({ frameOffset: 8, x: -dir * A, y: yA, zoom: 1.0, rotDeg: 0, easing: "easeOutCubic" });
  const last = b === BEATS.length - 1;
  const holdEnd = last ? len : Math.max(14, len - 12);
  k.push({ frameOffset: holdEnd, x: dir * A, y: -yA, zoom: ZOOM_END, rotDeg: dir * 0.6, easing: "linear" });
  if (!last) k.push({ frameOffset: len, x: dir * 560, y: -yA, zoom: ZOOM_END - 0.04, rotDeg: dir * 2.2, easing: "easeInOutExpo" });
  return k;
}

const Z: Record<El["k"], number> = {
  big: -140, counter: -140, icon: 0, photo: 0, string: 90, seal: 90, under: 90, arrow: 90, cross: 100, stamp: 100, clip: 120, card: 145, ribbon: 150,
};

// ---------------------------------------------------------------- desenho de elementos
function fitFont(ctx: CanvasRenderingContext2D, text: string, family: string, size: number, maxW: number): number {
  let s = size;
  ctx.font = `700 ${s}px ${family}`;
  while (ctx.measureText(text).width > maxW && s > 14) {
    s -= 2;
    ctx.font = `700 ${s}px ${family}`;
  }
  return s;
}

function drawArrow(ctx: CanvasRenderingContext2D, e: Extract<El, { k: "arrow" }>, p: number): void {
  if (p <= 0.01) return;
  const mx = (e.x1 + e.x2) / 2 + (e.bend ?? 0) * 0.5;
  const my = (e.y1 + e.y2) / 2 + (e.bend ?? 0);
  const pt = (t: number) => [
    (1 - t) * (1 - t) * e.x1 + 2 * (1 - t) * t * mx + t * t * e.x2,
    (1 - t) * (1 - t) * e.y1 + 2 * (1 - t) * t * my + t * t * e.y2,
  ];
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const pass of [0, 1]) {
    ctx.strokeStyle = pass === 0 ? "rgba(37, 40, 42,0.4)" : PALETTE.granito;
    ctx.lineWidth = pass === 0 ? 9 : 7;
    const off = pass === 0 ? 4 : 0;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const [x, y] = pt((i / 24) * p);
      i ? ctx.lineTo(x + off, y + off) : ctx.moveTo(x + off, y + off);
    }
    ctx.stroke();
  }
  if (p > 0.9) {
    const [x, y] = pt(p);
    const [px, py] = pt(p - 0.06);
    const a = Math.atan2(y - py, x - px);
    ctx.fillStyle = PALETTE.granito;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14);
    ctx.lineTo(x + Math.cos(a + 2.5) * 26, y + Math.sin(a + 2.5) * 26);
    ctx.lineTo(x + Math.cos(a - 2.5) * 26, y + Math.sin(a - 2.5) * 26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawEl(ctx: CanvasRenderingContext2D, e: El, tSec: number): void {
  const t0 = wordStart(e.aw) + (e.d ?? 0) - 0.05;
  const dt = tSec - t0;
  if (dt < 0) return;
  const pop = easeOutBack(clamp01(dt / 0.33), 1.5);
  const lin = clamp01(dt / 0.45);

  switch (e.k) {
    case "big": {
      ctx.save();
      ctx.translate(0, e.y);
      const s = 0.85 + 0.15 * pop;
      ctx.scale(s, s);
      ctx.globalAlpha = clamp01(dt / 0.2);
      const size = fitFont(ctx, e.text, FONTS.manchete, e.size, W - 90);
      ctx.font = `700 ${size}px ${FONTS.manchete}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      applyZShadow(ctx, -140, -350, undefined, 0.9);
      ctx.fillStyle = e.color ?? inkFor(CUR_BG).accent;
      ctx.fillText(e.text, 0, 0);
      clearShadow(ctx);
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(37, 40, 42,0.7)";
      ctx.strokeText(e.text, 0, 0);
      ctx.restore();
      return;
    }
    case "counter": {
      const p = easeOutCubic(clamp01(dt / e.dur));
      const v = Math.round(e.from + (e.to - e.from) * p);
      const done = p >= 1;
      ctx.save();
      ctx.translate(0, e.y);
      const s = done ? 0.9 + 0.1 * easeOutBack(clamp01((dt - e.dur) / 0.25)) : 0.9;
      ctx.scale(s, s);
      ctx.font = `700 ${e.size}px ${FONTS.manchete}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      applyZShadow(ctx, -140, -350, undefined, 0.9);
      // Papel gelo: carvão correndo, granito no fim. Palco escuro: gelo correndo, ocre no fim (ocre nunca é texto sobre gelo).
      const light = CUR_BG === "papelGelo";
      ctx.fillStyle = light ? (done ? PALETTE.granito : PALETTE.carvao) : (done ? PALETTE.ocre : PALETTE.gelo);
      ctx.fillText(String(v), 0, 0);
      clearShadow(ctx);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = "rgba(37, 40, 42,0.72)";
      ctx.strokeText(String(v), 0, 0);
      ctx.restore();
      return;
    }
    case "photo": {
      const img = ASSETS_REF?.photos[e.key];
      if (!img) return;
      ctx.save();
      const drop = 1 - pop;
      ctx.translate(e.x, e.y - 70 * drop);
      ctx.rotate(((e.rot ?? 0) + drop * 6) * (Math.PI / 180));
      const hh = e.h * (1 + 0.2 * clamp01(1 - dt / 0.3));
      const ww = (img.width / img.height) * hh;
      applyZShadow(ctx, 0, -350, undefined, 1.2);
      ctx.drawImage(img, -ww / 2, -hh / 2, ww, hh);
      clearShadow(ctx);
      ctx.restore();
      drawTape(ctx, e.x, e.y - e.h / 2 + 14, 0.9);
      return;
    }
    case "icon": {
      ctx.save();
      const drop = 1 - pop;
      ctx.translate(e.x, e.y - 70 * drop);
      ctx.rotate(((e.rot ?? 0) + drop * 6) * (Math.PI / 180));
      const s = e.s * (1 + 0.25 * clamp01(1 - dt / 0.3));
      ctx.scale(s, s);
      drawIcon(ctx, e.name, dt);
      ctx.restore();
      return;
    }
    case "card": {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.scale(pop, pop);
      drawTornPaperCard(ctx, {
        cx: 0, cy: 0, w: e.w, h: e.h, rotDeg: e.rot ?? 0,
        fill: e.accent ? "#F2EEE4" : "#F2EEE4", seed: Math.round(e.x + e.y + e.w + e.aw * 7), zDepth: 145,
      });
      ctx.rotate(((e.rot ?? 0) * Math.PI) / 180);
      const fam = e.size ? FONTS.manchete : FONTS.texto;
      const size = fitFont(ctx, e.text, fam, e.size ?? Math.round(e.h * 0.46), e.w - 44);
      ctx.font = `700 ${size}px ${fam}`;
      ctx.fillStyle = e.accent ? PALETTE.granito : PALETTE.carvao;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(e.text, 0, 2);
      if (e.pins !== false) drawTape(ctx, -e.w / 2 + 26, -e.h / 2 + 8, 0.8);
      ctx.restore();
      return;
    }
    case "clip": {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.scale(pop, pop);
      drawArchivalClipping(ctx, { cx: 0, cy: 0, w: e.w, h: e.h, rotDeg: e.rot ?? 0, headline: e.head, subline: e.sub, seed: e.aw * 3 + e.x });
      ctx.restore();
      return;
    }
    case "seal":
      drawSeal(ctx, e.x, e.y, e.r, e.label, pop);
      return;
    case "string": {
      drawTape(ctx, e.x1, e.y1, 0.85);
      drawGranitoLine(ctx, e.x1, e.y1, e.x2, e.y2, lin, 22);
      if (lin >= 1) drawTape(ctx, e.x2, e.y2, 0.85);
      return;
    }
    case "under":
      drawHandUnderline(ctx, e.x, e.y, e.w, lin, PALETTE.granito);
      return;
    case "arrow":
      drawArrow(ctx, e, lin);
      return;
    case "cross": {
      const p = clamp01(dt / 0.35);
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.strokeStyle = PALETTE.granito;
      ctx.lineWidth = 11;
      ctx.lineCap = "round";
      const a = clamp01(p * 2);
      const b = clamp01(p * 2 - 1);
      ctx.beginPath();
      ctx.moveTo(-e.w / 2, -e.h / 2);
      ctx.lineTo(-e.w / 2 + e.w * a, -e.h / 2 + e.h * a);
      if (b > 0) {
        ctx.moveTo(e.w / 2, -e.h / 2);
        ctx.lineTo(e.w / 2 - e.w * b, -e.h / 2 + e.h * b);
      }
      ctx.stroke();
      ctx.restore();
      return;
    }
    case "stamp": {
      const p = clamp01(dt / 0.2);
      const s = 1.7 - 0.7 * easeOutCubic(p);
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(((e.rot ?? -10) * Math.PI) / 180);
      ctx.scale(s, s);
      ctx.globalAlpha = 0.25 + 0.65 * p;
      const size = e.size ?? 64;
      ctx.font = `900 ${size}px ${FONTS.manchete}`;
      const tw = ctx.measureText(e.text).width;
      ctx.strokeStyle = PALETTE.granito;
      ctx.lineWidth = 7;
      ctx.strokeRect(-tw / 2 - 24, -size * 0.75, tw + 48, size * 1.5);
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-tw / 2 - 14, -size * 0.62, tw + 28, size * 1.24);
      ctx.fillStyle = PALETTE.granito;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(e.text, 0, 4);
      ctx.restore();
      return;
    }
    case "ribbon":
      ctx.save();
      ctx.translate(0, e.y);
      drawCurvedRibbon(ctx, { cx: 0, cy: 0, w: e.w, h: e.h, text: e.text, revealProgress: clamp01(dt / 0.5), archPx: 26 });
      ctx.restore();
      return;
  }
}

let ASSETS_REF: Assets | null = null;

/** Caixa aproximada de cada elemento para a área segura. */
function boxOf(e: El): SafeBox | null {
  const z = Z[e.k];
  switch (e.k) {
    case "card": case "clip": return { x: e.x, y: e.y, w: e.w, h: e.h, z, label: e.k === "card" ? e.text : e.head };
    case "icon": return { x: e.x, y: e.y, w: 330 * e.s, h: 330 * e.s, z, label: e.name };
    case "photo": { const img = ASSETS_REF?.photos[e.key]; const w = img ? (img.width / img.height) * e.h : e.h * 0.75; return { x: e.x, y: e.y, w, h: e.h, z, label: e.key }; }
    case "big": return { x: 0, y: e.y, w: Math.min(W - 90, e.text.length * e.size * 0.78), h: e.size, z, label: e.text };
    case "counter": return { x: 0, y: e.y, w: 4 * e.size * 0.6, h: e.size, z, label: "contador" };
    case "seal": return { x: e.x, y: e.y, w: 2 * e.r, h: 2 * e.r, z };
    case "ribbon": return { x: 0, y: e.y, w: e.w, h: e.h + 40, z, label: e.text };
    case "stamp": return { x: e.x, y: e.y, w: e.text.length * (e.size ?? 64) * 0.62 + 60, h: (e.size ?? 64) * 1.6, z, label: e.text };
    case "cross": return { x: e.x, y: e.y, w: e.w, h: e.h, z };
    default: return null;
  }
}
const BEAT_BOXES: SafeBox[][] = BEATS.map((bt) =>
  bt.els.map(boxOf).filter((b): b is SafeBox => !!b).map((b) => ({ ...b, x: b.x * CS, y: b.y * CS, w: b.w * CS, h: b.h * CS }))
);
export function layoutReport(): string[] {
  return BEAT_BOXES.flatMap((bx, i) => layoutProblems(bx).map((m) => `beat ${i}: ${m}`));
}

function drawBackdrop(ctx: CanvasRenderingContext2D, img: CanvasImageSource, mult = 1.12): void {
  const dw = W * mult;
  const dh = H * mult;
  const x0 = -dw / 2;
  const y0 = -dh / 2;
  for (let ix = -1; ix <= 1; ix++) {
    for (let iy = -1; iy <= 1; iy++) {
      ctx.save();
      ctx.translate(x0 + ix * dw + (ix !== 0 ? dw / 2 : 0) - (ix !== 0 ? dw / 2 : 0), y0 + iy * dh);
      if (ix !== 0) { ctx.translate(dw, 0); ctx.scale(-1, 1); }
      if (iy !== 0) { ctx.translate(0, dh); ctx.scale(1, -1); }
      ctx.drawImage(img, 0, 0, dw, dh);
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------- legenda karaokê (1 linha)
interface SubGroup { idx: number[]; start: number; end: number }
let SUBS: SubGroup[] | null = null;
const SUB_FONT = `600 46px "Barlow", "Avenir Next", "Helvetica Neue", sans-serif`; // Barlow 600, caixa de frase (2026-12-12)
const SUB_MAX_W = W - 110;

function buildSubs(ctx: CanvasRenderingContext2D): SubGroup[] {
  ctx.save();
  ctx.font = SUB_FONT;
  const groups: SubGroup[] = [];
  let cur: number[] = [];
  const width = (ids: number[]) => ctx.measureText(ids.map((i) => WORDS[i].w).join(" ")).width;
  const flush = () => {
    if (cur.length) groups.push({ idx: cur, start: WORDS[cur[0]].s, end: WORDS[cur[cur.length - 1]].e });
    cur = [];
  };
  WORDS.forEach((w, i) => {
    if (!w.w) return;
    if (cur.length && (width([...cur, i]) > SUB_MAX_W || cur.length >= 5)) flush();
    cur.push(i);
    const last = w.w[w.w.length - 1];
    if (".?!".includes(last) || (last === "," && cur.length >= 2)) flush();
  });
  flush();
  ctx.restore();
  // cada grupo fica até o próximo começar (sem buracos curtos)
  for (let g = 0; g < groups.length; g++) {
    const next = groups[g + 1];
    groups[g].end = next ? Math.min(next.start, groups[g].end + 0.9) : groups[g].end + 0.6;
    groups[g].start -= 0.06;
  }
  return groups;
}

function drawSubtitle(ctx: CanvasRenderingContext2D, tSec: number): void {
  if (!SUBS) SUBS = buildSubs(ctx);
  const g = SUBS.find((s) => tSec >= s.start && tSec < s.end);
  if (!g) return;
  ctx.save();
  ctx.font = SUB_FONT;
  ctx.textBaseline = "middle";
  const words = g.idx.map((i) => WORDS[i].w);
  const space = ctx.measureText(" ").width + 8;
  const widths = words.map((w) => ctx.measureText(w).width);
  const total = widths.reduce((a, b) => a + b, 0) + space * (words.length - 1);
  let x = W / 2 - total / 2;
  const y = 1062;
  // índice ativo = última palavra já iniciada
  let active = -1;
  g.idx.forEach((wi, k) => { if (tSec >= WORDS[wi].s - 0.04) active = k; });
  words.forEach((w, k) => {
    const isActive = k === active;
    const spoken = k < active;
    const cx = x + widths[k] / 2;
    ctx.save();
    ctx.translate(cx, y);
    if (isActive) {
      const since = tSec - WORDS[g.idx[k]].s;
      const s = 1 + 0.1 * (1 - clamp01(since / 0.18));
      ctx.scale(s, s);
    }
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#25282A";
    ctx.strokeText(w, 0, 0);
    ctx.shadowColor = "transparent";
    ctx.fillStyle = isActive ? OCHRE : spoken ? "#F2EEE4" : "rgba(242, 238, 228,0.72)";
    ctx.fillText(w, 0, 0);
    ctx.restore();
    x += widths[k] + space;
  });
  ctx.restore();
}

// ---------------------------------------------------------------- frame
const SUBS_K = new KaraokeSubs(WORDS);

const END_CAM: CameraKeyframe[] = [
  { frameOffset: 0, x: 460, y: 0, zoom: 1.02, rotDeg: 1.8, easing: "linear" },
  { frameOffset: 8, x: 0, y: 0, zoom: 1.0, rotDeg: 0, easing: "easeOutCubic" },
  { frameOffset: 120, x: 0, y: -12, zoom: 1.03, rotDeg: 0, easing: "linear" },
];

function renderEndCard(ctx: CanvasRenderingContext2D, f: number, tLocal: number, assets: Assets): void {
  const qt = (posterizeFrame(f, FPS, 12) - CUT_FRAMES[END_BEAT]) / FPS;
  const cam = sampleCamera25D(f - CUT_FRAMES[END_BEAT], END_CAM);
  ctx.save();
  applyLayerTransform(ctx, cam, -350, W, H);
  drawBackdrop(ctx, getStage("lambeWall", 1, 2.2), 1.14);
  ctx.restore();
  ctx.save();
  applyLayerTransform(ctx, cam, 0, W, H);
  ctx.translate(-W / 2, -H / 2);
  drawEndCard(ctx, Math.max(0, qt), {
    headline: ["ENTENDA POR QUE O BRASIL", "É ASSIM DE VERDADE."],
    button: "SEGUE O @URAFAZITOS",
    portrait: assets.photos.rafaelCut,
    signature: assets.signature,
  });

  ctx.restore();
  applyPostProcess(ctx, f, assets, {
    vxPxPerSec: cam.vxPxPerSec, vyPxPerSec: cam.vyPxPerSec, flashAlpha: 0,
  });
  void tLocal;
}

export function renderFrame(ctx: CanvasRenderingContext2D, frameIndex: number, assets: Assets): void {
  ASSETS_REF = assets;
  const f = Math.max(0, Math.min(TOTAL - 1, Math.round(frameIndex)));
  const qf = posterizeFrame(f, FPS, 12);
  const b = beatAt(f);
  const start = CUT_FRAMES[b];
  const end = b + 1 < CUT_FRAMES.length ? CUT_FRAMES[b + 1] : TOTAL;
  const len = end - start;
  const local = Math.max(0, f - start);
  const tSec = qf / FPS;
  const beat = BEATS[b];

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#25282A";
  ctx.fillRect(0, 0, W, H);

  if (b === END_BEAT) {
    renderEndCard(ctx, f, (f - start) / FPS, assets);
    return;
  }
  const cam = fitCameraToSafeArea(sampleCamera25D(local, beatCamera(b, len)), BEAT_BOXES[b]);
  CUR_BG = beat.bg;
  const bgImg = getStage(beat.bg, 1, beat.bg === "lambeWall" ? 2.2 : 1.0); // desfoque de profundidade do Z0

  ctx.save();
  applyLayerTransform(ctx, cam, -350, W, H);
  drawBackdrop(ctx, bgImg, 1.14);
  ctx.restore();

  const sorted = [...beat.els].sort((a, c) => Z[a.k] - Z[c.k]);
  for (const e of sorted) {
    ctx.save();
    applyLayerTransform(ctx, cam, Z[e.k], W, H);
    ctx.scale(CS, CS);
    drawEl(ctx, e, tSec);
    ctx.restore();
  }

  let flash = 0;
  if (beat.flashAw !== undefined) {
    const ft = tSec - wordStart(beat.flashAw);
    if (ft >= 0 && ft < 0.32) flash = (1 - ft / 0.32) * 0.85;
  }

  applyPostProcess(ctx, f, assets, {
    vxPxPerSec: cam.vxPxPerSec,
    vyPxPerSec: cam.vyPxPerSec,
    flashAlpha: flash,
  });

  SUBS_K.draw(ctx, tSec);
}

/** Eventos para sincronizar SFX (segundos). */
export function sfxEvents(): Array<{ type: string; t: number }> {
  const ev: Array<{ type: string; t: number }> = [];
  CUT_FRAMES.forEach((cf, i) => {
    if (i === 0) return;
    ev.push({ type: "whip", t: cf / FPS - 0.12 });
    ev.push({ type: "thud", t: cf / FPS + 0.08 });
  });
  BEATS.forEach((bt) => {
    for (const e of bt.els) {
      const t = wordStart(e.aw) + (e.d ?? 0);
      if (e.k === "stamp" || e.k === "seal") ev.push({ type: "flash", t });
      else if (e.k === "card" || e.k === "clip") ev.push({ type: "paper", t });
      else if (e.k === "counter") for (let k = 0; k < 4; k++) ev.push({ type: "tick", t: t + k * e.dur / 4 });
      else if (e.k === "under" || e.k === "arrow" || e.k === "cross") ev.push({ type: "pen", t: t + 0.15 });
    }
  });
  return ev.sort((a, c) => a.t - c.t);
}
