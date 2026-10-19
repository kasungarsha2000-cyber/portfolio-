// Bending moment and shear force diagrams (every case in grey, the two envelopes on top), and plate mid-strip moments.
import type { Envelope } from '../../engine/analysis/arrangements';
import type { PlateResult } from '../../engine/analysis/plate';
import { fmt } from '../../engine/report/format';
import { c, GREEN, GREEN_INK, GREY, INK, LIGHT, svgOpen, text } from './util';

const L = 64;
const R = 24;
const T = 26;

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

/** a value label kept inside the plot */
function valueLabel(f: Frame, x: number, v: number, s: string, above: boolean, side: 'middle' | 'left' | 'right' = 'middle'): string {
  let px = f.x(x);
  let anchor: 'start' | 'middle' | 'end' = side === 'left' ? 'end' : side === 'right' ? 'start' : 'middle';
  if (side === 'left') px -= 5;
  if (side === 'right') px += 5;
  if (anchor === 'middle' && px - 50 < f.left) anchor = 'start';
  if (anchor === 'middle' && px + 50 > f.right) anchor = 'end';
  const py = f.y(v) + (above ? -8 : 18);
  return `<circle cx="${c(f.x(x))}" cy="${c(f.y(v))}" r="3" fill="${INK}"/>` + text(px, py, s, { anchor, size: 12, weight: 600 });
}

export function diagramSvg(env: Envelope, kind: 'M' | 'V', opts: { width: number; height: number; highlight?: { x: number; text: string } }): string {
  const { width, height } = opts;
  const xs = env.x;
  const supportX = env.cases[0].result.supportX;
  const reactions = env.cases[0].result.reactions;
  const n = supportX.length - 1;
  const st = xs.length / n - 1;
  const key = kind;
  const hi = kind === 'M' ? env.Mmax : env.Vmax;
  const lo = kind === 'M' ? env.Mmin : env.Vmin;
  const yBeam = height - 64;
  const f = frame(xs, [hi, lo, ...env.cases.map((k) => k.result[key])], { left: L, right: width - R, top: T + (opts.highlight ? 18 : 0), bottom: yBeam - 22 }, kind === 'M');
  const unit = kind === 'M' ? 'kNm/m' : 'kN/m';
  const out: string[] = [svgOpen(width, height, kind === 'M' ? 'Bending moment diagram, all load cases and envelope' : 'Shear force diagram, all load cases and envelope')];

  // support grid lines, axis, axis title
  supportX.forEach((sx) => out.push(`<line x1="${c(f.x(sx))}" y1="${c(T)}" x2="${c(f.x(sx))}" y2="${c(yBeam)}" stroke="#eef0f2" stroke-width="1"/>`));
  out.push(`<line x1="${c(f.left)}" y1="${c(f.y(0))}" x2="${c(f.right)}" y2="${c(f.y(0))}" stroke="${INK}" stroke-width="1"/>`);
  out.push(text(8, T - 8, kind === 'M' ? `M_Ed (${unit})` : `V_Ed (${unit})`, { size: 12, fill: GREY }));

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
  out.push(`<line x1="${c(f.left)}" y1="${c(yBeam)}" x2="${c(f.right)}" y2="${c(yBeam)}" stroke="${INK}" stroke-width="3"/>`);
  supportX.forEach((sx, s) => {
    const free = (s === 0 || s === n) && reactions[s] === 0;
    if (free) return;
    const px = f.x(sx);
    out.push(`<path d="M ${c(px)} ${c(yBeam + 2)} L ${c(px - 7)} ${c(yBeam + 14)} L ${c(px + 7)} ${c(yBeam + 14)} Z" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`);
    out.push(text(px, yBeam + 29, String.fromCharCode(65 + s), { anchor: 'middle', size: 12, fill: GREY, weight: 600 }));
  });

  // span dimensions (effective spans between the analysis support lines)
  const yDim = yBeam + 42;
  out.push(`<line x1="${c(f.x(supportX[0]))}" y1="${c(yDim)}" x2="${c(f.x(supportX[n]))}" y2="${c(yDim)}" stroke="${GREY}" stroke-width="1"/>`);
  supportX.forEach((sx) => out.push(`<line x1="${c(f.x(sx))}" y1="${c(yDim - 5)}" x2="${c(f.x(sx))}" y2="${c(yDim + 5)}" stroke="${GREY}" stroke-width="1"/>`));
  for (let i = 0; i < n; i++)
    out.push(text((f.x(supportX[i]) + f.x(supportX[i + 1])) / 2, yDim + 16, `Span ${i + 1}: ${fmt((supportX[i + 1] - supportX[i]) / 1000, 2)} m`, { anchor: 'middle', size: 11.5, fill: GREY }));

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
  out.push(`<line x1="${c(f.left)}" y1="${c(f.y(0))}" x2="${c(f.right)}" y2="${c(f.y(0))}" stroke="${INK}" stroke-width="1"/>`);
  out.push(polyline(f, pos, vals, INK, 2));
  out.push(`<line x1="${c(f.left)}" y1="${c(f.y(avg))}" x2="${c(f.right)}" y2="${c(f.y(avg))}" stroke="${GREEN_INK}" stroke-width="1.5" stroke-dasharray="5 4"/>`);
  out.push(text(f.right, f.y(avg) - 6, `V_Ed = ${fmt(avg / 1e3, 2)} kN/m (largest value averaged over 1 m)`, { anchor: 'end', size: 12, fill: GREEN_INK, weight: 700 }));
  let iMax = 0;
  vals.forEach((v, i) => { if (v > vals[iMax]) iMax = i; });
  out.push(valueLabel(f, pos[iMax], vals[iMax], `peak ${fmt(vals[iMax] / 1e3, 2)} kN/m`, false));
  out.push(`<line x1="${c(f.left)}" y1="${c(yBase)}" x2="${c(f.right)}" y2="${c(yBase)}" stroke="${INK}" stroke-width="3"/>`);
  out.push(text(f.left, yBase + 18, '0', { size: 11, fill: GREY, anchor: 'middle' }), text(f.right, yBase + 18, `${fmt(len / 1000, 2)} m`, { size: 11, fill: GREY, anchor: 'middle' }));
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
    const bottom = (k + 1) * half - 22;
    const vals = s.m.map((v) => v * 1e3); // Nmm/mm → Nmm per m width
    const f = frame(s.pos, [vals], { left: L, right: width - R, top, bottom }, true);
    out.push(text(8, top - 10, `${s.title} (kNm/m)`, { size: 12, fill: GREY, weight: 600 }));
    out.push(`<line x1="${c(f.left)}" y1="${c(f.y(0))}" x2="${c(f.right)}" y2="${c(f.y(0))}" stroke="${INK}" stroke-width="1"/>`);
    out.push(polyline(f, s.pos, vals, k === 0 ? INK : GREEN, 2));
    let iMax = 0;
    let iMin = 0;
    vals.forEach((v, i) => { if (v > vals[iMax]) iMax = i; if (v < vals[iMin]) iMin = i; });
    if (vals[iMax] > 1e-6) out.push(valueLabel(f, s.pos[iMax], vals[iMax], `${fmt(vals[iMax] / 1e6, 2)} kNm/m`, false));
    if (vals[iMin] < -1e-6) out.push(valueLabel(f, s.pos[iMin], vals[iMin], `${fmt(vals[iMin] / 1e6, 2)} kNm/m`, true, iMin === 0 ? 'right' : 'left'));
    out.push(text(f.left, bottom + 16, '0', { size: 11, fill: GREY, anchor: 'middle' }), text(f.right, bottom + 16, s.end, { size: 11, fill: GREY, anchor: 'middle' }));
  });
  out.push('</svg>');
  return out.join('');
}
