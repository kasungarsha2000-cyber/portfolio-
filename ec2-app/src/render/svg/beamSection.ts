// Beam cross-section drawn to scale: the concrete (rectangle, T or L), the link loop(s), the main bars in their layers,
// the bars on the other face, and the dimensions an exam answer puts on the sketch.
import type { BeamSectionDesign } from '../../engine/beam/types';
import { fmt } from '../../engine/report/format';
import { bar, concrete, dimH, dimV, leader, PAL, poly } from './kit';
import { c, svgOpen, text } from './util';

const LEFT = 170;
const RIGHT = 350;
const TOP = 108;
const BOTTOM = 96;
/** widest flange drawn before it is shown broken, px */
const MAX_W = 460;

/** A rounded rectangle path (the link loop), centre line. */
function loop(x1: number, y1: number, x2: number, y2: number, r: number, width: number, color: string): string {
  const rr = Math.min(r, (x2 - x1) / 2, (y2 - y1) / 2);
  const d = `M ${c(x1 + rr)} ${c(y1)} L ${c(x2 - rr)} ${c(y1)} Q ${c(x2)} ${c(y1)} ${c(x2)} ${c(y1 + rr)} L ${c(x2)} ${c(y2 - rr)} Q ${c(x2)} ${c(y2)} ${c(x2 - rr)} ${c(y2)} L ${c(x1 + rr)} ${c(y2)} Q ${c(x1)} ${c(y2)} ${c(x1)} ${c(y2 - rr)} L ${c(x1)} ${c(y1 + rr)} Q ${c(x1)} ${c(y1)} ${c(x1 + rr)} ${c(y1)} Z`;
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${c(width)}" stroke-linejoin="round"/>`;
}

const evenly = (a: number, b: number, n: number) => (n <= 1 ? [(a + b) / 2] : Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1)));

export function beamSectionSvg(s: BeamSectionDesign, cnom: number, link: { dia: number; legs: number; spacing: number }): string {
  const g = s.section;
  const { h, bw } = g;
  const flanged = g.shape !== 'rect' && g.hf > 0;
  const spanFlange = flanged && g.beff > bw + 1e-9;
  const k = Math.min(250 / h, 190 / bw);
  const wPx = bw * k;
  // the flange: to scale (b_eff) for a span; short broken stubs over a support, where only the web works
  const outstand = spanFlange ? ((g.beff - bw) / (g.shape === 'T' ? 2 : 1)) * k : Math.min(1.2 * wPx, 140);
  const maxOut = g.shape === 'T' ? (MAX_W - wPx) / 2 : MAX_W - wPx;
  const outPx = flanged ? Math.min(outstand, maxOut) : 0;
  const broken = flanged && (!spanFlange || outstand > maxOut + 0.5);
  const leftOut = g.shape === 'T' ? outPx : 0;
  const rightOut = flanged ? outPx : 0;
  const x0 = LEFT + leftOut; // web left face
  const x1 = x0 + wPx; // web right face
  const yT = TOP;
  const yB = TOP + h * k;
  const hfPx = flanged ? g.hf * k : 0;
  const W = x1 + rightOut + RIGHT;
  const H = yB + BOTTOM;
  const bottomTension = s.face === 'bottom';
  const kind = g.shape === 'rect' ? 'Rectangular beam' : `${g.shape}-beam`;
  const out: string[] = [svgOpen(W, H, `${s.name}: ${s.bars.n}H${s.bars.dia}, b_w = ${bw} mm, h = ${h} mm, c_nom = ${fmt(cnom, 0)} mm`)];
  out.push(text(20, 26, s.name, { size: 18, weight: 700 }));
  out.push(text(20, 50, `${kind}${flanged ? (spanFlange ? ', flange in compression' : ', flange in tension (web width used)') : ''}`, { size: 14.5, fill: PAL.dim }));

  // concrete: fill both parts without outlines, then one outline around the T/L/rectangle
  const fl = x0 - leftOut;
  const fr = x1 + rightOut;
  out.push(concrete(x0, yT, wPx, yB - yT, { seed: 31, outline: false, density: 1.2 }));
  if (flanged) out.push(concrete(fl, yT, fr - fl, hfPx, { seed: 32, outline: false, density: 1.2 }));
  const outline: [number, number][] = flanged
    ? [[fl, yT], [fr, yT], [fr, yT + hfPx], [x1, yT + hfPx], [x1, yB], [x0, yB], [x0, yT + hfPx], [fl, yT + hfPx]]
    : [[x0, yT], [x1, yT], [x1, yB], [x0, yB]];
  out.push(poly(outline, { stroke: PAL.concreteEdge, width: 1.6 }));
  if (broken) {
    const zig = (x: number) => poly([[x, yT - 4], [x, yT + hfPx * 0.35], [x + 5, yT + hfPx * 0.5], [x - 5, yT + hfPx * 0.62], [x, yT + hfPx * 0.75], [x, yT + hfPx + 4]], { stroke: PAL.concreteEdge, width: 1.4, close: false });
    if (leftOut > 0) out.push(poly([[fl - 1, yT - 1], [fl + 6, yT - 1], [fl + 6, yT + hfPx + 1], [fl - 1, yT + hfPx + 1]], { fill: '#ffffff' }), zig(fl + 6));
    out.push(poly([[fr - 6, yT - 1], [fr + 1, yT - 1], [fr + 1, yT + hfPx + 1], [fr - 6, yT + hfPx + 1]], { fill: '#ffffff' }), zig(fr - 6));
  }

  // links: centre line at c_nom + φ_w/2 inside the faces (the top of the loop is under the top surface, in the flange)
  const ci = (cnom + link.dia / 2) * k;
  const lw = Math.max(link.dia * k, 1.6);
  out.push(loop(x0 + ci, yT + ci, x1 - ci, yB - ci, 2 * link.dia * k + lw, lw, PAL.dim));
  const side = (cnom + link.dia) * k;
  // main (tension) bars: the outer layer, then the second layer at the vertical gap implied by d
  const r = Math.max((s.bars.dia / 2) * k, 2.6);
  const outerDist = (cnom + link.dia + s.bars.dia / 2) * k; // tension face to the outer layer
  const yFromTension = (px: number) => (bottomTension ? yB - px : yT + px);
  const xs = evenly(x0 + side + r, x1 - side - r, s.bars.perLayer);
  const yOuter = yFromTension(outerDist);
  for (const x of xs) out.push(bar(x, yOuter, r));
  const n2 = s.bars.n - s.bars.perLayer;
  let ySecond = yOuter;
  if (s.bars.layers === 2 && n2 > 0) {
    // centroid shift e = (h − c_nom − φ_w − φ/2) − d, and e = n₂ v / n
    const e = h - cnom - link.dia - s.bars.dia / 2 - s.d;
    const v = Math.max((e * s.bars.n) / n2, s.bars.dia + 20);
    ySecond = yFromTension(outerDist + v * k);
    for (const x of evenly(x0 + side + r, x1 - side - r, n2)) out.push(bar(x, ySecond, r));
  }
  // the bars on the other face: hangers or compression bars
  const rc = Math.max((s.comp.dia / 2) * k, 2.4);
  const compDist = (cnom + link.dia + s.comp.dia / 2) * k;
  const yComp = bottomTension ? yT + compDist : yB - compDist;
  const xsC = evenly(x0 + side + rc, x1 - side - rc, s.comp.n);
  for (const x of xsC) out.push(bar(x, yComp, rc));
  // inner link for four legs: around the inner bars of the outer layer
  if (link.legs === 4) {
    const xa = xs.length >= 4 ? xs[1] - r - lw / 2 : x0 + wPx / 3;
    const xb = xs.length >= 4 ? xs[xs.length - 2] + r + lw / 2 : x1 - wPx / 3;
    out.push(loop(xa, yT + ci, xb, yB - ci, 2 * link.dia * k + lw, lw, PAL.dim));
  }

  // bar marks
  const tFace = bottomTension ? 'B' : 'T';
  const cFace = bottomTension ? 'T' : 'B';
  const compRole = s.comp.used ? 'compression' : bottomTension ? 'hangers' : 'bottom bars';
  // labels in a column right of the section, clear of the c_nom dimension at the face and of d further out
  const xr = fr + 40;
  const away = bottomTension ? -1 : 1; // from the tension face towards the middle
  out.push(leader(xs[xs.length - 1], yOuter, xr, yOuter + away * 30, `${s.bars.n}H${s.bars.dia} ${tFace}${s.bars.layers === 2 ? ` (2 layers: ${s.bars.perLayer} + ${n2})` : ''}`, { size: 14.5, color: PAL.steel }));
  out.push(leader(xsC[xsC.length - 1], yComp, xr, yComp - away * 14, `${s.comp.n}H${s.comp.dia} ${cFace} (${compRole})`, { size: 14, color: PAL.steel }));
  out.push(leader(x1 - ci, (yT + yB) / 2, xr, (yT + yB) / 2, `H${link.dia} @ ${link.spacing}, ${link.legs} legs`, { size: 14, color: PAL.dim }));

  // dimensions: h and h_f on the left, c_nom at the tension face, d beyond the labels, b_w below, b_eff above
  out.push(dimV(fl - 24, yT, yB, `h = ${h}`, { side: 'left', from: fl, size: 14 }));
  if (flanged) out.push(dimV(fl - 86, yT, yT + hfPx, `h_f = ${g.hf}`, { side: 'left', from: fl, size: 13 }));
  const yCompFace = bottomTension ? yT : yB;
  const yCentroid = s.bars.layers === 2 ? yFromTension((h - s.d) * k) : yOuter;
  out.push(dimV(fr + 270, yCompFace, yCentroid, `d = ${fmt(s.d, 0)}`, { from: fr, size: 14 }));
  const yFace = bottomTension ? yB : yT;
  const yCov = yFromTension(cnom * k);
  out.push(dimV(fr + 16, yFace, yCov, '', { from: bottomTension ? x1 : fr }));
  out.push(text(fr + 22, bottomTension ? yFace + 17 : yFace - 7, `c_nom = ${fmt(cnom, 0)}`, { size: 13, fill: PAL.dim }));
  out.push(dimH(x0, x1, yB + 36, `b_w = ${bw}`, { below: true, from: yB + 4, size: 14 }));
  if (spanFlange) out.push(dimH(fl, fr, yT - 32, `b_eff = ${fmt(g.beff, 0)}${broken ? ' (flange broken)' : ''}`, { from: yT - 4, size: 14 }));
  else if (flanged) out.push(text((fl + fr) / 2, yT - 12, 'flange in tension: the web width b_w is used', { anchor: 'middle', size: 13, fill: PAL.dim }));
  out.push(text(20, H - 12, `Drawn to scale${broken ? ' (flange broken)' : ''}; dimensions in mm.`, { size: 13, fill: PAL.dim }));
  out.push('</svg>');
  return out.join('');
}
