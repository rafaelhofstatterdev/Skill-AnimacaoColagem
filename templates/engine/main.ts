import { renderDoc25DFrame } from "./sceneExample";
import { COMP_FPS, MASTER_POSTERIZE_FPS, TOTAL_FRAMES, posterizeFrame } from "./timing";
import type { DocAssets } from "./types";

declare global {
  interface Window {
    __renderReady?: boolean;
    __renderError?: string | null;
    __totalFrames?: number;
    __fps?: number;
    __posterizeFrame?: (f: number) => number;
    __renderFrame?: (f: number) => void;
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = async () => {
      try {
        if (typeof img.decode === "function") {
          await img.decode();
        }
      } catch {
        // Fallback caso decode já esteja concluído
      }
      resolve(img);
    };
    img.onerror = () => reject(new Error(`Falha ao carregar asset: ${src}`));
    img.src = src;
  });
}

async function loadAllAssets(): Promise<DocAssets> {
  const grainPromises = Array.from({ length: 12 }, (_, idx) =>
    loadImage(`/doc25d/assets/grain_${String(idx).padStart(2, "0")}.png`)
  );
  const [woodDesk, parchmentFactory, manifestoBook, workerCutout, brokenChains, paperFiber, ...grains] =
    await Promise.all([
      loadImage("/doc25d/assets/wood_desk_bg.png"),
      loadImage("/doc25d/assets/parchment_factory_bg.png"),
      loadImage("/doc25d/assets/manifesto_book_cutout.png"),
      loadImage("/doc25d/assets/worker_cutout.png"),
      loadImage("/doc25d/assets/broken_chains_cutout.png"),
      loadImage("/doc25d/assets/paper_fiber_overlay.png"),
      ...grainPromises,
    ]);

  return {
    woodDesk,
    parchmentFactory,
    manifestoBook,
    workerCutout,
    brokenChains,
    paperFiber,
    grains,
  };
}

async function boot(): Promise<void> {
  const canvas = document.getElementById("doc-canvas") as HTMLCanvasElement | null;
  if (!canvas) {
    throw new Error("Canvas #doc-canvas não encontrado.");
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Contexto 2D indisponível.");
  }

  const assets = await loadAllAssets();
  const isHeadless = new URLSearchParams(window.location.search).get("headless") === "1";

  window.__totalFrames = TOTAL_FRAMES;
  window.__fps = COMP_FPS;
  window.__posterizeFrame = (f: number) => posterizeFrame(f, COMP_FPS, MASTER_POSTERIZE_FPS);
  window.__renderFrame = (frameIdx: number) => {
    renderDoc25DFrame(ctx, frameIdx, assets);
  };

  // Renderiza o quadro 0 imediatamente
  renderDoc25DFrame(ctx, 0, assets);
  window.__renderReady = true;

  if (!isHeadless) {
    let startMs: number | null = null;
    const loop = (now: number) => {
      if (startMs === null) startMs = now;
      const elapsedSec = (now - startMs) / 1000;
      const frame = Math.floor(elapsedSec * COMP_FPS) % TOTAL_FRAMES;
      renderDoc25DFrame(ctx, frame, assets);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

boot().catch((err) => {
  console.error(err);
  window.__renderError = String(err);
  window.__renderReady = true;
});
