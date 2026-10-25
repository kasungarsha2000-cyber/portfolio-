// Column sketches for the calc sheet: the buckled shape and effective length, the moments along the column,
// the N–M interaction diagram and the biaxial interaction curve of (5.39).
import type { AxisRestraint, ColumnAxisDesign } from '../../engine/column/types';
import { fmt } from '../../engine/report/format';
import { arrow, dimV, fixedWall, hatch, line, PAL, pin, poly, rect } from './kit';
import { c, svgOpen, text } from './util';

/** Round step for axis ticks: 1, 2 or 5 times a power of ten, about `n` ticks over the span. */
function niceStep(span: number, n = 5): number {
  const raw = Math.max(span, 1e-9) / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}

type EndKind = 'pin' | 'fixed' | 'free' | 'spring';

/** End conditions and buckled shape for a restraint: shape(t) with t from 0 (bottom) to 1 (top), lateral offset 0–1. */
function endsOf(r: AxisRestraint): { bottom: EndKind; top: EndKind; sway: boolean; shape: (t: number) => number } {
  if (r.mode === 'k') {
    return r.braced
      ? { bottom: 'spring', top: 'spring', sway: false, shape: (t) => Math.sin(Math.PI * t) }
      : { bottom: 'spring', top: 'spring', sway: true, shape: (t) => (1 - Math.cos(Math.PI * t)) / 2 };
  }
  switch (r.case) {
    case 'a': return { bottom: 'pin', top: 'pin', sway: false, shape: (t) => Math.sin(Math.PI * t) };
    case 'b': return { bottom: 'fixed', top: 'free', sway: true, shape: (t) => 1 - Math.cos((Math.PI * t) / 2) };
    case 'c': return { bottom: 'fixed', top: 'pin', sway: false, shape: (t) => Math.sin(1.43 * Math.PI * t) * (1 - t) * 1.5 };
    case 'd': return { bottom: 'fixed', top: 'fixed', sway: false, shape: (t) => (1 - Math.cos(2 * Math.PI * t)) / 2 };
    default: return { bottom: 'fixed', top: 'fixed', sway: true, shape: (t) => (1 - Math.cos(Math.PI * t)) / 2 };
  }
}

/** Buckled shape of the column with its end restraints, the clear height l and the effective length l0. */
export function effectiveLengthSvg(a: { l: number; l0: number; restraint: AxisRestraint; axis: 'z' | 'y'; braced: boolean }): string {
  const W = 520;
  const Hc = 300;
  const TOP = 70;
  const XC = 170;
  const yB = TOP + Hc;
  const yT = TOP;
  const e = endsOf(a.restraint);
  const out: string[] = [svgOpen(W, yB + 80, `Buckled shape about ${a.axis}: l = ${a.l} mm, l0 = ${fmt(a.l0, 0)} mm`)];
  out.push(text(20, 26, `Effective length about ${a.axis}`, { size: 16, weight: 700 }));
  out.push(text(20, 48, `${a.braced ? 'Braced: the ends do not move sideways.' : 'Unbraced: the top can sway.'}`, { size: 13, fill: PAL.dim }));
  // the column, straight, then buckled
  out.push(line(XC, yB, XC, yT, { stroke: PAL.faint, width: 6, cap: 'butt' }));
  const pts: [number, number][] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    pts.push([XC + 46 * e.shape(t), yB - Hc * t]);
  }
  out.push(poly(pts, { stroke: PAL.green, width: 2.2, close: false }));
  const end = (kind: EndKind, y: number, top: boolean) => {
    if (kind === 'pin') return top ? poly([[XC, y], [XC - 9, y - 12], [XC + 9, y - 12]], { fill: '#fff', stroke: PAL.ink, width: 1.3 }) + hatch(XC - 12, y - 12, XC + 12, y - 12, { side: 'above', step: 5, len: 5 }) : pin(XC, y);
    if (kind === 'fixed') return hatch(XC - 24, y, XC + 24, y, { side: top ? 'above' : 'below', step: 5, len: 6 });
    if (kind === 'spring') {
      const s = top ? -1 : 1;
      const zig: [number, number][] = [[XC - 26, y], [XC - 20, y + 6 * s], [XC - 14, y - 6 * s], [XC - 8, y + 6 * s], [XC - 2, y]];
      return hatch(XC - 34, y + 10 * s, XC - 34, y - 10 * s, { side: 'left', step: 4, len: 5 }) + poly([[XC - 34, y], ...zig], { stroke: PAL.ink, width: 1.2, close: false }) + text(XC - 40, y + (top ? -10 : 20), top ? 'k₁' : 'k₂', { anchor: 'end', size: 12, fill: PAL.dim });
    }
    return '';
  };
  out.push(end(e.bottom, yB, false), end(e.top, yT, true));
  if (!e.sway) out.push(fixedWall(XC + 70, yT - 10, yT + 10, 'left'), line(XC + 2, yT, XC + 70, yT, { stroke: PAL.dim, width: 0.8, dash: '3 3' }));
  else out.push(arrow(XC + 50, yT - 14, XC + 86, yT - 14, { color: PAL.amber, width: 1.4 }), text(XC + 92, yT - 10, 'sway', { size: 12, fill: PAL.amber }));
  out.push(dimV(XC - 70, yB, yT, `l = ${a.l}`, { side: 'left', from: XC - 10 }));
  if (a.l0 <= a.l + 1e-6) {
    const half = (Hc * a.l0) / a.l / 2;
    const ym = (yB + yT) / 2;
    out.push(dimV(XC + 130, ym + half, ym - half, `l₀ = ${fmt(a.l0, 0)}`, { from: XC + 50 }));
  } else out.push(text(XC + 110, (yB + yT) / 2, `l₀ = ${fmt(a.l0, 0)} (${fmt(a.l0 / a.l, 2)} l)`, { size: 13, fill: PAL.green, weight: 700 }));
  out.push(text(20, yB + 54, 'l₀ is the length of the pin-ended column with the same buckling load (5.8.1).', { size: 11, fill: PAL.dim }));
  out.push('</svg>');
  return out.join('');
}

/** The first order moments along the column (imperfection included), the second order moment, and M_Ed. kNm. */
export function momentSketchSvg(d: ColumnAxisDesign, ends: { top: number; bottom: number }): string {
  const W = 560;
  const Hc = 280;
  const TOP = 74;
  const XC = 200;
  const yB = TOP + Hc;
  const yT = TOP;
  const topLarger = Math.abs(ends.top) >= Math.abs(ends.bottom);
  const mTop = (topLarger ? d.M02 : d.M01) / 1e6;
  const mBot = (topLarger ? d.M01 : d.M02) / 1e6;
  const m2 = d.M2 / 1e6;
  // second order: largest at mid-height when braced, at the end with M02 when unbraced
  const second = (t: number) => (d.braced ? m2 * Math.sin(Math.PI * t) : m2 * (topLarger ? t : 1 - t));
  const first = (t: number) => mBot + (mTop - mBot) * t;
  const maxAbs = Math.max(1e-6, ...Array.from({ length: 21 }, (_, i) => Math.max(Math.abs(first(i / 20)), Math.abs(first(i / 20) + Math.sign(first(i / 20) || 1) * second(i / 20)))));
  const k = 150 / maxAbs;
  const X = (m: number) => XC + m * k;
  const Yt = (t: number) => yB - Hc * t;
  const out: string[] = [svgOpen(W, yB + 84, `Moments along the column about ${d.axis}: M_Ed = ${fmt(d.MEd / 1e6, 2)} kNm`)];
  out.push(text(20, 26, `Moments along the column about ${d.axis}`, { size: 16, weight: 700 }));
  out.push(text(20, 48, `${d.braced ? 'Braced' : 'Unbraced'}${d.slender ? ', slender: M₂ added' : ', short: no second order moment'}.`, { size: 13, fill: PAL.dim }));
  out.push(line(XC, yB + 10, XC, yT - 10, { stroke: PAL.ink, width: 1.4 }));
  // first order
  const fPts: [number, number][] = [[XC, yB], ...Array.from({ length: 21 }, (_, i) => [X(first(i / 20)), Yt(i / 20)] as [number, number]), [XC, yT]];
  out.push(poly(fPts, { fill: PAL.blueFill, stroke: PAL.blue, width: 1.4 }));
  // first + second order
  if (d.slender && m2 > 0) {
    const sPts: [number, number][] = Array.from({ length: 41 }, (_, i) => {
      const t = i / 40;
      const f = first(t);
      return [X(f + (f >= 0 ? 1 : -1) * second(t)), Yt(t)];
    });
    out.push(poly(sPts, { stroke: PAL.green, width: 2, close: false, dash: '6 3' }));
  }
  const lab = (t: number, m: number, s: string, color: string) => text(X(m) + (m >= 0 ? 8 : -8), Yt(t) + 4, s, { anchor: m >= 0 ? 'start' : 'end', size: 12, fill: color });
  out.push(lab(1, mTop, `${topLarger ? 'M₀₂' : 'M₀₁'} = ${fmt(mTop, 1)}`, PAL.blue));
  out.push(lab(0, mBot, `${topLarger ? 'M₀₁' : 'M₀₂'} = ${fmt(mBot, 1)}`, PAL.blue));
  if (d.braced && d.slender) out.push(lab(0.5, d.M0e / 1e6 + m2, `M₀ₑ + M₂ = ${fmt((d.M0e + d.M2) / 1e6, 1)}`, PAL.green));
  if (!d.braced && d.slender) out.push(text(XC + 10, (topLarger ? yT : yB) + (topLarger ? -10 : 22), `M₀₂ + M₂ = ${fmt((d.M02 + d.M2) / 1e6, 1)}`, { size: 12, fill: PAL.green }));
  out.push(rect(20, yB + 30, 12, 8, { fill: PAL.blueFill, stroke: PAL.blue }), text(38, yB + 38, 'first order, with e_i', { size: 11.5, fill: PAL.dim }));
  if (d.slender) out.push(line(190, yB + 34, 214, yB + 34, { stroke: PAL.green, width: 2, dash: '6 3' }), text(220, yB + 38, 'with the second order moment', { size: 11.5, fill: PAL.dim }));
  out.push(text(20, yB + 62, `M_Ed = ${fmt(d.MEd / 1e6, 2)} kNm (${d.governs === 'e0' ? 'the minimum N_Ed·e₀' : d.governs === 'M02' ? 'the end moment M₀₂' : d.governs === 'M0e+M2' ? 'at mid-height' : 'at the end, with M₂'}); kNm, drawn to scale.`, { size: 12, fill: PAL.ink, weight: 600 }));
  out.push('</svg>');
  return out.join('');
}

/** N–M interaction diagram for one direction (compression up), the design point and M_Rd at N_Ed. */
export function interactionSvg(d: ColumnAxisDesign, NEd: number): string {
  const W = 600;
  const H = 400;
  const L = 78;
  const R = 150;
  const T = 60;
  const B = 56;
  const pts = d.curve;
  const MEd = d.MEd / 1e6;
  const MRd = d.MRd / 1e6;
  const Nmin = Math.min(0, ...pts.map((p) => p.N));
  const Nmax = Math.max(NEd, ...pts.map((p) => p.N)) * 1.08;
  const Mmax = Math.max(MEd, ...pts.map((p) => p.M)) * 1.15 || 1;
  const x = (m: number) => L + (m / Mmax) * (W - L - R);
  const y = (n: number) => T + ((Nmax - n) / (Nmax - Nmin || 1)) * (H - T - B);
  const out: string[] = [svgOpen(W, H, `N–M interaction about ${d.axis}: M_Rd = ${fmt(MRd, 1)} kNm at N_Ed = ${fmt(NEd, 0)} kN`)];
  out.push(text(20, 24, `N–M interaction about ${d.axis}`, { size: 16, weight: 700 }));
  out.push(text(20, 44, `Section resistance by strain compatibility (6.1), bars as provided; depth ${d.depth} mm.`, { size: 12, fill: PAL.dim }));
  // grid and ticks
  const sN = niceStep(Nmax - Nmin);
  for (let n = Math.ceil(Nmin / sN) * sN; n <= Nmax; n += sN) {
    out.push(line(L, y(n), W - R, y(n), { stroke: n === 0 ? PAL.ink : '#e5e7eb', width: n === 0 ? 1 : 0.7 }));
    out.push(text(L - 6, y(n) + 4, fmt(n, 0), { anchor: 'end', size: 10.5, fill: PAL.dim }));
  }
  const sM = niceStep(Mmax);
  for (let m = 0; m <= Mmax; m += sM) {
    out.push(line(x(m), T, x(m), H - B, { stroke: m === 0 ? PAL.ink : '#e5e7eb', width: m === 0 ? 1 : 0.7 }));
    out.push(text(x(m), H - B + 16, fmt(m, 0), { anchor: 'middle', size: 10.5, fill: PAL.dim }));
  }
  out.push(text((L + W - R) / 2, H - 12, 'M (kNm)', { anchor: 'middle', size: 12, fill: PAL.dim }));
  out.push(text(20, T - 2, 'N (kN)', { size: 12, fill: PAL.dim }));
  // the curve, closed along the N axis
  const poly1: [number, number][] = [[x(0), y(pts[0].N)], ...pts.map((p) => [x(Math.max(p.M, 0)), y(p.N)] as [number, number]), [x(0), y(pts[pts.length - 1].N)]];
  out.push(poly(poly1, { fill: PAL.greenSoft, stroke: PAL.green, width: 2 }));
  // N_Ed across the plot with its label in the right margin; the design point labelled above the line, M_Rd below it,
  // each on the side of its point that has room
  const yN = y(NEd);
  out.push(line(x(0), yN, W - R, yN, { stroke: PAL.dim, width: 1, dash: '5 3' }));
  out.push(text(W - R + 8, yN + 4, `N_Ed = ${fmt(NEd, 0)}`, { size: 11.5, fill: PAL.dim }));
  const room = (px: number) => (px - L > 130 ? 'end' : 'start');
  if (MRd > 0) {
    const side = W - R - x(MRd) > 130 ? 'start' : 'end';
    out.push(`<circle cx="${c(x(MRd))}" cy="${c(yN)}" r="4.5" fill="${PAL.green}"/>`, text(x(MRd) + (side === 'start' ? 8 : -8), yN + 20, `M_Rd,${d.axis} = ${fmt(MRd, 1)}`, { anchor: side, size: 12, fill: PAL.green, weight: 700 }));
  }
  const ok = MEd <= MRd + 1e-6;
  const sideE = room(x(MEd));
  out.push(`<circle cx="${c(x(MEd))}" cy="${c(yN)}" r="5" fill="#fff" stroke="${ok ? PAL.blue : PAL.red}" stroke-width="2.2"/>`);
  out.push(text(x(MEd) + (sideE === 'start' ? 8 : -8), yN - 10, `M_Ed,${d.axis} = ${fmt(MEd, 1)}`, { anchor: sideE, size: 12, fill: ok ? PAL.blue : PAL.red, weight: 700 }));
  out.push(text(W - R + 12, H - B - 22, 'green: resistance', { size: 11, fill: PAL.green }), text(W - R + 12, H - B - 6, `${ok ? 'blue' : 'red'}: design point`, { size: 11, fill: ok ? PAL.blue : PAL.red }));
  out.push('</svg>');
  return out.join('');
}

/** The (5.39) curve (x^a + y^a = 1) with the design point x = M_Edz/M_Rdz, y = M_Edy/M_Rdy. */
export function biaxialSvg(a: { a: number; x: number; y: number }): string {
  const S = 260;
  const L = 80;
  const T = 60;
  const W = 560;
  const H = T + S + 70;
  const X = (v: number) => L + v * S;
  const Y = (v: number) => T + S - v * S;
  const out: string[] = [svgOpen(W, H, `Biaxial interaction with exponent a = ${fmt(a.a, 2)}`)];
  out.push(text(20, 24, 'Biaxial interaction (5.39)', { size: 16, weight: 700 }));
  out.push(text(20, 44, `Exponent a = ${fmt(a.a, 2)}; inside the curve the column passes.`, { size: 12, fill: PAL.dim }));
  for (let i = 0; i <= 4; i++) {
    const v = i / 4;
    out.push(line(X(v), T, X(v), T + S, { stroke: '#e5e7eb', width: 0.7 }), line(L, Y(v), L + S, Y(v), { stroke: '#e5e7eb', width: 0.7 }));
    out.push(text(X(v), T + S + 16, fmt(v, 2), { anchor: 'middle', size: 10.5, fill: PAL.dim }), text(L - 6, Y(v) + 4, fmt(v, 2), { anchor: 'end', size: 10.5, fill: PAL.dim }));
  }
  const curve: [number, number][] = [[X(0), Y(0)]];
  for (let i = 0; i <= 60; i++) {
    const u = i / 60;
    curve.push([X(u), Y((1 - u ** a.a) ** (1 / a.a))]);
  }
  out.push(poly(curve, { fill: PAL.greenSoft, stroke: PAL.green, width: 2 }));
  out.push(line(L, T, L, T + S, { stroke: PAL.ink }), line(L, T + S, L + S, T + S, { stroke: PAL.ink }));
  const ok = a.x ** a.a + a.y ** a.a <= 1 + 1e-9;
  const px = Math.min(a.x, 1.2);
  const py = Math.min(a.y, 1.2);
  out.push(`<circle cx="${c(X(px))}" cy="${c(Y(py))}" r="5" fill="#fff" stroke="${ok ? PAL.blue : PAL.red}" stroke-width="2.2"/>`);
  out.push(text(X(px) + 9, Y(py) - 7, `(${fmt(a.x, 2)}, ${fmt(a.y, 2)})`, { size: 12, fill: ok ? PAL.blue : PAL.red, weight: 700 }));
  out.push(text(L + S / 2, T + S + 36, 'M_Edz / M_Rdz', { anchor: 'middle', size: 12, fill: PAL.dim }));
  out.push(text(L + S + 30, T + 20, 'vertical: M_Edy / M_Rdy', { size: 12, fill: PAL.dim }));
  out.push('</svg>');
  return out.join('');
}
