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
  return {
    value: { AsMin, AsMax },
    steps: [
      step({
        id: 'AsMin', title: 'Minimum tension reinforcement',
        refs: [{ doc: 'EN1992-1-1', clause: '9.2.1.1(1)', expression: '9.1N' }, { doc: 'EN1992-1-1', clause: '9.3.1.1(1)' }],
        latexSymbolic: 'A_{s,min} = \\max\\left(0.26\\,\\dfrac{f_{ctm}}{f_{yk}}\\,b_t d;\\ 0.0013\\,b_t d\\right)',
        latexSubstituted: `A_{s,min} = \\max(0.26 \\times \\dfrac{${texNum(a.fctm, 3)}}{${a.fyk}} \\times ${a.b} \\times ${texNum(a.d, 1)};\\ 0.0013 \\times ${a.b} \\times ${texNum(a.d, 1)})`,
        result: { symbol: 'A_{s,min}', value: AsMin, unit: 'mm²/m', digits: 1 },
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
  return {
    value: s,
    steps: [step({
      id: `smax-${role}`, title: `Maximum spacing of ${who} bars`, refs: [{ doc: 'EN1992-1-1', clause: '9.3.1.1(3)' }],
      latexSymbolic: `s_{max} = \\min\\left(\\min(${gm}h;\\ ${gc});\\ \\min(${pm}h;\\ ${pc})\\right)`,
      latexSubstituted: `s_{max} = \\min(${texNum(general, 0)};\\ ${texNum(peak, 0)})`,
      result: { symbol: 's_{max,slabs}', value: s, unit: 'mm', digits: 0 },
      ndp: ndpBadge(p, 'smax', 's_{max,slabs}', `${gm}h ≤ ${gc}; ${pm}h ≤ ${pc} (max-moment areas)`),
      note: 'A uniform bar layout must satisfy both the general limit and the limit for areas of maximum moment, so the smaller value is used.',
    })],
  };
}
