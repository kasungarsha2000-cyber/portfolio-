// 1 m strip cross-section at a fixed scale: concrete, main bars at their spacing, distribution bars, h / d / c_nom.
import { fmt } from '../../engine/report/format';
import type { SectionDesign } from '../../engine/slab/types';
import { c, GREY, INK, svgOpen, text } from './util';

const K = 0.6; // px per mm
const EXT = 50; // concrete drawn 50 mm past each side of the 1 m strip, with break lines
const LEFT = 100;
const RIGHT = 124;
const TOP = 70;
const BOTTOM = 66;

export const barLabel = (s: SectionDesign, layer: 1 | 2) => `H${s.dia} @ ${s.spacing} ${s.face === 'bottom' ? 'B' : 'T'}${layer}`;

/** Is the main layer the inner one (a two-way panel's long-span bars)? */
export const isInnerLayer = (s: SectionDesign, h: number, cnom: number) => h - s.d > cnom + s.dia / 2 + 0.5;

function vDim(x: number, y1: number, y2: number): string {
  const t = (y: number) => `<line x1="${c(x - 5)}" y1="${c(y)}" x2="${c(x + 5)}" y2="${c(y)}" stroke="${GREY}" stroke-width="1"/>`;
  return `<line x1="${c(x)}" y1="${c(y1)}" x2="${c(x)}" y2="${c(y2)}" stroke="${GREY}" stroke-width="1"/>${t(y1)}${t(y2)}`;
}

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
  out.push(text(LEFT, 24, s.name, { size: 17, weight: 700 }));
  out.push(text(LEFT, 50, label, { size: 16, weight: 700 }));
  const crossName = opts.crossBars === 'other-direction' ? 'Bars in the other direction' : 'Distribution bars';
  if (s.secondary.dia > 0) out.push(text(LEFT + 150, 50, `${crossName} H${s.secondary.dia} @ ${s.secondary.spacing}`, { size: 15, fill: GREY }));

  // concrete with break lines at both ends
  const zig = (x: number, down: boolean) => {
    const pts = [[x, 0.38], [x + 6, 0.46], [x - 6, 0.54], [x, 0.62]].map(([px, f]) => `${c(px)} ${c(yT + f * (yB - yT))}`);
    return (down ? pts : pts.reverse()).join(' L ');
  };
  out.push(`<path d="M ${c(xa)} ${c(yT)} L ${c(xb)} ${c(yT)} L ${zig(xb, true)} L ${c(xb)} ${c(yB)} L ${c(xa)} ${c(yB)} L ${zig(xa, false)} Z" fill="#f3f4f6" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`);

  // distribution bars (a line in the plane of the section)
  if (s.secondary.dia > 0) {
    const ds = inner ? cnom + s.secondary.dia / 2 : e + s.dia / 2 + s.secondary.dia / 2;
    out.push(`<line x1="${c(xa + 8)}" y1="${c(fromTension(ds))}" x2="${c(xb - 8)}" y2="${c(fromTension(ds))}" stroke="${INK}" stroke-width="${c(Math.max(s.secondary.dia * K, 2.5))}" stroke-linecap="round"/>`);
  }

  // main bars at their spacing across the 1 m strip
  const n = Math.floor(1000 / s.spacing) + 1;
  const start = (1000 - (n - 1) * s.spacing) / 2;
  const yBar = fromTension(e);
  const r = Math.max((s.dia / 2) * K, 3);
  for (let i = 0; i < n; i++) out.push(`<circle cx="${c(x0 + (start + i * s.spacing) * K)}" cy="${c(yBar)}" r="${c(r)}" fill="${INK}"/>`);

  // h on the left
  out.push(vDim(xa - 24, yT, yB), text(xa - 34, (yT + yB) / 2 + 5, `h = ${h}`, { anchor: 'end', size: 15 }));
  // d (compression face to bar centre) and c_nom (tension face to the outer bar) on the right
  const xd = xb + 26;
  const yComp = bottom ? yT : yB;
  out.push(vDim(xd, yComp, yBar), text(xd + 10, (yComp + yBar) / 2 + 5, `d = ${fmt(s.d, 0)}`, { size: 15 }));
  const yFace = bottom ? yB : yT;
  const yCover = fromTension(cnom);
  out.push(vDim(xd, yFace, yCover), text(xd + 10, (yFace + yCover) / 2 + 5, `c_nom = ${cnom}`, { size: 14, fill: GREY }));

  // the 1 m strip
  const yw = yB + 28;
  out.push(
    `<line x1="${c(x0)}" y1="${c(yw)}" x2="${c(x0 + 1000 * K)}" y2="${c(yw)}" stroke="${GREY}" stroke-width="1"/>`,
    `<line x1="${c(x0)}" y1="${c(yw - 5)}" x2="${c(x0)}" y2="${c(yw + 5)}" stroke="${GREY}" stroke-width="1"/>`,
    `<line x1="${c(x0 + 1000 * K)}" y1="${c(yw - 5)}" x2="${c(x0 + 1000 * K)}" y2="${c(yw + 5)}" stroke="${GREY}" stroke-width="1"/>`,
    text(x0 + 500 * K, yw + 22, '1000 mm strip (dimensions in mm)', { anchor: 'middle', size: 14, fill: GREY }),
  );
  out.push('</svg>');
  return out.join('');
}
