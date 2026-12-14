// Recortes de papel desenhados em código (sem ilustrações externas).
// Cada ícone é centrado na origem, com ~300px de extensão em escala 1.
import { applyZShadow, clearShadow, FONTS } from "./drawUtils";
import { pseudoNoise1D } from "./timing";

const INK = "#25282A";
const PAPER_EDGE = "#F2EEE4";
const L = { lx: -0.35, ly: -0.85 };

type Ctx = CanvasRenderingContext2D;

/** Desenha forma como recorte: borda de papel branco com sombra, preenchimento e contorno a tinta. */
function cut(ctx: Ctx, path: () => void, fill: string | CanvasGradient, edge = 12, ink = INK): void {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  applyZShadow(ctx, 0, -350, L, 1.15);
  path();
  ctx.lineWidth = edge;
  ctx.strokeStyle = PAPER_EDGE;
  ctx.stroke();
  clearShadow(ctx);
  path();
  ctx.lineWidth = edge;
  ctx.stroke();
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = ink;
  ctx.stroke();
  ctx.restore();
}

function hatch(ctx: Ctx, path: () => void, color = "rgba(37, 40, 42,0.22)", gap = 9): void {
  ctx.save();
  path();
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  for (let x = -400; x < 400; x += gap) {
    ctx.beginPath();
    ctx.moveTo(x, -400);
    ctx.lineTo(x + 400, 400);
    ctx.stroke();
  }
  ctx.restore();
}

function poly(ctx: Ctx, pts: number[][]): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

// Contorno aproximado do Brasil (lon, lat)
const BR: number[][] = [
  [-51.6, 4.4], [-50.0, 1.8], [-48.5, -1.2], [-44.3, -2.5], [-41.8, -2.9], [-38.5, -3.7], [-35.2, -5.5],
  [-34.8, -7.5], [-35.3, -9.5], [-37.0, -11.0], [-38.9, -13.5], [-39.0, -17.5], [-40.2, -20.3], [-41.0, -22.0],
  [-43.2, -23.0], [-45.4, -23.8], [-48.5, -25.9], [-48.6, -28.5], [-50.2, -31.0], [-52.1, -32.3], [-53.4, -33.7],
  [-53.5, -32.5], [-55.6, -30.9], [-57.6, -30.2], [-55.8, -28.2], [-54.6, -25.6], [-54.3, -24.0], [-55.4, -22.3],
  [-57.8, -22.1], [-58.2, -20.2], [-57.5, -18.2], [-60.2, -16.3], [-60.5, -13.8], [-63.0, -12.5], [-65.3, -10.0],
  [-68.6, -11.1], [-72.4, -10.0], [-73.9, -7.5], [-72.9, -5.2], [-70.0, -4.2], [-69.5, -1.0], [-70.0, 0.5],
  [-67.0, 2.0], [-63.4, 2.2], [-64.0, 4.0], [-60.7, 5.2], [-59.8, 1.6], [-56.5, 1.9], [-54.0, 2.3],
];
const BR_PTS = BR.map(([lon, lat]) => [(lon + 54) * 7.6, -(lat + 14.5) * 7.6]);

function brazil(ctx: Ctx): void {
  const p = () => poly(ctx, BR_PTS);
  const g = ctx.createLinearGradient(-150, -150, 150, 150);
  g.addColorStop(0, "#8E9396");
  g.addColorStop(1, "#8E9396");
  cut(ctx, p, g, 14);
  hatch(ctx, p, "rgba(37, 40, 42,0.25)", 11);
  // rios a tinta
  ctx.save();
  ctx.strokeStyle = "rgba(51, 55, 58,0.7)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-140, -70);
  ctx.bezierCurveTo(-60, -95, 0, -80, 40, -105);
  ctx.moveTo(10, 10);
  ctx.bezierCurveTo(30, 60, 0, 110, -20, 150);
  ctx.stroke();
  ctx.restore();
}

function magnifier(ctx: Ctx): void {
  cut(ctx, () => { ctx.beginPath(); ctx.roundRect(40, 60, 46, 170, 14); }, "#A94732");
  cut(ctx, () => { ctx.beginPath(); ctx.arc(0, -40, 110, 0, Math.PI * 2); }, "#D99A00", 12);
  const g = ctx.createRadialGradient(-30, -70, 10, 0, -40, 95);
  g.addColorStop(0, "rgba(242, 238, 228,0.85)");
  g.addColorStop(1, "rgba(242, 238, 228,0.55)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -40, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function tophat(ctx: Ctx): void {
  cut(ctx, () => { ctx.beginPath(); ctx.ellipse(0, 90, 170, 38, 0, 0, Math.PI * 2); }, "#25282A");
  cut(ctx, () => { poly(ctx, [[-100, 90], [-115, -130], [115, -130], [100, 90]]); }, "#25282A");
  ctx.fillStyle = "#A94732";
  ctx.fillRect(-104, 30, 208, 34);
  ctx.strokeStyle = INK;
  ctx.strokeRect(-104, 30, 208, 34);
}

function sack(ctx: Ctx, fill: string, label: string, labelColor = "#A94732"): void {
  const p = () => {
    ctx.beginPath();
    ctx.moveTo(-60, -120);
    ctx.quadraticCurveTo(0, -95, 60, -120);
    ctx.lineTo(40, -80);
    ctx.bezierCurveTo(170, -40, 150, 140, 0, 140);
    ctx.bezierCurveTo(-150, 140, -170, -40, -40, -80);
    ctx.closePath();
  };
  cut(ctx, p, fill);
  hatch(ctx, p, "rgba(37, 40, 42,0.18)", 7);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-48, -82);
  ctx.quadraticCurveTo(0, -70, 48, -82);
  ctx.stroke();
  ctx.fillStyle = labelColor;
  ctx.font = `700 34px ${FONTS.texto}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 0, 40);
}

function coinsack(ctx: Ctx): void {
  sack(ctx, "#D9D4C8", "R$", "#33373A");
}

function goldbars(ctx: Ctx): void {
  const bar = (x: number, y: number) => {
    const p = () => poly(ctx, [[x - 90, y + 40], [x - 65, y - 30], [x + 65, y - 30], [x + 90, y + 40]]);
    const g = ctx.createLinearGradient(x - 90, y - 30, x + 90, y + 40);
    g.addColorStop(0, "#D9D4C8");
    g.addColorStop(0.5, "#D99A00");
    g.addColorStop(1, "#D99A00");
    cut(ctx, p, g, 10);
  };
  bar(-95, 80);
  bar(95, 80);
  bar(0, 10);
  bar(0, -60);
}

function caravel(ctx: Ctx): void {
  // casco
  cut(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-170, 30);
    ctx.lineTo(170, 10);
    ctx.quadraticCurveTo(140, 110, 0, 110);
    ctx.quadraticCurveTo(-130, 110, -170, 30);
    ctx.closePath();
  }, "#33373A");
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-10, 25);
  ctx.lineTo(-10, -170);
  ctx.moveTo(90, 18);
  ctx.lineTo(90, -110);
  ctx.stroke();
  // velas com cruz da Ordem de Cristo
  const sail = (cx: number, top: number, w: number, h: number) => {
    const p = () => {
      ctx.beginPath();
      ctx.moveTo(cx - w / 2, top);
      ctx.quadraticCurveTo(cx, top + 14, cx + w / 2, top);
      ctx.quadraticCurveTo(cx + w / 2 + 16, top + h / 2, cx + w / 2, top + h);
      ctx.quadraticCurveTo(cx, top + h + 12, cx - w / 2, top + h);
      ctx.quadraticCurveTo(cx - w / 2 + 16, top + h / 2, cx - w / 2, top);
      ctx.closePath();
    };
    cut(ctx, p, "#F2EEE4", 8);
    ctx.fillStyle = "#A94732";
    const s = w * 0.16;
    ctx.fillRect(cx - s / 2, top + h * 0.2, s, h * 0.6);
    ctx.fillRect(cx - s * 1.6, top + h / 2 - s / 2, s * 3.2, s);
  };
  sail(-10, -160, 150, 150);
  sail(90, -100, 100, 100);
}

function tree(ctx: Ctx): void {
  cut(ctx, () => poly(ctx, [[-22, 150], [-14, 20], [14, 20], [22, 150]]), "#33373A");
  cut(ctx, () => {
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = 120 + pseudoNoise1D(i * 3.3) * 22;
      const x = Math.cos(a) * r;
      const y = -40 + Math.sin(a) * r * 0.75;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
  }, "#8E9396");
}

function people(ctx: Ctx): void {
  const person = (x: number, y: number, s: number, c: string) => {
    cut(ctx, () => { ctx.beginPath(); ctx.arc(x, y - 70 * s, 30 * s, 0, Math.PI * 2); }, "#D9D4C8", 8);
    cut(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(x - 55 * s, y + 70 * s);
      ctx.quadraticCurveTo(x - 55 * s, y - 35 * s, x, y - 35 * s);
      ctx.quadraticCurveTo(x + 55 * s, y - 35 * s, x + 55 * s, y + 70 * s);
      ctx.closePath();
    }, c, 8);
  };
  person(-110, 20, 0.9, "#8E9396");
  person(110, 20, 0.9, "#8E9396");
  person(0, 40, 1.1, "#A94732");
}

function bars(ctx: Ctx): void {
  cut(ctx, () => { ctx.beginPath(); ctx.rect(-170, -150, 340, 290); }, "#F2EEE4", 10);
  const cols = ["#A94732", "#8E9396", "#D99A00", "#8E9396", "#8E9396"];
  const hs = [90, 150, 120, 200, 170];
  hs.forEach((h, i) => {
    ctx.fillStyle = cols[i];
    ctx.fillRect(-140 + i * 58, 120 - h, 42, h);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(-140 + i * 58, 120 - h, 42, h);
  });
  ctx.beginPath();
  ctx.moveTo(-150, 122);
  ctx.lineTo(150, 122);
  ctx.stroke();
}

function city(ctx: Ctx): void {
  const blds = [[-170, 60, 70], [-110, 150, 60], [-45, 100, 55], [15, 190, 65], [85, 120, 55], [145, 80, 45]];
  const fills = ["#8E9396", "#8E9396", "#8E9396", "#33373A", "#8E9396", "#8E9396"];
  blds.forEach(([x, h, w], i) => {
    cut(ctx, () => { ctx.beginPath(); ctx.rect(x, 130 - h, w, h); }, fills[i], 8);
    ctx.fillStyle = "rgba(242, 238, 228,0.85)";
    for (let yy = 130 - h + 14; yy < 115; yy += 22) {
      for (let xx = x + 10; xx < x + w - 12; xx += 18) ctx.fillRect(xx, yy, 8, 10);
    }
  });
}

function scaleIcon(ctx: Ctx, t: number): void {
  const tilt = Math.min(1, t / 0.8) * 0.32;
  cut(ctx, () => poly(ctx, [[-14, 150], [-10, -110], [10, -110], [14, 150]]), "#D99A00");
  cut(ctx, () => { ctx.beginPath(); ctx.ellipse(0, 155, 90, 20, 0, 0, Math.PI * 2); }, "#8E9396");
  ctx.save();
  ctx.translate(0, -110);
  ctx.rotate(-tilt);
  cut(ctx, () => { ctx.beginPath(); ctx.rect(-170, -8, 340, 16); }, "#D99A00", 8);
  for (const side of [-1, 1]) {
    const x = side * 160;
    ctx.save();
    ctx.translate(x, 0);
    ctx.rotate(tilt);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-50, 90);
    ctx.moveTo(0, 0);
    ctx.lineTo(50, 90);
    ctx.stroke();
    cut(ctx, () => { ctx.beginPath(); ctx.ellipse(0, 95, 62, 16, 0, 0, Math.PI); ctx.closePath(); }, "#D99A00", 8);
    if (side < 0) {
      // lado pesado: sacas de mercadoria
      cut(ctx, () => { ctx.beginPath(); ctx.arc(-18, 70, 26, 0, Math.PI * 2); }, "#D9D4C8", 6);
      cut(ctx, () => { ctx.beginPath(); ctx.arc(20, 72, 24, 0, Math.PI * 2); }, "#8E9396", 6);
    }
    ctx.restore();
  }
  ctx.restore();
}

function quill(ctx: Ctx): void {
  cut(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-120, 150);
    ctx.bezierCurveTo(-60, 20, 40, -110, 140, -160);
    ctx.bezierCurveTo(90, -60, 0, 60, -120, 150);
    ctx.closePath();
  }, "#F2EEE4");
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-120, 150);
  ctx.quadraticCurveTo(10, -20, 140, -160);
  ctx.stroke();
  cut(ctx, () => { ctx.beginPath(); ctx.roundRect(-30, 90, 120, 70, 10); }, "#25282A", 8);
}

function book(ctx: Ctx): void {
  cut(ctx, () => { ctx.beginPath(); ctx.rect(-130, -170, 260, 340); }, "#A94732", 12);
  ctx.fillStyle = "#A94732";
  ctx.fillRect(-130, -170, 22, 340);
  ctx.strokeStyle = "#D9D4C8";
  ctx.lineWidth = 2;
  ctx.strokeRect(-95, -140, 205, 280);
  ctx.fillStyle = "#F2EEE4";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 24px ${FONTS.manchete}`;
  ["FORMAÇÃO", "DO BRASIL", "CONTEMPO-", "RÂNEO"].forEach((s, i) => ctx.fillText(s, 8, -70 + i * 32));
  ctx.font = `700 20px ${FONTS.texto}`;
  ctx.fillText("CAIO PRADO JR.", 8, 90);
  ctx.fillText("1942", 8, 118);
}

function soy(ctx: Ctx): void {
  ctx.strokeStyle = "#33373A";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, 160);
  ctx.quadraticCurveTo(-10, 0, 10, -150);
  ctx.stroke();
  const pod = (x: number, y: number, r: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r);
    cut(ctx, () => { ctx.beginPath(); ctx.ellipse(0, 0, 70, 24, 0, 0, Math.PI * 2); }, "#8E9396", 8);
    ctx.fillStyle = "#D99A00";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(i * 38, 0, 13, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  pod(-60, -80, -0.6);
  pod(70, -30, 0.5);
  pod(-55, 30, -0.4);
  pod(60, 80, 0.6);
  cut(ctx, () => { ctx.beginPath(); ctx.ellipse(10, -150, 50, 26, -0.3, 0, Math.PI * 2); }, "#8E9396", 8);
}

function fertbag(ctx: Ctx): void {
  const p = () => {
    ctx.beginPath();
    ctx.moveTo(-120, -150);
    ctx.lineTo(120, -150);
    ctx.lineTo(135, 150);
    ctx.lineTo(-135, 150);
    ctx.closePath();
  };
  cut(ctx, p, "#F2EEE4");
  ctx.fillStyle = "#8E9396";
  ctx.fillRect(-110, -60, 220, 110);
  ctx.fillStyle = "#F2EEE4";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 46px ${FONTS.texto}`;
  ctx.fillText("NPK", 0, -15);
  ctx.font = `700 20px ${FONTS.texto}`;
  ctx.fillText("IMPORTADO", 0, 28);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-120, -130);
  ctx.lineTo(120, -130);
  ctx.stroke();
}

function ore(ctx: Ctx): void {
  const pts: number[][] = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    const r = 140 + pseudoNoise1D(i * 7.1 + 3) * 35;
    pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.72]);
  }
  const g = ctx.createLinearGradient(-140, -100, 140, 100);
  g.addColorStop(0, "#A94732");
  g.addColorStop(1, "#A94732");
  cut(ctx, () => poly(ctx, pts), g);
  ctx.strokeStyle = "rgba(37, 40, 42,0.55)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(pts[i * 2][0] * 0.3, pts[i * 2][1] * 0.3);
    ctx.lineTo(pts[i * 2][0] * 0.85, pts[i * 2][1] * 0.85);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(242, 238, 228,0.6)";
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.arc(pseudoNoise1D(i * 2.2) * 90, pseudoNoise1D(i * 5.7) * 60, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function gearPath(ctx: Ctx, r: number, teeth: number): void {
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2;
    const a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 === 0 ? r : r * 0.82;
    if (i === 0) ctx.moveTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    else ctx.lineTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    ctx.lineTo(Math.cos(a1) * rr, Math.sin(a1) * rr);
  }
  ctx.closePath();
  ctx.moveTo(r * 0.32, 0);
  ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2, true);
}

function gear(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.rotate(t * 0.7);
  const g = ctx.createLinearGradient(-150, -150, 150, 150);
  g.addColorStop(0, "#8E9396");
  g.addColorStop(1, "#33373A");
  cut(ctx, () => gearPath(ctx, 150, 12), g);
  ctx.restore();
}

function machine(ctx: Ctx, t: number): void {
  cut(ctx, () => { ctx.beginPath(); ctx.roundRect(-160, -60, 320, 190, 12); }, "#8E9396");
  ctx.fillStyle = "#F2EEE4";
  ctx.fillRect(-120, -20, 100, 60);
  ctx.strokeStyle = INK;
  ctx.strokeRect(-120, -20, 100, 60);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = ["#A94732", "#D99A00", "#8E9396"][i];
    ctx.beginPath();
    ctx.arc(40 + i * 40, 10, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(-40, -110);
  ctx.rotate(t * 0.9);
  cut(ctx, () => gearPath(ctx, 70, 9), "#8E9396", 8);
  ctx.restore();
  ctx.save();
  ctx.translate(75, -95);
  ctx.rotate(-t * 1.1);
  cut(ctx, () => gearPath(ctx, 50, 8), "#8E9396", 8);
  ctx.restore();
}

function factory(ctx: Ctx): void {
  cut(ctx, () => poly(ctx, [
    [-170, 140], [-170, -10], [-90, -60], [-90, -10], [-10, -60], [-10, -10], [70, -60], [70, -10], [170, -10], [170, 140],
  ]), "#8E9396");
  cut(ctx, () => { ctx.beginPath(); ctx.rect(110, -170, 36, 160); }, "#33373A", 8);
  ctx.fillStyle = "rgba(242, 238, 228,0.85)";
  for (let i = 0; i < 6; i++) ctx.fillRect(-150 + i * 52, 40, 30, 36);
  ctx.fillStyle = "rgba(142, 147, 150,0.55)";
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(130 + i * 18, -190 - i * 30, 18 + i * 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function chain(ctx: Ctx): void {
  for (let i = -2; i <= 2; i++) {
    const x = i * 70;
    const vertical = i % 2 !== 0;
    ctx.save();
    ctx.translate(x, 0);
    if (vertical) ctx.rotate(Math.PI / 2);
    const g = ctx.createLinearGradient(-50, -30, 50, 30);
    g.addColorStop(0, "#D9D4C8");
    g.addColorStop(1, "#8E9396");
    cut(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(0, 0, vertical ? 34 : 56, vertical ? 56 : 34, 0, 0, Math.PI * 2);
      ctx.ellipse(0, 0, vertical ? 16 : 36, vertical ? 36 : 16, 0, 0, Math.PI * 2, true);
    }, g, 8);
    ctx.restore();
  }
}

export function drawIcon(ctx: Ctx, name: string, t: number): void {
  switch (name) {
    case "brazil": return brazil(ctx);
    case "magnifier": return magnifier(ctx);
    case "tophat": return tophat(ctx);
    case "coinsack": return coinsack(ctx);
    case "sugarsack": return sack(ctx, "#F2EEE4", "AÇÚCAR");
    case "coffeesack": return sack(ctx, "#8E9396", "CAFÉ", "#25282A");
    case "goldbars": return goldbars(ctx);
    case "caravel": return caravel(ctx);
    case "tree": return tree(ctx);
    case "people": return people(ctx);
    case "bars": return bars(ctx);
    case "city": return city(ctx);
    case "scale": return scaleIcon(ctx, t);
    case "quill": return quill(ctx);
    case "book": return book(ctx);
    case "soy": return soy(ctx);
    case "fertbag": return fertbag(ctx);
    case "ore": return ore(ctx);
    case "machine": return machine(ctx, t);
    case "factory": return factory(ctx);
    case "chain": return chain(ctx);
    case "gear": return gear(ctx, t);
  }
}
