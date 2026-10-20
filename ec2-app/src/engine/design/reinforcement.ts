// VE: EC2-9.1N, NDP-EC2-9.3.1.1(3)
import { ndpBadge } from '../ndp';
import type { NdpProfile } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc } from '../report/types';

export function slabSteelLimits(a: { b: number; d: number; h: number; fctm: number; fyk: number }): Calc<{ AsMin: number; AsMax: number }> {
  const a1 = (0.26 * a.fctm * a.b * a.d) / a.fyk;
  const a2 = 0.0013 * a.b * a.d;
  const AsMin = Math.max(a1, a2);
  const AsMax = 0.04 * a.b * a.h;
  const d = texNum(a.d, 1);
  return {
    value: { AsMin, AsMax },
    steps: [
      step({
        id: 'AsMin', title: 'Minimum tension reinforcement',
        refs: [{ doc: 'EN1992-1-1', clause: '9.2.1.1(1)', expression: '9.1N' }, { doc: 'EN1992-1-1', clause: '9.3.1.1(1)' }],
        parts: [
          {
            latexSymbolic: 'A_{s,min,1} = 0.26\\,\\dfrac{f_{ctm}}{f_{yk}}\\,b_t d',
            latexSubstituted: `A_{s,min,1} = 0.26 \\times \\dfrac{${texNum(a.fctm, 3)}}{${a.fyk}} \\times ${a.b} \\times ${d}`,
            result: { symbol: 'A_{s,min,1}', value: a1, unit: 'mm²/m', digits: 1 },
          },
          {
            latexSymbolic: 'A_{s,min,2} = 0.0013\\,b_t d',
            latexSubstituted: `A_{s,min,2} = 0.0013 \\times ${a.b} \\times ${d}`,
            result: { symbol: 'A_{s,min,2}', value: a2, unit: 'mm²/m', digits: 1 },
          },
        ],
        latexSymbolic: 'A_{s,min} = \\max(A_{s,min,1};\\ A_{s,min,2})',
        latexSubstituted: `A_{s,min} = \\max(${texNum(a1, 1)};\\ ${texNum(a2, 1)})`,
        result: { symbol: 'A_{s,min}', value: AsMin, unit: 'mm²/m', digits: 1 },
        note: 'b_t = 1000 mm (1 m strip).',
      }),
      step({
        id: 'AsMax', title: 'Maximum reinforcement outside laps', refs: [{ doc: 'EN1992-1-1', clause: '9.2.1.1(3)' }],
        latexSymbolic: 'A_{s,max} = 0.04\\,A_c',
        latexSubstituted: `A_{s,max} = 0.04 \\times ${a.b} \\times ${a.h}`,
        result: { symbol: 'A_{s,max}', value: AsMax, unit: 'mm²/m', digits: 0 },
      }),
    ],
  };
}

export function slabMaxSpacing(h: number, role: 'main' | 'secondary', p: NdpProfile): Calc<number> {
  const [gm, gc] = role === 'main' ? p.smax.mainGeneral : p.smax.secondaryGeneral;
  const [pm, pc] = role === 'main' ? p.smax.mainPeak : p.smax.secondaryPeak;
  const general = Math.min(gm * h, gc);
  const peak = Math.min(pm * h, pc);
  const s = Math.min(general, peak);
  const who = role === 'main' ? 'principal' : 'secondary';
  const rule = (k: 1 | 2, m: number, cap: number, v: number) => ({
    latexSymbolic: `s_{max,${k}} = \\min(${m}h;\\ ${cap})`,
    latexSubstituted: `s_{max,${k}} = \\min(${m} \\times ${h};\\ ${cap}) = \\min(${texNum(m * h, 0)};\\ ${cap})`,
    result: { symbol: `s_{max,${k}}`, value: v, unit: 'mm', digits: 0 },
  });
  return {
    value: s,
    steps: [step({
      id: `smax-${role}`, title: `Maximum spacing of ${who} bars`, refs: [{ doc: 'EN1992-1-1', clause: '9.3.1.1(3)' }],
      parts: [rule(1, gm, gc, general), rule(2, pm, pc, peak)],
      latexSymbolic: 's_{max,slabs} = \\min(s_{max,1};\\ s_{max,2})',
      latexSubstituted: `s_{max,slabs} = \\min(${texNum(general, 0)};\\ ${texNum(peak, 0)})`,
      result: { symbol: 's_{max,slabs}', value: s, unit: 'mm', digits: 0 },
      ndp: ndpBadge(p, 'smax', 's_{max,slabs}', `${gm}h ≤ ${gc}; ${pm}h ≤ ${pc} (max-moment areas)`),
      note: 's_max,1 is the general limit and s_max,2 the limit in areas of maximum moment. A uniform bar layout must satisfy both, so the smaller is used.',
    })],
  };
}
