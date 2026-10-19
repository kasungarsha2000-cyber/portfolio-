// VE: EC2-6.1, EC2-3.1.7-lambda-eta, NDP-EC2-5.5(4)
import type { Concrete } from '../materials/concrete';
import { ndpBadge } from '../ndp';
import type { NdpProfile } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Step } from '../report/types';

export interface FlexureResult {
  a: number;
  x: number;
  xd: number;
  xdLimit: number;
  z: number;
  AsReq: number;
  ok: boolean;
  reason?: string;
}

const REASON = 'Compression reinforcement would be needed — increase the slab thickness.';

export function designFlexure(
  a: { MEd: number; b: number; d: number; fcd: number; fyd: number; c: Concrete; delta: number },
  p: NdpProfile,
): Calc<FlexureResult> {
  const { MEd, b, d, fcd, fyd, c, delta } = a;
  const { lambda, eta, ecu2 } = c;
  const k1 = p.redistribution.k1;
  const k2 = p.redistribution.k2(ecu2);
  const xdLimit = (delta - k1) / k2;
  // round-off moments (e.g. 1e-10 Nmm at a cantilever tip) count as zero
  const M = MEd > 1e-6 ? MEd : 0;
  const steps: Step[] = [
    step({
      id: 'MEd', title: 'Design bending moment (per metre width)', refs: [],
      result: { symbol: 'M_{Ed}', value: M / 1e6, unit: 'kNm/m', digits: 2 },
      status: 'info',
    }),
  ];
  if (M === 0) {
    steps.push(step({ id: 'no-moment', title: 'No bending moment of this sign', refs: [], status: 'info', note: 'Only the minimum reinforcement is needed.' }));
    return { value: { a: 0, x: 0, xd: 0, xdLimit, z: d, AsReq: 0, ok: true }, steps };
  }
  const disc = d * d - (2 * M) / (eta * fcd * b);
  const blockRef = [{ doc: 'EN1992-1-1' as const, clause: '3.1.7(3)', figure: '3.5' }, { doc: 'EN1992-1-1' as const, clause: '6.1(2)P' }];
  if (disc < 0) {
    steps.push(step({
      id: 'block-fails', title: 'Depth of the rectangular stress block', refs: blockRef, status: 'fail',
      latexSymbolic: 'a = d - \\sqrt{d^2 - \\dfrac{2 M_{Ed}}{\\eta f_{cd} b}}',
      note: `The concrete compression zone cannot develop M_Ed = ${texNum(M / 1e6, 2)} kNm/m at d = ${d} mm. ${REASON}`,
    }));
    return { value: { a: NaN, x: NaN, xd: Infinity, xdLimit, z: 0, AsReq: Infinity, ok: false, reason: REASON }, steps: sanitize(steps) };
  }
  const ab = d - Math.sqrt(disc);
  const x = ab / lambda;
  const xd = x / d;
  const z = d - ab / 2;
  const AsReq = M / (fyd * z);
  const ok = xd <= xdLimit + 1e-12;
  steps.push(
    step({
      id: 'a', title: 'Depth of the rectangular stress block from equilibrium', refs: blockRef,
      latexSymbolic: 'M_{Ed} = \\eta f_{cd}\\,b\\,a\\,(d - a/2) \\;\\Rightarrow\\; a = d - \\sqrt{d^2 - \\dfrac{2 M_{Ed}}{\\eta f_{cd} b}}',
      latexSubstituted: `a = ${d} - \\sqrt{${d}^2 - \\dfrac{2 \\times ${texNum(M, 0)}}{${eta} \\times ${texNum(fcd, 2)} \\times ${b}}}`,
      result: { symbol: 'a', value: ab, unit: 'mm', digits: 2 },
    }),
    step({
      id: 'x', title: 'Neutral axis depth', refs: [{ doc: 'EN1992-1-1', clause: '3.1.7(3)', expression: '3.19' }],
      latexSymbolic: 'x = a/\\lambda,\\quad x/d',
      latexSubstituted: `x = ${texNum(ab, 2)}/${lambda} = ${texNum(x, 2)}\\ \\text{mm},\\quad x/d = ${texNum(xd, 3)}`,
      result: { symbol: 'x/d', value: xd, unit: '', digits: 3 },
    }),
    step({
      id: 'xd-limit', title: 'Ductility limit on x/d', refs: [{ doc: 'EN1992-1-1', clause: '5.5(4)', expression: '5.10a' }],
      latexSymbolic: 'x/d \\le \\dfrac{\\delta - k_1}{k_2}',
      latexSubstituted: `x/d = ${texNum(xd, 3)} \\le \\dfrac{${delta} - ${k1}}{${texNum(k2, 3)}} = ${texNum(xdLimit, 3)}`,
      status: ok ? 'pass' : 'fail',
      ndp: ndpBadge(p, 'redistribution', 'k_1,\\ k_2', `${k1}, ${texNum(k2, 3)}`),
      note: ok
        ? `δ = ${delta} (${delta === 1 ? 'no redistribution' : 'redistributed support moment'}). The steel yields: ε_s = ε_cu2(1 − x/d)/(x/d)${xd > 1e-9 ? ` = ${((ecu2 * (1 - xd)) / xd * 1000).toFixed(2)} ‰` : ' is very large'}.`
        : REASON,
    }),
    step({
      id: 'z', title: 'Lever arm', refs: blockRef,
      latexSymbolic: 'z = d - a/2',
      latexSubstituted: `z = ${d} - ${texNum(ab, 2)}/2`,
      result: { symbol: 'z', value: z, unit: 'mm', digits: 1 },
    }),
    step({
      id: 'AsReq', title: 'Required tension reinforcement', refs: [{ doc: 'EN1992-1-1', clause: '6.1(2)P' }],
      latexSymbolic: 'A_{s,req} = \\dfrac{M_{Ed}}{f_{yd}\\,z}',
      latexSubstituted: `A_{s,req} = \\dfrac{${texNum(M, 0)}}{${texNum(fyd, 1)} \\times ${texNum(z, 1)}}`,
      result: { symbol: 'A_{s,req}', value: AsReq, unit: 'mm²/m', digits: 2 },
    }),
  );
  return { value: { a: ab, x, xd, xdLimit, z, AsReq, ok, reason: ok ? undefined : REASON }, steps };
}

// steps must never carry NaN/Infinity into the report
function sanitize(steps: Step[]): Step[] {
  return steps.map((s) => (s.result && !Number.isFinite(s.result.value) ? { ...s, result: undefined } : s));
}
