import { COMP_FPS, MASTER_POSTERIZE_FPS, evalEasing, posterizeFrame } from "./timing";
import type { CameraKeyframe, CameraState } from "./types";

function rawCameraAtFrame(
  f: number,
  fps: number,
  keyframes: CameraKeyframe[]
): Omit<CameraState, "vxPxPerSec" | "vyPxPerSec" | "speedPxPerSec"> {
  if (keyframes.length === 0) {
    return { x: 0, y: 0, zoom: 1, rotDeg: 0 };
  }
  if (f <= keyframes[0].frameOffset) {
    const k = keyframes[0];
    return { x: k.x, y: k.y, zoom: k.zoom, rotDeg: k.rotDeg };
  }
  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    if (f >= a.frameOffset && f <= b.frameOffset) {
      const span = Math.max(1, b.frameOffset - a.frameOffset);
      const u = evalEasing((f - a.frameOffset) / span, b.easing);
      const sec = f / fps;
      // Micro-drift sutil (~0.18 px/s observado nos segmentos calmos)
      const driftX = Math.sin(sec * 2.0 + 0.4) * 1.1;
      const driftY = Math.cos(sec * 1.7 + 1.1) * 0.9;
      return {
        x: a.x + (b.x - a.x) * u + driftX,
        y: a.y + (b.y - a.y) * u + driftY,
        zoom: a.zoom + (b.zoom - a.zoom) * u,
        rotDeg: a.rotDeg + (b.rotDeg - a.rotDeg) * u,
      };
    }
  }
  const last = keyframes[keyframes.length - 1];
  return { x: last.x, y: last.y, zoom: last.zoom, rotDeg: last.rotDeg };
}

export function sampleCamera25D(
  localFrame: number,
  keyframes: CameraKeyframe[],
  fps = COMP_FPS,
  posterizeFps = MASTER_POSTERIZE_FPS
): CameraState {
  const qf = posterizeFrame(localFrame, fps, posterizeFps);
  const stepFrames = Math.max(1, Math.round(fps / posterizeFps));
  const cur = rawCameraAtFrame(qf, fps, keyframes);
  const prev = rawCameraAtFrame(Math.max(0, qf - stepFrames), fps, keyframes);

  const dt = stepFrames / fps;
  const vx = (cur.x - prev.x) / dt;
  const vy = (cur.y - prev.y) / dt;
  return {
    ...cur,
    vxPxPerSec: vx,
    vyPxPerSec: vy,
    speedPxPerSec: Math.hypot(vx, vy),
  };
}

/**
 * Converte a posição da câmera no deslocamento aparente da camada em profundidade zDepth.
 * Z0 (-350) se move menos que Z2 (0); Z3 (+90) e Z4 (+150) se movem mais, gerando paralaxe 2.5D real.
 */
export function applyLayerTransform(
  ctx: CanvasRenderingContext2D,
  cam: CameraState,
  zDepth: number,
  canvasW = 720,
  canvasH = 1280,
  focalDistance = 920
): void {
  const parallaxFactor = focalDistance / Math.max(180, focalDistance - zDepth);
  const tx = -cam.x * parallaxFactor;
  const ty = -cam.y * parallaxFactor;
  const scale = 1 + (cam.zoom - 1) * parallaxFactor;
  const rotRad = (-cam.rotDeg * Math.PI) / 180;

  ctx.translate(canvasW / 2 + tx, canvasH / 2 + ty);
  ctx.rotate(rotRad);
  ctx.scale(scale, scale);
}
