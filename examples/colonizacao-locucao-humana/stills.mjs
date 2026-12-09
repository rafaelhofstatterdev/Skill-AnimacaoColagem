import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import os from "node:os"; import fs from "node:fs"; import path from "node:path";
const { chromium } = createRequire(path.join(process.cwd(), "package.json"))("playwright-core");
const cands = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/chromium"];
const cache = path.join(os.homedir(), "Library/Caches/ms-playwright");
if (fs.existsSync(cache)) { const d = fs.readdirSync(cache).filter(x => x.startsWith("chromium-")).sort().reverse()[0]; if (d) cands.unshift(path.join(cache, d, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing")); }
const exe = cands.find(p => p && fs.existsSync(p));
const vp = spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", "4188", "--strictPort"], { stdio: "ignore", shell: process.platform === "win32" });
await new Promise(r => setTimeout(r, 2500));
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage({ viewport: { width: 720, height: 1280 } });
await p.goto("http://127.0.0.1:4188/doc25d.html?headless=1");
await p.waitForFunction(() => window.__renderReady);
const err = await p.evaluate(() => window.__renderError); if (err) { console.log(err); }
console.log("layout:", JSON.stringify(await p.evaluate(() => window.__layout), null, 1));
const cuts = await p.evaluate(() => window.__cuts); const total = await p.evaluate(() => window.__totalFrames);
fs.writeFileSync("out/sfx.json", JSON.stringify({ cuts, sfx: await p.evaluate(() => window.__sfx) }));
fs.mkdirSync("out/stills", { recursive: true });
const frames = process.argv[2] ? process.argv[2].split(",").map(Number) : cuts.map((c, i) => Math.round((c + (cuts[i + 1] ?? total)) / 2) - 6);
for (const f of frames) { await p.evaluate(f => window.__renderFrame(f), f); await p.locator("#doc-canvas").screenshot({ path: `out/stills/f${String(f).padStart(5, "0")}.png` }); }
await b.close(); vp.kill();
