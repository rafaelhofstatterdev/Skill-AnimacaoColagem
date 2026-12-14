import { renderFrame, sfxEvents, layoutReport, CUT_FRAMES, TOTAL, type Assets } from "./scene";
import { posterizeFrame } from "./timing";

declare global {
  interface Window {
    __renderReady?: boolean; __renderError?: string | null; __totalFrames?: number; __fps?: number;
    __posterizeFrame?: (f: number) => number; __renderFrame?: (f: number) => void;
    __sfx?: unknown; __cuts?: number[];
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error("asset " + src));
    img.src = src;
  });
}

async function boot() {
  const canvas = document.getElementById("doc-canvas") as HTMLCanvasElement;
  const ctx = canvas.getContext("2d")!;
  const A = "/doc25d/assets/";
  // Palcos (lambeWall, papelGelo, chapaCarvao) são procedurais: getStage() em stages.ts.
  const [paperFiber, ...grains] = await Promise.all([
    loadImage(A + "paper_fiber_overlay.png"),
    ...Array.from({ length: 12 }, (_, i) => loadImage(`${A}grain_${String(i).padStart(2, "0")}.png`)),
  ]);
  const [caio, rafael, signature] = await Promise.all([
    loadImage(A + "caio_prado_cutout.png"), loadImage(A + "rafael_cutout_pb.png"), loadImage("/doc25d/raw/assinatura-rafael-gelo.png"),
  ]);
  for (const [w, file] of [["700", "BarlowCondensed-Bold.ttf"], ["800", "BarlowCondensed-ExtraBold.ttf"], ["600", "BarlowCondensed-Bold.ttf"]]) {
    const ff = new FontFace("Barlow Condensed", `url(/doc25d/fonts/${file})`, { weight: w });
    document.fonts.add(await ff.load());
  }
  // Legenda: Barlow 600 (caixa de frase). Caneta opcional: Caveat Brush.
  for (const [fam, w, file] of [["Barlow", "600", "Barlow-SemiBold.ttf"], ["Caveat Brush", "400", "CaveatBrush-Regular.ttf"]]) {
    const ff = new FontFace(fam, `url(/doc25d/fonts/${file})`, { weight: w });
    document.fonts.add(await ff.load());
  }
  await document.fonts.ready;
  const assets = { paperFiber, grains, photos: { caio, rafaelCut: rafael }, signature } as unknown as Assets;
  (window as unknown as { __layout: string[] }).__layout = layoutReport();
  window.__totalFrames = TOTAL;
  window.__fps = 30;
  window.__posterizeFrame = (f) => posterizeFrame(f, 30, 12);
  window.__renderFrame = (f) => renderFrame(ctx, f, assets);
  window.__sfx = sfxEvents();
  window.__cuts = CUT_FRAMES;
  const qs = new URLSearchParams(location.search);
  renderFrame(ctx, Number(qs.get("f") ?? 0), assets);
  window.__renderReady = true;
}
boot().catch((e) => { console.error(e); window.__renderError = String(e); window.__renderReady = true; });
