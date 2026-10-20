// VE: EC2-7.20, EC2-7.1, EC2-T7.2N, EC2-T7.3N, EC2-7.6N, EC2-7.3.3(1), NDP-EC2-7.3.1(5)
import { ndpBadge } from '../ndp';
import type { Exposure, NdpProfile } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Quantity, Ref, Step } from '../report/types';

const STRESS_72 = [160, 200, 240, 280, 320, 360, 400, 450];
const DIA_72: Record<'0.4' | '0.3' | '0.2', number[]> = {
  '0.4': [40, 32, 20, 16, 12, 10, 8, 6],
  '0.3': [32, 25, 16, 12, 10, 8, 6, 5],
  '0.2': [25, 16, 12, 8, 6, 5, 4, 0],
};
const STRESS_73 = [160, 200, 240, 280, 320, 360];
const SPACING_73: Record<'0.4' | '0.3' | '0.2', number[]> = {
  '0.4': [300, 300, 250, 200, 150, 100],
  '0.3': [300, 250, 200, 150, 100, 50],
  '0.2': [200, 150, 100, 50, 0, 0],
};

const column = (wk: number): '0.4' | '0.3' | '0.2' => (wk >= 0.35 ? '0.4' : wk >= 0.25 ? '0.3' : '0.2');

function interp(xs: number[], ys: number[], x: number): number {
  if (x <= xs[0]) return ys[0];
  if (x > xs[xs.length - 1]) return 0; // above the table: not permitted
  for (let i = 1; i < xs.length; i++)
    if (x <= xs[i]) {
      if (ys[i] === 0 || ys[i - 1] === 0) return x === xs[i] ? ys[i] : Math.min(ys[i - 1], ys[i]);
      return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - xs[i - 1])) / (xs[i] - xs[i - 1]);
    }
  return 0;
}

/** Table 7.2N: maximum bar diameter φ*_s (0 = not permitted). */
export const table72 = (sigmaS: number, wk: number) => interp(STRESS_72, DIA_72[column(wk)], sigmaS);
/** Table 7.3N: maximum bar spacing (0 = not permitted). */
export const table73 = (sigmaS: number, wk: number) => interp(STRESS_73, SPACING_73[column(wk)], sigmaS);

const R = (clause: string, extra: Partial<Ref> = {}): Ref => ({ doc: 'EN1992-1-1', clause, ...extra });

export function crackedSteelStress(a: { M: number; As: number; b: number; d: number; Ecm: number; phi: number }): Calc<{ alphaE: number; x: number; sigmaS: number }> {
  const Eeff = a.Ecm / (1 + a.phi);
  const alphaE = 200000 / Eeff;
  const rho = a.As / (a.b * a.d);
  const x = a.d * alphaE * rho * (Math.sqrt(1 + 2 / (alphaE * rho)) - 1);
  const sigmaS = a.M / (a.As * (a.d - x / 3));
  const steps = [
    step({
      id: 'Eeff', title: 'Effective modulus for long-term loading', refs: [R('7.4.3(5)', { expression: '7.20' })],
      parts: [{
        latexSymbolic: 'E_{c,eff} = \\dfrac{E_{cm}}{1 + \\varphi(\\infty,t_0)}',
        latexSubstituted: `E_{c,eff} = \\dfrac{${texNum(a.Ecm, 0)}}{1 + ${texNum(a.phi, 2)}}`,
        result: { symbol: 'E_{c,eff}', value: Eeff, unit: 'MPa', digits: 0 },
      }],
      latexSymbolic: '\\alpha_e = E_s/E_{c,eff}',
      latexSubstituted: `\\alpha_e = 200000/${texNum(Eeff, 0)}`,
      result: { symbol: '\\alpha_e', value: alphaE, unit: '', digits: 2 },
    }),
    step({
      id: 'x-cracked', title: 'Neutral axis of the cracked section', refs: [R('7.3.4(2)')],
      parts: [{
        latexSymbolic: '\\rho = \\dfrac{A_s}{b\\,d}',
        latexSubstituted: `\\rho = \\dfrac{${texNum(a.As, 1)}}{${a.b} \\times ${texNum(a.d, 1)}}`,
        result: { symbol: '\\rho', value: rho, unit: '', digits: 5 },
      }],
      latexSymbolic: 'x = d\\,\\alpha_e\\rho\\left(\\sqrt{1 + \\dfrac{2}{\\alpha_e\\rho}} - 1\\right)',
      latexSubstituted: `x = ${texNum(a.d, 1)} \\times ${texNum(alphaE, 2)} \\times ${texNum(rho, 5)}\\left(\\sqrt{1 + \\dfrac{2}{${texNum(alphaE * rho, 4)}}} - 1\\right)`,
      result: { symbol: 'x', value: x, unit: 'mm', digits: 1 },
      note: 'Elastic cracked section, tension concrete ignored.',
    }),
    step({
      id: 'sigmaS', title: 'Steel stress under the quasi-permanent load', refs: [R('7.3.3(2)')],
      latexSymbolic: '\\sigma_s = \\dfrac{M_{qp}}{A_s\\,(d - x/3)}',
      latexSubstituted: `\\sigma_s = \\dfrac{${texNum(a.M, 0)}}{${texNum(a.As, 1)} \\times (${texNum(a.d, 1)} - ${texNum(x, 1)}/3)}`,
      result: { symbol: '\\sigma_s', value: sigmaS, unit: 'MPa', digits: 1 },
    }),
  ];
  return { value: { alphaE, x, sigmaS }, steps };
}

export function crackControl(
  a: { h: number; d: number; b: number; fctm: number; fyk: number; sigmaS: number; barDia: number; spacing: number; AsProv: number; exposure: Exposure },
  p: NdpProfile,
): Calc<{ exempt: boolean; AsMin: number; wmax: number; maxDia: number; maxSpacing: number; ok: boolean }> {
  const wmax = p.wmax(a.exposure);
  const wStep = step({
    id: 'wmax', title: 'Crack width limit', refs: [R('7.3.1(5)', { table: '7.1N' })],
    result: { symbol: 'w_{max}', value: wmax, unit: 'mm', digits: 1 },
    ndp: ndpBadge(p, 'wmax', 'w_{max}', `${wmax} mm (${a.exposure})`),
  });
  if (a.h <= 200) {
    return {
      value: { exempt: true, AsMin: 0, wmax, maxDia: 0, maxSpacing: 0, ok: true },
      steps: [wStep, step({
        id: 'crack-exempt', title: 'Crack control', refs: [R('7.3.3(1)')], status: 'pass',
        note: `The slab is ${a.h} mm deep (≤ 200 mm), in bending without significant axial tension, and detailed to 9.3, so no specific crack-control measures are needed.`,
      })],
    };
  }
  const k = a.h <= 300 ? 1.0 : a.h >= 800 ? 0.65 : 1.0 - (0.35 * (a.h - 300)) / 500;
  const kc = 0.4;
  const Act = (a.b * a.h) / 2;
  const AsMin = (kc * k * a.fctm * Act) / a.fyk;
  const hcr = 0.5 * a.h;
  const dStar = table72(a.sigmaS, wmax);
  const maxDia = dStar * (a.fctm / 2.9) * (kc * hcr) / (2 * (a.h - a.d));
  const maxSpacing = table73(a.sigmaS, wmax);
  const minOk = a.AsProv >= AsMin - 1e-9;
  const diaOk = maxDia > 0 && a.barDia <= maxDia + 1e-9;
  const spOk = maxSpacing > 0 && a.spacing <= maxSpacing + 1e-9;
  const ok = minOk && (diaOk || spOk);
  const steps: Step[] = [
    wStep,
    step({
      id: 'AsMin-crack', title: 'Minimum reinforcement for crack control', refs: [R('7.3.2(2)', { expression: '7.1' })],
      parts: [
        a.h <= 300
          ? { result: { symbol: 'k', value: k, unit: '', digits: 3 } }
          : {
              latexSymbolic: 'k = 1.0 - 0.35\\,\\dfrac{h - 300}{500} \\quad (\\ge 0.65)',
              latexSubstituted: `k = 1.0 - 0.35 \\times \\dfrac{${a.h} - 300}{500}${a.h >= 800 ? ` = ${texNum(1 - (0.35 * (a.h - 300)) / 500, 3)} < 0.65` : ''}`,
              result: { symbol: 'k', value: k, unit: '', digits: 3 },
            },
        { latexSymbolic: 'A_{ct} = b\\,h/2', latexSubstituted: `A_{ct} = ${a.b} \\times ${a.h}/2`, result: { symbol: 'A_{ct}', value: Act, unit: 'mm²/m', digits: 0 } },
      ],
      latexSymbolic: 'A_{s,min} = \\dfrac{k_c\\,k\\,f_{ct,eff}\\,A_{ct}}{f_{yk}}',
      latexSubstituted: `A_{s,min} = \\dfrac{${kc} \\times ${texNum(k, 3)} \\times ${texNum(a.fctm, 3)} \\times ${texNum(Act, 0)}}{${a.fyk}}`,
      result: { symbol: 'A_{s,min}', value: AsMin, unit: 'mm²/m', digits: 1 },
      compare: { latexSymbolic: 'A_{s,prov} \\ge A_{s,min}', latexSubstituted: `${texNum(a.AsProv, 1)} ${minOk ? '\\ge' : '<'} ${texNum(AsMin, 1)}\\ \\text{mm}^2/\\text{m}` },
      status: minOk ? 'pass' : 'fail',
      note: `k_c = 0.4 (bending, no axial force, Expression 7.2); k for h = ${a.h} mm (h ≤ 300 mm: k = 1.0; h ≥ 800 mm: k = 0.65); σ_s = f_yk; f_ct,eff = f_ctm.`,
    }),
    step({
      id: 'maxdia', title: 'Maximum bar diameter (Table 7.2N, adjusted by 7.6N)', refs: [R('7.3.3(2)', { table: '7.2N' }), R('7.3.3(2)', { expression: '7.6N' })],
      parts: [
        { result: { symbol: '\\phi^*_s', value: dStar, unit: 'mm', digits: 1 } },
        { latexSymbolic: 'h_{cr} = h/2', latexSubstituted: `h_{cr} = ${a.h}/2`, result: { symbol: 'h_{cr}', value: hcr, unit: 'mm', digits: 0 } },
      ],
      latexSymbolic: '\\phi_{s,max} = \\phi^*_s\\,\\dfrac{f_{ct,eff}}{2.9}\\,\\dfrac{k_c h_{cr}}{2(h - d)}',
      latexSubstituted: `\\phi_{s,max} = ${texNum(dStar, 1)} \\times \\dfrac{${texNum(a.fctm, 3)}}{2.9} \\times \\dfrac{0.4 \\times ${texNum(hcr, 0)}}{2(${a.h} - ${texNum(a.d, 1)})}`,
      result: { symbol: '\\phi_{s,max}', value: maxDia, unit: 'mm', digits: 1 },
      compare: { latexSymbolic: '\\phi \\le \\phi_{s,max}', latexSubstituted: `${a.barDia} ${diaOk ? '\\le' : '>'} ${texNum(maxDia, 1)}\\ \\text{mm}` },
      status: diaOk ? 'pass' : 'info',
      note: `φ*_s from Table 7.2N for σ_s = ${texNum(a.sigmaS, 1)} MPa and w_max = ${wmax} mm, interpolated linearly in σ_s; Expression 7.6N adjusts it for bending.`,
    }),
    step({
      id: 'maxspacing', title: 'Maximum bar spacing (Table 7.3N)', refs: [R('7.3.3(2)', { table: '7.3N' })],
      result: { symbol: 's_{max}', value: maxSpacing, unit: 'mm', digits: 0 },
      compare: { latexSymbolic: 's \\le s_{max}', latexSubstituted: `${a.spacing} ${spOk ? '\\le' : '>'} ${texNum(maxSpacing, 0)}\\ \\text{mm}` },
      status: spOk ? 'pass' : 'info',
      note: `From Table 7.3N for σ_s = ${texNum(a.sigmaS, 1)} MPa and w_max = ${wmax} mm, interpolated linearly in σ_s.`,
    }),
    step({
      id: 'crack-check', title: 'Crack control check', refs: [R('7.3.3(2)')],
      status: ok ? 'pass' : 'fail',
      note: ok
        ? `Satisfied by ${diaOk ? 'the bar size (Table 7.2N)' : 'the bar spacing (Table 7.3N)'}; either table is sufficient.`
        : !minOk ? 'Provide at least the minimum crack-control reinforcement.' : 'Neither the bar size nor the spacing limit is met — use smaller bars at closer spacing.',
    }),
  ];
  return { value: { exempt: false, AsMin, wmax, maxDia, maxSpacing, ok }, steps };
}

/**
 * The crack-control comparison shown in the results, with quantities from the calculation:
 * A_s,min (7.1) when it is not met, otherwise the better of the bar-size (Table 7.2N) and spacing (Table 7.3N) routes.
 */
export function crackCheckQuantities(
  v: { AsMin: number; maxDia: number; maxSpacing: number },
  used: { dia: number; spacing: number; AsProv: number },
): { demand: Quantity; capacity: Quantity; util: number } {
  if (used.AsProv < v.AsMin - 1e-9)
    return { demand: { symbol: 'A_{s,min}', value: v.AsMin, unit: 'mm²/m', digits: 1 }, capacity: { symbol: 'A_{s,prov}', value: used.AsProv, unit: 'mm²/m', digits: 1 }, util: v.AsMin / used.AsProv };
  const uDia = v.maxDia > 0 ? used.dia / v.maxDia : Infinity;
  const uSp = v.maxSpacing > 0 ? used.spacing / v.maxSpacing : Infinity;
  return uDia <= uSp
    ? { demand: { symbol: '\\phi', value: used.dia, unit: 'mm', digits: 0 }, capacity: { symbol: '\\phi_{s,max}', value: v.maxDia, unit: 'mm', digits: 1 }, util: uDia }
    : { demand: { symbol: 's', value: used.spacing, unit: 'mm', digits: 0 }, capacity: { symbol: 's_{max}', value: v.maxSpacing, unit: 'mm', digits: 0 }, util: uSp };
}
