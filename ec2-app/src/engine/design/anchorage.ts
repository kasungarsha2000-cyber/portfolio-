// VE: EC2-8.2, EC2-8.3, EC2-8.4, EC2-8.6, EC2-8.10, EC2-8.11
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Ref } from '../report/types';

const R = (clause: string, expression: string): Ref => ({ doc: 'EN1992-1-1', clause, expression });

/** Figure 8.2: in members up to 250 mm deep every bar is in good bond conditions. */
export const goodBondTop = (h: number): boolean => h <= 250;

export function anchorage(a: { dia: number; fctd: number; sigmaSd: number; goodBond: boolean }): Calc<{ fbd: number; lbRqd: number; lbMin: number; lbd: number }> {
  const eta1 = a.goodBond ? 1.0 : 0.7;
  const eta2 = a.dia <= 32 ? 1.0 : (132 - a.dia) / 100;
  const fbd = 2.25 * eta1 * eta2 * a.fctd;
  const lbRqd = (a.dia / 4) * (a.sigmaSd / fbd);
  const lbMin = Math.max(0.3 * lbRqd, 10 * a.dia, 100);
  const lbd = Math.max(lbRqd, lbMin);
  const steps = [
    step({
      id: 'fbd', title: `Ultimate bond stress (H${a.dia}, ${a.goodBond ? 'good' : 'poor'} bond)`, refs: [R('8.4.2(2)', '8.2')],
      latexSymbolic: 'f_{bd} = 2.25\\,\\eta_1\\,\\eta_2\\,f_{ctd}',
      latexSubstituted: `f_{bd} = 2.25 \\times ${eta1} \\times ${eta2} \\times ${texNum(a.fctd, 3)}`,
      result: { symbol: 'f_{bd}', value: fbd, unit: 'MPa', digits: 2 },
    }),
    step({
      id: 'lbrqd', title: 'Basic required anchorage length', refs: [R('8.4.3(2)', '8.3')],
      latexSymbolic: 'l_{b,rqd} = \\dfrac{\\phi}{4}\\,\\dfrac{\\sigma_{sd}}{f_{bd}}',
      latexSubstituted: `l_{b,rqd} = \\dfrac{${a.dia}}{4} \\times \\dfrac{${texNum(a.sigmaSd, 1)}}{${texNum(fbd, 3)}}`,
      result: { symbol: 'l_{b,rqd}', value: lbRqd, unit: 'mm', digits: 0 },
      note: 'σ_sd = f_yd (bar fully stressed) — conservative.',
    }),
    step({
      id: 'lbd', title: 'Design anchorage length', refs: [R('8.4.4(1)', '8.4'), R('8.4.4(1)', '8.6')],
      latexSymbolic: 'l_{bd} = \\alpha_1\\alpha_2\\alpha_3\\alpha_4\\alpha_5\\,l_{b,rqd} \\ge l_{b,min} = \\max\\{0.3\\,l_{b,rqd};\\ 10\\phi;\\ 100\\}',
      latexSubstituted: `l_{bd} = 1.0 \\times ${texNum(lbRqd, 0)} \\ge \\max\\{${texNum(0.3 * lbRqd, 0)};\\ ${10 * a.dia};\\ 100\\}`,
      result: { symbol: 'l_{bd}', value: lbd, unit: 'mm', digits: 0 },
      note: 'α₁ … α₅ taken as 1.0 (straight bars, conservative simplification).',
    }),
  ];
  return { value: { fbd, lbRqd, lbMin, lbd }, steps };
}

export function lapLength(a: { dia: number; lbRqd: number; alpha6: number }): Calc<{ l0: number; l0min: number }> {
  const l0min = Math.max(0.3 * a.alpha6 * a.lbRqd, 15 * a.dia, 200);
  const l0 = Math.max(a.alpha6 * a.lbRqd, l0min);
  return {
    value: { l0, l0min },
    steps: [step({
      id: 'lap', title: `Lap length (H${a.dia})`, refs: [R('8.7.3(1)', '8.10'), R('8.7.3(1)', '8.11')],
      latexSymbolic: 'l_0 = \\alpha_1\\alpha_2\\alpha_3\\alpha_5\\alpha_6\\,l_{b,rqd} \\ge l_{0,min} = \\max\\{0.3\\,\\alpha_6 l_{b,rqd};\\ 15\\phi;\\ 200\\}',
      latexSubstituted: `l_0 = ${a.alpha6} \\times ${texNum(a.lbRqd, 0)} \\ge \\max\\{${texNum(0.3 * a.alpha6 * a.lbRqd, 0)};\\ ${15 * a.dia};\\ 200\\}`,
      result: { symbol: 'l_0', value: l0, unit: 'mm', digits: 0 },
      note: `α₆ = ${a.alpha6} (Table 8.3${a.alpha6 === 1.5 ? ': more than 50 % of the bars lapped at one section' : ''}); other α taken as 1.0.`,
    })],
  };
}
