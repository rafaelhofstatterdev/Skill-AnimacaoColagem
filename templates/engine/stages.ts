/**
 * Palcos Z0 no mundo do Centro (direção visual do @urafazitos, 2026-12-12).
 *
 * Três palcos procedurais, desenhados uma vez em canvas fora da tela e reaproveitados em todos os quadros:
 * - `lambeWall`   parede de lambe-lambe: reboco carvão com cartazes colados em camadas, rasgados,
 *                 retícula de meio-tom e restos de fita. É o palco "rua".
 * - `papelGelo`   papel gelo #F2EEE4 com fibra neutra e vincos. É o palco "documento".
 * - `chapaCarvao` chapa carvão #25282A com textura fina. É o palco "manchete".
 *
 * Regras: nada de madeira, pergaminho, sépia ou vinheta; sem degradê decorativo; só a paleta
 * carvão / ocre / gelo / granito (e cinzas neutros entre carvão e gelo). Nenhum texto legível
 * nos cartazes do fundo (barras no lugar de letras) para não competir com a manchete.
 * Determinístico: mesma semente, mesmo palco.
 */

export type StageKind = "lambeWall" | "papelGelo" | "chapaCarvao";

export const CENTRO = {
  carvao: "#25282A",
  carvaoFundo: "#1E2022",
  superficie: "#33373A",
  tintaSuave: "#8E9396",
  geloSombra: "#D9D4C8",
  gelo: "#F2EEE4",
  ocre: "#D99A00",
  granito: "#A94732",
};

const STAGE_W = 900;
const STAGE_H = 1600;
const cache = new Map<string, HTMLCanvasElement>();

function rng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Ruído neutro (cinza, sem viés de cor) somado aos pixels. */
function addNeutralNoise(c: CanvasRenderingContext2D, w: number, h: number, amp: number, seed: number): void {
  const img = c.getImageData(0, 0, w, h);
  const d = img.data;
  const r = rng(seed);
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * amp;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  c.putImageData(img, 0, 0);
}

/** Contorno de papel rasgado (retângulo com bordas irregulares). */
function tornRectPath(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: () => number, amp = 7): void {
  const pts: Array<[number, number]> = [];
  const step = 16;
  for (let px = 0; px <= w; px += step) pts.push([x + px, y + (r() - 0.5) * amp]);
  for (let py = step; py <= h; py += step) pts.push([x + w + (r() - 0.5) * amp, y + py]);
  for (let px = w - step; px >= 0; px -= step) pts.push([x + px, y + h + (r() - 0.5) * amp]);
  for (let py = h - step; py > 0; py -= step) pts.push([x + (r() - 0.5) * amp, y + py]);
  c.beginPath();
  pts.forEach(([px, py], i) => (i === 0 ? c.moveTo(px, py) : c.lineTo(px, py)));
  c.closePath();
}

/** Retícula de meio-tom: pontos carvão cujo raio cresce numa direção (imita foto impressa barata). */
function halftone(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, r: () => number): void {
  const cell = 9 + Math.floor(r() * 4);
  const ang = r() * Math.PI;
  const cx = x + w * r();
  const cy = y + h * r();
  c.fillStyle = color;
  for (let py = y; py < y + h; py += cell) {
    for (let px = x; px < x + w; px += cell) {
      const proj = ((px - cx) * Math.cos(ang) + (py - cy) * Math.sin(ang)) / Math.max(w, h);
      const k = Math.max(0, Math.min(1, 0.5 + proj * 1.1));
      const rad = (cell / 2) * k * 0.95;
      if (rad < 0.6) continue;
      c.beginPath();
      c.arc(px + cell / 2, py + cell / 2, rad, 0, Math.PI * 2);
      c.fill();
    }
  }
}

/** "Texto" ilegível: barras de manchete e de corpo, para cartaz de fundo. */
function fakeType(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, r: () => number): void {
  c.fillStyle = color;
  let cy = y + h * 0.1;
  const big = 2 + Math.floor(r() * 2);
  for (let i = 0; i < big && cy < y + h * 0.6; i++) {
    const bh = h * (0.1 + r() * 0.05);
    c.fillRect(x + w * 0.08, cy, w * (0.55 + r() * 0.35), bh);
    cy += bh * 1.35;
  }
  while (cy < y + h * 0.9) {
    c.fillRect(x + w * 0.08, cy, w * (0.4 + r() * 0.45), Math.max(3, h * 0.022));
    cy += h * 0.05;
  }
}

/** Pedaço de fita crepe (gelo translúcido, pontas serrilhadas). */
export function drawTapeStrip(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rotRad: number, alpha = 0.86): void {
  c.save();
  c.translate(x, y);
  c.rotate(rotRad);
  c.beginPath();
  const teeth = 5;
  c.moveTo(-w / 2, -h / 2);
  c.lineTo(w / 2, -h / 2);
  for (let i = 1; i <= teeth; i++) c.lineTo(w / 2 + (i % 2 ? 3 : 0), -h / 2 + (h * i) / teeth);
  c.lineTo(-w / 2, h / 2);
  for (let i = teeth - 1; i >= 0; i--) c.lineTo(-w / 2 - (i % 2 ? 3 : 0), -h / 2 + (h * i) / teeth);
  c.closePath();
  c.fillStyle = `rgba(226, 221, 208, ${alpha})`;
  c.fill();
  c.strokeStyle = "rgba(37, 40, 42, 0.18)";
  c.lineWidth = 1;
  c.stroke();
  c.restore();
}

function buildLambeWall(seed: number): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = STAGE_W;
  cv.height = STAGE_H;
  const c = cv.getContext("2d")!;
  const r = rng(seed);

  // Reboco carvão
  c.fillStyle = CENTRO.carvao;
  c.fillRect(0, 0, STAGE_W, STAGE_H);

  // Camadas de cartazes (as de baixo mais apagadas: cobertas por cola e poeira)
  const papers = [CENTRO.gelo, CENTRO.gelo, CENTRO.geloSombra, CENTRO.ocre, CENTRO.granito, CENTRO.superficie];
  const layers = 3;
  for (let L = 0; L < layers; L++) {
    const count = 9 - L * 2;
    for (let i = 0; i < count; i++) {
      const w = 220 + r() * 260;
      const h = w * (1.25 + r() * 0.3);
      // Deixa a faixa central mais calma para a colagem da frente
      let x = r() * (STAGE_W - w * 0.4) - w * 0.3;
      const y = r() * (STAGE_H - h * 0.4) - h * 0.3;
      if (L === layers - 1 && x + w * 0.5 > STAGE_W * 0.3 && x + w * 0.5 < STAGE_W * 0.7) {
        x += x + w * 0.5 < STAGE_W * 0.5 ? -STAGE_W * 0.22 : STAGE_W * 0.22;
      }
      const paper = papers[Math.floor(r() * papers.length)];
      c.save();
      c.translate(x + w / 2, y + h / 2);
      c.rotate((r() - 0.5) * 0.06);
      c.translate(-w / 2, -h / 2);
      tornRectPath(c, 0, 0, w, h, r, 10);
      c.save();
      c.clip();
      c.fillStyle = paper;
      c.fillRect(-10, -10, w + 20, h + 20);
      const ink = paper === CENTRO.superficie || paper === CENTRO.granito ? CENTRO.gelo : CENTRO.carvao;
      if (r() < 0.55) halftone(c, 0, h * 0.42, w, h * 0.58, ink, r);
      fakeType(c, 0, 0, w, h * 0.45, ink, r);
      c.restore();
      // Rasgo: uma faixa diagonal arrancada mostra o reboco por baixo
      if (r() < 0.6) {
        c.save();
        tornRectPath(c, 0, 0, w, h, r, 10);
        c.clip();
        c.translate(w * r(), h * (0.4 + r() * 0.5));
        c.rotate((r() - 0.5) * 1.2);
        tornRectPath(c, -w, -18 - r() * 30, w * 2, 40 + r() * 70, r, 22);
        c.fillStyle = CENTRO.carvao;
        c.fill();
        c.restore();
      }
      c.restore();
      if (r() < 0.5) drawTapeStrip(c, x + w * (0.2 + r() * 0.6), y + 4, 70, 22, (r() - 0.5) * 0.5);
    }
    // Véu de poeira carvão entre camadas (deixa as de baixo mais fundas, sem vinheta)
    c.fillStyle = `rgba(37, 40, 42, ${L === layers - 1 ? 0.28 : 0.5})`;
    c.fillRect(0, 0, STAGE_W, STAGE_H);
  }
  addNeutralNoise(c, STAGE_W, STAGE_H, 18, seed + 7);
  return cv;
}

function buildPapelGelo(seed: number): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = STAGE_W;
  cv.height = STAGE_H;
  const c = cv.getContext("2d")!;
  const r = rng(seed);
  c.fillStyle = CENTRO.gelo;
  c.fillRect(0, 0, STAGE_W, STAGE_H);
  // Fibras: riscos curtos cinza neutro
  c.strokeStyle = "rgba(37, 40, 42, 0.05)";
  c.lineWidth = 1;
  for (let i = 0; i < 2600; i++) {
    const x = r() * STAGE_W;
    const y = r() * STAGE_H;
    const a = r() * Math.PI;
    const l = 4 + r() * 14;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  // Vincos de dobra (linha dura, sem degradê)
  c.strokeStyle = "rgba(37, 40, 42, 0.08)";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, STAGE_H * (0.33 + r() * 0.04));
  c.lineTo(STAGE_W, STAGE_H * (0.33 + r() * 0.04));
  c.moveTo(STAGE_W * (0.5 + (r() - 0.5) * 0.04), 0);
  c.lineTo(STAGE_W * (0.5 + (r() - 0.5) * 0.04), STAGE_H);
  c.stroke();
  // Retícula leve num canto (eco de impresso)
  c.save();
  c.globalAlpha = 0.12;
  halftone(c, STAGE_W * 0.62, STAGE_H * 0.78, STAGE_W * 0.38, STAGE_H * 0.22, CENTRO.carvao, r);
  c.restore();
  addNeutralNoise(c, STAGE_W, STAGE_H, 10, seed + 3);
  return cv;
}

function buildChapaCarvao(seed: number): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = STAGE_W;
  cv.height = STAGE_H;
  const c = cv.getContext("2d")!;
  const r = rng(seed);
  c.fillStyle = CENTRO.carvao;
  c.fillRect(0, 0, STAGE_W, STAGE_H);
  // Escovado horizontal fino
  for (let y = 0; y < STAGE_H; y += 2) {
    c.fillStyle = `rgba(242, 238, 228, ${(r() * 0.025).toFixed(3)})`;
    c.fillRect(0, y, STAGE_W, 1);
  }
  // Riscos de uso
  c.strokeStyle = "rgba(242, 238, 228, 0.06)";
  c.lineWidth = 1.2;
  for (let i = 0; i < 40; i++) {
    const x = r() * STAGE_W;
    const y = r() * STAGE_H;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (r() - 0.3) * 160, y + (r() - 0.5) * 30);
    c.stroke();
  }
  addNeutralNoise(c, STAGE_W, STAGE_H, 12, seed + 5);
  return cv;
}

/**
 * Devolve o palco pronto (cacheado por tipo, semente e desfoque). Use como `img` em `drawSeamlessBackdrop`.
 * `blurPx` = desfoque de profundidade do Z0 (padrão da skill: 2.05–2.65 px na parede; 0–1.2 px no papel e na chapa),
 * aplicado uma vez só e guardado no cache, sem custo por quadro.
 */
export function getStage(kind: StageKind, seed = 1, blurPx = 0): HTMLCanvasElement {
  const key = `${kind}:${seed}:${blurPx}`;
  let cv = cache.get(key);
  if (cv) return cv;
  const baseKey = `${kind}:${seed}:0`;
  let base = cache.get(baseKey);
  if (!base) {
    base = kind === "lambeWall" ? buildLambeWall(seed) : kind === "papelGelo" ? buildPapelGelo(seed) : buildChapaCarvao(seed);
    cache.set(baseKey, base);
  }
  if (blurPx <= 0) return base;
  cv = document.createElement("canvas");
  cv.width = base.width;
  cv.height = base.height;
  const c = cv.getContext("2d")!;
  c.drawImage(base, 0, 0); // fundo para a borda do desfoque não clarear
  c.filter = `blur(${blurPx}px)`;
  c.drawImage(base, 0, 0);
  c.filter = "none";
  cache.set(key, cv);
  return cv;
}

/** Cor de tinta que lê sobre cada palco (texto Z1 atrás do recorte). */
export function inkFor(kind: StageKind): { ink: string; accent: string } {
  return kind === "papelGelo" ? { ink: CENTRO.carvao, accent: CENTRO.granito } : { ink: CENTRO.gelo, accent: CENTRO.ocre };
}

export { hexRgb };
