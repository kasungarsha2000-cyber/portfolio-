// Column cross-section and elevation, as on a reinforcement drawing. The section is drawn as EN 1992-1-1 Figure 5.8:
// h along the y axis (across the sheet) and b along z (up the sheet), so bending about z acts across h.
import { linkLevels } from '../../engine/column/detailing';
import type { ColumnResult } from '../../engine/column/types';
import { fmt } from '../../engine/report/format';
import { arrow, bar, concrete, dimH, dimV, leader, line, PAL, rect } from './kit';
import { c, svgOpen, text } from './util';

/** A rounded rectangle path (the link loop), centre line. */
function loop(x1: number, y1: number, x2: number, y2: number, r: number, width: number, color: string): string {
  const rr = Math.min(r, (x2 - x1) / 2, (y2 - y1) / 2);
  const d = `M ${c(x1 + rr)} ${c(y1)} L ${c(x2 - rr)} ${c(y1)} Q ${c(x2)} ${c(y1)} ${c(x2)} ${c(y1 + rr)} L ${c(x2)} ${c(y2 - rr)} Q ${c(x2)} ${c(y2)} ${c(x2 - rr)} ${c(y2)} L ${c(x1 + rr)} ${c(y2)} Q ${c(x1)} ${c(y2)} ${c(x1)} ${c(y2 - rr)} L ${c(x1)} ${c(y1 + rr)} Q ${c(x1)} ${c(y1)} ${c(x1 + rr)} ${c(y1)} Z`;
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${c(width)}" stroke-linejoin="round"/>`;
}

export function columnSectionSvg(r: ColumnResult): string {
  const L = r.layout;
  const { b, h, cnom } = L;
  const { dia, n, nb, nh } = L.bars;
  const t = L.link.dia;
  const k = Math.min(330 / h, 250 / b);
  const LEFT = 130;
  const TOP = 104;
  const x0 = LEFT;
  const x1 = x0 + h * k;
  const y0 = TOP;
  const y1 = y0 + b * k;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const W = x1 + 330;
  const H = y1 + 124;
  const X = (y: number) => cx + y * k;
  const Y = (z: number) => cy - z * k;
  const out: string[] = [svgOpen(W, H, `Column section ${b} × ${h} mm with ${n}H${dia}, H${t} links, c_nom = ${fmt(cnom, 0)} mm`)];
  out.push(text(20, 28, 'Column section', { size: 18, weight: 700 }));
  out.push(text(20, 52, `b × h = ${b} × ${h} mm; ${n}H${dia}, A_s,prov = ${fmt(L.bars.AsProv, 0)} mm²`, { size: 14.5, fill: PAL.dim }));

  out.push(concrete(x0, y0, x1 - x0, y1 - y0, { seed: 41, density: 1.2 }));
  // principal axes (Figure 5.8)
  out.push(line(x0 - 22, cy, x1 + 26, cy, { stroke: PAL.faint, width: 0.8, dash: '10 3 2 3' }), arrow(x1 + 18, cy, x1 + 34, cy, { color: PAL.faint, width: 0.8, size: 6 }));
  out.push(text(x1 + 38, cy + 4, 'y', { size: 14, fill: PAL.dim }));
  out.push(line(cx, y1 + 20, cx, y0 - 24, { stroke: PAL.faint, width: 0.8, dash: '10 3 2 3' }), arrow(cx, y0 - 16, cx, y0 - 32, { color: PAL.faint, width: 0.8, size: 6 }));
  out.push(text(cx + 6, y0 - 30, 'z', { size: 14, fill: PAL.dim }));

  // link on its centre line, then the cross-ties
  const ci = (cnom + t / 2) * k;
  const lw = Math.max(t * k, 1.6);
  out.push(loop(x0 + ci, y0 + ci, x1 - ci, y1 - ci, 2 * t * k + lw, lw, PAL.dim));
  const rb = Math.max((dia / 2) * k, 2.6);
  const Ybar = h / 2 - (cnom + t + dia / 2);
  const Zbar = b / 2 - (cnom + t + dia / 2);
  const tieDone = new Set<string>();
  for (const p of L.bars.at) {
    if (!p.restrained) continue;
    const onB = Math.abs(Math.abs(p.y) - Ybar) < 1e-6 && Math.abs(Math.abs(p.z) - Zbar) > 1e-6; // middle bar of a b-face
    const onH = Math.abs(Math.abs(p.z) - Zbar) < 1e-6 && Math.abs(Math.abs(p.y) - Ybar) > 1e-6; // middle bar of an h-face
    if (onB && !tieDone.has(`z${p.z.toFixed(3)}`)) {
      tieDone.add(`z${p.z.toFixed(3)}`);
      const yy = Y(p.z) - rb - lw / 2;
      out.push(line(x0 + ci, yy, x1 - ci, yy, { stroke: PAL.dim, width: lw }), line(x0 + ci, yy, x0 + ci + 7, yy + 7, { stroke: PAL.dim, width: lw }), line(x1 - ci, yy, x1 - ci - 7, yy + 7, { stroke: PAL.dim, width: lw }));
    }
    if (onH && !tieDone.has(`y${p.y.toFixed(3)}`)) {
      tieDone.add(`y${p.y.toFixed(3)}`);
      const xx = X(p.y) + rb + lw / 2;
      out.push(line(xx, y0 + ci, xx, y1 - ci, { stroke: PAL.dim, width: lw }), line(xx, y0 + ci, xx - 7, y0 + ci + 7, { stroke: PAL.dim, width: lw }), line(xx, y1 - ci, xx - 7, y1 - ci - 7, { stroke: PAL.dim, width: lw }));
    }
  }
  for (const p of L.bars.at) out.push(bar(X(p.y), Y(p.z), rb));

  // marks: a column of labels to the right of the section
  const xr = x1 + 52;
  out.push(leader(X(Ybar), Y(Zbar), xr, y0 + 30, `${n}H${dia} (${nb} per b-face, ${nh} per h-face)`, { size: 14.5, color: PAL.steel }));
  out.push(leader(x1 - ci, cy + (y1 - cy) * 0.55, xr, cy + 16, `H${t} links @ ${L.link.spacing} (${L.link.spacingEnd} at the ends)`, { size: 14, color: PAL.dim }));
  if (L.link.ties) out.push(text(xr + 3, cy + 40, `${L.link.ties} cross-tie${L.link.ties > 1 ? 's' : ''} at every link`, { size: 14, fill: PAL.dim }));

  // dimensions
  out.push(dimH(x0, x1, y1 + 36, `h = ${h}`, { below: true, from: y1 + 4, size: 14 }));
  out.push(dimV(x0 - 30, y0, y1, `b = ${b}`, { side: 'left', from: x0, size: 14 }));
  out.push(dimV(x1 + 14, y0, y0 + cnom * k, '', { from: x1 }));
  out.push(text(x1 + 20, y0 - 8, `c_nom = ${fmt(cnom, 0)}`, { size: 13, fill: PAL.dim }));
  out.push(text(20, H - 30, 'Drawn to scale; dimensions in mm. Axes as EN 1992-1-1 Figure 5.8:', { size: 13, fill: PAL.dim }));
  out.push(text(20, H - 12, 'bending about z acts across h, about y across b.', { size: 13, fill: PAL.dim }));
  out.push('</svg>');
  return out.join('');
}

/** The column between two floors: the bars, the lap over the starter bars, and the links closed up near the floors. */
export function columnElevationSvg(r: ColumnResult): string {
  const L = r.layout;
  const { l, h } = L;
  const ts = 200; // floor thickness drawn (schematic)
  const stub = 250; // column drawn above and below the floors
  const total = l + 2 * ts + 2 * stub;
  const ky = 420 / total;
  const kx = Math.max(ky, 110 / h);
  const TOP = 76;
  const XC = 250;
  const colL = XC - (h * kx) / 2;
  const colR = XC + (h * kx) / 2;
  const slabL = colL - 110;
  const slabR = colR + 110;
  const yAt = (z: number) => TOP + (total - z) * ky; // z measured up from the bottom of the drawing
  const zBase = stub + ts; // top of the floor below = bottom of the clear height
  const out: string[] = [svgOpen(700, TOP + total * ky + 84, `Column elevation, clear height ${l} mm, ${L.bars.n}H${L.bars.dia}, links H${L.link.dia}`)];
  out.push(text(20, 26, 'Column elevation', { size: 18, weight: 700 }));
  out.push(text(20, 52, `Clear height l = ${l} mm between the floors; drawn across h, not to scale across.`, { size: 14.5, fill: PAL.dim }));

  // concrete: column stub below, floor, column, floor, stub above
  out.push(concrete(colL, yAt(stub), colR - colL, stub * ky, { seed: 51, outline: false }));
  out.push(concrete(slabL, yAt(zBase), slabR - slabL, ts * ky, { seed: 52, outline: false }));
  out.push(concrete(colL, yAt(zBase + l), colR - colL, l * ky, { seed: 53, outline: false }));
  out.push(concrete(slabL, yAt(zBase + l + ts), slabR - slabL, ts * ky, { seed: 54, outline: false }));
  out.push(concrete(colL, yAt(total), colR - colL, stub * ky, { seed: 55, outline: false }));
  const edge = { stroke: PAL.concreteEdge, width: 1.4 };
  out.push(line(colL, yAt(0), colL, yAt(stub), edge), line(colR, yAt(0), colR, yAt(stub), edge));
  out.push(rect(slabL, yAt(zBase), slabR - slabL, ts * ky, { stroke: PAL.concreteEdge, width: 1.4 }));
  out.push(line(colL, yAt(zBase), colL, yAt(zBase + l), edge), line(colR, yAt(zBase), colR, yAt(zBase + l), edge));
  out.push(rect(slabL, yAt(zBase + l + ts), slabR - slabL, ts * ky, { stroke: PAL.concreteEdge, width: 1.4 }));
  out.push(line(colL, yAt(total - stub), colL, yAt(total), edge), line(colR, yAt(total - stub), colR, yAt(total), edge));
  // broken ends
  for (const z of [0, total]) out.push(line(colL - 6, yAt(z), colR + 6, yAt(z), { stroke: PAL.concreteEdge, width: 1, dash: '6 3' }));

  // bars: starter bars from below lapped with the column bars above the floor
  const cover = (L.cnom + L.link.dia + L.bars.dia / 2) * kx;
  const bw = Math.max(L.bars.dia * kx * 0.5, 2.2);
  const xs = [colL + cover, colR - cover];
  const zLapTop = zBase + L.lap;
  for (const x of xs) {
    const inward = x < XC ? 1 : -1;
    out.push(line(x, yAt(0), x, yAt(zLapTop), { stroke: PAL.steel, width: bw }));
    out.push(line(x + inward * (bw + 1), yAt(zBase), x + inward * (bw + 1), yAt(total), { stroke: PAL.steel, width: bw }));
  }

  // links
  const levels = linkLevels({ l, spacing: L.link.spacing, spacingEnd: L.link.spacingEnd, endZone: L.link.endZone, bottomZone: L.link.bottomZone });
  for (const z of levels) out.push(`<g data-link="1">${line(colL + cover * 0.55, yAt(zBase + z), colR - cover * 0.55, yAt(zBase + z), { stroke: PAL.dim, width: 1.1 })}</g>`);

  // dimensions: clear height and the link zones on the right, the lap on the left
  const xd = slabR + 26;
  out.push(dimV(xd + 146, yAt(zBase), yAt(zBase + l), `l = ${l}`, { from: slabR, size: 14 }));
  const zones: [number, number, string][] = [
    [0, L.link.bottomZone, `H${L.link.dia} @ ${L.link.spacingEnd}`],
    [L.link.bottomZone, l - L.link.endZone, `H${L.link.dia} @ ${L.link.spacing}`],
    [l - L.link.endZone, l, `H${L.link.dia} @ ${L.link.spacingEnd}`],
  ];
  for (const [z1, z2, label] of zones) if (z2 - z1 > 1) out.push(dimV(xd, yAt(zBase + z1), yAt(zBase + z2), `${label} (${fmt(z2 - z1, 0)})`, { size: 13 }));
  out.push(dimV(colL - 34, yAt(zBase), yAt(zLapTop), `lap ${fmt(L.lap, 0)}`, { side: 'left', from: colL, size: 13 }));
  out.push(text(slabL, yAt(stub) + 16, 'floor below', { size: 13, fill: PAL.dim }));
  out.push(text(slabL, yAt(zBase + l + ts) - 6, 'floor above', { size: 13, fill: PAL.dim }));
  out.push(text(20, TOP + total * ky + 46, `Links close to ${L.link.spacingEnd} mm over ${fmt(L.link.endZone, 0)} mm below the floor above and over ${fmt(L.link.bottomZone, 0)} mm`, { size: 13, fill: PAL.dim }));
  out.push(text(20, TOP + total * ky + 66, 'above the floor below (9.5.3(4)); dimensions in mm.', { size: 13, fill: PAL.dim }));
  out.push('</svg>');
  return out.join('');
}
