// VE: EC2-B.1..B.8 (Annex B, informative), cement class N (B.9 with α = 0)
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Ref } from '../report/types';

const B = (expression: string): Ref => ({ doc: 'EN1992-1-1', clause: 'B.1', expression });

/**
 * Final creep coefficient φ(∞, t0) for cement class N. `notional` gives a member's own working of h0 = 2A_c/u;
 * without it the slab working is shown (a 1 m strip drying from both faces, h0 = h).
 */
export function creepCoefficient(a: { fcm: number; h0: number; RH: number; t0: number; notional?: { latexSubstituted: string; note: string } }): Calc<{ phiRH: number; betaFcm: number; betaT0: number; phi: number }> {
  const { fcm, h0, RH } = a;
  const t0 = Math.max(a.t0, 0.5); // B.9 with α = 0 (class N) leaves t0 unchanged, ≥ 0.5 day
  const a1 = (35 / fcm) ** 0.7;
  const a2 = (35 / fcm) ** 0.2;
  const base = (1 - RH / 100) / (0.1 * h0 ** (1 / 3));
  const phiRH = fcm <= 35 ? 1 + base : (1 + base * a1) * a2;
  const betaFcm = 16.8 / Math.sqrt(fcm);
  const betaT0 = 1 / (0.1 + t0 ** 0.2);
  const phi = phiRH * betaFcm * betaT0;
  const steps = [
    step({
      id: 'phiRH', title: 'Relative humidity factor', refs: [B(fcm <= 35 ? 'B.3a' : 'B.3b')],
      latexSymbolic: fcm <= 35
        ? '\\varphi_{RH} = 1 + \\dfrac{1 - RH/100}{0.1\\,h_0^{1/3}}'
        : '\\varphi_{RH} = \\left[1 + \\dfrac{1 - RH/100}{0.1\\,h_0^{1/3}}\\,\\alpha_1\\right]\\alpha_2',
      latexSubstituted: fcm <= 35
        ? `\\varphi_{RH} = 1 + \\dfrac{1 - ${RH}/100}{0.1 \\times ${texNum(h0, 0)}^{1/3}}`
        : `\\varphi_{RH} = \\left[1 + \\dfrac{1 - ${RH}/100}{0.1 \\times ${texNum(h0, 0)}^{1/3}} \\times ${texNum(a1, 4)}\\right] \\times ${texNum(a2, 4)}`,
      parts: [
        { latexSymbolic: 'h_0 = 2A_c/u', latexSubstituted: a.notional?.latexSubstituted ?? `h_0 = \\dfrac{2 \\times 1000 \\times ${texNum(h0, 0)}}{2 \\times 1000}`, result: { symbol: 'h_0', value: h0, unit: 'mm', digits: 0 } },
        ...(fcm <= 35 ? [] : [
          { latexSymbolic: '\\alpha_1 = (35/f_{cm})^{0.7}', latexSubstituted: `\\alpha_1 = (35/${fcm})^{0.7}`, result: { symbol: '\\alpha_1', value: a1, unit: '', digits: 4 } },
          { latexSymbolic: '\\alpha_2 = (35/f_{cm})^{0.2}', latexSubstituted: `\\alpha_2 = (35/${fcm})^{0.2}`, result: { symbol: '\\alpha_2', value: a2, unit: '', digits: 4 } },
        ]),
      ],
      result: { symbol: '\\varphi_{RH}', value: phiRH, unit: '', digits: 3 },
      note: a.notional?.note ?? 'Notional size h_0 = 2A_c/u with both faces of the slab exposed to drying (B.6), so h_0 = h. RH in %, h_0 in mm.',
    }),
    step({
      id: 'betaFcm', title: 'Concrete strength factor', refs: [B('B.4')],
      latexSymbolic: '\\beta(f_{cm}) = 16.8/\\sqrt{f_{cm}}', latexSubstituted: `\\beta(f_{cm}) = 16.8/\\sqrt{${fcm}}`,
      result: { symbol: '\\beta(f_{cm})', value: betaFcm, unit: '', digits: 3 },
    }),
    step({
      id: 'betaT0', title: 'Age at loading factor', refs: [B('B.5')],
      latexSymbolic: '\\beta(t_0) = \\dfrac{1}{0.1 + t_0^{0.20}}', latexSubstituted: `\\beta(t_0) = \\dfrac{1}{0.1 + ${t0}^{0.20}}`,
      result: { symbol: '\\beta(t_0)', value: betaT0, unit: '', digits: 3 },
      note: 'Cement class N assumed (α = 0 in B.9), so t_0 is not adjusted.',
    }),
    step({
      id: 'phi', title: 'Final creep coefficient', refs: [B('B.1'), B('B.2')],
      latexSymbolic: '\\varphi(\\infty,t_0) = \\varphi_{RH}\\,\\beta(f_{cm})\\,\\beta(t_0)',
      latexSubstituted: `\\varphi(\\infty,t_0) = ${texNum(phiRH, 3)} \\times ${texNum(betaFcm, 3)} \\times ${texNum(betaT0, 3)}`,
      note: 'β_c(∞, t_0) = 1 at the end of the design life (B.7).',
      result: { symbol: '\\varphi(\\infty,t_0)', value: phi, unit: '', digits: 2 },
    }),
  ];
  return { value: { phiRH, betaFcm, betaT0, phi }, steps };
}
