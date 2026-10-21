// Slenderness of an isolated column: effective length, imperfection, effective creep and the slenderness limit.
// VE: EC2-5.1 / 5.2, EC2-5.13N, EC2-5.14 / 5.15 / 5.16, EC2-5.19 (Column module — verified 2026-10-21)
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Quantity, Ref, Step, Working } from '../report/types';
import type { AxisRestraint, ColumnAxis, Fig57 } from './types';

const ec2 = (clause: string, extra: Partial<Ref> = {}): Ref => ({ doc: 'EN1992-1-1', clause, ...extra });
const q = (symbol: string, value: number, unit: string, digits = 2): Quantity => ({ symbol, value, unit, digits });

const FIG57: Record<Fig57, { factor: number; braced: boolean; text: string; tex: string }> = {
  a: { factor: 1, braced: true, text: 'a) pinned at both ends', tex: 'l' },
  b: { factor: 2, braced: false, text: 'b) fixed at the base, free at the top (cantilever)', tex: '2\\,l' },
  c: { factor: 0.7, braced: true, text: 'c) fixed at one end, pinned at the other', tex: '0.7\\,l' },
  d: { factor: 0.5, braced: true, text: 'd) fixed at both ends', tex: 'l/2' },
  e: { factor: 1, braced: false, text: 'e) fixed at both ends, one end free to sway', tex: 'l' },
};
export const fig57Label = (c: Fig57) => FIG57[c].text;

/** Whether a direction is braced: as entered for k1, k2, or from the Figure 5.7 case. */
export const isBraced = (r: AxisRestraint): boolean => (r.mode === 'k' ? r.braced : FIG57[r.case].braced);

/** Effective length about one axis: Figure 5.7, or (5.15) braced / (5.16) unbraced from k1 and k2. */
export function effectiveLength(a: { l: number; r: AxisRestraint; axis: ColumnAxis }): Calc<{ l0: number; braced: boolean }> {
  const { l, r, axis } = a;
  const sym = `l_{0,${axis}}`;
  if (r.mode === 'figure') {
    const f = FIG57[r.case];
    const l0 = f.factor * l;
    return {
      value: { l0, braced: f.braced },
      steps: [step({
        id: `l0-${axis}`, title: `Effective length about ${axis}`, refs: [ec2('5.8.3.2(2)', { figure: '5.7' })],
        latexSymbolic: `${sym} = ${f.tex}`,
        ...(f.factor === 1 ? {} : { latexSubstituted: `${sym} = ${f.factor === 0.5 ? `${l}/2` : `${f.factor} \\times ${l}`}` }),
        result: q(sym, l0, 'mm', 0),
        note: `Figure 5.7 case ${f.text}: ${f.braced ? 'braced (no sway)' : 'unbraced (sway)'}.`,
      })],
    };
  }
  const parts: Working[] = [];
  const kUsed = (n: 1 | 2, k: number) => {
    if (k >= 0.1) return k;
    parts.push({ latexSymbolic: `k_${n} = \\max(k_{${n},in};\\ 0.1)`, latexSubstituted: `k_${n} = \\max(${texNum(k, 2)};\\ 0.1)`, result: q(`k_${n}`, 0.1, '', 2) });
    return 0.1;
  };
  const k1 = kUsed(1, r.k1);
  const k2 = kUsed(2, r.k2);
  const kNote = 'k = (θ/M)(EI/l) is the relative flexibility of the end restraint (0 rigid, ∞ pinned); 0.1 is the smallest value used.';
  if (r.braced) {
    const l0 = 0.5 * l * Math.sqrt((1 + k1 / (0.45 + k1)) * (1 + k2 / (0.45 + k2)));
    return {
      value: { l0, braced: true },
      steps: [step({
        id: `l0-${axis}`, title: `Effective length about ${axis} (braced)`, refs: [ec2('5.8.3.2(3)', { expression: '5.15' })],
        parts,
        latexSymbolic: `${sym} = 0.5\\,l\\sqrt{\\left(1 + \\dfrac{k_1}{0.45 + k_1}\\right)\\left(1 + \\dfrac{k_2}{0.45 + k_2}\\right)}`,
        latexSubstituted: `${sym} = 0.5 \\times ${l}\\sqrt{\\left(1 + \\dfrac{${texNum(k1, 2)}}{0.45 + ${texNum(k1, 2)}}\\right)\\left(1 + \\dfrac{${texNum(k2, 2)}}{0.45 + ${texNum(k2, 2)}}\\right)}`,
        result: q(sym, l0, 'mm', 0),
        note: kNote,
      })],
    };
  }
  const l01 = l * Math.sqrt(1 + (10 * k1 * k2) / (k1 + k2));
  const l02 = l * (1 + k1 / (1 + k1)) * (1 + k2 / (1 + k2));
  const l0 = Math.max(l01, l02);
  parts.push(
    {
      latexSymbolic: 'l_{0,1} = l\\sqrt{1 + 10\\,\\dfrac{k_1 k_2}{k_1 + k_2}}',
      latexSubstituted: `l_{0,1} = ${l}\\sqrt{1 + 10 \\times \\dfrac{${texNum(k1, 2)} \\times ${texNum(k2, 2)}}{${texNum(k1, 2)} + ${texNum(k2, 2)}}}`,
      result: q('l_{0,1}', l01, 'mm', 0),
    },
    {
      latexSymbolic: 'l_{0,2} = l\\left(1 + \\dfrac{k_1}{1 + k_1}\\right)\\left(1 + \\dfrac{k_2}{1 + k_2}\\right)',
      latexSubstituted: `l_{0,2} = ${l}\\left(1 + \\dfrac{${texNum(k1, 2)}}{1 + ${texNum(k1, 2)}}\\right)\\left(1 + \\dfrac{${texNum(k2, 2)}}{1 + ${texNum(k2, 2)}}\\right)`,
      result: q('l_{0,2}', l02, 'mm', 0),
    },
  );
  return {
    value: { l0, braced: false },
    steps: [step({
      id: `l0-${axis}`, title: `Effective length about ${axis} (unbraced)`, refs: [ec2('5.8.3.2(3)', { expression: '5.16' })],
      parts,
      latexSymbolic: `${sym} = \\max(l_{0,1};\\ l_{0,2})`,
      latexSubstituted: `${sym} = \\max(${texNum(l01, 0)};\\ ${texNum(l02, 0)})`,
      result: q(sym, l0, 'mm', 0),
      note: kNote,
    })],
  };
}

/** Radius of gyration of the uncracked rectangle and the slenderness ratio (5.14). */
export function slendernessRatio(a: { l0: number; depth: number; axis: ColumnAxis }): Calc<{ i: number; lambda: number }> {
  const { l0, depth, axis } = a;
  const i = depth / Math.sqrt(12);
  const lambda = l0 / i;
  const dSym = axis === 'z' ? 'h' : 'b';
  return {
    value: { i, lambda },
    steps: [
      step({
        id: `i-${axis}`, title: `Radius of gyration about ${axis}`, refs: [ec2('5.8.3.2(1)')],
        latexSymbolic: `i_${axis} = ${dSym}/\\sqrt{12}`, latexSubstituted: `i_${axis} = ${depth}/\\sqrt{12}`,
        result: q(`i_${axis}`, i, 'mm', 1),
        note: `Uncracked concrete section; ${dSym} is the depth in this direction.`,
      }),
      step({
        id: `lambda-${axis}`, title: `Slenderness about ${axis}`, refs: [ec2('5.8.3.2(1)', { expression: '5.14' })],
        latexSymbolic: `\\lambda_${axis} = l_{0,${axis}}/i_${axis}`, latexSubstituted: `\\lambda_${axis} = ${texNum(l0, 0)}/${texNum(i, 1)}`,
        result: q(`\\lambda_${axis}`, lambda, '', 1),
      }),
    ],
  };
}

/** Inclination θ_i (5.1) for an isolated member (m = 1) and the eccentricity e_i = θ_i l0/2 (5.2). l in mm. */
export function imperfection(a: { l: number; l0: number; theta0: number; axis: ColumnAxis }): Calc<{ alphaH: number; thetaI: number; ei: number }> {
  const lm = a.l / 1000;
  const raw = 2 / Math.sqrt(lm);
  const alphaH = Math.min(1, Math.max(2 / 3, raw));
  const thetaI = a.theta0 * alphaH;
  const ei = (thetaI * a.l0) / 2;
  const sym = `e_{i,${a.axis}}`;
  const clamp = raw > 1 ? ` = ${texNum(raw, 3)} > 1` : raw < 2 / 3 ? ` = ${texNum(raw, 3)} < 2/3` : '';
  return {
    value: { alphaH, thetaI, ei },
    steps: [
      step({
        id: 'alpha-h', title: 'Reduction factor for the column height', refs: [ec2('5.2(5)', { expression: '5.1' })],
        latexSymbolic: '\\alpha_h = 2/\\sqrt{l} \\quad (2/3 \\le \\alpha_h \\le 1)',
        latexSubstituted: `\\alpha_h = 2/\\sqrt{${String(Number(lm.toFixed(3)))}}${clamp}`,
        result: q('\\alpha_h', alphaH, '', 3),
        note: 'l is the clear height in metres. For an isolated member m = 1, so α_m = √(0.5(1 + 1/m)) = 1.',
      }),
      step({
        id: 'theta-i', title: 'Inclination of the imperfection', refs: [ec2('5.2(5)', { expression: '5.1' })],
        latexSymbolic: '\\theta_i = \\theta_0\\,\\alpha_h\\,\\alpha_m',
        latexSubstituted: `\\theta_i = (1/${Math.round(1 / a.theta0)}) \\times ${texNum(alphaH, 3)} \\times 1`,
        result: q('\\theta_i', thetaI, 'rad', 5),
      }),
      step({
        id: `ei-${a.axis}`, title: `Eccentricity for imperfections about ${a.axis}`, refs: [ec2('5.2(7)', { expression: '5.2' })],
        latexSymbolic: `${sym} = \\theta_i\\,l_{0,${a.axis}}/2`,
        latexSubstituted: `${sym} = ${texNum(thetaI, 5)} \\times ${texNum(a.l0, 0)}/2`,
        result: q(sym, ei, 'mm', 1),
        note: alphaH === 1 && Math.abs(a.theta0 - 1 / 200) < 1e-12 ? 'With α_h = 1 this equals l₀/400, the simplification 5.2(7) allows for isolated columns in braced systems.' : undefined,
      }),
    ],
  };
}

/** Effective creep ratio (5.19), or 0 where 5.8.4(4) allows creep to be ignored. Forces in N, moments in Nmm. */
export function phiEffective(a: { phi: number; qpRatio: number; lambda: number; M0Ed: number; NEd: number; depth: number; axis?: ColumnAxis }): Calc<number> {
  const e = a.M0Ed / a.NEd;
  const ignore = a.phi <= 2 && a.lambda <= 75 && e >= a.depth;
  const sym = a.axis ? `\\varphi_{ef,${a.axis}}` : '\\varphi_{ef}';
  if (ignore)
    return {
      value: 0,
      steps: [step({
        id: `phi-ef${a.axis ? `-${a.axis}` : ''}`, title: 'Effective creep ratio: creep may be ignored', refs: [ec2('5.8.4(4)')], status: 'info',
        result: q(sym, 0, '', 2),
        note: `φ(∞,t₀) = ${texNum(a.phi, 2)} ≤ 2, λ = ${texNum(a.lambda, 1)} ≤ 75 and M_0Ed/N_Ed = ${texNum(e, 0)} mm ≥ ${a.depth} mm, so φ_ef = 0 may be assumed.`,
      })],
    };
  const v = a.phi * a.qpRatio;
  return {
    value: v,
    steps: [step({
      id: `phi-ef${a.axis ? `-${a.axis}` : ''}`, title: 'Effective creep ratio', refs: [ec2('5.8.4(2)', { expression: '5.19' })],
      latexSymbolic: `${sym} = \\varphi(\\infty,t_0)\\,M_{0Eqp}/M_{0Ed}`,
      latexSubstituted: `${sym} = ${texNum(a.phi, 2)} \\times ${texNum(a.qpRatio, 2)}`,
      result: q(sym, v, '', 2),
      note: 'M_0Eqp/M_0Ed is the ratio of the quasi-permanent to the design first order moment, entered with the actions.',
    })],
  };
}

/** M01/M02 with |M02| ≥ |M01|, signed (positive when both give tension on the same side); 1 when there is no moment. */
export function rmOf(M01: number, M02: number): number {
  if (Math.abs(M02) < 1e-9) return 1;
  return M01 / M02;
}

/**
 * λ_lim = 20·A·B·C/√n (5.13N). r_m = 1 (C = 0.7) for unbraced members, and for braced members whose first order moments
 * come mainly from the imperfection (`mainlyImperfection`).
 */
export function slendernessLimit(a: { phiEf: number; omega: number; n: number; rm: number; braced: boolean; axis: ColumnAxis; mainlyImperfection?: boolean }): Calc<{ A: number; B: number; C: number; lambdaLim: number }> {
  const A = 1 / (1 + 0.2 * a.phiEf);
  const B = Math.sqrt(1 + 2 * a.omega);
  const fromEnds = a.braced && !a.mainlyImperfection;
  const C = fromEnds ? 1.7 - a.rm : 0.7;
  const lambdaLim = (20 * A * B * C) / Math.sqrt(a.n);
  const sym = `\\lambda_{lim,${a.axis}}`;
  const parts: Working[] = [
    { latexSymbolic: 'A = 1/(1 + 0.2\\,\\varphi_{ef})', latexSubstituted: `A = 1/(1 + 0.2 \\times ${texNum(a.phiEf, 2)})`, result: q('A', A, '', 3) },
    { latexSymbolic: 'B = \\sqrt{1 + 2\\omega}', latexSubstituted: `B = \\sqrt{1 + 2 \\times ${texNum(a.omega, 3)}}`, result: q('B', B, '', 3) },
    fromEnds
      ? { latexSymbolic: 'C = 1.7 - r_m', latexSubstituted: `C = 1.7 - (${texNum(a.rm, 3)})`, result: q('C', C, '', 3) }
      : { latexSymbolic: 'C = 0.7', result: q('C', C, '', 3) },
  ];
  const steps: Step[] = [step({
    id: `lambda-lim-${a.axis}`, title: `Slenderness limit about ${a.axis}`, refs: [ec2('5.8.3.1(1)', { expression: '5.13N' })],
    parts,
    latexSymbolic: `${sym} = 20\\,A\\,B\\,C/\\sqrt{n}`,
    latexSubstituted: `${sym} = 20 \\times ${texNum(A, 3)} \\times ${texNum(B, 3)} \\times ${texNum(C, 3)}/\\sqrt{${texNum(a.n, 3)}}`,
    result: q(sym, lambdaLim, '', 1),
    note: !a.braced
      ? 'ω from the bars provided; C = 0.7 because r_m = 1 for unbraced members (5.8.3.1(1)).'
      : a.mainlyImperfection
      ? 'ω from the bars provided; C = 0.7 because r_m = 1 where the first order moments come mainly from the imperfection (N_Ed·e_i is at least the larger applied end moment), 5.8.3.1(1).'
      : 'ω from the bars provided; r_m = M₀₁/M₀₂ with the first order end moments (positive when both give tension on the same side).',
  })];
  return { value: { A, B, C, lambdaLim }, steps };
}
