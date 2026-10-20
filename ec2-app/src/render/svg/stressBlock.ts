// The sketches an exam answer draws beside the bending and cracking calculations:
// section | strains | stress block | forces and lever arm (Figure 3.5), and the elastic cracked section (7.3.4).
import { fmt } from '../../engine/report/format';
import type { CrackedSection, StressBlock } from '../../engine/report/types';
import { arrow, bar, concrete, dimV, line, PAL, panelTitle, poly, rect } from './kit';
import { svgOpen, text } from './util';

const W = 640;
const H = 340;
const Y0 = 64;
const DEPTH = 200; // drawn depth of the section, px

interface Frame {
  /** px from the compression face for a depth in mm, schematic below the neutral axis */
  y: (depthPx: number) => number;
  top: number;
  bottom: number;
}

/**
 * Depths are drawn schematically: the section is DEPTH px deep and d to scale, but the neutral axis is never drawn
 * shallower than 28 px so the stress block stays readable (λ is kept). The sketch says so.
 */
function depths(h: number, d: number, x: number) {
  const k = DEPTH / h;
  const dPx = d * k;
  const xPx = Math.min(Math.max(x * k, 28), 0.62 * dPx);
  return { k, dPx, xPx, scaled: x * k >= 28 };
}

function frame(face: 'bottom' | 'top'): Frame {
  const top = Y0;
  const bottom = Y0 + DEPTH;
  return { top, bottom, y: (p) => (face === 'bottom' ? top + p : bottom - p) };
}

export function stressBlockSvg(b: StressBlock): string {
  const f = frame(b.face);
  const { dPx, xPx, scaled } = depths(b.h, b.d, b.x);
  const sPx = xPx * (b.s / b.x);
  const beam = b.flange !== undefined || b.bw !== undefined;
  const fu = beam ? 'kN' : 'kN/m';
  const out: string[] = [svgOpen(W, H, `Section, strains, stress block and forces: x = ${fmt(b.x, 1)} mm, z = ${fmt(b.z, 1)} mm, F = ${fmt(b.F, 1)} ${fu}`)];
  const compTop = b.face === 'bottom';
  const above = (y: number) => (compTop ? y - 8 : y + 18); // a label beside the compression face, outside the section
  const Fsc = b.comp ? (b.comp.As2 * b.comp.fsc) / 1000 : 0;
  const Fc = b.F - Fsc;

  // ---- section ----
  const sx = b.flange ? 88 : 70;
  const sw = 90;
  out.push(panelTitle(70, 24, compTop ? 'Section (sagging)' : 'Section (hogging)'));
  if (b.flange) {
    // a T: the flange on the compression face, drawn wider than the web (not to scale across)
    const ww = 40;
    const hfPx = Math.max(b.flange.hf * (DEPTH / b.h), 12);
    const wx = sx + (sw - ww) / 2;
    const yf = compTop ? f.top : f.bottom - hfPx;
    out.push(concrete(sx - 12, yf, sw + 24, hfPx, { seed: 4, density: 1.3 }));
    out.push(concrete(wx, compTop ? f.top + hfPx : f.top, ww, DEPTH - hfPx, { seed: 3, density: 1.3 }));
    for (const t of [0.25, 0.5, 0.75]) out.push(bar(wx + ww * t, f.y(dPx), 3.6));
    out.push(text(sx + sw / 2, compTop ? f.top - 8 : f.bottom + 16, `b_eff = ${fmt(b.flange.b, 0)}`, { anchor: 'middle', size: 11.5, fill: PAL.dim }));
    out.push(text(sx + sw / 2, compTop ? f.bottom + 22 : f.top - 8, `b_w = ${fmt(b.flange.bw, 0)}`, { anchor: 'middle', size: 12, fill: PAL.dim }));
  } else {
    const ww = beam ? 56 : sw;
    const wx = sx + (sw - ww) / 2;
    out.push(concrete(wx, f.top, ww, DEPTH, { seed: 3, density: 1.3 }));
    for (const t of [0.2, 0.5, 0.8]) out.push(bar(wx + ww * t, f.y(dPx), beam ? 3.8 : 4.2));
    out.push(text(sx + sw / 2, f.bottom + 22, beam ? `b_w = ${fmt(b.bw ?? 0, 0)}` : 'b = 1000', { anchor: 'middle', size: 12, fill: PAL.dim }));
  }
  if (b.comp) for (const t of [0.35, 0.65]) out.push(bar(sx + sw * t, f.y(b.comp.d2 * (DEPTH / b.h)), 3.2));
  // dimension lines start from the outline actually drawn
  const left = b.flange ? sx - 12 : beam ? sx + (sw - 56) / 2 : sx;
  const right = b.flange ? sx + sw + 12 : beam ? sx + (sw + 56) / 2 : sx + sw;
  out.push(dimV(left - 14, f.top, f.bottom, `h = ${fmt(b.h, 0)}`, { side: 'left', from: left }));
  out.push(dimV(right + 12, f.y(0), f.y(dPx), `d = ${fmt(b.d, 0)}`, { side: 'right', from: right }));

  // neutral axis across every panel
  const yNa = f.y(xPx);
  out.push(line(sx - 4, yNa, W - 14, yNa, { stroke: PAL.faint, width: 0.9, dash: '5 4' }));
  out.push(text(W - 14, yNa + (compTop ? 13 : -5), 'N.A.', { anchor: 'end', size: 10.5, fill: PAL.faint }));

  // ---- strains ----
  const ex = 290;
  const ek = 40 / Math.max(b.epsCu, b.epsS);
  out.push(panelTitle(ex - 26, 24, 'Strains'));
  out.push(line(ex, f.top - 4, ex, f.bottom + 4, { stroke: PAL.ink, width: 1 }));
  out.push(poly([[ex, f.y(0)], [ex - b.epsCu * ek, f.y(0)], [ex, yNa]], { fill: PAL.blueFill, stroke: PAL.blue, width: 1.3 }));
  out.push(poly([[ex, yNa], [ex + b.epsS * ek, f.y(dPx)], [ex, f.y(dPx)]], { fill: PAL.redFill, stroke: PAL.red, width: 1.3 }));
  out.push(text(ex - 2, above(f.y(0)), `ε_cu2 = ${fmt(b.epsCu, 1)} ‰`, { anchor: 'end', size: 12, fill: PAL.blue }));
  out.push(text(ex + b.epsS * ek + 6, f.y(dPx) + 4, `ε_s = ${fmt(b.epsS, 2)} ‰`, { size: 12, fill: PAL.red }));
  // beside a flange the left of the strain axis is crowded: x goes on the right, above the tension strains
  out.push(b.flange ? dimV(ex + 12, f.y(0), yNa, `x = ${fmt(b.x, 1)}`, { side: 'right' }) : dimV(ex - 52, f.y(0), yNa, `x = ${fmt(b.x, 1)}`, { side: 'left' }));

  // ---- stress block ----
  const bx = 470;
  const bw = 44;
  out.push(panelTitle(bx - bw - 8, 24, 'Stresses'));
  out.push(line(bx, f.top - 4, bx, f.bottom + 4, { stroke: PAL.ink, width: 1 }));
  const yS = f.y(sPx);
  out.push(rect(bx - bw, Math.min(f.y(0), yS), bw, Math.abs(yS - f.y(0)), { fill: PAL.greenFill, stroke: PAL.green, width: 1.4 }));
  out.push(text(bx - bw / 2, above(f.y(0)), `ηf_cd = ${fmt(b.etaFcd, 2)}`, { anchor: 'middle', size: 12, fill: PAL.green, weight: 600 }));
  out.push(dimV(bx - bw - 10, f.y(0), yS, `λx = ${fmt(b.s, 1)}`, { side: 'left' }));
  out.push(arrow(bx, f.y(dPx), bx + 30, f.y(dPx), { color: PAL.red, width: 1.6 }));
  out.push(text(bx + 2, f.y(dPx) + (compTop ? 18 : -8), `f_yd = ${fmt(b.fyd, 1)}`, { size: 12, fill: PAL.red }));

  // ---- forces and lever arm ----
  const fx = 584;
  out.push(panelTitle(fx - 16, 24, 'Forces'));
  const yFc = f.y(sPx / 2);
  const yFs = f.y(dPx);
  out.push(arrow(fx + 36, yFc, fx, yFc, { color: PAL.green, width: 2 }));
  out.push(arrow(fx, yFs, fx + 36, yFs, { color: PAL.red, width: 2 }));
  out.push(text(fx + 18, above(yFc), `F_c = ${fmt(Fc, 1)}`, { anchor: 'middle', size: 12, fill: PAL.green, weight: 600 }));
  out.push(text(fx + 18, yFs + (compTop ? 18 : -8), `F_s = ${fmt(b.F, 1)}`, { anchor: 'middle', size: 12, fill: PAL.red, weight: 600 }));
  out.push(dimV(fx - 12, yFc, yFs, `z = ${fmt(b.z, 1)}`, { side: 'left' }));
  if (b.comp) {
    const ySc = f.y(b.comp.d2 * (DEPTH / b.h));
    out.push(arrow(fx + 36, ySc, fx, ySc, { color: PAL.blue, width: 1.6 }));
    out.push(text(fx - 16, ySc + 4, `F_sc = ${fmt(Fsc, 1)}`, { anchor: 'end', size: 11.5, fill: PAL.blue, weight: 600 }));
  }

  const Munit = beam ? 'kNm' : 'kNm/m';
  out.push(text(W / 2, H - 24, b.comp
    ? `Check: M = F_c·z + F_sc(d − d_2) = ${fmt(Fc, 1)} × ${fmt(b.z, 1)}/1000 + ${fmt(Fsc, 1)} × ${fmt(b.d - b.comp.d2, 1)}/1000 = ${fmt((Fc * b.z + Fsc * (b.d - b.comp.d2)) / 1000, 2)} ${Munit}`
    : `Check: M = F·z = ${fmt(b.F, 1)} × ${fmt(b.z, 1)}/1000 = ${fmt((b.F * b.z) / 1000, 2)} ${Munit}`, { anchor: 'middle', size: 12, weight: 600 }));
  out.push(text(W / 2, H - 8, `Lengths in mm, stresses in MPa, forces in ${beam ? 'kN' : 'kN per metre width'}.${scaled ? '' : ' Depths not to scale.'}`, { anchor: 'middle', size: 11, fill: PAL.dim }));
  out.push('</svg>');
  return out.join('');
}

/** The cracked elastic section under the quasi-permanent moment: concrete stress triangle, σ_s and the lever arm d − x/3. */
export function crackedSvg(cs: CrackedSection): string {
  const f = frame(cs.face);
  const k = DEPTH / cs.h;
  const dPx = cs.d * k;
  const xPx = Math.min(Math.max(cs.x * k, 28), 0.7 * dPx);
  const z = cs.d - cs.x / 3;
  const out: string[] = [svgOpen(W, H, `Cracked section ${cs.name}: x = ${fmt(cs.x, 1)} mm, σ_s = ${fmt(cs.sigmaS, 1)} MPa`)];

  const sx = 84;
  const sw = 110;
  out.push(panelTitle(sx, 22, `Cracked section — ${cs.name}`));
  const yNa = f.y(xPx);
  if (cs.flange) {
    // a T: the flange on the compression face, the web below (not to scale across)
    const hfPx = Math.max(cs.flange.hf * k, 12);
    const yf = f.y(0) < f.y(DEPTH) ? f.top : f.bottom - hfPx;
    out.push(concrete(sx + 30, f.top, sw - 60, DEPTH, { seed: 11, density: 1.3 }));
    out.push(concrete(sx - 8, yf, sw + 16, hfPx, { seed: 12, density: 1.3 }));
    out.push(rect(sx + 31, Math.max(yNa, yf + hfPx), sw - 62, Math.max(f.bottom - Math.max(yNa, yf + hfPx) - 1, 0), { fill: '#f7f8f7' }));
    if (xPx < hfPx) out.push(rect(sx - 7, yNa, sw + 14, yf + hfPx - yNa - 1, { fill: '#f7f8f7' }));
    out.push(text(sx + sw / 2, f.top - 6, `b_eff = ${fmt(cs.flange.b, 0)}`, { anchor: 'middle', size: 11.5, fill: PAL.dim }));
  } else {
    out.push(concrete(sx, f.top, sw, DEPTH, { seed: 11, density: 1.3 }));
    // the cracked tension zone is ignored: shade it lighter and show the cracks
    out.push(rect(sx + 1, Math.min(yNa, f.y(DEPTH)), sw - 2, Math.abs(f.y(DEPTH) - yNa) - 1, { fill: '#f7f8f7' }));
  }
  // cracks and bars sit in the web
  const wx0 = cs.flange ? sx + 30 : sx;
  const ww = cs.flange ? sw - 60 : sw;
  for (const t of [0.25, 0.55, 0.8]) {
    const xx = wx0 + ww * t;
    out.push(poly([[xx, f.y(DEPTH)], [xx + 3, f.y(DEPTH * 0.85)], [xx - 2, f.y(DEPTH * 0.7)], [xx + 2, f.y(xPx + 10)]], { stroke: PAL.dim, width: 0.9, close: false }));
  }
  for (const t of [0.18, 0.5, 0.82]) out.push(bar(wx0 + ww * t, f.y(dPx), cs.flange ? 3.6 : 4.2));
  out.push(dimV(sx - 16, f.top, f.bottom, `h = ${fmt(cs.h, 0)}`, { side: 'left', from: sx }));
  out.push(dimV(sx + sw + 14, f.y(0), yNa, `x = ${fmt(cs.x, 1)}`, { side: 'right', from: sx + sw }));
  out.push(line(sx - 6, yNa, W - 30, yNa, { stroke: PAL.faint, width: 0.9, dash: '5 4' }));

  const ex = 380;
  out.push(panelTitle(ex - 40, 22, 'Stresses (elastic)'));
  out.push(line(ex, f.top - 6, ex, f.bottom + 6, { stroke: PAL.ink, width: 1 }));
  out.push(poly([[ex, f.y(0)], [ex - 52, f.y(0)], [ex, yNa]], { fill: PAL.greenFill, stroke: PAL.green, width: 1.3 }));
  out.push(text(ex - 26, f.y(0) + (cs.face === 'bottom' ? -6 : 16), 'σ_c', { anchor: 'middle', size: 12, fill: PAL.green, weight: 600 }));
  out.push(arrow(ex, f.y(dPx), ex + 46, f.y(dPx), { color: PAL.red, width: 1.6 }));
  out.push(text(ex + 50, f.y(dPx) + 4, `σ_s = ${fmt(cs.sigmaS, 1)} MPa`, { size: 12, fill: PAL.red, weight: 600 }));

  const fx = 548;
  out.push(panelTitle(fx - 20, 22, 'Lever arm'));
  const yC = f.y(xPx / 3);
  out.push(arrow(fx + 34, yC, fx, yC, { color: PAL.green, width: 2 }));
  out.push(arrow(fx, f.y(dPx), fx + 34, f.y(dPx), { color: PAL.red, width: 2 }));
  out.push(dimV(fx - 10, yC, f.y(dPx), `d − x/3 = ${fmt(z, 1)}`, { side: 'left' }));

  out.push(text(W / 2, H - 12, cs.bw !== undefined
    ? `M_qp = ${fmt(cs.M, 2)} kNm on A_s = ${fmt(cs.As, 1)} mm² (b_w = ${fmt(cs.bw, 0)}). Tension concrete ignored. Lengths in mm.`
    : `M_qp = ${fmt(cs.M, 2)} kNm/m on A_s = ${fmt(cs.As, 1)} mm²/m. Tension concrete ignored. Lengths in mm.`, { anchor: 'middle', size: 11, fill: PAL.dim }));
  out.push('</svg>');
  return out.join('');
}
