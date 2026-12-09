import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const requireFromCwd = createRequire(path.join(process.cwd(), "package.json"));
const { chromium } = requireFromCwd("playwright-core");

function parseArgs(argv) {
  const opts = {
    html: "doc25d.html",
    out: "out/video_final.mp4",
    audio: "",
    framesDir: "out/frames",
    width: 720,
    height: 1280,
    fps: 30,
    port: 4179,
    beatCuts: [0, 100, 200],
    noServer: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === "--html" && v) { opts.html = v; i++; }
    else if (k === "--out" && v) { opts.out = v; i++; }
    else if (k === "--audio" && v) { opts.audio = v; i++; }
    else if (k === "--frames-dir" && v) { opts.framesDir = v; i++; }
    else if (k === "--width" && v) { opts.width = Number(v); i++; }
    else if (k === "--height" && v) { opts.height = Number(v); i++; }
    else if (k === "--fps" && v) { opts.fps = Number(v); i++; }
    else if (k === "--port" && v) { opts.port = Number(v); i++; }
    else if (k === "--no-server") { opts.noServer = true; }
    else if (k === "--beat-cuts" && v) {
      opts.beatCuts = v.split(",").map((x) => Number(x.trim())).filter((n) => !Number.isNaN(n));
      i++;
    }
  }
  return opts;
}

function findChromiumExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  if (process.platform === "win32") {
    const local = process.env.LOCALAPPDATA || "";
    const win = [
      path.join(local, "ms-playwright"),
    ].filter(fs.existsSync).flatMap((c) => fs.readdirSync(c).filter((d) => d.startsWith("chromium-")).sort().reverse()
      .map((d) => path.join(c, d, "chrome-win", "chrome.exe")));
    for (const p of [...win,
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
      "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
      "C:/Program Files/Microsoft/Edge/Application/msedge.exe"]) if (fs.existsSync(p)) return p;
  }
  const cacheDir = path.join(os.homedir(), "Library/Caches/ms-playwright");
  if (fs.existsSync(cacheDir)) {
    const entries = fs.readdirSync(cacheDir).filter((d) => d.startsWith("chromium-")).sort().reverse();
    for (const d of entries) {
      const macArm = path.join(cacheDir, d, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
      const macX64 = path.join(cacheDir, d, "chrome-mac/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
      const linux = path.join(cacheDir, d, "chrome-linux/chrome");
      for (const p of [macArm, macX64, linux]) {
        if (fs.existsSync(p)) return p;
      }
    }
  }
  const sysCandidates = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/chromium",
    "/usr/bin/google-chrome",
  ];
  for (const p of sysCandidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error("Nenhum executável Chromium encontrado no cache Playwright ou sistema.");
}

function startVitePreview(cwd, port) {
  return new Promise((resolve, reject) => {
    const proc = spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
      cwd,
      stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32",
    });
    let resolved = false;
    const onData = (chunk) => {
      if (!resolved && chunk.toString().includes(String(port))) {
        resolved = true;
        resolve(proc);
      }
    };
    proc.stdout.on("data", onData);
    proc.stderr.on("data", onData);
    proc.on("exit", (code) => {
      if (!resolved) reject(new Error(`vite preview encerrou com código ${code}`));
    });
    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve(proc);
      }
    }, 2500);
  });
}

function runCommand(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd, stdio: "inherit" });
    p.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} exited with code ${code}`));
    });
  });
}

function beatIndexForFrame(frame, cuts) {
  let idx = 0;
  for (let i = 0; i < cuts.length; i++) {
    if (frame >= cuts[i]) idx = i;
  }
  return idx;
}

async function main() {
  const cwd = process.cwd();
  const opts = parseArgs(process.argv.slice(2));
  const framesDir = path.resolve(cwd, opts.framesDir);
  const outPath = path.resolve(cwd, opts.out);

  fs.mkdirSync(framesDir, { recursive: true });
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  for (const f of fs.readdirSync(framesDir)) {
    if (f.endsWith(".png")) fs.unlinkSync(path.join(framesDir, f));
  }

  const exe = findChromiumExecutable();
  const viteProc = opts.noServer ? { kill() {} } : await startVitePreview(cwd, opts.port);

  try {
    const browser = await chromium.launch({ executablePath: exe, headless: true });
    const page = await browser.newPage({
      viewport: { width: opts.width, height: opts.height },
      deviceScaleFactor: 1,
    });

    await page.goto(`http://127.0.0.1:${opts.port}/${opts.html}?headless=1`, { waitUntil: "load", timeout: 60000 });
    await page.waitForFunction(() => window.__renderReady === true, { timeout: 15000 });

    const info = await page.evaluate(() => ({
      totalFrames: window.__totalFrames ?? 300,
      err: window.__renderError ?? null,
    }));
    if (info.err) throw new Error(`Render init error: ${info.err}`);

    const stage = page.locator("#stage");
    let prevQf = -1;
    let prevBeat = -1;
    let prevFile = null;
    let renderedCount = 0;

    for (let i = 0; i < info.totalFrames; i++) {
      const qf = await page.evaluate((idx) => (window.__posterizeFrame ? window.__posterizeFrame(idx) : idx), i);
      const b = beatIndexForFrame(i, opts.beatCuts);
      const fname = `frame_${String(i).padStart(5, "0")}.png`;
      const fpath = path.join(framesDir, fname);

      if (prevFile && qf === prevQf && b === prevBeat) {
        fs.copyFileSync(prevFile, fpath);
      } else {
        await page.evaluate((idx) => window.__renderFrame(idx), i);
        await stage.screenshot({ path: fpath, type: "png" });
        prevQf = qf;
        prevBeat = b;
        prevFile = fpath;
        renderedCount++;
      }

      if ((i + 1) % 60 === 0 || i === info.totalFrames - 1) {
        console.log(`[render] ${i + 1}/${info.totalFrames} frames (únicos: ${renderedCount})`);
      }
    }

    await browser.close();

    const ffArgs = [
      "-y",
      "-framerate",
      String(opts.fps),
      "-i",
      path.join(framesDir, "frame_%05d.png"),
    ];
    if (opts.audio) {
      ffArgs.push("-i", path.resolve(cwd, opts.audio));
    }
    ffArgs.push("-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p");
    if (opts.audio) {
      ffArgs.push("-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-shortest");
    }
    ffArgs.push(outPath);

    await runCommand("ffmpeg", ffArgs, cwd);
    console.log("[render] Concluído:", outPath);
  } finally {
    viteProc.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
