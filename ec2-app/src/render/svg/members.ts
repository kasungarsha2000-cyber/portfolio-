// Member sketches for the calc sheet: loading and supports, the effective span (Figure 5.4), and the reinforcement detail.
import type { EndSupport } from '../../engine/analysis/beam';
import { fmt } from '../../engine/report/format';
import type { OneWaySlabInput, PanelEdge, SlabResult } from '../../engine/slab/types';
import { concrete, dimH, dimV, fixedWall, hatch, leader, line, PAL, panelTitle, pin, poly, rect, roller, udl } from './kit';
import { svgOpen, text } from './util';

const W = 640;
const letter = (i: number) => String.fromCharCode(65 + i);

/** The largest ULS design load of the actions group (kN/m² for a slab, kN/m for a beam). */
export function designLoad(r: Pick<SlabResult, 'groups'>): number {
  const steps = r.groups.find((g) => g.id === 'actions')?.steps ?? [];
  const wd = steps.filter((s) => s.id.startsWith('uls-') && s.result?.symbol === 'w_d').map((s) => s.result!.value);
  return wd.length ? Math.max(...wd) : 0;
}

/** The support symbol for an end or interior support of a strip. */
function supportSymbol(kind: EndSupport | 'interior', x: number, y: number, side: 'left' | 'right'): string {
  if (kind === 'free') return '';
  if (kind === 'fixed') return fixedWall(x, y - 16, y + 16, side === 'left' ? 'right' : 'left');
  return kind === 'interior' ? roller(x, y + 4, 13) : pin(x, y + 4, 13);
}

/** One-way strip: the UDL on the effective spans, the supports and the span lengths. */
function oneWayLoading(r: SlabResult, wd: number): string {
  const inp = r.input as OneWaySlabInput;
  const spans = r.layout.spans;
  const n = spans.length;
  const L = spans.reduce((a, b) => a + b, 0);
  const x0 = 60;
  const x1 = W - 60;
  const kx = (x1 - x0) / L;
  const yBeam = 120;
  const H = 230;
  const out: string[] = [svgOpen(W, H, `Loading: w_d = ${fmt(wd, 2)} kN/m² on ${n} span(s)`)];
  out.push(panelTitle(16, 22, 'Design load on a 1 m strip (ULS)'));
  out.push(udl(x0, x1, yBeam - 52, yBeam - 6, `w_d = ${fmt(wd, 2)} kN/m² × 1 m = ${fmt(wd, 2)} kN/m`));
  out.push(rect(x0, yBeam - 5, x1 - x0, 10, { fill: '#e5e7eb', stroke: PAL.ink, width: 1.6 }));
  let x = x0;
  for (let s = 0; s <= n; s++) {
    const kind: EndSupport | 'interior' = s === 0 ? inp.ends.left : s === n ? inp.ends.right : 'interior';
    out.push(supportSymbol(kind, x, yBeam + 5, s === 0 ? 'left' : 'right'));
    if (kind !== 'free') out.push(text(x, yBeam + 44, letter(s), { anchor: 'middle', size: 12.5, weight: 700, fill: PAL.dim }));
    if (s < n) {
      out.push(dimH(x, x + spans[s] * kx, yBeam + 66, `l_eff,${s + 1} = ${fmt(spans[s] / 1000, 2)} m`, { below: true, from: yBeam + 50 }));
      x += spans[s] * kx;
    }
  }
  out.push(text(W / 2, H - 10, 'The analysis applies the patterned imposed load (load arrangements) on top of this envelope load.', { anchor: 'middle', size: 11, fill: PAL.dim }));
  out.push('</svg>');
  return out.join('');
}

const EDGE_TEXT: Record<PanelEdge, string> = { simple: 'simply supported', continuous: 'continuous', free: 'free' };

/** Two-way panel in plan: the edge conditions, the spans and the design load. */
function twoWayLoading(r: SlabResult, wd: number): string {
  const tw = r.layout.twoWay!;
  const kxy = Math.min(380 / tw.lx, 220 / tw.ly, 300 / Math.max(tw.lx, tw.ly));
  const w = tw.lx * kxy;
  const h = tw.ly * kxy;
  const x0 = (W - w) / 2;
  const y0 = 56;
  const H = y0 + h + 76;
  const out: string[] = [svgOpen(W, H, `Panel ${fmt(tw.lx / 1000, 2)} × ${fmt(tw.ly / 1000, 2)} m, w_d = ${fmt(wd, 2)} kN/m²`)];
  out.push(panelTitle(16, 22, 'Panel in plan: edge conditions and design load (ULS)'));
  out.push(rect(x0, y0, w, h, { fill: PAL.greenSoft }));
  const edge = (e: keyof typeof tw.edges, xa: number, ya: number, xb: number, yb: number, outward: 'left' | 'right' | 'up' | 'down') => {
    const kind = tw.edges[e];
    if (kind === 'free') return line(xa, ya, xb, yb, { stroke: PAL.ink, width: 1.2, dash: '7 5' });
    if (kind === 'continuous') {
      const side = outward === 'left' ? 'left' : outward === 'right' ? 'right' : outward === 'up' ? 'above' : 'below';
      return hatch(xa, ya, xb, yb, { side, step: 7, len: 7 });
    }
    return line(xa, ya, xb, yb, { stroke: PAL.ink, width: 3 });
  };
  out.push(edge('left', x0, y0, x0, y0 + h, 'left'), edge('right', x0 + w, y0, x0 + w, y0 + h, 'right'));
  out.push(edge('bottom', x0, y0 + h, x0 + w, y0 + h, 'down'), edge('top', x0, y0, x0 + w, y0, 'up'));
  out.push(text(x0 + w / 2, y0 + h / 2 - 4, `w_d = ${fmt(wd, 2)} kN/m²`, { anchor: 'middle', size: 15, weight: 700, fill: PAL.red }));
  out.push(text(x0 + w / 2, y0 + h / 2 + 16, 'over the whole panel', { anchor: 'middle', size: 11.5, fill: PAL.dim }));
  out.push(text(x0 - 10, y0 + h / 2, EDGE_TEXT[tw.edges.left], { anchor: 'end', size: 11.5, fill: PAL.dim }));
  out.push(text(x0 + w + 10, y0 + h / 2, EDGE_TEXT[tw.edges.right], { size: 11.5, fill: PAL.dim }));
  out.push(text(x0 + w / 2, y0 - 10, EDGE_TEXT[tw.edges.top], { anchor: 'middle', size: 11.5, fill: PAL.dim }));
  out.push(dimH(x0, x0 + w, y0 + h + 34, `l_x = ${fmt(tw.lx / 1000, 2)} m`, { below: true, from: y0 + h + 4 }));
  out.push(dimV(x0 + w + 124, y0, y0 + h, `l_y = ${fmt(tw.ly / 1000, 2)} m`, { from: x0 + w + 4 }));
  out.push(text(x0 + w / 2, y0 + h + 22, EDGE_TEXT[tw.edges.bottom], { anchor: 'middle', size: 11.5, fill: PAL.dim }));
  out.push(text(W / 2, H - 8, 'Thick line: simply supported. Hatched: continuous over the support. Dashed: free edge.', { anchor: 'middle', size: 11, fill: PAL.dim }));
  out.push('</svg>');
  return out.join('');
}

export function loadingSvg(r: SlabResult): string {
  const wd = designLoad(r);
  return r.kind === 'two-way' && r.layout.twoWay ? twoWayLoading(r, wd) : oneWayLoading(r, wd);
}

/**
 * Effective span of the first span (Figure 5.4), drawn as a hand sketch: both ends enlarged with the span broken in the
 * middle, the support faces, a_i inside each face and l_eff between the two effective support lines.
 */
export function effectiveSpanSvg(r: SlabResult): string {
  const inp = r.input as OneWaySlabInput;
  return effectiveSpanOf({ h: inp.h, clearSpans: inp.clearSpans, supportWidths: inp.supportWidths, ends: inp.ends });
}

/** The effective-span sketch of span 1 for any member on line supports (slab strip or beam). */
export function effectiveSpanOf(inp: { h: number; clearSpans: number[]; supportWidths: number[]; ends: { left: EndSupport; right: EndSupport } }): string {
  const h = inp.h;
  const ln = inp.clearSpans[0];
  const free = (s: number) => (s === 0 && inp.ends.left === 'free') || (s === inp.clearSpans.length && inp.ends.right === 'free');
  const t1 = free(0) ? 0 : inp.supportWidths[0];
  const t2 = free(1) ? 0 : inp.supportWidths[1];
  const a1 = free(0) ? 0 : Math.min(h / 2, t1 / 2);
  const a2 = free(1) ? 0 : Math.min(h / 2, t2 / 2);
  const ks = Math.min(100 / Math.max(t1, t2, h, 120), 0.5);
  const yTop = 104;
  const D = h * ks;
  const yBot = yTop + D;
  const H = yBot + 160;
  const out: string[] = [svgOpen(W, H, `Effective span 1: l_n = ${ln} mm, a_1 = ${fmt(a1, 1)}, a_2 = ${fmt(a2, 1)}, l_eff = ${fmt(ln + a1 + a2, 0)} mm`)];
  out.push(panelTitle(16, 22, 'Effective span, span 1 (EN 1992-1-1 Figure 5.4)'));

  const L0 = 70;
  const R0 = W - 70;
  const fa = L0 + t1 * ks; // left support face
  const fb = R0 - t2 * ks; // right support face
  const gap0 = W / 2 - 22;
  const gap1 = W / 2 + 22;
  const zig = (x: number) => poly([[x, yTop - 6], [x + 5, yTop + D * 0.35], [x - 5, yTop + D * 0.65], [x, yBot + 6]], { stroke: PAL.ink, width: 1.1, close: false });
  out.push(concrete(L0, yTop, gap0 - L0, D, { seed: 5 }), concrete(gap1, yTop, R0 - gap1, D, { seed: 6 }));
  out.push(rect(gap0 - 1, yTop - 1, gap1 - gap0 + 2, D + 2, { fill: '#ffffff' }), zig(gap0), zig(gap1));
  if (t1 > 0) out.push(concrete(L0, yBot, t1 * ks, 70, { seed: 9 }));
  if (t2 > 0) out.push(concrete(fb, yBot, t2 * ks, 70, { seed: 10 }));
  if (free(1)) out.push(text(R0 - 4, yBot + 18, 'free end', { anchor: 'end', size: 11.5, fill: PAL.dim }));

  // effective support lines and l_eff
  const ea = fa - a1 * ks;
  const eb = fb + a2 * ks;
  out.push(line(ea, yTop - 50, ea, yBot + 70, { stroke: PAL.green, width: 1.2, dash: '6 4' }));
  out.push(line(eb, yTop - 50, eb, yBot + 70, { stroke: PAL.green, width: 1.2, dash: '6 4' }));
  out.push(dimH(ea, eb, yTop - 44, `l_eff = l_n + a_1 + a_2 = ${fmt(ln + a1 + a2, 0)}`, { color: PAL.green, size: 12.5 }));
  if (a1 > 0) out.push(dimH(ea, fa, yTop - 14, `a_1 = ${fmt(a1, 1)}`, { from: yTop }));
  if (a2 > 0) out.push(dimH(fb, eb, yTop - 14, `a_2 = ${fmt(a2, 1)}`, { from: yTop }));

  // clear span between the faces, support widths, depth
  out.push(dimH(fa, fb, yBot + 124, `l_n = ${ln}`, { below: true, from: yBot + 4 }));
  if (t1 > 0) out.push(dimH(L0, fa, yBot + 82, `t = ${t1}`, { below: true, size: 11 }));
  if (t2 > 0) out.push(dimH(fb, R0, yBot + 82, `t = ${t2}`, { below: true, size: 11 }));
  out.push(dimV(L0 - 14, yTop, yBot, `h = ${h}`, { side: 'left', from: L0 }));
  out.push(text(W / 2, H - 8, 'a_i = min(h/2; t/2) at a supported end, 0 at a free end. Ends drawn to scale, the span broken. Lengths in mm.', { anchor: 'middle', size: 11, fill: PAL.dim }));
  out.push('</svg>');
  return out.join('');
}

/** One-way strip in elevation: bottom bars, distribution bars, top bars with their lengths past each support face. */
function oneWayElevation(r: SlabResult): string {
  const inp = r.input as OneWaySlabInput;
  const n = inp.clearSpans.length;
  const L = inp.clearSpans.reduce((a, b) => a + b, 0) + inp.supportWidths.reduce((a, b) => a + b, 0);
  const x0 = 40;
  const kx = (W - 80) / L;
  const X: number[] = [];
  let acc = 0;
  for (let s = 0; s <= n; s++) {
    X[s] = acc;
    acc += inp.supportWidths[s] + (s < n ? inp.clearSpans[s] : 0);
  }
  const px = (mm: number) => x0 + mm * kx;
  const yT = 92;
  const D = 46; // drawn slab depth
  const yB = yT + D;
  const cv = 9;
  const H = yB + 150;
  const out: string[] = [svgOpen(W, H, 'Reinforcement detail in elevation')];
  out.push(panelTitle(16, 22, 'Reinforcement detail (elevation; depth not to scale)'));
  out.push(concrete(px(0), yT, L * kx, D, { seed: 13, density: 0.9 }));
  for (let s = 0; s <= n; s++) {
    const t = inp.supportWidths[s];
    if (t > 0) out.push(concrete(px(X[s]), yB, Math.max(t * kx, 4), 40, { seed: 20 + s, density: 0.9 }));
    if (t > 0) out.push(text(px(X[s] + t / 2), yB + 56, letter(s), { anchor: 'middle', size: 12.5, weight: 700, fill: PAL.dim }));
  }
  const c = r.layout.cnom;
  // bottom bars: one layer the full length, ends turned up a little where they anchor into end supports
  const b = r.layout.bottom;
  out.push(line(px(c), yB - cv, px(L - c), yB - cv, { stroke: PAL.steel, width: 2.6, cap: 'round' }));
  // distribution bars (dots) on top of the main bottom bars
  const sec = r.sections.find((s) => s.face === 'bottom')?.secondary;
  if (sec && sec.dia > 0) {
    const step = Math.max(sec.spacing * kx, 9);
    for (let x = px(c) + step / 2; x < px(L - c); x += step) out.push(`<circle cx="${x.toFixed(1)}" cy="${(yB - cv - 4).toFixed(1)}" r="1.8" fill="${PAL.dim}"/>`);
  }
  out.push(leader(px(X[0] + inp.supportWidths[0] + inp.clearSpans[0] * 0.3), yB - cv, px(X[0] + inp.supportWidths[0] + inp.clearSpans[0] * 0.3) + 24, yB + 76, `H${b.dia} @ ${b.spacing} B1, full length`, { color: PAL.steel }));
  // top bars over the supports
  for (const t of r.layout.top) {
    const s = t.atSupport;
    const xa = Math.max(c, X[s] - t.lengthLeft);
    const xb = Math.min(L - c, X[s] + inp.supportWidths[s] + t.lengthRight);
    out.push(line(px(xa), yT + cv, px(xb), yT + cv, { stroke: PAL.green, width: 2.6, cap: 'round' }));
    out.push(text(px((xa + xb) / 2), yT - 30, `H${t.dia} @ ${t.spacing} T1`, { anchor: 'middle', size: 12, fill: PAL.green, weight: 700 }));
    if (X[s] - xa > 1) out.push(dimH(px(xa), px(X[s]), yT - 12, `${fmt(X[s] - xa, 0)}`, { size: 11, color: PAL.green }));
    if (xb - X[s] - inp.supportWidths[s] > 1) out.push(dimH(px(X[s] + inp.supportWidths[s]), px(xb), yT - 12, `${fmt(xb - X[s] - inp.supportWidths[s], 0)}`, { size: 11, color: PAL.green }));
  }
  const tf = r.layout.topFull;
  if (tf) {
    out.push(line(px(c), yT + cv + 5, px(L - c), yT + cv + 5, { stroke: PAL.amber, width: 2, dash: '8 4' }));
    out.push(text(px(L / 2), yT + cv + 20, `H${tf.dia} @ ${tf.spacing} T, full length (wind uplift)`, { anchor: 'middle', size: 11.5, fill: PAL.amber, weight: 600 }));
  }
  for (let i = 0; i < n; i++) out.push(dimH(px(X[i] + inp.supportWidths[i]), px(X[i + 1]), yB + 102, `l_n = ${inp.clearSpans[i]}`, { below: true, size: 11 }));
  out.push(text(W / 2, H - 8, 'Top bar lengths are measured from the face of the support. Lengths in mm.', { anchor: 'middle', size: 11, fill: PAL.dim }));
  out.push('</svg>');
  return out.join('');
}

/** Two-way panel in plan: bottom bars both ways, top bars along continuous edges, corner zones. */
function twoWayPlan(r: SlabResult): string {
  const tw = r.layout.twoWay!;
  const k = Math.min(320 / tw.lx, 230 / tw.ly);
  const w = tw.lx * k;
  const h = tw.ly * k;
  const x0 = 112;
  const y0 = 56;
  const H = y0 + h + 70;
  const out: string[] = [svgOpen(W, H, 'Reinforcement plan of the panel')];
  out.push(panelTitle(16, 22, 'Reinforcement plan (bottom bars solid, top bars green)'));
  out.push(rect(x0, y0, w, h, { fill: '#fafbfa', stroke: PAL.ink, width: 1.6 }));
  // corner zones
  const cb = tw.corners;
  if (cb) {
    const s = cb.length * k;
    for (const [ex, ey] of cb.held) {
      const cx = ex === 'left' ? x0 : x0 + w - s;
      const cy = ey === 'bottom' ? y0 + h - s : y0;
      out.push(rect(cx, cy, s, s, { fill: '#fef3c7', stroke: PAL.amber, width: 1, dash: '4 3' }));
    }
  }
  // representative bottom bars: x bars (horizontal lines), y bars (vertical lines)
  const lines = 9;
  for (let i = 1; i < lines; i++) {
    const y = y0 + (h * i) / lines;
    out.push(line(x0 + 4, y, x0 + w - 4, y, { stroke: PAL.steel, width: 1.1 }));
    const x = x0 + (w * i) / lines;
    out.push(line(x, y0 + 4, x, y0 + h - 4, { stroke: PAL.faint, width: 1.1 }));
  }
  // top bars along continuous edges
  const zones: string[] = [];
  for (const [e, t] of Object.entries(tw.topEdges) as [keyof typeof tw.edges, { dia: number; spacing: number; length: number }][]) {
    const d = Math.min(t.length * k, (e === 'left' || e === 'right' ? w : h) / 2);
    if (e === 'left') out.push(rect(x0, y0, d, h, { stroke: PAL.green, width: 1.4, dash: '6 3' }));
    if (e === 'right') out.push(rect(x0 + w - d, y0, d, h, { stroke: PAL.green, width: 1.4, dash: '6 3' }));
    if (e === 'bottom') out.push(rect(x0, y0 + h - d, w, d, { stroke: PAL.green, width: 1.4, dash: '6 3' }));
    if (e === 'top') out.push(rect(x0, y0, w, d, { stroke: PAL.green, width: 1.4, dash: '6 3' }));
    zones.push(`${e} edge: H${t.dia} @ ${t.spacing} T, ${t.length} into the panel`);
  }
  const tx = x0 + w + 24;
  let ty = y0 + 8;
  const note = (s: string, color: string = PAL.ink) => { out.push(text(tx, ty, s, { size: 12, fill: color })); ty += 20; };
  note(`x bars: H${r.layout.bottom.dia} @ ${r.layout.bottom.spacing} B1`, PAL.steel);
  note(`y bars: H${tw.bottomY.dia} @ ${tw.bottomY.spacing} B2`, PAL.dim);
  for (const z of zones) note(z, PAL.green);
  if (tw.topMesh) note(`top mesh (uplift): H${tw.topMesh.x.dia} @ ${tw.topMesh.x.spacing} / H${tw.topMesh.y.dia} @ ${tw.topMesh.y.spacing}`, PAL.amber);
  if (cb) note(`corners: H${cb.dia} @ ${cb.spacing} T & B, ${fmt(cb.length, 0)} square`, PAL.amber);
  out.push(dimH(x0, x0 + w, y0 + h + 30, `l_x = ${fmt(tw.lx / 1000, 2)} m`, { below: true, from: y0 + h + 4 }));
  out.push(dimV(x0 - 22, y0, y0 + h, `l_y = ${fmt(tw.ly / 1000, 2)} m`, { side: 'left', from: x0 - 4 }));
  out.push('</svg>');
  return out.join('');
}

export function detailSvg(r: SlabResult): string {
  return r.kind === 'two-way' && r.layout.twoWay ? twoWayPlan(r) : oneWayElevation(r);
}
