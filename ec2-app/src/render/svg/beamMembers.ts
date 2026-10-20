// Beam sketches for the calc sheet: the design load on the beam, the effective flange width (Figure 5.3), the truss model
// for the links, and the reinforcement elevation with the link zones.
import type { EndSupport } from '../../engine/analysis/beam';
import type { BeamResult } from '../../engine/beam/types';
import { fmt } from '../../engine/report/format';
import { concrete, dimH, dimV, fixedWall, leader, line, PAL, panelTitle, pin, poly, rect, roller, udl } from './kit';
import { designLoad } from './members';
import { svgOpen, text } from './util';

const W = 640;
const letter = (i: number) => String.fromCharCode(65 + i);

function supportSymbol(kind: EndSupport | 'interior', x: number, y: number, side: 'left' | 'right'): string {
  if (kind === 'free') return '';
  if (kind === 'fixed') return fixedWall(x, y - 16, y + 16, side === 'left' ? 'right' : 'left');
  return kind === 'interior' ? roller(x, y + 4, 13) : pin(x, y + 4, 13);
}

/** The largest ULS line load on the effective spans, with the supports. */
export function beamLoadingSvg(r: BeamResult): string {
  const wd = designLoad(r);
  const { ends } = r.input;
  const spans = r.layout.spans;
  const n = spans.length;
  const L = spans.reduce((a, b) => a + b, 0);
  const x0 = 60;
  const x1 = W - 60;
  const kx = (x1 - x0) / L;
  const yBeam = 120;
  const H = 230;
  const out: string[] = [svgOpen(W, H, `Loading: w_d = ${fmt(wd, 2)} kN/m on ${n} span(s)`)];
  out.push(panelTitle(16, 22, 'Design load on the beam (ULS)'));
  out.push(udl(x0, x1, yBeam - 52, yBeam - 8, `w_d = ${fmt(wd, 2)} kN/m`));
  out.push(rect(x0, yBeam - 7, x1 - x0, 14, { fill: '#e5e7eb', stroke: PAL.ink, width: 1.6 }));
  let x = x0;
  for (let s = 0; s <= n; s++) {
    const kind: EndSupport | 'interior' = s === 0 ? ends.left : s === n ? ends.right : 'interior';
    out.push(supportSymbol(kind, x, yBeam + 7, s === 0 ? 'left' : 'right'));
    if (kind !== 'free') out.push(text(x, yBeam + 46, letter(s), { anchor: 'middle', size: 12.5, weight: 700, fill: PAL.dim }));
    if (s < n) {
      out.push(dimH(x, x + spans[s] * kx, yBeam + 68, `l_eff,${s + 1} = ${fmt(spans[s] / 1000, 2)} m`, { below: true, from: yBeam + 52 }));
      x += spans[s] * kx;
    }
  }
  out.push(text(W / 2, H - 10, 'Self-weight included. The analysis puts the patterned imposed load (load arrangements) on top of the permanent load.', { anchor: 'middle', size: 11, fill: PAL.dim }));
  out.push('</svg>');
  return out.join('');
}

/** Figure 5.3 for this beam: the web, the outstands b_i and the effective widths b_eff,i of the governing span. */
export function flangeWidthSvg(a: { shape: 'T' | 'L'; bw: number; hf: number; b1: number; beff: number }): string {
  const sides = a.shape === 'T' ? 2 : 1;
  const bi = (a.beff - a.bw) / sides;
  const total = a.bw + sides * a.b1;
  const k = Math.min(520 / total, 1);
  const wPx = Math.max(a.bw * k, 26);
  const oPx = (W - 190 - wPx) / sides;
  const ko = a.b1 > 0 ? oPx / a.b1 : 0;
  const x0 = 70;
  const xw = x0 + (sides === 2 ? oPx : 0);
  const yT = 92;
  const fPx = 26;
  const webPx = 60;
  const H = yT + fPx + webPx + 88;
  const out: string[] = [svgOpen(W, H, `Effective flange width b_eff = ${fmt(a.beff, 0)} mm`)];
  out.push(panelTitle(16, 22, `Effective flange width of the ${a.shape}-beam (outstands not to the web scale)`));
  const right = xw + wPx + oPx;
  out.push(concrete(x0, yT, right - x0, fPx, { seed: 41, density: 1 }));
  out.push(concrete(xw, yT + fPx, wPx, webPx, { seed: 42, density: 1 }));
  // effective part of each outstand, shaded green
  const effPx = bi * ko;
  if (sides === 2) out.push(rect(xw - effPx, yT + 2, effPx, fPx - 4, { fill: PAL.greenFill, stroke: PAL.green, width: 1 }));
  out.push(rect(xw + wPx, yT + 2, effPx, fPx - 4, { fill: PAL.greenFill, stroke: PAL.green, width: 1 }));
  out.push(dimH(x0, right, yT - 34, `b = ${fmt(total, 0)}`, { from: yT }));
  if (sides === 2) out.push(dimH(x0, xw, yT - 12, `b_1 = ${fmt(a.b1, 0)}`, { size: 11.5 }));
  out.push(dimH(xw + wPx, right, yT - 12, `b_${sides} = ${fmt(a.b1, 0)}`, { size: 11.5 }));
  if (sides === 2) out.push(dimH(xw - effPx, xw, yT + fPx + 18, `b_eff,1 = ${fmt(bi, 0)}`, { below: true, size: 11.5, color: PAL.green }));
  out.push(dimH(xw + wPx, xw + wPx + effPx, yT + fPx + 18, `b_eff,${sides} = ${fmt(bi, 0)}`, { below: true, size: 11.5, color: PAL.green }));
  out.push(dimH(xw, xw + wPx, yT + fPx + webPx + 20, `b_w = ${fmt(a.bw, 0)}`, { below: true, from: yT + fPx + webPx + 2, size: 11.5 }));
  out.push(dimV(right + 14, yT, yT + fPx, `h_f = ${fmt(a.hf, 0)}`, { from: right, size: 11.5 }));
  out.push(text(W / 2, H - 10, `b_eff = ${sides === 2 ? 'b_eff,1 + b_eff,2' : 'b_eff,1'} + b_w = ${fmt(a.beff, 0)} mm (green: the flange that works with the web). Lengths in mm.`, { anchor: 'middle', size: 11, fill: PAL.dim }));
  out.push('</svg>');
  return out.join('');
}

/** The variable-strut truss of 6.2.3: compression chord, tension chord at z below, struts at θ and the links at s. */
export function shearTrussSvg(a: { d: number; z: number; cotTheta: number; spacing: number; legs: number; dia: number }): string {
  const theta = Math.atan(1 / a.cotTheta);
  const deg = (theta * 180) / Math.PI;
  const zPx = 120;
  const k = zPx / a.z;
  const x0 = 96;
  const x1 = W - 60;
  const yT = 70;
  const yB = yT + zPx;
  const H = yB + 92;
  const out: string[] = [svgOpen(W, H, `Truss model: θ = ${fmt(deg, 1)}°, z = ${fmt(a.z, 0)} mm, links at ${a.spacing} mm`)];
  out.push(panelTitle(16, 22, 'Truss model for the links (6.2.3)'));
  out.push(rect(x0, yT - 22, x1 - x0, zPx + 44, { fill: '#fafbfa', stroke: PAL.faint, width: 1 }));
  out.push(line(x0, yT, x1, yT, { stroke: PAL.green, width: 3 }));
  out.push(line(x0, yB, x1, yB, { stroke: PAL.red, width: 3 }));
  out.push(text(x1 - 4, yT - 6, 'compression chord', { anchor: 'end', size: 11, fill: PAL.green }));
  out.push(text(x1 - 4, yB + 16, 'tension chord (main bars)', { anchor: 'end', size: 11, fill: PAL.red }));
  // struts at θ, from the tension chord up towards mid-span
  const run = zPx / Math.tan(theta);
  for (let x = x0 + 10; x + run <= x1 - 4; x += Math.max(run / 2, 40)) out.push(line(x, yB, x + run, yT, { stroke: PAL.dim, width: 1.1, dash: '6 4' }));
  // links at their spacing
  const sPx = Math.max(a.spacing * k, 10);
  let first = 0;
  for (let x = x0 + 18; x <= x1 - 6; x += sPx) {
    out.push(line(x, yT, x, yB, { stroke: PAL.steel, width: 1.8 }));
    if (!first) first = x;
  }
  // θ at the foot of the first strut
  const fx = x0 + 10;
  const r = 34;
  out.push(poly(Array.from({ length: 9 }, (_, i) => {
    const t = (theta * i) / 8;
    return [fx + r * Math.cos(t), yB - r * Math.sin(t)] as [number, number];
  }), { stroke: PAL.blue, width: 1.2, close: false }));
  out.push(text(fx + r + 6, yB - 8, `θ = ${fmt(deg, 1)}°`, { size: 12.5, fill: PAL.blue, weight: 700 }));
  out.push(dimV(x0 - 16, yT, yB, `z = ${fmt(a.z, 0)}`, { side: 'left', from: x0 }));
  out.push(dimH(first, first + sPx, yB + 38, `s = ${a.spacing}`, { below: true, size: 11.5 }));
  out.push(text(W / 2, H - 10, `cot θ = ${fmt(a.cotTheta, 2)}; links H${a.dia}, ${a.legs} legs. Each link carries the shear over a length z cot θ of the beam. Not to scale along the beam.`, { anchor: 'middle', size: 11, fill: PAL.dim }));
  out.push('</svg>');
  return out.join('');
}

/** The beam in elevation: bottom bars, top bars past the supports, the full-length top bars and the links of each span. */
export function beamElevationSvg(r: BeamResult): string {
  const inp = r.input;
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
  const yT = 104;
  const D = 70; // drawn beam depth
  const yB = yT + D;
  const cv = 9;
  const H = yB + 170;
  const lay = r.layout;
  const out: string[] = [svgOpen(W, H, 'Beam reinforcement in elevation')];
  out.push(panelTitle(16, 22, 'Reinforcement detail (elevation; depth not to scale)'));
  out.push(concrete(px(0), yT, L * kx, D, { seed: 51, density: 0.8 }));
  for (let s = 0; s <= n; s++) {
    const t = inp.supportWidths[s];
    if (t > 0) out.push(concrete(px(X[s]), yB, Math.max(t * kx, 4), 46, { seed: 60 + s, density: 0.8 }));
    if (t > 0) out.push(text(px(X[s] + t / 2), yB + 62, letter(s), { anchor: 'middle', size: 12.5, weight: 700, fill: PAL.dim }));
  }
  const c = lay.cnom;
  // links of each span, drawn at their spacing (every link where they are far enough apart to see)
  for (let i = 0; i < n; i++) {
    const l = lay.links[i];
    if (!l) continue;
    const a = X[i] + inp.supportWidths[i];
    const b = X[i + 1];
    const step = Math.max(l.spacing * kx, 3);
    for (let x = px(a) + step / 2; x < px(b); x += step) out.push(line(x, yT + 4, x, yB - 4, { stroke: PAL.faint, width: 1 }));
    out.push(text(px((a + b) / 2), yB + 18, `H${l.dia} @ ${l.spacing}, ${l.legs} legs`, { anchor: 'middle', size: 11.5, fill: PAL.dim, weight: 600 }));
  }
  // bottom bars: the full length
  out.push(line(px(c), yB - cv, px(L - c), yB - cv, { stroke: PAL.steel, width: 2.8, cap: 'round' }));
  const sp1 = X[0] + inp.supportWidths[0] + inp.clearSpans[0] * 0.25;
  out.push(leader(px(sp1), yB - cv, px(sp1) + 20, yB + 96, `${lay.bottom.n}H${lay.bottom.dia} B, full length${lay.bottom.layers === 2 ? ' (2 layers)' : ''}`, { color: PAL.steel }));
  // full-length top bars
  const tf = lay.topFull;
  if (tf.n > 0) {
    out.push(line(px(c), yT + cv + 5, px(L - c), yT + cv + 5, { stroke: tf.reversal ? PAL.amber : PAL.dim, width: 1.8, dash: '8 4' }));
    const role = tf.reversal ? 'load reversal' : r.sections.some((s) => s.face === 'bottom' && s.comp.used) ? 'compression bars' : 'hangers';
    out.push(text(px(L * 0.5), yT - 52, `${tf.n}H${tf.dia} T, full length (${role})`, { anchor: 'middle', size: 11.5, fill: tf.reversal ? PAL.amber : PAL.dim, weight: 600 }));
  }
  // top bars over the supports
  const drawnThrough = new Set<number>();
  for (const t of lay.top) {
    const s = t.atSupport;
    const xa = Math.max(c, X[s] - t.lengthLeft);
    const xb = Math.min(L - c, X[s] + inp.supportWidths[s] + t.lengthRight);
    out.push(line(px(xa), yT + cv, px(xb), yT + cv, { stroke: PAL.green, width: 2.8, cap: 'round' }));
    out.push(text(px(X[s] + inp.supportWidths[s] / 2), yT - 30, `${t.n}H${t.dia} T${t.layers === 2 ? ' (2 layers)' : ''}`, { anchor: 'middle', size: 12, fill: PAL.green, weight: 700 }));
    // a bar that reaches the next support runs through the span: say so once, instead of a dimension
    const through = (span: number, len: number) => span >= 0 && span < n && len >= inp.clearSpans[span] - 1e-6;
    const dimOrThrough = (x1: number, x2: number, len: number, span: number) => {
      if (len <= 1) return;
      if (!through(span, len)) out.push(dimH(px(x1), px(x2), yT - 12, `${fmt(len, 0)}`, { size: 11, color: PAL.green }));
      else if (!drawnThrough.has(span)) {
        drawnThrough.add(span);
        out.push(text(px((x1 + x2) / 2), yT - 10, `continuous through span ${span + 1}`, { anchor: 'middle', size: 11, fill: PAL.green }));
      }
    };
    dimOrThrough(xa, X[s], X[s] - xa, s - 1);
    dimOrThrough(X[s] + inp.supportWidths[s], xb, xb - X[s] - inp.supportWidths[s], s);
  }
  for (let i = 0; i < n; i++) out.push(dimH(px(X[i] + inp.supportWidths[i]), px(X[i + 1]), yB + 124, `l_n = ${inp.clearSpans[i]}`, { below: true, size: 11 }));
  out.push(text(W / 2, H - 8, 'Top bar lengths are measured from the face of the support. Links drawn at their spacing. Lengths in mm.', { anchor: 'middle', size: 11, fill: PAL.dim }));
  out.push('</svg>');
  return out.join('');
}
