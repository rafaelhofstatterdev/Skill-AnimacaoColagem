/**
 * Legenda karaokê de 1 linha, sincronizada palavra a palavra com a locução.
 *
 * Fonte dos tempos: transcrição com timestamps por palavra (scripts/transcribe_words.py).
 * Regras: no máximo 1 linha; palavra ativa no destaque (ocre por padrão); faixa própria
 * abaixo de SAFE.bottom (nenhum elemento de cena fica atrás da legenda).
 * Padrão @urafazitos (2026-12-12): Barlow 600 em caixa de frase, texto gelo #F2EEE4,
 * contorno carvão fino, sem caixa atrás e sem sombra borrada; palavra falada em ocre #D99A00.
 * Carregue a Barlow 600 com FontFace antes de desenhar (a skill não instala fontes).
 */
export interface KWord {
  w: string;
  s: number; // início em segundos
  e: number; // fim em segundos
}

export interface KaraokeOptions {
  font: string;
  maxWords: number;
  maxWidth: number;
  y: number; // linha de base central da legenda (px no canvas)
  highlight: string; // cor da palavra ativa
  spoken: string; // cor das palavras já faladas
  upcoming: string; // cor das próximas palavras
  stroke: string;
  uppercase: boolean;
}

export const KARAOKE_DEFAULTS: KaraokeOptions = {
  font: `600 46px "Barlow", "Avenir Next", "Helvetica Neue", sans-serif`,
  maxWords: 5,
  maxWidth: 610,
  y: 1062,
  highlight: "#D99A00", // ocre
  spoken: "#F2EEE4", // gelo
  upcoming: "rgba(242,238,228,0.72)",
  stroke: "rgba(37,40,42,0.92)", // carvão
  uppercase: false, // caixa de frase
};

interface Group {
  idx: number[];
  start: number;
  end: number;
}

export class KaraokeSubs {
  private groups: Group[] | null = null;
  private readonly opt: KaraokeOptions;

  constructor(private readonly words: KWord[], opts: Partial<KaraokeOptions> = {}) {
    this.opt = { ...KARAOKE_DEFAULTS, ...opts };
  }

  private txt(i: number): string {
    const w = this.words[i].w;
    return this.opt.uppercase ? w.toUpperCase() : w;
  }

  /** Quebra em grupos de 1 linha: largura máxima, máximo de palavras e pontuação. */
  private build(ctx: CanvasRenderingContext2D): Group[] {
    ctx.save();
    ctx.font = this.opt.font;
    const gap = ctx.measureText(" ").width + 8;
    const width = (ids: number[]) =>
      ids.reduce((a, i) => a + ctx.measureText(this.txt(i)).width, 0) + gap * Math.max(0, ids.length - 1) * 1.1;
    const groups: Group[] = [];
    let cur: number[] = [];
    const flush = () => {
      if (cur.length) groups.push({ idx: cur, start: this.words[cur[0]].s, end: this.words[cur[cur.length - 1]].e });
      cur = [];
    };
    this.words.forEach((w, i) => {
      if (!w.w.trim()) return;
      if (cur.length && (width([...cur, i]) > this.opt.maxWidth || cur.length >= this.opt.maxWords)) flush();
      cur.push(i);
      const last = w.w[w.w.length - 1];
      if (".?!".includes(last) || (last === "," && cur.length >= 2)) flush();
    });
    flush();
    ctx.restore();
    for (let g = 0; g < groups.length; g++) {
      const next = groups[g + 1];
      groups[g].end = next ? Math.min(next.start, groups[g].end + 0.9) : groups[g].end + 0.6;
      groups[g].start -= 0.06;
    }
    return groups;
  }

  /** Desenhe depois do pós-processamento, para a legenda não receber grão nem vinheta. */
  draw(ctx: CanvasRenderingContext2D, tSec: number, canvasW = 720): void {
    if (!this.groups) this.groups = this.build(ctx);
    const g = this.groups.find((s) => tSec >= s.start && tSec < s.end);
    if (!g) return;
    const o = this.opt;
    ctx.save();
    ctx.font = o.font;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    const gap = ctx.measureText(" ").width + 8; // folga extra: a palavra ativa cresce 10%
    const texts = g.idx.map((i) => this.txt(i));
    const widths = texts.map((w) => ctx.measureText(w).width);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (texts.length - 1);
    let x = canvasW / 2 - total / 2;
    let active = -1;
    g.idx.forEach((wi, k) => {
      if (tSec >= this.words[wi].s - 0.04) active = k;
    });
    texts.forEach((w, k) => {
      const isActive = k === active;
      ctx.save();
      ctx.translate(x + widths[k] / 2, o.y);
      if (isActive) {
        const since = tSec - this.words[g.idx[k]].s;
        const s = 1 + 0.1 * (1 - Math.max(0, Math.min(1, since / 0.18)));
        ctx.scale(s, s);
      }
      ctx.lineJoin = "round";
      ctx.lineWidth = 7; // contorno carvão: segura a leitura também sobre o papel gelo
      ctx.strokeStyle = o.stroke;
      ctx.strokeText(w, 0, 0);
      ctx.fillStyle = isActive ? o.highlight : k < active ? o.spoken : o.upcoming;
      ctx.fillText(w, 0, 0);
      ctx.restore();
      x += widths[k] + gap;
    });
    ctx.restore();
  }
}
