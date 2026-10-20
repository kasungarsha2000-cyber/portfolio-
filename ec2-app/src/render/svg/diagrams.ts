// Bending moment and shear force diagrams drawn as a textbook does: every case in grey, the envelopes on top, the area
// between the axis and the governing envelope shaded and hatched; plate mid-strip moments and edge reactions alike.
import type { Envelope } from '../../engine/analysis/arrangements';
import type { EndSupport } from '../../engine/analysis/beam';
import type { PlateResult } from '../../engine/analysis/plate';
import { fmt } from '../../engine/report/format';
import { dimH, fixedWall, line, pin, rect, roller } from './kit';
import { c, GREEN, GREEN_INK, GREY, INK, LIGHT, svgOpen, text } from './util';

const L = 64;
const R = 24;
const T = 26;
const FILL = '#ecfdf3';
const HATCH = '#a7e3bd';

interface Frame {
  x: (v: number) => number;
  y: (v: number) => number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** sagging moments plotted below the axis (tension side); shear positive up */
function frame(xs: number[], series: number[][], box: { left: number; right: number; top: number; bottom: number }, saggingDown: boolean): Frame {
  const xmin = xs[0];
  const xmax = xs[xs.length - 1];
  let vmin = 0;
  let vmax = 0;
  for (const s of series) for (const v of s) { if (v < vmin) vmin = v; if (v > vmax) vmax = v; }
  if (vmax - vmin < 1e-9) { vmax = 1; vmin = -1; }
  const pad = 0.12 * (vmax - vmin);
  vmax += vmax > 0 ? pad : 0;
  vmin -= vmin < 0 ? pad : 0;
  const ph = box.bottom - box.top;
  return {
    ...box,
    x: (v) => box.left + ((v - xmin) / (xmax - xmin || 1)) * (box.right - box.left),
    y: saggingDown ? (v) => box.top + ((v - vmin) / (vmax - vmin)) * ph : (v) => box.top + ((vmax - v) / (vmax - vmin)) * ph,
  };
}

const polyline = (f: Frame, xs: number[], vs: number[], stroke: string, width: number) =>
  `<polyline points="${xs.map((x, i) => `${c(f.x(x))},${c(f.y(vs[i]))}`).join(' ')}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"/>`;

/** The area between the axis and a curve, closed on the axis at both ends (breaks at jumps stay inside the curve). */
const area = (f: Frame, xs: number[], vs: number[]) =>
  `<path d="M ${c(f.x(xs[0]))} ${c(f.y(0))} ${xs.map((x, i) => `L ${c(f.x(x))} ${c(f.y(vs[i]))}`).join(' ')} L ${c(f.x(xs[xs.length - 1]))} ${c(f.y(0))} Z" fill="${FILL}" stroke="none"/>`;

/** Vertical hatching from the axis to the governing curve, every ~9 px, as hand-drawn diagrams are shaded. */
function hatching(f: Frame, xs: number[], hi: number[], lo: number[]): string {
  const out: string[] = [];
  const step = 9;
  let last = -Infinity;
  for (let i = 0; i < xs.length; i++) {
    const px = f.x(xs[i]);
    if (px - last < step) continue;
    last = px;
    const v = Math.abs(hi[i]) >= Math.abs(lo[i]) ? hi[i] : lo[i];
    if (Math.abs(f.y(v) - f.y(0)) > 2) out.push(line(px, f.y(0), px, f.y(v), { stroke: HATCH, width: 0.8 }));
  }
  return out.join('');
}

/** A value label on a white backing so it stays readable over the hatching, kept inside the plot. */
function valueLabel(f: Frame, x: number, v: number, s: string, above: boolean, side: 'middle' | 'left' | 'right' = 'middle'): string {
  const w = 6.6 * s.length + 8;
  let px = f.x(x);
  if (side === 'left') px -= w / 2 + 6;
  if (side === 'right') px += w / 2 + 6;
  px = Math.min(Math.max(px, f.left + w / 2), f.right - w / 2);
  const py = f.y(v) + (above ? -10 : 20);
  return `<circle cx="${c(f.x(x))}" cy="${c(f.y(v))}" r="3.2" fill="${INK}"/>`
    + rect(px - w / 2, py - 12, w, 16, { fill: '#ffffff', rx: 3 })
    + text(px, py, s, { anchor: 'middle', size: 12, weight: 700 });
}

export function diagramSvg(env: Envelope, kind: 'M' | 'V', opts: { width: number; height: number; highlight?: { x: number; text: string }; ends?: { left: EndSupport; right: EndSupport }; units?: 'strip' | 'member' }): string {
  const { width, height } = opts;
  const xs = env.x;
  const supportX = env.cases[0].result.supportX;
  const reactions = env.cases[0].result.reactions;
  const n = supportX.length - 1;
  const st = xs.length / n - 1;
  const key = kind;
  const hi = kind === 'M' ? env.Mmax : env.Vmax;
  const lo = kind === 'M' ? env.Mmin : env.Vmin;
  const yBeam = height - 70;
  const f = frame(xs, [hi, lo, ...env.cases.map((k) => k.result[key])], { left: L, right: width - R, top: T + (opts.highlight ? 20 : 0), bottom: yBeam - 26 }, kind === 'M');
  const member = opts.units === 'member';
  const unit = kind === 'M' ? (member ? 'kNm' : 'kNm/m') : member ? 'kN' : 'kN/m';
  const out: string[] = [svgOpen(width, height, kind === 'M' ? 'Bending moment diagram, all load cases and envelope' : 'Shear force diagram, all load cases and envelope')];

  // shaded envelope, support grid lines, axis, axis title
  out.push(area(f, xs, hi), area(f, xs, lo), hatching(f, xs, hi, lo));
  supportX.forEach((sx) => out.push(line(f.x(sx), T, f.x(sx), yBeam, { stroke: '#e5e7eb', width: 1 })));
  out.push(line(f.left, f.y(0), f.right, f.y(0), { stroke: INK, width: 1.1 }));
  out.push(text(8, T - 8, kind === 'M' ? `M_Ed (${unit})` : `V_Ed (${unit})`, { size: 12, fill: GREY }));
  if (kind === 'M') out.push(text(f.right, T - 8, 'sagging plotted below the axis', { anchor: 'end', size: 11, fill: GREY }));

  // every case, then the envelopes
  for (const k of env.cases) out.push(polyline(f, xs, k.result[key], LIGHT, 1));
  out.push(polyline(f, xs, hi, INK, 2), polyline(f, xs, lo, GREEN, 2));

  // governing values
  if (kind === 'M') {
    for (const g of env.spanSagging) if (g.M > 1e-6) out.push(valueLabel(f, g.x, g.M, `${fmt(g.M / 1e6, 2)} ${unit}`, false));
    for (const g of env.supportHogging) if (g.M < -1e-6) out.push(valueLabel(f, supportX[g.support], g.M, `${fmt(g.M / 1e6, 2)} ${unit}`, true));
  } else {
    for (let s = 0; s <= n; s++) {
      if (s > 0) {
        const i = s * (st + 1) - 1;
        if (Math.abs(lo[i]) > 1e-6) out.push(valueLabel(f, xs[i], lo[i], `${fmt(lo[i] / 1e3, 2)} ${unit}`, false, 'left'));
      }
      if (s < n) {
        const i = s * (st + 1);
        if (Math.abs(hi[i]) > 1e-6) out.push(valueLabel(f, xs[i], hi[i], `${fmt(hi[i] / 1e3, 2)} ${unit}`, true, 'right'));
      }
    }
  }

  // the slab strip and its supports
  out.push(rect(f.left, yBeam - 3, f.right - f.left, 6, { fill: '#d1d5db', stroke: INK, width: 1.2 }));
  supportX.forEach((sx, s) => {
    const end = s === 0 ? opts.ends?.left : s === n ? opts.ends?.right : undefined;
    const free = end === 'free' || ((s === 0 || s === n) && reactions[s] === 0);
    if (free) return;
    const px = f.x(sx);
    if (end === 'fixed') out.push(fixedWall(px, yBeam - 14, yBeam + 14, s === 0 ? 'right' : 'left'));
    else if (s > 0 && s < n) out.push(roller(px, yBeam + 3, 12));
    else out.push(pin(px, yBeam + 3, 12));
    out.push(text(px, yBeam + 34, String.fromCharCode(65 + s), { anchor: 'middle', size: 12, fill: GREY, weight: 700 }));
  });

  // span dimensions (effective spans between the analysis support lines)
  for (let i = 0; i < n; i++)
    out.push(dimH(f.x(supportX[i]), f.x(supportX[i + 1]), yBeam + 46, `Span ${i + 1}: ${fmt((supportX[i + 1] - supportX[i]) / 1000, 2)} m`, { below: true, size: 11.5 }));

  if (opts.highlight) out.push(highlightMark(f, opts.highlight, T, yBeam));
  out.push('</svg>');
  return out.join('');
}

/** A dashed line and a label marking the value a calculation uses. */
function highlightMark(f: Frame, h: { x: number; text: string }, top: number, bottom: number): string {
  const px = f.x(h.x);
  const w = 7 * h.text.length + 16;
  const lx = Math.min(Math.max(px - w / 2, f.left), f.right - w);
  return [
    `<line x1="${c(px)}" y1="${c(top + 18)}" x2="${c(px)}" y2="${c(bottom)}" stroke="${GREEN_INK}" stroke-width="1.5" stroke-dasharray="5 4"/>`,
    `<rect x="${c(lx)}" y="${c(top - 2)}" width="${c(w)}" height="20" rx="4" fill="#f0fdf4" stroke="${GREEN_INK}" stroke-width="1"/>`,
    text(lx + w / 2, top + 12, h.text, { anchor: 'middle', size: 12, fill: GREEN_INK, weight: 700 }),
  ].join('');
}

/** Line reaction along one supported edge of a panel (the shear the slab passes to that support), with its 1 m average. */
export function edgeReactionSvg(plate: PlateResult, edge: 'left' | 'right' | 'bottom' | 'top', opts: { width: number; height: number; averaged?: number }): string {
  const { width, height } = opts;
  const e = plate.edgeReaction[edge];
  const vals = e.v.map((v) => v * 1000); // N/mm → N per m
  const pos = e.pos;
  const avg = (opts.averaged ?? plate.summary.design.edgeShear[edge]) * 1000;
  const len = edge === 'left' || edge === 'right' ? plate.y[plate.y.length - 1] : plate.x[plate.x.length - 1];
  const yBase = height - 40;
  const f = frame([0, ...pos, len], [vals, [avg]], { left: L, right: width - R, top: T + 18, bottom: yBase - 10 }, false);
  const out: string[] = [svgOpen(width, height, `Support reaction along the ${edge} edge`)];
  out.push(text(8, T - 8, `Reaction along the ${edge} edge (kN/m)`, { size: 12, fill: GREY }));
  out.push(area(f, pos, vals), hatching(f, pos, vals, vals));
  out.push(line(f.left, f.y(0), f.right, f.y(0), { stroke: INK, width: 1.1 }));
  out.push(polyline(f, pos, vals, INK, 2));
  out.push(`<line x1="${c(f.left)}" y1="${c(f.y(avg))}" x2="${c(f.right)}" y2="${c(f.y(avg))}" stroke="${GREEN_INK}" stroke-width="1.5" stroke-dasharray="5 4"/>`);
  out.push(text(f.right, f.y(avg) - 6, `V_Ed = ${fmt(avg / 1e3, 2)} kN/m (largest value averaged over 1 m)`, { anchor: 'end', size: 12, fill: GREEN_INK, weight: 700 }));
  let iMax = 0;
  vals.forEach((v, i) => { if (v > vals[iMax]) iMax = i; });
  out.push(valueLabel(f, pos[iMax], vals[iMax], `peak ${fmt(vals[iMax] / 1e3, 2)} kN/m`, false));
  out.push(rect(f.left, yBase - 3, f.right - f.left, 6, { fill: '#d1d5db', stroke: INK, width: 1.2 }));
  out.push(text(f.left, yBase + 20, '0', { size: 11, fill: GREY, anchor: 'middle' }), text(f.right, yBase + 20, `${fmt(len / 1000, 2)} m`, { size: 11, fill: GREY, anchor: 'middle' }));
  out.push('</svg>');
  return out.join('');
}

/** Design moments along the two mid-strips of a two-way panel (sagging below the axis). */
export function plateStripSvg(plate: PlateResult, opts: { width: number; height: number }): string {
  const { width, height } = opts;
  const half = height / 2;
  const jm = Math.round((plate.y.length - 1) / 2);
  const im = Math.round((plate.x.length - 1) / 2);
  const strips = [
    { title: 'm_x along the mid-strip y = l_y/2', pos: plate.x, m: plate.mx[jm], end: 'l_x' },
    { title: 'm_y along the mid-strip x = l_x/2', pos: plate.y, m: plate.my.map((row) => row[im]), end: 'l_y' },
  ];
  const out: string[] = [svgOpen(width, height, 'Design moments along the mid-strips of the panel')];
  strips.forEach((s, k) => {
    const top = k * half + T + 18;
    const bottom = (k + 1) * half - 26;
    const vals = s.m.map((v) => v * 1e3); // Nmm/mm → Nmm per m width
    const f = frame(s.pos, [vals], { left: L, right: width - R, top, bottom }, true);
    out.push(text(8, top - 10, `${s.title} (kNm/m)`, { size: 12, fill: GREY, weight: 600 }));
    out.push(area(f, s.pos, vals), hatching(f, s.pos, vals, vals));
    out.push(line(f.left, f.y(0), f.right, f.y(0), { stroke: INK, width: 1.1 }));
    out.push(polyline(f, s.pos, vals, k === 0 ? INK : GREEN, 2));
    let iMax = 0;
    let iMin = 0;
    vals.forEach((v, i) => { if (v > vals[iMax]) iMax = i; if (v < vals[iMin]) iMin = i; });
    if (vals[iMax] > 1e-6) out.push(valueLabel(f, s.pos[iMax], vals[iMax], `${fmt(vals[iMax] / 1e6, 2)} kNm/m`, false));
    if (vals[iMin] < -1e-6) out.push(valueLabel(f, s.pos[iMin], vals[iMin], `${fmt(vals[iMin] / 1e6, 2)} kNm/m`, true, iMin === 0 ? 'right' : 'left'));
    out.push(text(f.left, bottom + 18, '0', { size: 11, fill: GREY, anchor: 'middle' }), text(f.right, bottom + 18, s.end, { size: 11, fill: GREY, anchor: 'middle' }));
  });
  out.push('</svg>');
  return out.join('');
}

