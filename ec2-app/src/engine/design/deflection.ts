// VE: EC2-7.16a, EC2-7.16b, EC2-7.17, NDP-EC2-7.4.2(2)
import { ndpBadge } from '../ndp';
import type { NdpProfile, SpanDepthSystem } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Ref } from '../report/types';

const SYSTEM_LABEL: Record<SpanDepthSystem, string> = {
  'simply-supported': 'simply supported span',
  'end-span': 'end span of a continuous slab',
  'interior-span': 'interior span',
  'flat-slab': 'flat slab (longer span)',
  cantilever: 'cantilever',
};

export interface SpanDepthResult {
  K: number;
  rho0: number;
  basic: number;
  expression: '7.16a' | '7.16b';
  f310: number;
  fSpan: number;
  allowable: number;
  actual: number;
  ok: boolean;
}

export function spanDepthCheck(
  a: {
    system: SpanDepthSystem; leff: number; d: number; fck: number; rhoReq: number; rhoCompReq?: number;
    AsReq: number; AsProv: number; fyk: number; brittlePartitions: boolean;
  },
  p: NdpProfile,
): Calc<SpanDepthResult> {
  const K = p.spanDepth[a.system].K;
  const sf = Math.sqrt(a.fck);
  const rho0 = 1e-3 * sf;
  const rho = Math.max(a.rhoReq, 1e-4); // guard: a vanishing ratio would make l/d unbounded
  const rhoC = a.rhoCompReq ?? 0;
  const useA = rho <= rho0;
  const basic = useA
    ? K * (11 + (1.5 * sf * rho0) / rho + 3.2 * sf * (rho0 / rho - 1) ** 1.5)
    : K * (11 + (1.5 * sf * rho0) / (rho - rhoC) + (sf / 12) * Math.sqrt(rhoC / rho0));
  const ratio = a.AsReq > 0 ? a.AsProv / a.AsReq : 1;
  // Sri Lanka Table NA.3 note 5 limits A_s,prov/A_s,req (not 310/σ_s) to 1.5
  const ratioUsed = p.asProvRatioCap !== null ? Math.min(ratio, p.asProvRatioCap) : ratio;
  const f310raw = (500 / a.fyk) * ratio;
  const f310 = (500 / a.fyk) * ratioUsed;
  const tableLight = p.spanDepth[a.system].light;
  const leffM = a.leff / 1000;
  const fSpan =
    a.system === 'flat-slab'
      ? (a.leff > 8500 && a.brittlePartitions ? 8.5 / leffM : 1)
      : (a.leff > 7000 && a.brittlePartitions ? 7 / leffM : 1);
  const allowable = basic * f310 * fSpan;
  const actual = a.leff / a.d;
  const ok = actual <= allowable + 1e-9;

  const ref = (expression?: string): Ref => ({ doc: 'EN1992-1-1', clause: '7.4.2(2)', expression });
  const steps = [
    step({
      id: 'K', title: `Structural system factor — ${SYSTEM_LABEL[a.system]}`,
      refs: [{ doc: 'EN1992-1-1', clause: '7.4.2(2)', table: '7.4N' }],
      result: { symbol: 'K', value: K, unit: '', digits: 1 },
      ndp: ndpBadge(p, 'spanDepth', 'K', String(K)),
    }),
    step({
      id: 'rho', title: 'Reinforcement ratios', refs: [ref('7.16.a')],
      latexSymbolic: '\\rho_0 = 10^{-3}\\sqrt{f_{ck}},\\quad \\rho = A_{s,req}/(b d)',
      latexSubstituted: `\\rho_0 = 10^{-3}\\sqrt{${a.fck}} = ${texNum(rho0, 5)},\\quad \\rho = ${texNum(rho, 5)}`,
      result: { symbol: '\\rho', value: rho, unit: '', digits: 5 },
      note: a.rhoReq < 1e-4 ? 'The required ratio is negligible; 0.0001 is used so the expression stays bounded.' : undefined,
    }),
    step({
      id: 'ld-basic', title: 'Basic limiting span/effective depth', refs: [ref(useA ? '7.16.a' : '7.16.b')],
      latexSymbolic: useA
        ? '\\dfrac{l}{d} = K\\left[11 + 1.5\\sqrt{f_{ck}}\\dfrac{\\rho_0}{\\rho} + 3.2\\sqrt{f_{ck}}\\left(\\dfrac{\\rho_0}{\\rho} - 1\\right)^{3/2}\\right]'
        : "\\dfrac{l}{d} = K\\left[11 + 1.5\\sqrt{f_{ck}}\\dfrac{\\rho_0}{\\rho - \\rho'} + \\dfrac{1}{12}\\sqrt{f_{ck}}\\sqrt{\\dfrac{\\rho'}{\\rho_0}}\\right]",
      latexSubstituted: useA
        ? `\\dfrac{l}{d} = ${K}\\left[11 + 1.5\\sqrt{${a.fck}}\\dfrac{${texNum(rho0, 5)}}{${texNum(rho, 5)}} + 3.2\\sqrt{${a.fck}}\\left(\\dfrac{${texNum(rho0, 5)}}{${texNum(rho, 5)}} - 1\\right)^{3/2}\\right]`
        : `\\dfrac{l}{d} = ${K}\\left[11 + 1.5\\sqrt{${a.fck}}\\dfrac{${texNum(rho0, 5)}}{${texNum(rho, 5)} - ${texNum(rhoC, 5)}} + \\dfrac{1}{12}\\sqrt{${a.fck}}\\sqrt{\\dfrac{${texNum(rhoC, 5)}}{${texNum(rho0, 5)}}}\\right]`,
      result: { symbol: '(l/d)_{basic}', value: basic, unit: '', digits: 2 },
      note: basic > 2 * tableLight
        ? `ρ = ${(rho * 100).toFixed(3)} % is far below the ρ = 0.5 % of the "lightly stressed" column of Table 7.4N (l/d = ${tableLight}), and Expression (7.16a) rises steeply as ρ falls, so this limit is large. It follows the standard; for long or thin slabs a calculated check (7.4.3) is more reliable.`
        : undefined,
    }),
    step({
      id: 'f310', title: 'Steel stress modification', refs: [ref('7.17')],
      latexSymbolic: '\\dfrac{310}{\\sigma_s} = \\dfrac{500}{f_{yk}}\\,\\dfrac{A_{s,prov}}{A_{s,req}}',
      latexSubstituted: `\\dfrac{310}{\\sigma_s} = \\dfrac{500}{${a.fyk}} \\times ${ratioUsed < ratio ? texNum(ratioUsed, 2) : `\\dfrac{${texNum(a.AsProv, 1)}}{${texNum(a.AsReq, 1)}}`} = ${texNum(f310, 3)}`,
      result: { symbol: '310/\\sigma_s', value: f310, unit: '', digits: 3 },
      ndp: p.asProvRatioCap !== null ? ndpBadge(p, 'asProvRatioCap', 'A_{s,prov}/A_{s,req}', `≤ ${p.asProvRatioCap}`) : undefined,
      note: ratioUsed < ratio
        ? `A_s,prov/A_s,req = ${ratio.toFixed(2)} is limited to ${p.asProvRatioCap} by the National Annex (without the limit the factor would be ${f310raw.toFixed(3)}).`
        : p.asProvRatioCap === null && f310 > 1.5
          ? 'EN 1992-1-1 itself sets no upper limit on this factor; a National Annex may (Sri Lanka limits A_s,prov/A_s,req to 1.5).'
          : undefined,
    }),
    step({
      id: 'fspan', title: 'Long-span factor', refs: [ref()],
      latexSymbolic: a.system === 'flat-slab' ? 'f = 8.5/l_{eff}\\ (l_{eff} > 8.5\\ \\text{m, brittle partitions})' : 'f = 7/l_{eff}\\ (l_{eff} > 7\\ \\text{m, brittle partitions})',
      result: { symbol: 'f_{span}', value: fSpan, unit: '', digits: 3 },
      note: fSpan === 1 ? (a.brittlePartitions ? 'Span is short enough; no reduction.' : 'No brittle partitions; no reduction.') : undefined,
    }),
    step({
      id: 'ld-check', title: 'Span/effective depth check', refs: [ref()],
      latexSymbolic: '\\dfrac{l_{eff}}{d} \\le (l/d)_{basic} \\times \\dfrac{310}{\\sigma_s} \\times f_{span}',
      latexSubstituted: `\\dfrac{${texNum(a.leff, 0)}}{${texNum(a.d, 1)}} = ${texNum(actual, 2)} ${ok ? '\\le' : '>'} ${texNum(basic, 2)} \\times ${texNum(f310, 3)} \\times ${texNum(fSpan, 3)} = ${texNum(allowable, 2)}`,
      status: ok ? 'pass' : 'fail',
      note: ok ? undefined : 'Increase the slab thickness or provide more tension steel, or check the deflection by calculation (7.4.3).',
    }),
  ];
  return { value: { K, rho0, basic, expression: useA ? '7.16a' : '7.16b', f310, fSpan, allowable, actual, ok }, steps };
}
