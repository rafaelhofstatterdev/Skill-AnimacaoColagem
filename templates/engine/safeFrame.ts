import type { CameraState } from "./types";

/**
 * Área segura de composição (canvas 720×1280).
 *
 * Regra do estilo: nenhum cartão, título ou recorte pode ser cortado pela borda
 * do quadro ou ficar atrás da legenda em nenhum momento do beat, inclusive no
 * fim do push-in. Os whips (velocidade > WHIP_SPEED) são a única exceção: neles o
 * conteúdo sai do quadro de propósito.
 */
export const SAFE = {
  padX: 40, // margem lateral mínima
  top: 64, // margem superior mínima
  bottom: 975, // limite inferior do conteúdo: abaixo fica a faixa da legenda karaokê
};

export const WHIP_SPEED = 480; // px/s: acima disso a câmera está em whip-pan

/** Caixa de um elemento em coordenadas da camada (origem no centro do quadro). */
export interface SafeBox {
  x: number; // centro
  y: number; // centro
  w: number;
  h: number;
  z: number; // profundidade da camada (a mesma passada para applyLayerTransform)
  label?: string;
}

/** Projeta a caixa na tela com a mesma matemática de applyLayerTransform (rotação ignorada, é pequena). */
export function screenBox(
  cam: Pick<CameraState, "x" | "y" | "zoom">,
  b: SafeBox,
  canvasW = 720,
  canvasH = 1280,
  focalDistance = 920
): { x0: number; y0: number; x1: number; y1: number } {
  const p = focalDistance / Math.max(180, focalDistance - b.z);
  const s = 1 + (cam.zoom - 1) * p;
  const cx = canvasW / 2 - cam.x * p + b.x * s;
  const cy = canvasH / 2 - cam.y * p + b.y * s;
  return { x0: cx - (b.w * s) / 2, y0: cy - (b.h * s) / 2, x1: cx + (b.w * s) / 2, y1: cy + (b.h * s) / 2 };
}

export function fits(cam: Pick<CameraState, "x" | "y" | "zoom">, boxes: SafeBox[], W: number, H: number): boolean {
  for (const b of boxes) {
    const r = screenBox(cam, b, W, H);
    if (r.x0 < SAFE.padX || r.x1 > W - SAFE.padX || r.y0 < SAFE.top || r.y1 > SAFE.bottom) return false;
  }
  return true;
}

/**
 * Corrige a câmera para manter todas as caixas visíveis dentro da área segura.
 * Mistura a câmera com uma câmera neutra (x=0, y=0, zoom=1) só o necessário (busca binária).
 * Não interfere nos whips.
 */
export function fitCameraToSafeArea(cam: CameraState, boxes: SafeBox[], W = 720, H = 1280): CameraState {
  if (boxes.length === 0 || cam.speedPxPerSec > WHIP_SPEED) return cam;
  if (fits(cam, boxes, W, H)) return cam;
  const neutral = { x: 0, y: 0, zoom: Math.min(1, cam.zoom) };
  const blend = (t: number) => ({
    x: cam.x + (neutral.x - cam.x) * t,
    y: cam.y + (neutral.y - cam.y) * t,
    zoom: cam.zoom + (neutral.zoom - cam.zoom) * t,
  });
  if (!fits(neutral, boxes, W, H)) return { ...cam, ...neutral };
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (fits(blend(mid), boxes, W, H)) hi = mid;
    else lo = mid;
  }
  return { ...cam, ...blend(hi) };
}

/**
 * Validação de layout: rode uma vez por beat com a câmera neutra.
 * Retorna os elementos que não cabem nem sem zoom: o layout precisa ser refeito.
 */
export function layoutProblems(boxes: SafeBox[], W = 720, H = 1280): string[] {
  const neutral = { x: 0, y: 0, zoom: 1 };
  return boxes
    .filter((b) => !fits(neutral, [b], W, H))
    .map((b) => `${b.label ?? "elemento"} em (${b.x}, ${b.y}) ${b.w}×${b.h} sai da área segura`);
}

/**
 * Amplitude máxima de pan (px de câmera) que mantém todas as caixas na área segura,
 * com o zoom dado. Use para planejar o movimento de cada beat: a câmera anda de -A a +A
 * (ou de -B a +B na vertical) e o enquadramento nunca corta nada. Limite superior `cap`.
 */
export function maxPan(boxes: SafeBox[], zoom: number, axis: "x" | "y", cap = 110, W = 720, H = 1280): number {
  const ok = (a: number) =>
    fits({ x: axis === "x" ? a : 0, y: axis === "y" ? a : 0, zoom }, boxes, W, H) &&
    fits({ x: axis === "x" ? -a : 0, y: axis === "y" ? -a : 0, zoom }, boxes, W, H);
  if (!ok(0)) return 0;
  let lo = 0;
  let hi = cap;
  if (ok(cap)) return cap;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (ok(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}
