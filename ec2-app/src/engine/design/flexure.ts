// VE: EC2-6.1, EC2-3.1.7-lambda-eta, NDP-EC2-5.5(4)
import type { Concrete } from '../materials/concrete';
import { ndpBadge } from '../ndp';
import type { NdpProfile } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Step } from '../report/types';
import { UNITS, type Basis } from '../report/units';

export interface FlexureResult {
  a: number;
  x: number;
  xd: number;
  xdLimit: number;
  z: number;
  AsReq: number;
  /** steel strain at the ultimate moment and its yield strain, ‰ */
  epsS: number;
  epsYd: number;
  ok: boolean;
  reason?: string;
}

const DEPTH: Record<Basis, string> = { strip: 'slab thickness', member: 'beam depth' };
const reasonFor = (b: Basis) => `Compression reinforcement would be needed — increase the ${DEPTH[b]}.`;
const noYieldFor = (b: Basis) => `The tension steel would not yield (ε_s < ε_yd) — increase the ${DEPTH[b]}.`;
const ES = 200000;

export function designFlexure(
  a: { MEd: number; b: number; d: number; fcd: number; fyd: number; c: Concrete; delta: number; basis?: Basis },
  p: NdpProfile,
): Calc<FlexureResult> {
  const { MEd, b, d, fcd, fyd, c, delta } = a;
  const { lambda, eta, ecu2 } = c;
  const u = UNITS[a.basis ?? 'strip'];
  const REASON = reasonFor(a.basis ?? 'strip');
  const NO_YIELD = noYieldFor(a.basis ?? 'strip');
  const k1 = p.redistribution.k1;
  const k2 = p.redistribution.k2(ecu2);
  const xdLimit = (delta - k1) / k2;
  const epsYd = (fyd / ES) * 1000;
  // round-off moments (e.g. 1e-10 Nmm at a cantilever tip) count as zero
  const M = MEd > 1e-6 ? MEd : 0;
  const steps: Step[] = [
    step({
      id: 'MEd', title: `Design bending moment${u.perWidth}`, refs: [],
      result: { symbol: 'M_{Ed}', value: M / 1e6, unit: u.moment, digits: 2 },
      status: 'info',
    }),
  ];
  if (M === 0) {
    steps.push(step({ id: 'no-moment', title: 'No bending moment of this sign', refs: [], status: 'info', note: 'Only the minimum reinforcement is needed.' }));
    return { value: { a: 0, x: 0, xd: 0, xdLimit, z: d, AsReq: 0, epsS: Infinity, epsYd, ok: true }, steps };
  }
  const disc = d * d - (2 * M) / (eta * fcd * b);
  const blockRef = [{ doc: 'EN1992-1-1' as const, clause: '3.1.7(3)', figure: '3.5' }, { doc: 'EN1992-1-1' as const, clause: '6.1(2)P' }];
  const equilibrium = { latexSymbolic: 'M_{Ed} = \\eta f_{cd}\\,b\\,a\\,(d - a/2)' };
  if (disc < 0) {
    steps.push(step({
      id: 'block-fails', title: 'Depth of the rectangular stress block', refs: blockRef, status: 'fail',
      parts: [equilibrium],
      latexSymbolic: 'a = d - \\sqrt{d^2 - \\dfrac{2 M_{Ed}}{\\eta f_{cd} b}}',
      note: `The concrete compression zone cannot develop M_Ed = ${texNum(M / 1e6, 2)} ${u.moment} at d = ${d} mm. ${REASON}`,
    }));
    return { value: { a: NaN, x: NaN, xd: Infinity, xdLimit, z: 0, AsReq: Infinity, epsS: 0, epsYd, ok: false, reason: REASON }, steps: sanitize(steps) };
  }
  const ab = d - Math.sqrt(disc);
  const x = ab / lambda;
  const xd = x / d;
  const z = d - ab / 2;
  const AsReq = M / (fyd * z);
  const epsS = ((ecu2 * (d - x)) / x) * 1000;
  const ductile = xd <= xdLimit + 1e-12;
  const yields = epsS >= epsYd - 1e-9;
  const ok = ductile && yields;
  steps.push(
    step({
      id: 'a', title: 'Depth of the rectangular stress block, from moment equilibrium', refs: blockRef,
      parts: [equilibrium],
      latexSymbolic: 'a = d - \\sqrt{d^2 - \\dfrac{2 M_{Ed}}{\\eta f_{cd} b}}',
      latexSubstituted: `a = ${d} - \\sqrt{${d}^2 - \\dfrac{2 \\times ${texNum(M, 0)}}{${eta} \\times ${texNum(fcd, 2)} \\times ${b}}}`,
      result: { symbol: 'a', value: ab, unit: 'mm', digits: 2 },
      note: 'Taking moments about the tension steel and solving the quadratic for a.',
    }),
    step({
      id: 'x', title: 'Neutral axis depth', refs: [{ doc: 'EN1992-1-1', clause: '3.1.7(3)', expression: '3.19' }],
      parts: [{ latexSymbolic: 'x = a/\\lambda', latexSubstituted: `x = ${texNum(ab, 2)}/${lambda}`, result: { symbol: 'x', value: x, unit: 'mm', digits: 2 } }],
      latexSubstituted: `x/d = ${texNum(x, 2)}/${d}`,
      result: { symbol: 'x/d', value: xd, unit: '', digits: 3 },
    }),
    step({
      id: 'xd-limit', title: 'Ductility limit on x/d', refs: [{ doc: 'EN1992-1-1', clause: '5.5(4)', expression: '5.10a' }],
      parts: [{
        latexSymbolic: '(x/d)_{lim} = \\dfrac{\\delta - k_1}{k_2}',
        latexSubstituted: `(x/d)_{lim} = \\dfrac{${texNum(delta, 2)} - ${k1}}{${texNum(k2, 3)}}`,
        result: { symbol: '(x/d)_{lim}', value: xdLimit, unit: '', digits: 3 },
      }],
      compare: { latexSymbolic: 'x/d \\le (x/d)_{lim}', latexSubstituted: `${texNum(xd, 3)} ${ductile ? '\\le' : '>'} ${texNum(xdLimit, 3)}` },
      status: ductile ? 'pass' : 'fail',
      ndp: ndpBadge(p, 'redistribution', 'k_1,\\ k_2', `${k1}, ${texNum(k2, 3)}`),
      note: ductile ? `δ = ${delta} (${delta === 1 ? 'no redistribution' : 'redistributed support moment'}).` : REASON,
    }),
    step({
      id: 'steel-strain', title: 'Strain in the tension steel', refs: [{ doc: 'EN1992-1-1', clause: '3.2.7(2)', figure: '3.8' }, { doc: 'EN1992-1-1', clause: '6.1(2)P' }],
      parts: [{ latexSymbolic: '\\varepsilon_{yd} = f_{yd}/E_s', latexSubstituted: `\\varepsilon_{yd} = ${texNum(fyd, 1)}/${ES}`, result: { symbol: '\\varepsilon_{yd}', value: epsYd, unit: '‰', digits: 2 } }],
      latexSymbolic: '\\varepsilon_s = \\varepsilon_{cu2}\\,\\dfrac{d - x}{x}',
      latexSubstituted: `\\varepsilon_s = ${texNum(ecu2 * 1000, 1)} \\times \\dfrac{${d} - ${texNum(x, 2)}}{${texNum(x, 2)}}`,
      result: { symbol: '\\varepsilon_s', value: epsS, unit: '‰', digits: 2 },
      compare: { latexSymbolic: '\\varepsilon_s \\ge \\varepsilon_{yd}', latexSubstituted: `${texNum(epsS, 2)} ${yields ? '\\ge' : '<'} ${texNum(epsYd, 2)}\\ \\text{‰}` },
      status: yields ? 'pass' : 'fail',
      note: yields ? 'The steel yields, so the design stress f_yd can be used (E_s = 200 GPa, from the strain diagram).' : NO_YIELD,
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
      result: { symbol: 'A_{s,req}', value: AsReq, unit: u.area, digits: 2 },
    }),
  );
  return { value: { a: ab, x, xd, xdLimit, z, AsReq, epsS, epsYd, ok, reason: ok ? undefined : ductile ? NO_YIELD : REASON }, steps };
}

// steps must never carry NaN/Infinity into the report
function sanitize(steps: Step[]): Step[] {
  return steps.map((s) => (s.result && !Number.isFinite(s.result.value) ? { ...s, result: undefined } : s));
}
