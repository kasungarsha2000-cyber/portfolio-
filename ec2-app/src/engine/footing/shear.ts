// Shear in a footing: beam shear at d from the face (6.2.2) and punching of a column base (6.4.4(2), 6.48 – 6.53).
// VE: EC2-6.2a / EC2-6.2b / EC2-6.3N, EC2-6.38 / 6.39 / 6.41, EC2-6.47 … 6.51, EC2-6.53 (Footing module — verified 2026-10-25)
import { shearNoLinks } from '../design/shear';
import { ndpBadge } from '../ndp';
import type { NdpProfile } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Quantity, Ref, Step } from '../report/types';
import type { Plan } from './bearing';

const q = (symbol: string, value: number, unit: string, digits = 2): Quantity => ({ symbol, value, unit, digits });
const ec2 = (clause: string, extra: Partial<Ref> = {}): Ref => ({ doc: 'EN1992-1-1', clause, ...extra });
const kN = (N: number) => texNum(N / 1e3, 1);

/** Beam shear: the net pressure beyond d from the face, over the full width, against V_Rd,c (heavier side). N. */
export function beamShear(a: { net: (x: number, y: number) => number; plan: Plan; dir: 'x' | 'y'; d: number; AsL: number; fck: number; p: NdpProfile }): Calc<{ VEd: number; VRdc: number; ok: boolean }> {
  const { Lx, By, cx, cy, strip } = a.plan;
  const along = a.dir === 'x' ? Lx : By;
  const c = a.dir === 'x' ? cx : cy;
  const width = a.dir === 'x' ? By : Lx;
  const cant = (along - c) / 2;
  const at = (s: number) => (a.dir === 'x' ? a.net(s, 0) : a.net(0, s));
  const reach = cant - a.d;
  const label = strip ? 'wall' : 'column';
  if (reach <= 0) {
    return {
      value: { VEd: 0, VRdc: 0, ok: true },
      steps: [step({
        id: `VEd-${a.dir}`, title: `Shear at d from the ${label} face${strip ? '' : `, along ${a.dir === 'x' ? 'L' : 'B'}`}`, refs: [ec2('6.2.1(8)')], status: 'info',
        note: `The cantilever (${texNum(cant, 0)} mm) lies within d = ${texNum(a.d, 0)} mm of the face, so the pressure under it goes straight into the ${label}: no beam shear to check.`,
      })],
    };
  }
  const side = (sign: 1 | -1) => {
    const s1 = at(sign * (c / 2 + a.d));
    const s2 = at((sign * along) / 2);
    return { s1, s2, V: (width * reach * (s1 + s2)) / 2 };
  };
  const g = side(1).V >= side(-1).V ? side(1) : side(-1);
  const VEd = g.V;
  const uniform = Math.abs(g.s1 - g.s2) < 1e-12;
  const sh = shearNoLinks({ VEd, bw: width, d: a.d, AsL: a.AsL, fck: a.fck, gammaC: a.p.gammaC, basis: 'member' }, a.p);
  const unit = strip ? 'kN/m' : 'kN';
  const steps: Step[] = [
    step({
      id: `VEd-${a.dir}`, title: `Shear at d from the ${label} face${strip ? '' : `, along ${a.dir === 'x' ? 'L' : 'B'}`}`, refs: [ec2('6.2.1(8)'), ec2('6.2.2(1)')],
      ...(uniform
        ? {
            latexSymbolic: `V_{Ed,${a.dir}} = \\sigma_{net}\\,${strip ? '' : `${a.dir === 'x' ? 'B' : 'L'}\\,`}(a - d)`,
            latexSubstituted: `V_{Ed,${a.dir}} = ${texNum(g.s1 * 1000, 1)} \\times 10^{-3} \\times ${width} \\times (${texNum(cant, 0)} - ${texNum(a.d, 0)}) \\times 10^{-3}`,
          }
        : {
            latexSymbolic: `V_{Ed,${a.dir}} = ${strip ? '' : `${a.dir === 'x' ? 'B' : 'L'}\\,`}(a - d)\\,(\\sigma_d + \\sigma_{edge})/2`,
            latexSubstituted: `V_{Ed,${a.dir}} = ${width} \\times (${texNum(cant, 0)} - ${texNum(a.d, 0)}) \\times (${texNum(g.s1 * 1000, 1)} + ${texNum(g.s2 * 1000, 1)}) \\times 10^{-6}/2`,
          }),
      result: q(`V_{Ed,${a.dir}}`, VEd / 1e3, unit, 1),
      note: 'The net upward pressure (column load only) beyond d from the face, over the full width. Pressures in kPa.',
    }),
    // the shared routine's advice is for slabs; a base gets deeper instead (no shear links in a base here)
    ...sh.steps.map((s) => ({
      ...s, id: `${s.id}-${a.dir}`,
      ...(s.id === 'shear-check' && s.status === 'fail'
        ? { refs: [ec2('6.2.1(3)')], note: 'V_Ed exceeds V_Rd,c: deepen the base or add tension steel. The tool does not design shear reinforcement in a base.' }
        : {}),
    })),
  ];
  return { value: { VEd, VRdc: sh.value.VRdc, ok: sh.value.ok }, steps };
}

/** k of Table 6.1 for a rectangular loaded area, linear between the tabulated c1/c2. */
export function kTable61(ratio: number): number {
  const T: [number, number][] = [[0.5, 0.45], [1, 0.6], [2, 0.7], [3, 0.8]];
  if (ratio <= 0.5) return 0.45;
  if (ratio >= 3) return 0.8;
  for (let i = 1; i < T.length; i++)
    if (ratio <= T[i][0]) {
      const [r0, k0] = T[i - 1];
      const [r1, k1] = T[i];
      return Math.round((k0 + ((ratio - r0) / (r1 - r0)) * (k1 - k0)) * 1e9) / 1e9;
    }
  return 0.8;
}

interface PunchArgs { net: (x: number, y: number) => number; NEd: number; Mx: number; My: number; plan: Plan; d: number; rho: number; fck: number; p: NdpProfile }

/** v_Rd,c of (6.47) without axial stress: C_Rd,c k (100 ρ f_ck)^(1/3) ≥ v_min. */
function vRdcOf(a: { d: number; rho: number; fck: number; p: NdpProfile }) {
  const k = Math.min(2, 1 + Math.sqrt(200 / a.d));
  const rho = Math.min(0.02, a.rho);
  const CRdc = a.p.CRdc(a.p.gammaC);
  const v1 = CRdc * k * (100 * rho * a.fck) ** (1 / 3);
  const vmin = a.p.vmin(k, a.fck);
  return { k, rho, CRdc, v1, vmin, vRdc: Math.max(v1, vmin) };
}

/** W of a rectangular column for a perimeter at a (6.41 with 2d → a): c1²/2 + c1 c2 + 2 c2 a + 4a² + π a c1. */
const Wof = (c1: number, c2: number, a: number) => c1 ** 2 / 2 + c1 * c2 + 2 * c2 * a + 4 * a ** 2 + Math.PI * a * c1;

/** The punching check at one perimeter a from the column face: u, ΔV_Ed, v_Ed (6.49 / 6.51) and v_Rd (6.50). */
export function punchingAt(a: PunchArgs & { a: number }) {
  const { cx, cy, Lx, By } = a.plan;
  const u = 2 * (cx + cy) + 2 * Math.PI * a.a;
  const area = cx * cy + 2 * a.a * (cx + cy) + Math.PI * a.a ** 2;
  // the moment part of the linear pressure integrates to zero over the centred area, so the mean pressure is used
  const dV = (a.NEd / (Lx * By)) * area;
  const VEdRed = Math.max(0, a.NEd - dV);
  const ex = VEdRed > 0 && Math.abs(a.Mx) > 0 ? (kTable61(cx / cy) * Math.abs(a.Mx) * u) / (VEdRed * Wof(cx, cy, a.a)) : 0;
  const ey = VEdRed > 0 && Math.abs(a.My) > 0 ? (kTable61(cy / cx) * Math.abs(a.My) * u) / (VEdRed * Wof(cy, cx, a.a)) : 0;
  const vEd = (VEdRed / (u * a.d)) * (1 + ex + ey);
  const r = vRdcOf(a);
  const vRd = (r.vRdc * 2 * a.d) / a.a;
  return { a: a.a, u, area, dV, VEdRed, vEd, vRd, beta: 1 + ex + ey, ...r };
}

/** Punching of a column base: the column face (6.53) and the perimeters within 2d (6.4.4(2)), the governing one reported. */
export function punching(a: PunchArgs): Calc<{ u0: number; vEd0: number; vRdMax: number; crit: ReturnType<typeof punchingAt>; ok: boolean }> {
  const { cx, cy, Lx, By } = a.plan;
  const { p, d } = a;
  const u0 = 2 * (cx + cy);
  // β at the face from the control perimeter at 2d (6.39, Table 6.1, 6.41), or 1 for a concentric load
  const u1 = 2 * (cx + cy) + 4 * Math.PI * d;
  const bx = Math.abs(a.Mx) > 0 ? (kTable61(cx / cy) * Math.abs(a.Mx) * u1) / (a.NEd * Wof(cx, cy, 2 * d)) : 0;
  const by = Math.abs(a.My) > 0 ? (kTable61(cy / cx) * Math.abs(a.My) * u1) / (a.NEd * Wof(cy, cx, 2 * d)) : 0;
  const beta = 1 + bx + by;
  const vEd0 = (beta * a.NEd) / (u0 * d);
  const nu = 0.6 * (1 - a.fck / 250);
  const fcd = (p.alphaCC * a.fck) / p.gammaC;
  const vRdMax = p.vRdMaxPunch * nu * fcd;
  const faceOk = vEd0 <= vRdMax + 1e-9;
  // perimeters from 0.1d to 2d, kept inside the base
  const aMax = Math.min(2 * d, (Lx - cx) / 2, (By - cy) / 2);
  let crit = punchingAt({ ...a, a: aMax });
  for (let k = 0; k <= 40; k++) {
    const at = punchingAt({ ...a, a: 0.1 * d + ((aMax - 0.1 * d) * k) / 40 });
    if (at.vEd / at.vRd > crit.vEd / crit.vRd) crit = at;
  }
  const perimOk = crit.vEd <= crit.vRd + 1e-9;
  const eccentric = beta > 1 + 1e-9;
  const steps: Step[] = [
    step({
      id: 'u0', title: 'Perimeter of the column', refs: [ec2('6.4.5(3)', { expression: '6.53' })],
      latexSymbolic: 'u_0 = 2\\,(c_x + c_y)', latexSubstituted: `u_0 = 2 \\times (${cx} + ${cy})`,
      result: q('u_0', u0, 'mm', 0),
    }),
    ...(eccentric
      ? [step({
          id: 'beta', title: 'Factor for the eccentricity of the column load', refs: [ec2('6.4.3(3)', { expression: '6.39' }), ec2('6.4.3(3)', { table: '6.1' }), ec2('6.4.3(3)', { expression: '6.41' })],
          parts: [
            { latexSymbolic: 'u_1 = 2\\,(c_x + c_y) + 4\\pi d', latexSubstituted: `u_1 = 2 \\times (${cx} + ${cy}) + 4\\pi \\times ${texNum(d, 0)}`, result: q('u_1', u1, 'mm', 0) },
          ],
          latexSymbolic: '\\beta = 1 + k\\,\\dfrac{M_{Ed}}{V_{Ed}}\\,\\dfrac{u_1}{W_1}',
          result: q('\\beta', beta, '', 3),
          note: `k from Table 6.1 (c₁/c₂ = ${texNum(Math.abs(a.Mx) > 0 ? cx / cy : cy / cx, 2)}), W₁ from (6.41). Moments about both axes are added term by term.`,
        })]
      : []),
    step({
      id: 'vEd0', title: 'Punching stress at the column face', refs: [ec2('6.4.5(3)', { expression: '6.53' })],
      parts: [
        { latexSymbolic: '\\nu = 0.6\\,(1 - f_{ck}/250)', latexSubstituted: `\\nu = 0.6 \\times (1 - ${a.fck}/250)`, result: q('\\nu', nu, '', 3) },
        { latexSymbolic: `v_{Rd,max} = ${p.vRdMaxPunch}\\,\\nu f_{cd}`, latexSubstituted: `v_{Rd,max} = ${p.vRdMaxPunch} \\times ${texNum(nu, 3)} \\times ${texNum(fcd, 2)}`, result: q('v_{Rd,max}', vRdMax, 'MPa', 3) },
      ],
      latexSymbolic: `v_{Ed,0} = ${eccentric ? '\\beta\\,' : ''}V_{Ed}/(u_0 d)`,
      latexSubstituted: `v_{Ed,0} = ${eccentric ? `${texNum(beta, 3)} \\times ` : ''}${kN(a.NEd)} \\times 10^3/(${texNum(u0, 0)} \\times ${texNum(d, 0)})`,
      result: q('v_{Ed,0}', vEd0, 'MPa', 3),
      compare: { latexSymbolic: 'v_{Ed,0} \\le v_{Rd,max}', latexSubstituted: `${texNum(vEd0, 3)} ${faceOk ? '\\le' : '>'} ${texNum(vRdMax, 3)}\\ \\text{MPa}` },
      status: faceOk ? 'pass' : 'fail',
      ndp: ndpBadge(p, 'vRdMaxPunch', 'v_{Rd,max}', `${p.vRdMaxPunch} ν f_cd`),
      note: 'The full column load at the face, without the soil-pressure deduction (conservative). d is the mean of the two layers.',
    }),
    step({
      id: 'vRdc-punch', title: 'Punching resistance at 2d (no shear reinforcement)', refs: [ec2('6.4.4(1)', { expression: '6.47' })],
      parts: [
        { latexSymbolic: 'k = 1 + \\sqrt{200/d} \\quad (\\le 2.0)', latexSubstituted: `k = 1 + \\sqrt{200/${texNum(d, 0)}}${1 + Math.sqrt(200 / d) > 2 ? ` = ${texNum(1 + Math.sqrt(200 / d), 3)} > 2.0` : ''}`, result: q('k', crit.k, '', 3) },
        { latexSymbolic: 'v_{Rd,c,1} = C_{Rd,c}\\,k\\,(100\\rho_l f_{ck})^{1/3}', latexSubstituted: `v_{Rd,c,1} = ${texNum(crit.CRdc, 3)} \\times ${texNum(crit.k, 3)} \\times (100 \\times ${texNum(crit.rho, 5)} \\times ${a.fck})^{1/3}`, result: q('v_{Rd,c,1}', crit.v1, 'MPa', 3) },
        { latexSymbolic: 'v_{min} = 0.035\\,k^{3/2} f_{ck}^{1/2}', latexSubstituted: `v_{min} = 0.035 \\times ${texNum(crit.k, 3)}^{3/2} \\times ${a.fck}^{1/2}`, result: q('v_{min}', crit.vmin, 'MPa', 3) },
      ],
      latexSymbolic: 'v_{Rd,c} = \\max(v_{Rd,c,1};\\ v_{min})',
      latexSubstituted: `v_{Rd,c} = \\max(${texNum(crit.v1, 3)};\\ ${texNum(crit.vmin, 3)})`,
      result: q('v_{Rd,c}', crit.vRdc, 'MPa', 3),
      ndp: ndpBadge(p, 'punching', 'C_{Rd,c},\\ v_{min}', '0.18/γ_C, 0.035 k^1.5 f_ck^0.5'),
      note: 'ρ_l = √(ρ_lx ρ_ly) from the bars of both layers, at most 0.02.',
    }),
    step({
      id: 'punch-crit', title: `Punching at the governing perimeter (a = ${texNum(crit.a, 0)} mm)`, refs: [ec2('6.4.4(2)', { expression: '6.48' }), ec2('6.4.4(2)', { expression: '6.50' }), ec2('6.4.4(2)', { expression: eccentric ? '6.51' : '6.49' })],
      parts: [
        { latexSymbolic: 'u = 2\\,(c_x + c_y) + 2\\pi a', latexSubstituted: `u = 2 \\times (${cx} + ${cy}) + 2\\pi \\times ${texNum(crit.a, 0)}`, result: q('u', crit.u, 'mm', 0) },
        { latexSymbolic: '\\Delta V_{Ed} = \\sigma_{net}\\,(c_x c_y + 2a(c_x + c_y) + \\pi a^2)', latexSubstituted: `\\Delta V_{Ed} = ${texNum((a.NEd / (Lx * By)) * 1000, 1)} \\times ${texNum(crit.area / 1e6, 4)}`, result: q('\\Delta V_{Ed}', crit.dV / 1e3, 'kN', 1) },
        { latexSymbolic: 'V_{Ed,red} = V_{Ed} - \\Delta V_{Ed}', latexSubstituted: `V_{Ed,red} = ${kN(a.NEd)} - ${kN(crit.dV)}`, result: q('V_{Ed,red}', crit.VEdRed / 1e3, 'kN', 1) },
        { latexSymbolic: 'v_{Rd} = v_{Rd,c} \\times 2d/a', latexSubstituted: `v_{Rd} = ${texNum(crit.vRdc, 3)} \\times 2 \\times ${texNum(d, 0)}/${texNum(crit.a, 0)}`, result: q('v_{Rd}', crit.vRd, 'MPa', 3) },
      ],
      latexSymbolic: eccentric ? 'v_{Ed} = \\dfrac{V_{Ed,red}}{u\\,d}\\left[1 + k\\,\\dfrac{M_{Ed}\\,u}{V_{Ed,red}\\,W}\\right]' : 'v_{Ed} = V_{Ed,red}/(u\\,d)',
      latexSubstituted: eccentric
        ? `v_{Ed} = \\dfrac{${kN(crit.VEdRed)} \\times 10^3}{${texNum(crit.u, 0)} \\times ${texNum(d, 0)}} \\times ${texNum(crit.beta, 3)}`
        : `v_{Ed} = ${kN(crit.VEdRed)} \\times 10^3/(${texNum(crit.u, 0)} \\times ${texNum(d, 0)})`,
      result: q('v_{Ed}', crit.vEd, 'MPa', 3),
      compare: { latexSymbolic: 'v_{Ed} \\le v_{Rd}', latexSubstituted: `${texNum(crit.vEd, 3)} ${perimOk ? '\\le' : '>'} ${texNum(crit.vRd, 3)}\\ \\text{MPa}` },
      status: perimOk ? 'pass' : 'fail',
      note: `Perimeters from 0.1d to ${aMax < 2 * d - 1e-9 ? 'the edge of the base' : '2d'} were checked; this one has the least margin. The soil pressure inside it (σ_net in kPa) is deducted (6.4.3(8), 6.48).${perimOk ? '' : ' Deepen the base: the tool does not design punching reinforcement.'}`,
    }),
  ];
  return { value: { u0, vEd0, vRdMax, crit, ok: faceOk && perimOk }, steps };
}
