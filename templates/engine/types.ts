export type EasingKind = "linear" | "easeOutCubic" | "easeInOutExpo" | "easeOutBack";

export interface CameraKeyframe {
  frameOffset: number;
  x: number;
  y: number;
  zoom: number;
  rotDeg: number;
  easing: EasingKind;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  rotDeg: number;
  vxPxPerSec: number;
  vyPxPerSec: number;
  speedPxPerSec: number;
}

export interface LightVec {
  lx: number;
  ly: number;
}

/**
 * Palcos Z0 (lambeWall, papelGelo, chapaCarvao) são procedurais: veja stages.ts / getStage().
 * Não há mais woodDesk nem parchmentFactory.
 */
export interface DocAssets {
  manifestoBook: HTMLImageElement;
  workerCutout: HTMLImageElement;
  brokenChains: HTMLImageElement;
  paperFiber: HTMLImageElement;
  grains: HTMLImageElement[];
}
