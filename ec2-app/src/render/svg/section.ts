// 1 m strip cross-section at a fixed scale: stippled concrete with break lines, main bars at their spacing, the cross bars,
// and h / d / c_nom dimensioned with ticks.
import { fmt } from '../../engine/report/format';
import type { SectionDesign } from '../../engine/slab/types';
import { bar, concrete, dimH, dimV, leader, PAL, poly } from './kit';
import { c, svgOpen, text } from './util';

const K = 0.42; // px per mm
const EXT = 50; // concrete drawn 50 mm past each side of the 1 m strip, with break lines
const LEFT = 104;
const RIGHT = 190;
const TOP = 100;
const BOTTOM = 82;

export const barLabel = (s: SectionDesign, layer: 1 | 2) => `H${s.dia} @ ${s.spacing} ${s.face === 'bottom' ? 'B' : 'T'}${layer}`;

/** Is the main layer the inner one (a two-way panel's long-span bars)? */
export const isInnerLayer = (s: SectionDesign, h: number, cnom: number) => h - s.d > cnom + s.dia / 2 + 0.5;

export function sectionSvg(s: SectionDesign, h: number, cnom: number, opts: { crossBars?: 'distribution' | 'other-direction' } = {}): string {
  const xa = LEFT;
  const x0 = xa + EXT * K; // start of the 1 m strip
  const xb = x0 + (1000 + EXT) * K;
  const yT = TOP;
  const yB = TOP + h * K;
  const W = xb + RIGHT;
  const H = yB + BOTTOM;
  const bottom = s.face === 'bottom';
  const e = h - s.d; // tension face to main bar centre
  const inner = isInnerLayer(s, h, cnom);
  const layer: 1 | 2 = inner ? 2 : 1;
  const fromTension = (dist: number) => (bottom ? yB - dist * K : yT + dist * K);
  const label = barLabel(s, layer);
  const out: string[] = [svgOpen(W, H, `${s.name}: ${label}, h = ${h} mm, d = ${fmt(s.d, 0)} mm, c_nom = ${cnom} mm`)];

  // titles
  out.push(text(LEFT, 26, s.name, { size: 18, weight: 700 }));
  const crossName = opts.crossBars === 'other-direction' ? 'Bars in the other direction' : 'Distribution bars';
  out.push(text(LEFT, 50, s.secondary.dia > 0 ? `${crossName} H${s.secondary.dia} @ ${s.secondary.spacing}` : 'Main bars only', { size: 14.5, fill: PAL.dim }));

  // concrete: stipple inside, then the outline with a break line at each end
  out.push(concrete(xa + 9, yT, xb - xa - 18, yB - yT, { seed: 21, outline: false, density: 1.2 }));
  out.push(`<path d="M ${c(xa)} ${c(yT)} L ${c(xa + 9)} ${c(yT)} L ${c(xa + 9)} ${c(yB)} L ${c(xa)} ${c(yB)} Z M ${c(xb - 9)} ${c(yT)} L ${c(xb)} ${c(yT)} L ${c(xb)} ${c(yB)} L ${c(xb - 9)} ${c(yB)} Z" fill="${PAL.concrete}"/>`);
  const zig = (x: number) => {
    const ys = [0, 0.38, 0.46, 0.54, 0.62, 1].map((f) => yT + f * (yB - yT));
    const xs = [x, x, x + 6, x - 6, x, x];
    return poly(xs.map((px, i) => [px, ys[i]] as [number, number]), { stroke: PAL.concreteEdge, width: 1.6, close: false });
  };
  out.push(`<path d="M ${c(xa)} ${c(yT)} L ${c(xb)} ${c(yT)} M ${c(xa)} ${c(yB)} L ${c(xb)} ${c(yB)}" stroke="${PAL.concreteEdge}" stroke-width="1.6"/>`);
  out.push(zig(xa), zig(xb));

  // cross bars (a line in the plane of the section)
  if (s.secondary.dia > 0) {
    const ds = inner ? cnom + s.secondary.dia / 2 : e + s.dia / 2 + s.secondary.dia / 2;
    out.push(`<line x1="${c(xa + 14)}" y1="${c(fromTension(ds))}" x2="${c(xb - 14)}" y2="${c(fromTension(ds))}" stroke="#4b5563" stroke-width="${c(Math.max(s.secondary.dia * K, 2.5))}" stroke-linecap="round"/>`);
  }

  // main bars at their spacing across the 1 m strip
  const n = Math.floor(1000 / s.spacing) + 1;
  const start = (1000 - (n - 1) * s.spacing) / 2;
  const yBar = fromTension(e);
  const r = Math.max((s.dia / 2) * K, 3);
  for (let i = 0; i < n; i++) out.push(bar(x0 + (start + i * s.spacing) * K, yBar, r));
  // the bar mark, with a leader from the first bar
  const xFirst = x0 + start * K;
  const yLabel = yT - 22;
  out.push(leader(xFirst, yBar, xFirst + 26, yLabel, label, { size: 15, color: PAL.steel }));

  // h on the left; d and c_nom on the right
  out.push(dimV(xa - 22, yT, yB, `h = ${h}`, { side: 'left', from: xa, size: 14 }));
  const xd = xb + 22;
  const yComp = bottom ? yT : yB;
  out.push(dimV(xd, yComp, yBar, `d = ${fmt(s.d, 0)}`, { from: xb, size: 14 }));
  const yFace = bottom ? yB : yT;
  const yCover = fromTension(cnom);
  out.push(dimV(xd + 72, yFace, yCover, `c_nom = ${cnom}`, { from: xb, size: 13 }));

  // the 1 m strip and the bar spacing
  const yw = yB + 54;
  out.push(dimH(x0, x0 + 1000 * K, yw, '1000 mm strip', { below: true, size: 14 }));
  if (n > 1) out.push(dimH(xFirst, xFirst + s.spacing * K, yB + 14, `s = ${s.spacing}`, { below: true, size: 13 }));
  out.push('</svg>');
  return out.join('');
}
