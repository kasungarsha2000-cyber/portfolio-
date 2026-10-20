// VE: EC2-6.2a, EC2-6.2b, EC2-6.3N, EC2-9.3.2(1)
import { ndpBadge } from '../ndp';
import type { NdpProfile } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Ref, Step } from '../report/types';
import { UNITS, type Basis } from '../report/units';

const R = (expression: string): Ref => ({ doc: 'EN1992-1-1', clause: '6.2.2(1)', expression });
const coef = (v: number) => String(Math.round(v * 10000) / 10000);

export function shearNoLinks(
  a: { VEd: number; bw: number; d: number; AsL: number; fck: number; gammaC: number; basis?: Basis },
  p: NdpProfile,
): Calc<{ k: number; rhoL: number; vmin: number; VRdc: number; ok: boolean }> {
  const { VEd, bw, d, AsL, fck, gammaC } = a;
  const u = UNITS[a.basis ?? 'strip'];
  const kRaw = 1 + Math.sqrt(200 / d);
  const k = Math.min(kRaw, 2.0);
  const rhoRaw = AsL / (bw * d);
  const rhoL = Math.min(rhoRaw, 0.02);
  const CRdc = p.CRdc(gammaC);
  const v1 = CRdc * k * (100 * rhoL * fck) ** (1 / 3);
  const vmin = p.vmin(k, fck);
  const v = Math.max(v1, vmin);
  const VRdc = v * bw * d;
  const ok = VEd <= VRdc + 1e-9;
  const steps: Step[] = [
    step({
      id: 'k', title: 'Size factor', refs: [R('6.2.a')],
      latexSymbolic: 'k = 1 + \\sqrt{200/d} \\quad (\\le 2.0)',
      latexSubstituted: `k = 1 + \\sqrt{200/${texNum(d, 1)}}${kRaw > 2 ? ` = ${texNum(kRaw, 3)} > 2.0` : ''}`,
      result: { symbol: 'k', value: k, unit: '', digits: 3 },
      note: 'd in mm.',
    }),
    step({
      id: 'rhoL', title: 'Tension reinforcement ratio', refs: [R('6.2.a')],
      latexSymbolic: '\\rho_l = \\dfrac{A_{sl}}{b_w d} \\quad (\\le 0.02)',
      latexSubstituted: `\\rho_l = \\dfrac{${texNum(AsL, 1)}}{${bw} \\times ${texNum(d, 1)}}${rhoRaw > 0.02 ? ` = ${texNum(rhoRaw, 5)} > 0.02` : ''}`,
      result: { symbol: '\\rho_l', value: rhoL, unit: '', digits: 5 },
      note: 'A_sl is the tension steel extending at least (l_bd + d) beyond the section (Figure 6.3).',
    }),
    step({
      id: 'vmin', title: 'Minimum shear strength', refs: [R('6.3N')],
      latexSymbolic: 'v_{min} = 0.035\\,k^{3/2} f_{ck}^{1/2}',
      latexSubstituted: `v_{min} = 0.035 \\times ${texNum(k, 3)}^{3/2} \\times ${fck}^{1/2}`,
      result: { symbol: 'v_{min}', value: vmin, unit: 'MPa', digits: 3 },
      ndp: ndpBadge(p, 'vmin', 'v_{min}', '0.035 k^{3/2} f_{ck}^{1/2}'),
    }),
    step({
      id: 'VRdc', title: 'Shear resistance without shear reinforcement', refs: [R('6.2.a'), R('6.2.b')],
      parts: [
        {
          latexSymbolic: `C_{Rd,c} = ${coef(CRdc * gammaC)}/\\gamma_C`,
          latexSubstituted: `C_{Rd,c} = ${coef(CRdc * gammaC)}/${gammaC}`,
          result: { symbol: 'C_{Rd,c}', value: CRdc, unit: '', digits: 3 },
        },
        {
          latexSymbolic: 'v_{Rd,c} = C_{Rd,c}\\,k\\,(100\\rho_l f_{ck})^{1/3}',
          latexSubstituted: `v_{Rd,c} = ${texNum(CRdc, 3)} \\times ${texNum(k, 3)} \\times (100 \\times ${texNum(rhoL, 5)} \\times ${fck})^{1/3}`,
          result: { symbol: 'v_{Rd,c}', value: v1, unit: 'MPa', digits: 3 },
        },
      ],
      latexSymbolic: 'V_{Rd,c} = \\max(v_{Rd,c};\\ v_{min})\\,b_w d',
      latexSubstituted: `V_{Rd,c} = \\max(${texNum(v1, 3)};\\ ${texNum(vmin, 3)}) \\times ${bw} \\times ${texNum(d, 1)} = ${texNum(v, 3)} \\times ${bw} \\times ${texNum(d, 1)}`,
      result: { symbol: 'V_{Rd,c}', value: VRdc / 1000, unit: u.force, digits: 2 },
      ndp: ndpBadge(p, 'CRdc', 'C_{Rd,c}', `${coef(CRdc * gammaC)}/γ_C = ${texNum(CRdc, 3)}`),
      note: vmin > v1 ? 'v_min governs (Expression 6.2.b). σ_cp = 0 (no axial force); N in N, lengths in mm.' : 'Expression 6.2.a governs. σ_cp = 0 (no axial force).',
    }),
    step({
      id: 'shear-check', title: 'Shear check',
      refs: ok ? [{ doc: 'EN1992-1-1', clause: '6.2.1(3)' }] : [{ doc: 'EN1992-1-1', clause: '6.2.1(3)' }, { doc: 'EN1992-1-1', clause: '9.3.2(1)' }],
      latexSymbolic: 'V_{Ed} \\le V_{Rd,c}',
      latexSubstituted: `${texNum(VEd / 1000, 2)} ${ok ? '\\le' : '>'} ${texNum(VRdc / 1000, 2)}\\ \\text{${u.force}}`,
      status: ok ? 'pass' : 'fail',
      note: ok
        ? 'No shear reinforcement is needed.'
        : 'V_Ed exceeds V_Rd,c. A slab with shear reinforcement must be at least 200 mm deep (9.3.2(1)); increase the slab thickness or the tension steel at the support.',
    }),
  ];
  return { value: { k, rhoL, vmin, VRdc, ok }, steps };
}
