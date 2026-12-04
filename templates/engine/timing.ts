import type { EasingKind } from "./types";

export const COMP_FPS = 30;
export const MASTER_POSTERIZE_FPS = 12;
export const TOTAL_FRAMES = 300; // 10.00s @ 30fps

export function clamp01(t: number): number {
  return Math.max(0, Math.min(1, t));
}

export function posterizeFrame(
  frame: number,
  compFps = COMP_FPS,
  targetFps = MASTER_POSTERIZE_FPS
): number {
  const step = compFps / targetFps; // 2.5 para 12fps em 30fps -> passos +2 / +3
  const quantizedIndex = Math.floor(frame / step);
  return Math.round(quantizedIndex * step);
}

export function grainIndexForFrame(
  frame: number,
  compFps = COMP_FPS,
  targetFps = MASTER_POSTERIZE_FPS,
  poolSize = 12
): number {
  const step = compFps / targetFps;
  return Math.floor(frame / step) % poolSize;
}

export function easeInOutExpo(t: number): number {
  const x = clamp01(t);
  if (x === 0) return 0;
  if (x === 1) return 1;
  return x < 0.5
    ? Math.pow(2, 20 * x - 10) / 2
    : (2 - Math.pow(2, -20 * x + 10)) / 2;
}

export function easeOutBack(t: number, overshoot = 1.70158): number {
  const x = clamp01(t);
  return 1 + (overshoot + 1) * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2);
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function evalEasing(t: number, kind: EasingKind): number {
  switch (kind) {
    case "easeInOutExpo":
      return easeInOutExpo(t);
    case "easeOutBack":
      return easeOutBack(t);
    case "easeOutCubic":
      return easeOutCubic(t);
    default:
      return clamp01(t);
  }
}

export function dampedPendulumDeg(
  sec: number,
  ampDeg = 3.2,
  freqHz = 0.85,
  damping = 0.45
): number {
  return ampDeg * Math.exp(-damping * Math.max(0, sec)) * Math.sin(2 * Math.PI * freqHz * sec);
}

export function pseudoNoise1D(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}
