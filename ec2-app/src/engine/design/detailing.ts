// VE: EC2-9.2.1.3, EC2-9.3.1.2, EC2-9.3.1.1(2)
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc } from '../report/types';

const up25 = (v: number) => Math.ceil(v / 25 - 1e-9) * 25;

/**
 * Length of top bars past the face of a support on one side: the furthest point where the hogging
 * envelope returns to zero, plus the shift a_l = d (9.2.1.3(2), 9.3.1.1(4)) plus l_bd, rounded up to 25 mm.
 */
export function topBarExtension(a: {
  supportX: number; supportWidth: number; envelopeX: number[]; Mmin: number[]; d: number; lbd: number; side: 'left' | 'right';
  /** beams: the shift a_l = z cot θ/2 of 9.2.1.3(2) in place of a_l = d */
  shift?: number;
}): Calc<number> {
  const al = a.shift ?? a.d;
  const sign = a.side === 'left' ? -1 : 1;
  const idx = a.envelopeX
    .map((x, i) => ({ x, i }))
    .filter(({ x }) => sign * (x - a.supportX) >= -1e-9)
    .sort((p, q) => sign * (p.x - q.x));
  let reach = 0;
  for (let k = 1; k < idx.length; k++) {
    const m0 = a.Mmin[idx[k - 1].i];
    const m1 = a.Mmin[idx[k].i];
    if (m1 > 0) {
      const x0 = Math.abs(idx[k - 1].x - a.supportX);
      const x1 = Math.abs(idx[k].x - a.supportX);
      reach = m0 >= 0 ? x0 : x0 + ((x1 - x0) * (0 - m0)) / (m1 - m0);
      break;
    }
    reach = Math.abs(idx[k].x - a.supportX);
  }
  const fromFace = Math.max(0, reach - a.supportWidth / 2);
  const length = up25(fromFace + al + a.lbd);
  return {
    value: length,
    steps: [step({
      id: `top-ext-${a.side}`, title: `Top bar length beyond the ${a.side} face of the support`,
      refs: a.shift === undefined
        ? [{ doc: 'EN1992-1-1', clause: '9.2.1.3(2)' }, { doc: 'EN1992-1-1', clause: '9.3.1.1(4)' }]
        : [{ doc: 'EN1992-1-1', clause: '9.2.1.3(2)', expression: '9.2' }],
      parts: [{
        latexSymbolic: 'l_{req} = x_0 + a_l + l_{bd}',
        latexSubstituted: `l_{req} = ${texNum(fromFace, 0)} + ${texNum(al, 0)} + ${texNum(a.lbd, 0)}`,
        result: { symbol: 'l_{req}', value: fromFace + al + a.lbd, unit: 'mm', digits: 0 },
      }],
      result: { symbol: 'l', value: length, unit: 'mm', digits: 0 },
      note: `x₀ = distance from the support face to where the hogging moment envelope returns to zero; ${a.shift === undefined ? 'a_l = d' : 'a_l = z cot θ/2'} (shift of the moment curve); the length provided is l_req rounded up to 25 mm.`,
    })],
  };
}

export function partialFixityTop(a: { MspanMax: number; adjacentSpan: number; atEnd: boolean }): Calc<{ M: number; length: number }> {
  const f = a.atEnd ? 0.15 : 0.25;
  const M = f * a.MspanMax;
  const length = 0.2 * a.adjacentSpan;
  return {
    value: { M, length },
    steps: [step({
      id: 'partial-fixity', title: 'Top steel for partial fixity not modelled in the analysis', refs: [{ doc: 'EN1992-1-1', clause: '9.3.1.2(2)' }],
      latexSymbolic: `M = ${f}\\,M_{span,max}`,
      latexSubstituted: `M = ${f} \\times ${texNum(a.MspanMax / 1e6, 2)}`,
      result: { symbol: 'M', value: M / 1e6, unit: 'kNm/m', digits: 2 },
      compare: { latexSymbolic: 'l = 0.2\\,l_{adj}', latexSubstituted: `l = 0.2 \\times ${texNum(a.adjacentSpan, 0)}`, result: { symbol: 'l', value: length, unit: 'mm', digits: 0 } },
      note: a.atEnd ? 'End support: 15 % of the maximum moment in the adjacent span.' : '25 % of the maximum moment in the adjacent span.',
    })],
  };
}

export function secondarySteel(AsMain: number): Calc<number> {
  const As = 0.2 * AsMain;
  return {
    value: As,
    steps: [step({
      id: 'secondary', title: 'Secondary (transverse) reinforcement', refs: [{ doc: 'EN1992-1-1', clause: '9.3.1.1(2)' }],
      latexSymbolic: 'A_{s,sec,min} = 0.2\\,A_{s,main}',
      latexSubstituted: `A_{s,sec,min} = 0.2 \\times ${texNum(AsMain, 1)}`,
      result: { symbol: 'A_{s,sec,min}', value: As, unit: 'mm²/m', digits: 1 },
    })],
  };
}
