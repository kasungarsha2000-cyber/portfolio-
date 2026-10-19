// Bending moment and shear force diagrams (every case in grey, the two envelopes on top), and plate mid-strip moments.
import type { Envelope } from '../../engine/analysis/arrangements';
import type { PlateResult } from '../../engine/analysis/plate';
import { fmt } from '../../engine/report/format';
import { c, GREEN, GREY, INK, LIGHT, svgOpen, text } from './util';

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

export function diagramSvg(env: Envelope, kind: 'M' | 'V', opts: { width: number; height: number }): string {
  const { width, height } = opts;
  const xs = env.x;
  const supportX = env.cases[0].result.supportX;
  const reactions = env.cases[0].result.reactions;
  const n = supportX.length - 1;
  const st = xs.length / n - 1;
  const key = kind;
  const hi = kind === 'M' ? env.Mmax : env.Vmax;
  const lo = kind === 'M' ? env.Mmin : env.Vmin;
  const yBeam = height - 34;
  const f = frame(xs, [hi, lo, ...env.cases.map((k) => k.result[key])], { left: L, right: width - R, top: T, bottom: yBeam - 22 }, kind === 'M');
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
