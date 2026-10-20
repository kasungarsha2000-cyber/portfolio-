// VE: EC2-7.16a, EC2-7.16b, EC2-7.17, NDP-EC2-7.4.2(2)
import { ndpBadge } from '../ndp';
import type { NdpProfile, SpanDepthSystem } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Ref } from '../report/types';
import type { Basis } from '../report/units';

const systemLabel = (s: SpanDepthSystem, member: string): string => ({
  'simply-supported': 'simply supported span',
  'end-span': `end span of a continuous ${member}`,
  'interior-span': 'interior span',
  'flat-slab': 'flat slab (longer span)',
  cantilever: 'cantilever',
})[s];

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
    /** beams: the section the ratio ρ is taken over (default 1000 d, a 1 m slab strip) */
    rhoBasis?: { symbolic: string; substituted: string };
    /** beams: the flanged-section factor of 7.4.2(2) (0.8 when b_eff/b_w > 3) */
    flange?: { beff: number; bw: number };
    basis?: Basis;
  },
  p: NdpProfile,
): Calc<SpanDepthResult> {
  const member = a.basis === 'member' ? 'beam' : 'slab';
  const fFlange = a.flange ? (a.flange.beff / a.flange.bw > 3 ? 0.8 : 1) : 1;
  const K = p.spanDepth[a.system].K;
  const sf = Math.sqrt(a.fck);
  const rho0 = 1e-3 * sf;
  const rho = Math.max(a.rhoReq, 1e-4); // guard: a vanishing ratio would make l/d unbounded
  const rhoC = a.rhoCompReq ?? 0;
  const useA = rho <= rho0;
  // the two terms inside the bracket of 7.16a / 7.16b, shown as an intermediate line
  const terms = useA
    ? [(1.5 * sf * rho0) / rho, 3.2 * sf * (rho0 / rho - 1) ** 1.5]
    : [(1.5 * sf * rho0) / (rho - rhoC), (sf / 12) * Math.sqrt(rhoC / rho0)];
  const basic = K * (11 + terms[0] + terms[1]);
  const ratio = a.AsReq > 0 ? a.AsProv / a.AsReq : 1;
  // Sri Lanka Table NA.3 note 5 limits A_s,prov/A_s,req (not 310/σ_s) to 1.5
  const ratioUsed = p.asProvRatioCap !== null ? Math.min(ratio, p.asProvRatioCap) : ratio;
  const f310raw = (500 / a.fyk) * ratio;
  const f310 = (500 / a.fyk) * ratioUsed;
  const tableLight = p.spanDepth[a.system].light;
  const leffM = a.leff / 1000;
  const spanLimit = a.system === 'flat-slab' ? 8.5 : 7;
  const fSpan = leffM > spanLimit && a.brittlePartitions ? spanLimit / leffM : 1;
  const allowable = basic * f310 * fSpan * fFlange;
  const actual = a.leff / a.d;
  const ok = actual <= allowable + 1e-9;

  const ref = (expression?: string): Ref => ({ doc: 'EN1992-1-1', clause: '7.4.2(2)', expression });
  const steps = [
    step({
      id: 'K', title: `Structural system factor — ${systemLabel(a.system, member)}`,
      refs: [{ doc: 'EN1992-1-1', clause: '7.4.2(2)', table: '7.4N' }],
      result: { symbol: 'K', value: K, unit: '', digits: 1 },
      ndp: ndpBadge(p, 'spanDepth', 'K', String(K)),
    }),
    step({
      id: 'rho', title: 'Reinforcement ratios', refs: [ref('7.16.a')],
      parts: [{ latexSymbolic: '\\rho_0 = 10^{-3}\\sqrt{f_{ck}}', latexSubstituted: `\\rho_0 = 10^{-3} \\times \\sqrt{${a.fck}}`, result: { symbol: '\\rho_0', value: rho0, unit: '', digits: 5 } }],
      latexSymbolic: `\\rho = \\dfrac{A_{s,req}}{${a.rhoBasis?.symbolic ?? 'b\\,d'}}`,
      latexSubstituted: `\\rho = \\dfrac{${texNum(a.AsReq, 1)}}{${a.rhoBasis?.substituted ?? `1000 \\times ${texNum(a.d, 1)}`}}${a.rhoReq < 1e-4 ? ` = ${texNum(a.rhoReq, 6)} < 0.0001` : ''}`,
      result: { symbol: '\\rho', value: rho, unit: '', digits: 5 },
      note: a.rhoReq < 1e-4 ? 'The required ratio is negligible; 0.0001 is used so the expression stays bounded.' : useA ? 'ρ ≤ ρ₀, so Expression (7.16a) applies.' : 'ρ > ρ₀, so Expression (7.16b) applies.',
    }),
    step({
      id: 'ld-basic', title: 'Basic limiting span/effective depth', refs: [ref(useA ? '7.16.a' : '7.16.b')],
      latexSymbolic: useA
        ? '(l/d)_{basic} = K\\left[11 + 1.5\\sqrt{f_{ck}}\\dfrac{\\rho_0}{\\rho} + 3.2\\sqrt{f_{ck}}\\left(\\dfrac{\\rho_0}{\\rho} - 1\\right)^{3/2}\\right]'
        : "(l/d)_{basic} = K\\left[11 + 1.5\\sqrt{f_{ck}}\\dfrac{\\rho_0}{\\rho - \\rho'} + \\dfrac{1}{12}\\sqrt{f_{ck}}\\sqrt{\\dfrac{\\rho'}{\\rho_0}}\\right]",
      latexSubstituted: (useA
        ? `(l/d)_{basic} = ${K}\\left[11 + 1.5\\sqrt{${a.fck}}\\dfrac{${texNum(rho0, 5)}}{${texNum(rho, 5)}} + 3.2\\sqrt{${a.fck}}\\left(\\dfrac{${texNum(rho0, 5)}}{${texNum(rho, 5)}} - 1\\right)^{3/2}\\right]`
        : `(l/d)_{basic} = ${K}\\left[11 + 1.5\\sqrt{${a.fck}}\\dfrac{${texNum(rho0, 5)}}{${texNum(rho, 5)} - ${texNum(rhoC, 5)}} + \\dfrac{1}{12}\\sqrt{${a.fck}}\\sqrt{\\dfrac{${texNum(rhoC, 5)}}{${texNum(rho0, 5)}}}\\right]`)
        + ` = ${K} \\times (11 + ${texNum(terms[0], 2)} + ${texNum(terms[1], 2)})`,
      result: { symbol: '(l/d)_{basic}', value: basic, unit: '', digits: 2 },
      note: basic > 2 * tableLight
        ? `ρ = ${(rho * 100).toFixed(3)} % is far below the ρ = 0.5 % of the "lightly stressed" column of Table 7.4N (l/d = ${tableLight}), and Expression (7.16a) rises steeply as ρ falls, so this limit is large. It follows the standard; for long or slender ${member}s a calculated check (7.4.3) is more reliable.`
        : undefined,
    }),
    step({
      id: 'f310', title: 'Steel stress modification', refs: [ref('7.17')],
      parts: [{
        latexSymbolic: `A_{s,prov}/A_{s,req}${p.asProvRatioCap !== null ? ` \\quad (\\le ${p.asProvRatioCap})` : ''}`,
        latexSubstituted: `A_{s,prov}/A_{s,req} = \\dfrac{${texNum(a.AsProv, 1)}}{${texNum(a.AsReq, 1)}}${ratioUsed < ratio ? ` = ${texNum(ratio, 3)} > ${p.asProvRatioCap}` : ''}`,
        result: { symbol: 'A_{s,prov}/A_{s,req}', value: ratioUsed, unit: '', digits: 3 },
      }],
      latexSymbolic: '310/\\sigma_s = \\dfrac{500}{f_{yk}} \\times A_{s,prov}/A_{s,req}',
      latexSubstituted: `310/\\sigma_s = \\dfrac{500}{${a.fyk}} \\times ${texNum(ratioUsed, 3)}`,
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
      ...(fSpan < 1
        ? { latexSymbolic: `f_{span} = ${spanLimit}/l_{eff}`, latexSubstituted: `f_{span} = ${spanLimit}/${texNum(leffM, 3)}` }
        : {}),
      result: { symbol: 'f_{span}', value: fSpan, unit: '', digits: 3 },
      note: fSpan < 1
        ? `l_eff = ${texNum(leffM, 2)} m > ${spanLimit} m and the ${member} carries brittle partitions (l_eff in m).`
        : a.brittlePartitions ? `l_eff ≤ ${spanLimit} m, so no reduction.` : 'No brittle partitions, so no reduction.',
    }),
    ...(a.flange
      ? [step({
          id: 'f-flange', title: 'Flanged section factor', refs: [ref()],
          parts: [{ latexSubstituted: `b_{eff}/b_w = ${texNum(a.flange.beff, 0)}/${texNum(a.flange.bw, 0)}`, result: { symbol: 'b_{eff}/b_w', value: a.flange.beff / a.flange.bw, unit: '', digits: 2 } }],
          result: { symbol: 'f_{fl}', value: fFlange, unit: '', digits: 1 },
          note: fFlange < 1 ? 'The flange is more than 3 times as wide as the web, so the l/d limit is multiplied by 0.8.' : 'The flange is not more than 3 times as wide as the web, so no reduction.',
        })]
      : []),
    step({
      id: 'ld-check', title: 'Span/effective depth check', refs: [ref()],
      parts: [
        { latexSubstituted: `l_{eff}/d = \\dfrac{${texNum(a.leff, 0)}}{${texNum(a.d, 1)}}`, result: { symbol: 'l_{eff}/d', value: actual, unit: '', digits: 2 } },
        a.flange
          ? {
              latexSymbolic: '(l/d)_{lim} = (l/d)_{basic} \\times 310/\\sigma_s \\times f_{span} \\times f_{fl}',
              latexSubstituted: `(l/d)_{lim} = ${texNum(basic, 2)} \\times ${texNum(f310, 3)} \\times ${texNum(fSpan, 3)} \\times ${texNum(fFlange, 1)}`,
              result: { symbol: '(l/d)_{lim}', value: allowable, unit: '', digits: 2 },
            }
          : {
              latexSymbolic: '(l/d)_{lim} = (l/d)_{basic} \\times 310/\\sigma_s \\times f_{span}',
              latexSubstituted: `(l/d)_{lim} = ${texNum(basic, 2)} \\times ${texNum(f310, 3)} \\times ${texNum(fSpan, 3)}`,
              result: { symbol: '(l/d)_{lim}', value: allowable, unit: '', digits: 2 },
            },
      ],
      compare: { latexSymbolic: 'l_{eff}/d \\le (l/d)_{lim}', latexSubstituted: `${texNum(actual, 2)} ${ok ? '\\le' : '>'} ${texNum(allowable, 2)}` },
      status: ok ? 'pass' : 'fail',
      note: ok ? undefined : `Increase the ${member === 'beam' ? 'beam depth' : 'slab thickness'} or provide more tension steel, or check the deflection by calculation (7.4.3).`,
    }),
  ];
  return { value: { K, rho0, basic, expression: useA ? '7.16a' : '7.16b', f310, fSpan, allowable, actual, ok }, steps };
}
