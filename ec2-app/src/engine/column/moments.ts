// First order moments with imperfections, nominal curvature second order moment and the design moment of a column.
// VE: EC2-5.31 … 5.37, EC2-5.2, EC2-6.1 (6.1(4)) (Column module — verified 2026-10-21)
// Forces in N, moments in Nmm, lengths in mm inside; shown in kN, kNm and mm.
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Quantity, Ref, Step, Working } from '../report/types';
import type { ColumnAxis } from './types';

const ec2 = (clause: string, extra: Partial<Ref> = {}): Ref => ({ doc: 'EN1992-1-1', clause, ...extra });
const q = (symbol: string, value: number, unit: string, digits = 2): Quantity => ({ symbol, value, unit, digits });
const kNm = (M: number) => texNum(M / 1e6, 2);
const kN = (N: number) => texNum(N / 1e3, 0);
/** a signed number in TeX, bracketed when negative */
const signed = (v: string) => (v.startsWith('-') ? `(${v})` : v);

/** n = N_Ed/(A_c f_cd) and ω = A_s f_yd/(A_c f_cd). */
export function axialRatios(a: { NEd: number; Ac: number; fcd: number; As: number; fyd: number }): Calc<{ n: number; omega: number }> {
  const n = a.NEd / (a.Ac * a.fcd);
  const omega = (a.As * a.fyd) / (a.Ac * a.fcd);
  return {
    value: { n, omega },
    steps: [
      step({
        id: 'n', title: 'Relative axial force', refs: [ec2('5.8.3.1(1)', { expression: '5.13N' })],
        latexSymbolic: 'n = \\dfrac{N_{Ed}}{A_c f_{cd}}', latexSubstituted: `n = \\dfrac{${kN(a.NEd)} \\times 10^3}{${texNum(a.Ac, 0)} \\times ${texNum(a.fcd, 2)}}`,
        result: q('n', n, '', 3),
      }),
      step({
        id: 'omega', title: 'Mechanical reinforcement ratio', refs: [ec2('5.8.3.1(1)', { expression: '5.13N' })],
        latexSymbolic: '\\omega = \\dfrac{A_s f_{yd}}{A_c f_{cd}}', latexSubstituted: `\\omega = \\dfrac{${texNum(a.As, 0)} \\times ${texNum(a.fyd, 1)}}{${texNum(a.Ac, 0)} \\times ${texNum(a.fcd, 2)}}`,
        result: q('\\omega', omega, '', 3),
        note: 'A_s is the total area of the longitudinal bars provided.',
      }),
    ],
  };
}

/** The larger end moment M02 (made positive) and the other end M01, both with N_Ed·e_i added in the direction of M02. */
export function firstOrder(a: { top: number; bottom: number; NEd: number; ei: number; axis: ColumnAxis }): Calc<{ M01: number; M02: number; rm: number }> {
  const topLarger = Math.abs(a.top) >= Math.abs(a.bottom);
  const big = topLarger ? a.top : a.bottom;
  const small = topLarger ? a.bottom : a.top;
  const sign = big < 0 ? -1 : 1;
  const Mi = a.NEd * a.ei;
  const M02 = Math.abs(big) + Mi;
  const M01 = sign * small + Mi;
  const rm = M01 / M02;
  const ax = a.axis;
  return {
    value: { M01, M02, rm },
    steps: [
      step({
        id: `M02-${ax}`, title: `Larger first order end moment about ${ax}, with the imperfection`, refs: [ec2('5.8.8.2(1)', { expression: '5.31' }), ec2('5.2(7)')],
        latexSymbolic: `M_{02,${ax}} = |M_{${topLarger ? 'top' : 'bot'}}| + N_{Ed}\\,e_{i,${ax}}`,
        latexSubstituted: `M_{02,${ax}} = ${kNm(Math.abs(big))} + ${kN(a.NEd)} \\times ${texNum(a.ei, 1)} \\times 10^{-3}`,
        result: q(`M_{02,${ax}}`, M02 / 1e6, 'kNm', 2),
        note: 'First order effects include the geometric imperfections (5.8.1), so N_Ed·e_i is added to the end moments in the direction that increases the larger one.',
      }),
      step({
        id: `M01-${ax}`, title: `Smaller first order end moment about ${ax}, with the imperfection`, refs: [ec2('5.8.8.2(2)')],
        latexSymbolic: `M_{01,${ax}} = M_{${topLarger ? 'bot' : 'top'}} + N_{Ed}\\,e_{i,${ax}}`,
        latexSubstituted: `M_{01,${ax}} = ${signed(kNm(sign * small))} + ${kN(a.NEd)} \\times ${texNum(a.ei, 1)} \\times 10^{-3}`,
        result: q(`M_{01,${ax}}`, M01 / 1e6, 'kNm', 2),
        note: 'M₀₁ has the same sign as M₀₂ when both give tension on the same side (single curvature), and the opposite sign in double curvature.',
      }),
      step({
        id: `rm-${ax}`, title: `Moment ratio about ${ax}`, refs: [ec2('5.8.3.1(1)', { expression: '5.13N' })],
        latexSymbolic: `r_{m,${ax}} = M_{01,${ax}}/M_{02,${ax}}`,
        latexSubstituted: `r_{m,${ax}} = ${signed(kNm(M01))}/${kNm(M02)}`,
        result: q(`r_{m,${ax}}`, rm, '', 3),
      }),
    ],
  };
}

/** Nominal curvature 1/r = K_r K_φ / r0 (5.34), returned per metre. d in mm, stresses in MPa. */
export function curvature(a: { fyd: number; Es: number; d: number; n: number; omega: number; phiEf: number; fck: number; lambda: number; axis: ColumnAxis }): Calc<{ eyd: number; invR0: number; Kr: number; beta: number; Kphi: number; invR: number }> {
  const ax = a.axis;
  const eyd = a.fyd / a.Es;
  const invR0 = (eyd / (0.45 * a.d)) * 1000;
  const nu = 1 + a.omega;
  const KrRaw = (nu - a.n) / (nu - 0.4);
  const Kr = Math.min(1, Math.max(0, KrRaw));
  const beta = 0.35 + a.fck / 200 - a.lambda / 150;
  const KphiRaw = 1 + beta * a.phiEf;
  const Kphi = Math.max(1, KphiRaw);
  const invR = Kr * Kphi * invR0;
  const steps: Step[] = [
    step({
      id: `invr0-${ax}`, title: `Basic curvature about ${ax}`, refs: [ec2('5.8.8.3(1)', { expression: '5.34' })],
      parts: [{ latexSymbolic: '\\varepsilon_{yd} = f_{yd}/E_s', latexSubstituted: `\\varepsilon_{yd} = ${texNum(a.fyd, 1)}/${a.Es}`, result: q('\\varepsilon_{yd}', eyd, '', 5) }],
      latexSymbolic: `1/r_{0,${ax}} = \\dfrac{\\varepsilon_{yd}}{0.45\\,d}`,
      latexSubstituted: `1/r_{0,${ax}} = \\dfrac{${texNum(eyd, 5)}}{0.45 \\times ${texNum(a.d / 1000, 4)}}`,
      result: q(`1/r_{0,${ax}}`, invR0, '1/m', 5),
      note: 'd in metres, so the curvature is per metre.',
    }),
    step({
      id: `Kr-${ax}`, title: 'Correction factor for axial load', refs: [ec2('5.8.8.3(3)', { expression: '5.36' })],
      parts: [{ latexSymbolic: 'n_u = 1 + \\omega', latexSubstituted: `n_u = 1 + ${texNum(a.omega, 3)}`, result: q('n_u', nu, '', 3) }],
      latexSymbolic: 'K_r = \\dfrac{n_u - n}{n_u - n_{bal}} \\quad (\\le 1)',
      latexSubstituted: `K_r = \\dfrac{${texNum(nu, 3)} - ${texNum(a.n, 3)}}{${texNum(nu, 3)} - 0.4}${KrRaw > 1 ? ` = ${texNum(KrRaw, 3)} > 1` : KrRaw < 0 ? ` = ${texNum(KrRaw, 3)} < 0` : ''}`,
      result: q('K_r', Kr, '', 3),
      note: 'n_bal = 0.4, the value of n at the largest moment resistance that 5.8.8.3(3) allows.',
    }),
    step({
      id: `Kphi-${ax}`, title: 'Factor for creep', refs: [ec2('5.8.8.3(4)', { expression: '5.37' })],
      parts: [{ latexSymbolic: '\\beta = 0.35 + f_{ck}/200 - \\lambda/150', latexSubstituted: `\\beta = 0.35 + ${a.fck}/200 - ${texNum(a.lambda, 1)}/150`, result: q('\\beta', beta, '', 3) }],
      latexSymbolic: 'K_\\varphi = 1 + \\beta\\,\\varphi_{ef} \\quad (\\ge 1)',
      latexSubstituted: `K_\\varphi = 1 + ${signed(texNum(beta, 3))} \\times ${texNum(a.phiEf, 2)}${KphiRaw < 1 ? ` = ${texNum(KphiRaw, 3)} < 1` : ''}`,
      result: q('K_\\varphi', Kphi, '', 3),
    }),
    step({
      id: `invr-${ax}`, title: `Curvature about ${ax}`, refs: [ec2('5.8.8.3(1)', { expression: '5.34' })],
      latexSymbolic: `1/r_${ax} = K_r\\,K_\\varphi\\,(1/r_{0,${ax}})`,
      latexSubstituted: `1/r_${ax} = ${texNum(Kr, 3)} \\times ${texNum(Kphi, 3)} \\times ${texNum(invR0, 5)}`,
      result: q(`1/r_${ax}`, invR, '1/m', 5),
    }),
  ];
  return { value: { eyd, invR0, Kr, beta, Kphi, invR }, steps };
}

/** Deflection e2 = (1/r)·l0²/c (c = 10, constant section) and M2 = N_Ed·e2 (5.33). 1/r per metre, l0 in mm. */
export function secondOrder(a: { invR: number; l0: number; NEd: number; axis: ColumnAxis }): Calc<{ e2: number; M2: number }> {
  const ax = a.axis;
  const e2 = ((a.invR / 1000) * a.l0 ** 2) / 10;
  const M2 = a.NEd * e2;
  return {
    value: { e2, M2 },
    steps: [
      step({
        id: `e2-${ax}`, title: `Second order deflection about ${ax}`, refs: [ec2('5.8.8.2(3)', { expression: '5.33' }), ec2('5.8.8.2(4)')],
        latexSymbolic: `e_{2,${ax}} = (1/r_${ax})\\,l_{0,${ax}}^2/c`,
        latexSubstituted: `e_{2,${ax}} = (${texNum(a.invR, 5)}/1000) \\times ${texNum(a.l0, 0)}^2/10`,
        result: q(`e_{2,${ax}}`, e2, 'mm', 1),
        note: 'c = 10 (≈ π²) for a constant cross-section; 1/r is divided by 1000 to work in millimetres.',
      }),
      step({
        id: `M2-${ax}`, title: `Nominal second order moment about ${ax}`, refs: [ec2('5.8.8.2(3)', { expression: '5.33' })],
        latexSymbolic: `M_{2,${ax}} = N_{Ed}\\,e_{2,${ax}}`,
        latexSubstituted: `M_{2,${ax}} = ${kN(a.NEd)} \\times ${texNum(e2, 1)} \\times 10^{-3}`,
        result: q(`M_{2,${ax}}`, M2 / 1e6, 'kNm', 2),
      }),
    ],
  };
}

type Governs = 'M02' | 'M0e+M2' | 'M02+M2' | 'e0';
interface MomentArgs { braced: boolean; slender: boolean; M01: number; M02: number; M2: number; NEd: number; depth: number }

function terms(a: MomentArgs) {
  const e0 = Math.max(a.depth / 30, 20);
  const M0eRaw = 0.6 * a.M02 + 0.4 * a.M01;
  const M0e = Math.max(M0eRaw, 0.4 * a.M02);
  const cands: [Governs, number][] = a.braced
    ? [['M02', a.M02], ...(a.slender ? [['M0e+M2', M0e + a.M2] as [Governs, number]] : [])]
    : [[a.slender ? 'M02+M2' : 'M02', a.M02 + (a.slender ? a.M2 : 0)]];
  return { e0, M0eRaw, M0e, cands };
}

/** The design moment as a number; `floor: false` leaves out the minimum N_Ed·e0 (one direction at a time in biaxial bending). */
export function designMomentValue(a: MomentArgs & { floor: boolean }): number {
  const t = terms(a);
  return Math.max(...t.cands.map((c) => c[1]), a.floor ? a.NEd * t.e0 : 0);
}

/** M_Ed: braced max{M02; M0e + M2; N_Ed e0}; unbraced max{M02 + M2; N_Ed e0} (5.31, 5.32, 6.1(4)). */
export function designMoment(a: MomentArgs & { axis: ColumnAxis }): Calc<{ e0: number; M0e: number; MEd: number; governs: Governs }> {
  const ax = a.axis;
  const t = terms(a);
  const Me0 = a.NEd * t.e0;
  const all: [Governs, number][] = [...t.cands, ['e0', Me0]];
  const [governs, MEd] = all.reduce((g, c) => (c[1] > g[1] + 1e-6 ? c : g));
  const dSym = ax === 'z' ? 'h' : 'b';
  const parts: Working[] = [
    { latexSymbolic: `e_0 = \\max(${dSym}/30;\\ 20)`, latexSubstituted: `e_0 = \\max(${texNum(a.depth / 30, 1)};\\ 20)`, result: q('e_0', t.e0, 'mm', 1) },
    { latexSymbolic: `M_{min,${ax}} = N_{Ed}\\,e_0`, latexSubstituted: `M_{min,${ax}} = ${kN(a.NEd)} \\times ${texNum(t.e0, 1)} \\times 10^{-3}`, result: q(`M_{min,${ax}}`, Me0 / 1e6, 'kNm', 2) },
  ];
  const steps: Step[] = [];
  if (a.braced && a.slender) {
    steps.push(step({
      id: `M0e-${ax}`, title: `Equivalent first order moment about ${ax}`, refs: [ec2('5.8.8.2(2)', { expression: '5.32' })],
      latexSymbolic: `M_{0e,${ax}} = 0.6\\,M_{02,${ax}} + 0.4\\,M_{01,${ax}} \\quad (\\ge 0.4\\,M_{02,${ax}})`,
      latexSubstituted: `M_{0e,${ax}} = 0.6 \\times ${kNm(a.M02)} + 0.4 \\times ${signed(kNm(a.M01))}${t.M0eRaw < t.M0e - 1e-6 ? ` = ${kNm(t.M0eRaw)} < ${kNm(0.4 * a.M02)}` : ''}`,
      result: q(`M_{0e,${ax}}`, t.M0e / 1e6, 'kNm', 2),
      note: 'M_0e acts at mid-height, where the second order moment is largest; the end moments alone act at the braced ends.',
    }));
    parts.push({ latexSymbolic: `M_{0e+2,${ax}} = M_{0e,${ax}} + M_{2,${ax}}`, latexSubstituted: `M_{0e+2,${ax}} = ${kNm(t.M0e)} + ${kNm(a.M2)}`, result: q(`M_{0e+2,${ax}}`, (t.M0e + a.M2) / 1e6, 'kNm', 2) });
  }
  if (!a.braced && a.slender)
    parts.push({ latexSymbolic: `M_{02+2,${ax}} = M_{02,${ax}} + M_{2,${ax}}`, latexSubstituted: `M_{02+2,${ax}} = ${kNm(a.M02)} + ${kNm(a.M2)}`, result: q(`M_{02+2,${ax}}`, (a.M02 + a.M2) / 1e6, 'kNm', 2) });
  const symTerms = a.braced
    ? [`M_{02,${ax}}`, ...(a.slender ? [`M_{0e+2,${ax}}`] : []), `M_{min,${ax}}`]
    : [a.slender ? `M_{02+2,${ax}}` : `M_{02,${ax}}`, `M_{min,${ax}}`];
  const numTerms = [...t.cands.map((c) => kNm(c[1])), kNm(Me0)];
  const why: Record<Governs, string> = {
    M02: 'the larger end moment governs',
    'M0e+M2': 'the mid-height moment M_0e + M_2 governs',
    'M02+M2': 'the end moment with the second order moment governs (unbraced: both are largest at the same end)',
    e0: 'the minimum eccentricity e_0 governs',
  };
  steps.push(step({
    id: `MEd-${ax}`, title: `Design moment about ${ax}`, refs: [ec2('5.8.8.2(1)', { expression: '5.31' }), ec2('6.1(4)')],
    parts,
    latexSymbolic: `M_{Ed,${ax}} = \\max(${symTerms.join(';\\ ')})`,
    latexSubstituted: `M_{Ed,${ax}} = \\max(${numTerms.join(';\\ ')})`,
    result: q(`M_{Ed,${ax}}`, MEd / 1e6, 'kNm', 2),
    note: `${a.slender ? '' : 'Second order effects are ignored in this direction. '}${why[governs][0].toUpperCase()}${why[governs].slice(1)}.`,
  }));
  return { value: { e0: t.e0, M0e: t.M0e, MEd, governs }, steps };
}
