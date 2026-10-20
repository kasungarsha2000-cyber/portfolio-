// VE: EC2-7.4.2(2) (flanged 0.8), EC2-7.1, EC2-7.2, EC2-7.3, EC2-T7.2N, EC2-T7.3N, EC2-7.6N, NDP-EC2-7.3.1(5)
// Beam serviceability: span/depth with the flanged-section rules, and crack control without direct calculation
// (minimum steel with k_c for the web or a flange in tension; bar size or spacing from σ_s of the cracked section).
import { table72, table73 } from '../design/cracking';
import { spanDepthCheck, type SpanDepthResult } from '../design/deflection';
import { ndpBadge } from '../ndp';
import type { Exposure, NdpProfile, SpanDepthSystem } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Ref, Step, Working } from '../report/types';
import { grossSection } from './section';

const R = (clause: string, extra: Partial<Ref> = {}): Ref => ({ doc: 'EN1992-1-1', clause, ...extra });

/**
 * l/d check of a beam span. A flanged span (flange in compression) takes ρ over b_eff h_f + b_w (d − h_f) and
 * the 0.8 factor when b_eff/b_w > 3; a rectangular section (or a cantilever, flange in tension) takes b_w d.
 */
export function beamSpanDepth(
  a: { system: SpanDepthSystem; leff: number; d: number; fck: number; AsReq: number; AsProv: number; As2Req?: number; fyk: number; brittle: boolean; bw: number; beff: number; hf: number },
  p: NdpProfile,
): Calc<SpanDepthResult> {
  const flanged = a.hf > 0 && a.beff > a.bw + 1e-9;
  const area = flanged ? a.beff * a.hf + a.bw * (a.d - a.hf) : a.bw * a.d;
  return spanDepthCheck({
    system: a.system, leff: a.leff, d: a.d, fck: a.fck,
    rhoReq: a.AsReq / area,
    rhoCompReq: a.As2Req ? a.As2Req / area : undefined,
    AsReq: a.AsReq, AsProv: a.AsProv, fyk: a.fyk, brittlePartitions: a.brittle,
    rhoBasis: flanged
      ? { symbolic: 'b_{eff} h_f + b_w (d - h_f)', substituted: `${texNum(a.beff, 0)} \\times ${a.hf} + ${a.bw} \\times (${texNum(a.d, 1)} - ${a.hf})` }
      : { symbolic: 'b_w d', substituted: `${a.bw} \\times ${texNum(a.d, 1)}` },
    flange: flanged ? { beff: a.beff, bw: a.bw } : undefined,
    basis: 'member',
  }, p);
}

export interface BeamCrackResult {
  wmax: number;
  kc: number;
  Act: number;
  AsMin: number;
  x: number;
  sigmaS: number;
  maxDia: number;
  maxSpacing: number;
  ok: boolean;
}

/** k of (7.1): 1.0 up to 300 mm, 0.65 from 800 mm, linear between (web depth, or flange width) */
const kSize = (v: number) => (v <= 300 ? 1.0 : v >= 800 ? 0.65 : 1.0 - (0.35 * (v - 300)) / 500);

/**
 * Crack control of one beam section. face = the tension face; beff = the flange width at this section
 * (in compression for a sagging span, in tension over a support); Mqp in Nmm (sign ignored); spacing = centre
 * spacing of the tension bars.
 */
export function beamCrack(
  a: {
    face: 'bottom' | 'top'; bw: number; h: number; hf: number; beff: number; d: number; As: number; dia: number; spacing: number;
    fctm: number; fyk: number; Mqp: number; Ecm: number; phi: number; exposure: Exposure;
  },
  p: NdpProfile,
): Calc<BeamCrackResult> {
  const { bw, h, d, As, fctm, fyk } = a;
  const flanged = a.hf > 0 && a.beff > bw + 1e-9;
  const hf = flanged ? a.hf : 0;
  const M = Math.abs(a.Mqp);
  const wmax = p.wmax(a.exposure);
  const steps: Step[] = [step({
    id: 'wmax', title: 'Crack width limit', refs: [R('7.3.1(5)', { table: '7.1N' })],
    result: { symbol: 'w_{max}', value: wmax, unit: 'mm', digits: 1 },
    ndp: ndpBadge(p, 'wmax', 'w_{max}', `${wmax} mm (${a.exposure})`),
  })];

  // ---------- minimum steel (7.1): the tension zone of the uncracked section ----------
  const g = grossSection({ shape: flanged ? 'T' : 'rect', bw, h, hf, beff: flanged ? a.beff : bw });
  const y = g.yTop;
  const flangeInTension = flanged && a.face === 'top';
  let kc: number;
  let k: number;
  let Act: number;
  let hcr: number;
  const parts: Working[] = [];
  let note: string;
  if (flangeInTension) {
    // the flange above the neutral axis, stressed from f_ct,eff at the top to 0 at y (7.3)
    const t = Math.min(hf, y);
    const Fcr = a.beff * t * fctm * (y - t / 2) / y;
    Act = a.beff * t;
    kc = Math.max(0.5, (0.9 * Fcr) / (Act * fctm));
    k = kSize(a.beff);
    hcr = y;
    parts.push(
      { latexSymbolic: 'y = \\dfrac{\\sum A_i y_i}{\\sum A_i}', latexSubstituted: `y = \\dfrac{${texNum(a.beff * hf, 0)} \\times ${texNum(hf / 2, 1)} + ${texNum(bw * (h - hf), 0)} \\times ${texNum(hf + (h - hf) / 2, 1)}}{${texNum(g.A, 0)}}`, result: { symbol: 'y', value: y, unit: 'mm', digits: 1 } },
      { latexSymbolic: 'A_{ct} = b_{eff} h_f', latexSubstituted: `A_{ct} = ${texNum(a.beff, 0)} \\times ${texNum(t, 1)}`, result: { symbol: 'A_{ct}', value: Act, unit: 'mm²', digits: 0 } },
      { latexSymbolic: 'F_{cr} = f_{ct,eff}\\,A_{ct}\\,\\dfrac{y - h_f/2}{y}', latexSubstituted: `F_{cr} = ${texNum(fctm, 3)} \\times ${texNum(Act, 0)} \\times \\dfrac{${texNum(y, 1)} - ${texNum(t / 2, 1)}}{${texNum(y, 1)}}`, result: { symbol: 'F_{cr}', value: Fcr / 1000, unit: 'kN', digits: 1 } },
      { latexSymbolic: 'k_c = 0.9\\,\\dfrac{F_{cr}}{A_{ct} f_{ct,eff}} \\ge 0.5', latexSubstituted: `k_c = 0.9 \\times \\dfrac{${texNum(Fcr, 0)}}{${texNum(Act, 0)} \\times ${texNum(fctm, 3)}}${0.9 * Fcr / (Act * fctm) < 0.5 ? ` = ${texNum((0.9 * Fcr) / (Act * fctm), 3)} < 0.5` : ''}`, result: { symbol: 'k_c', value: kc, unit: '', digits: 3 } },
      { result: { symbol: 'k', value: k, unit: '', digits: 3 } },
    );
    note = `The flange is in tension over the support: F_cr is the tension in the flange of the uncracked section at the cracking moment (stress f_ct,eff at the top, 0 at the centroid y). k for a flange ${texNum(a.beff, 0)} mm wide (≤ 300 mm: 1.0; ≥ 800 mm: 0.65).`;
  } else {
    kc = 0.4;
    k = kSize(h);
    // the web below (sagging) or above (hogging, rectangular) the centroid
    const zone = a.face === 'bottom' ? h - y : y;
    Act = bw * zone;
    hcr = zone;
    parts.push(
      ...(flanged ? [{ latexSymbolic: 'y = \\dfrac{\\sum A_i y_i}{\\sum A_i}', latexSubstituted: `y = \\dfrac{${texNum(a.beff * hf, 0)} \\times ${texNum(hf / 2, 1)} + ${texNum(bw * (h - hf), 0)} \\times ${texNum(hf + (h - hf) / 2, 1)}}{${texNum(g.A, 0)}}`, result: { symbol: 'y', value: y, unit: 'mm', digits: 1 } } as Working] : []),
      flanged
        ? { latexSymbolic: 'A_{ct} = b_w (h - y)', latexSubstituted: `A_{ct} = ${bw} \\times (${h} - ${texNum(y, 1)})`, result: { symbol: 'A_{ct}', value: Act, unit: 'mm²', digits: 0 } }
        : { latexSymbolic: 'A_{ct} = b_w h/2', latexSubstituted: `A_{ct} = ${bw} \\times ${h}/2`, result: { symbol: 'A_{ct}', value: Act, unit: 'mm²', digits: 0 } },
      { result: { symbol: 'k', value: k, unit: '', digits: 3 } },
    );
    note = `k_c = 0.4 for the web in bending without axial force (7.2); k for h = ${h} mm (≤ 300 mm: 1.0; ≥ 800 mm: 0.65).`;
  }
  const AsMin = (kc * k * fctm * Act) / fyk;
  const minOk = As >= AsMin - 1e-9;
  steps.push(step({
    id: 'AsMin-crack', title: 'Minimum reinforcement for crack control', refs: [R('7.3.2(2)', { expression: '7.1' }), R('7.3.2(2)', { expression: flangeInTension ? '7.3' : '7.2' })],
    parts,
    latexSymbolic: 'A_{s,min} = \\dfrac{k_c\\,k\\,f_{ct,eff}\\,A_{ct}}{f_{yk}}',
    latexSubstituted: `A_{s,min} = \\dfrac{${texNum(kc, 3)} \\times ${texNum(k, 3)} \\times ${texNum(fctm, 3)} \\times ${texNum(Act, 0)}}{${fyk}}`,
    result: { symbol: 'A_{s,min}', value: AsMin, unit: 'mm²', digits: 1 },
    compare: { latexSymbolic: 'A_{s,prov} \\ge A_{s,min}', latexSubstituted: `${texNum(As, 1)} ${minOk ? '\\ge' : '<'} ${texNum(AsMin, 1)}\\ \\text{mm}^2` },
    status: minOk ? 'pass' : 'fail',
    note: `${note} σ_s = f_yk; f_ct,eff = f_ctm.`,
  }));

  // ---------- cracked elastic section under M_qp ----------
  const Eeff = a.Ecm / (1 + a.phi);
  const aE = 200000 / Eeff;
  // compression flange only for a sagging flanged section
  const b = flanged && a.face === 'bottom' ? a.beff : bw;
  const rho = As / (b * d);
  let x = d * aE * rho * (Math.sqrt(1 + 2 / (aE * rho)) - 1);
  const inWeb = flanged && a.face === 'bottom' && x > hf;
  if (inWeb) {
    // (b_w/2) x² + [(b_eff − b_w) h_f + α_e A_s] x − [(b_eff − b_w) h_f²/2 + α_e A_s d] = 0
    const qa = bw / 2;
    const qb = (b - bw) * hf + aE * As;
    const qc = -((b - bw) * hf * hf / 2 + aE * As * d);
    x = (-qb + Math.sqrt(qb * qb - 4 * qa * qc)) / (2 * qa);
  }
  const Icr = (b * x ** 3) / 3 - (inWeb ? ((b - bw) * (x - hf) ** 3) / 3 : 0) + aE * As * (d - x) ** 2;
  const sigmaS = (aE * M * (d - x)) / Icr;
  steps.push(
    step({
      id: 'Eeff', title: 'Effective modulus for long-term loading', refs: [R('7.4.3(5)', { expression: '7.20' })],
      parts: [{
        latexSymbolic: 'E_{c,eff} = \\dfrac{E_{cm}}{1 + \\varphi(\\infty,t_0)}',
        latexSubstituted: `E_{c,eff} = \\dfrac{${texNum(a.Ecm, 0)}}{1 + ${texNum(a.phi, 2)}}`,
        result: { symbol: 'E_{c,eff}', value: Eeff, unit: 'MPa', digits: 0 },
      }],
      latexSymbolic: '\\alpha_e = E_s/E_{c,eff}',
      latexSubstituted: `\\alpha_e = 200000/${texNum(Eeff, 0)}`,
      result: { symbol: '\\alpha_e', value: aE, unit: '', digits: 2 },
    }),
    inWeb
      ? step({
          id: 'x-cracked', title: 'Neutral axis of the cracked section (in the web)', refs: [R('7.3.4(2)')],
          parts: [{ latexSymbolic: 'b_{eff} h_f (x - h_f/2) + b_w (x - h_f)^2/2 = \\alpha_e A_s (d - x)' }],
          latexSymbolic: 'x = \\dfrac{-B + \\sqrt{B^2 + 4AC}}{2A}',
          latexSubstituted: `x = \\dfrac{-${texNum(qbOf(b, bw, hf, aE, As), 0)} + \\sqrt{${texNum(qbOf(b, bw, hf, aE, As), 0)}^2 + 4 \\times ${texNum(bw / 2, 1)} \\times ${texNum((b - bw) * hf * hf / 2 + aE * As * d, 0)}}}{2 \\times ${texNum(bw / 2, 1)}}`,
          result: { symbol: 'x', value: x, unit: 'mm', digits: 1 },
          note: `A = b_w/2, B = (b_eff − b_w) h_f + α_e A_s, C = (b_eff − b_w) h_f²/2 + α_e A_s d, from first moments of area about the neutral axis (tension concrete ignored). x > h_f = ${hf} mm.`,
        })
      : step({
          id: 'x-cracked', title: 'Neutral axis of the cracked section', refs: [R('7.3.4(2)')],
          parts: [{
            latexSymbolic: '\\rho = \\dfrac{A_s}{b\\,d}',
            latexSubstituted: `\\rho = \\dfrac{${texNum(As, 1)}}{${texNum(b, 0)} \\times ${texNum(d, 1)}}`,
            result: { symbol: '\\rho', value: rho, unit: '', digits: 5 },
          }],
          latexSymbolic: 'x = d\\,\\alpha_e\\rho\\left(\\sqrt{1 + \\dfrac{2}{\\alpha_e\\rho}} - 1\\right)',
          latexSubstituted: `x = ${texNum(d, 1)} \\times ${texNum(aE, 2)} \\times ${texNum(rho, 5)}\\left(\\sqrt{1 + \\dfrac{2}{${texNum(aE * rho, 4)}}} - 1\\right)`,
          result: { symbol: 'x', value: x, unit: 'mm', digits: 1 },
          note: (flanged && a.face === 'bottom' ? `x ≤ h_f = ${hf} mm: the compression zone is in the flange, a rectangle of width b = b_eff. ` : flanged ? 'The compression zone is in the web: b = b_w. ' : '')
            + 'Elastic cracked section, tension concrete ignored.',
        }),
    inWeb
      ? step({
          id: 'sigmaS', title: 'Steel stress under the quasi-permanent load', refs: [R('7.3.3(2)')],
          parts: [{
            latexSymbolic: 'I_{cr} = \\dfrac{b_{eff} x^3}{3} - \\dfrac{(b_{eff} - b_w)(x - h_f)^3}{3} + \\alpha_e A_s (d - x)^2',
            latexSubstituted: `I_{cr} = \\dfrac{${texNum(b, 0)} \\times ${texNum(x, 1)}^3}{3} - \\dfrac{${texNum(b - bw, 0)} \\times ${texNum(x - hf, 1)}^3}{3} + ${texNum(aE, 2)} \\times ${texNum(As, 1)} \\times ${texNum(d - x, 1)}^2`,
            result: { symbol: 'I_{cr}', value: Icr / 1e6, unit: '×10⁶ mm⁴', digits: 1 },
          }],
          latexSymbolic: '\\sigma_s = \\dfrac{\\alpha_e M_{qp} (d - x)}{I_{cr}}',
          latexSubstituted: `\\sigma_s = \\dfrac{${texNum(aE, 2)} \\times ${texNum(M, 0)} \\times (${texNum(d, 1)} - ${texNum(x, 1)})}{${texNum(Icr, 0)}}`,
          result: { symbol: '\\sigma_s', value: sigmaS, unit: 'MPa', digits: 1 },
        })
      : step({
          id: 'sigmaS', title: 'Steel stress under the quasi-permanent load', refs: [R('7.3.3(2)')],
          latexSymbolic: '\\sigma_s = \\dfrac{M_{qp}}{A_s\\,(d - x/3)}',
          latexSubstituted: `\\sigma_s = \\dfrac{${texNum(M, 0)}}{${texNum(As, 1)} \\times (${texNum(d, 1)} - ${texNum(x, 1)}/3)}`,
          result: { symbol: '\\sigma_s', value: sigmaS, unit: 'MPa', digits: 1 },
        }),
  );

  // ---------- bar size or spacing (7.3.3(2)) ----------
  const dStar = table72(sigmaS, wmax);
  const maxDia = dStar * (fctm / 2.9) * (kc * hcr) / (2 * (h - d));
  const maxSpacing = table73(sigmaS, wmax);
  const diaOk = maxDia > 0 && a.dia <= maxDia + 1e-9;
  const spOk = maxSpacing > 0 && a.spacing <= maxSpacing + 1e-9;
  const ok = minOk && (diaOk || spOk);
  steps.push(
    step({
      id: 'maxdia', title: 'Maximum bar diameter (Table 7.2N, adjusted by 7.6N)', refs: [R('7.3.3(2)', { table: '7.2N' }), R('7.3.3(2)', { expression: '7.6N' })],
      parts: [
        { result: { symbol: '\\phi^*_s', value: dStar, unit: 'mm', digits: 1 } },
        { result: { symbol: 'h_{cr}', value: hcr, unit: 'mm', digits: 1 } },
      ],
      latexSymbolic: '\\phi_{s,max} = \\phi^*_s\\,\\dfrac{f_{ct,eff}}{2.9}\\,\\dfrac{k_c h_{cr}}{2(h - d)}',
      latexSubstituted: `\\phi_{s,max} = ${texNum(dStar, 1)} \\times \\dfrac{${texNum(fctm, 3)}}{2.9} \\times \\dfrac{${texNum(kc, 3)} \\times ${texNum(hcr, 1)}}{2(${h} - ${texNum(d, 1)})}`,
      result: { symbol: '\\phi_{s,max}', value: maxDia, unit: 'mm', digits: 1 },
      compare: { latexSymbolic: '\\phi \\le \\phi_{s,max}', latexSubstituted: `${a.dia} ${diaOk ? '\\le' : '>'} ${texNum(maxDia, 1)}\\ \\text{mm}` },
      status: diaOk ? 'pass' : 'info',
      note: `φ*_s from Table 7.2N for σ_s = ${texNum(sigmaS, 1)} MPa and w_max = ${wmax} mm, interpolated linearly in σ_s; h_cr is the depth of the tension zone just before cracking.`,
    }),
    step({
      id: 'maxspacing', title: 'Maximum bar spacing (Table 7.3N)', refs: [R('7.3.3(2)', { table: '7.3N' })],
      result: { symbol: 's_{max}', value: maxSpacing, unit: 'mm', digits: 0 },
      compare: { latexSymbolic: 's \\le s_{max}', latexSubstituted: `${texNum(a.spacing, 0)} ${spOk ? '\\le' : '>'} ${texNum(maxSpacing, 0)}\\ \\text{mm}` },
      status: spOk ? 'pass' : 'info',
      note: `From Table 7.3N for σ_s = ${texNum(sigmaS, 1)} MPa and w_max = ${wmax} mm; s is the centre spacing of the tension bars.`,
    }),
    step({
      id: 'crack-check', title: 'Crack control check', refs: [R('7.3.3(2)')],
      status: ok ? 'pass' : 'fail',
      note: ok
        ? `Satisfied by ${diaOk ? 'the bar size (Table 7.2N)' : 'the bar spacing (Table 7.3N)'}; either table is sufficient.`
        : !minOk ? 'Provide at least the minimum crack-control reinforcement.' : 'Neither the bar size nor the spacing limit is met — use more, smaller bars.',
    }),
  );
  return { value: { wmax, kc, Act, AsMin, x, sigmaS, maxDia, maxSpacing, ok }, steps };
}

const qbOf = (b: number, bw: number, hf: number, aE: number, As: number) => (b - bw) * hf + aE * As;
