// VE: EC2-5.1.3, NA-SL-5.1.3, EC2-5.5(4)
import { InputError } from '../errors';
import type { NdpProfile } from '../ndp/types';
import { fmt } from '../report/format';
import { step } from '../report/step';
import type { Calc, Ref, Step } from '../report/types';
import { analyseBeam, type BeamModel, type BeamResult } from './beam';

export type SlOption = 'a' | 'b' | 'c';

export interface Arrangement {
  id: string;
  label: string;
  /** full[i]: span i carries g_d + q_d, otherwise g_d */
  full: boolean[];
  /** fraction by which support moments are reduced (redistribution), 0 = none */
  supportReduction: number;
}

export interface Envelope {
  cases: { arrangement: Arrangement; caseId: string; result: BeamResult }[];
  x: number[];
  Mmax: number[];
  Mmin: number[];
  Vmax: number[];
  Vmin: number[];
  /** per span (0-based index): largest sagging moment, found analytically */
  spanSagging: { span: number; M: number; x: number; caseId: string }[];
  /** per support (0-based index): most negative moment, 0 if never hogging */
  supportHogging: { support: number; M: number; caseId: string }[];
}

const ec2Ref: Ref = { doc: 'EN1992-1-1', clause: '5.1.3(1)P' };
const naRef: Ref = { doc: 'NA-SL-EN1992-1-1', clause: '5.1.3(1)P', table: 'NA.1' };
const redistRef: Ref = { doc: 'EN1992-1-1', clause: '5.5(4)', expression: '5.10a' };

const range = (n: number) => [...Array(n).keys()];

function alternate(n: number, r: number): Arrangement[] {
  return [
    { id: 'alt-odd', label: 'Alternate spans loaded (1, 3, …)', full: range(n).map((i) => i % 2 === 0), supportReduction: r },
    { id: 'alt-even', label: 'Alternate spans loaded (2, 4, …)', full: range(n).map((i) => i % 2 === 1), supportReduction: r },
  ];
}
const adjacent = (n: number, r: number): Arrangement[] =>
  range(n - 1).map((i) => ({
    id: `adj-${i + 1}-${i + 2}`,
    label: `Adjacent spans ${i + 1} and ${i + 2} loaded`,
    full: range(n).map((j) => j === i || j === i + 1),
    supportReduction: r,
  }));
const all = (n: number, r: number): Arrangement => ({ id: 'all', label: 'All spans loaded', full: range(n).map(() => true), supportReduction: r });

function spanRatioProblem(spans?: number[]): string | null {
  if (!spans) return null;
  for (let i = 0; i + 1 < spans.length; i++) {
    const r = spans[i + 1] / spans[i];
    if (r < 0.5 || r > 2) return `adjacent span ratio ${fmt(Math.max(r, 1 / r), 2)} is outside 0.5–2`;
  }
  return null;
}

export function arrangements(
  n: number,
  p: NdpProfile,
  o: { slOption?: SlOption; bayArea?: number; qk: number; gk: number; delta?: number; spans?: number[] },
): Calc<{ list: Arrangement[]; deltaSupports: number; usedOption?: SlOption; optionCRefused?: string[] }> {
  const steps: Step[] = [];
  let delta = o.delta ?? 1;
  if (delta < p.redistribution.k5 - 1e-12 || delta > 1)
    throw new InputError(`δ must be between ${p.redistribution.k5.toFixed(2)} and 1.00 (5.5(4), Class B steel)`);
  if (n === 1) {
    steps.push(step({ id: 'arr', title: 'Load arrangement', refs: [ec2Ref], status: 'info', note: 'Single span: the full design load is applied to the span. Redistribution does not apply.' }));
    return { value: { list: [all(1, 0)], deltaSupports: 1 }, steps };
  }
  if (delta < 1) {
    const prob = spanRatioProblem(o.spans);
    if (prob) throw new InputError(`Redistribution is not allowed: ${prob} (5.5(4)b, span ratio limit)`);
  }

  if (p.loadArrangement === 'ec2-recommended') {
    const r = 1 - delta;
    const list = [...alternate(n, r), ...adjacent(n, r)];
    steps.push(step({ id: 'arr', title: 'Load arrangements', refs: [ec2Ref], status: 'info',
      note: 'Recommended simplified arrangements: (a) alternate spans carry g_d + q_d, the others g_d; (b) each pair of adjacent spans carries g_d + q_d, the others g_d.' }));
    if (delta < 1) steps.push(redistStep(delta, p));
    return { value: { list, deltaSupports: delta }, steps };
  }

  // Sri Lanka NA
  let option = o.slOption;
  let refused: string[] | undefined;
  if (option === undefined || option === 'c') {
    const reasons: string[] = [];
    if (!(o.bayArea !== undefined && o.bayArea > 30)) reasons.push(`bay area ${fmt(o.bayArea ?? 0, 1)} m² ≤ 30 m²`);
    if (o.gk <= 0 || o.qk / o.gk > 1.25) reasons.push(`Q_k/G_k = ${fmt(o.gk > 0 ? o.qk / o.gk : Infinity, 2)} > 1.25`);
    if (o.qk > 5) reasons.push(`Q_k = ${fmt(o.qk, 2)} kN/m² > 5 kN/m²`);
    const prob = spanRatioProblem(o.spans);
    if (prob) reasons.push(prob);
    if (reasons.length === 0) option = 'c';
    else { refused = reasons; option = option === 'c' || option === undefined ? 'b' : option; }
  }
  if (option === 'c') {
    steps.push(step({ id: 'arr', title: 'Load arrangement — Sri Lanka option (c)', refs: [naRef, ec2Ref], status: 'info',
      note: `All spans loaded with g_d + q_d. Conditions met: bay area ${fmt(o.bayArea!, 1)} m² > 30 m²; Q_k/G_k = ${fmt(o.qk / o.gk, 2)} ≤ 1.25; Q_k = ${fmt(o.qk, 2)} ≤ 5 kN/m². Support moments (except at cantilever supports) are reduced by 20 %, increasing the span moments; this is a redistribution with δ = 0.8.${o.delta !== undefined && o.delta !== 1 ? ' Your δ is not used with option (c).' : ''}` }));
    steps.push(redistStep(0.8, p));
    return { value: { list: [all(n, 0.2)], deltaSupports: 0.8, usedOption: 'c' }, steps };
  }
  const r = 1 - delta;
  const list = option === 'a' ? [...alternate(n, r), ...adjacent(n, r)] : [all(n, r), ...alternate(n, r)];
  steps.push(step({ id: 'arr', title: `Load arrangements — Sri Lanka option (${option})`, refs: [naRef, ec2Ref], status: 'info',
    note: (option === 'a'
      ? 'Alternate spans and each pair of adjacent spans carry g_d + q_d (the EC2 recommendation).'
      : 'All spans, then alternate spans, carry g_d + q_d; the same γ_G is used throughout.')
      + (refused ? ` Option (c) was not used: ${refused.join('; ')}.` : '') }));
  if (delta < 1) steps.push(redistStep(delta, p));
  return { value: { list, deltaSupports: delta, usedOption: option, optionCRefused: refused }, steps };
}

function redistStep(delta: number, p: NdpProfile): Step {
  return step({
    id: 'redistribution', title: 'Redistribution of support moments', refs: [redistRef], status: 'info',
    parts: [{ latexSymbolic: '\\delta \\ge k_1 + k_2\\,x_u/d' }, { latexSymbolic: '\\delta \\ge k_5' }],
    result: { symbol: '\\delta', value: delta, unit: '', digits: 2 },
    note: `Support moments are multiplied by δ = ${delta.toFixed(2)}; x_u/d at the supports is limited accordingly (checked in bending). k5 = ${p.redistribution.k5} for Class B/C steel.`,
  });
}

export function envelope(
  spans: number[],
  ends: BeamModel['ends'],
  loadCases: { id: string; gd: number; qd: number; patterned: boolean }[],
  list: Arrangement[],
): Envelope {
  const n = spans.length;
  const cantileverSpan = (i: number) => (i === 0 && ends.left === 'free') || (i === n - 1 && ends.right === 'free');
  // a support is a cantilever support if either adjacent span is a cantilever
  const reducible = range(n + 1).map((s) => !((s > 0 && cantileverSpan(s - 1)) || (s < n && cantileverSpan(s))));

  const cases: Envelope['cases'] = [];
  const spanParams: { caseId: string; perSpan: { M0: number; V0: number; w: number; L: number; x0: number }[] }[] = [];
  for (const lc of loadCases) {
    const arrs = lc.patterned ? list : [{ ...all(n, 0) }];
    for (const arr of arrs) {
      const loads = range(n).map((i) => (arr.full[i] ? lc.gd + lc.qd : lc.gd));
      const res = analyseBeam({ spans, ends, loads });
      const st = res.x.length / n - 1;
      const r = arr.supportReduction;
      const Msup = range(n + 1).map((s) => (s < n ? res.M[s * (st + 1)] : res.M[res.M.length - 1]));
      const red = Msup.map((m, s) => (reducible[s] ? r * m : 0));
      const M = [...res.M];
      const V = [...res.V];
      const perSpan: { M0: number; V0: number; w: number; L: number; x0: number }[] = [];
      for (let i = 0; i < n; i++) {
        const L = spans[i];
        const dV = (red[i + 1] - red[i]) / L;
        for (let k = 0; k <= st; k++) {
          const idx = i * (st + 1) + k;
          const xi = k / st;
          M[idx] -= red[i] * (1 - xi) + red[i + 1] * xi;
          V[idx] -= dV;
        }
        perSpan.push({ M0: M[i * (st + 1)], V0: V[i * (st + 1)], w: loads[i], L, x0: res.supportX[i] });
      }
      const caseId = lc.patterned ? `${lc.id}/${arr.id}` : lc.id;
      cases.push({ arrangement: arr, caseId, result: { ...res, M, V } });
      spanParams.push({ caseId, perSpan });
    }
  }

  const x = cases[0].result.x;
  const pick = (f: (a: number, b: number) => number, key: 'M' | 'V') =>
    x.map((_, i) => cases.reduce((acc, c) => f(acc, c.result[key][i]), cases[0].result[key][i]));
  const Mmax = pick(Math.max, 'M');
  const Mmin = pick(Math.min, 'M');
  const Vmax = pick(Math.max, 'V');
  const Vmin = pick(Math.min, 'V');

  const spanSagging = range(n).map((i) => {
    let best = { span: i, M: -Infinity, x: 0, caseId: '' };
    for (const sp of spanParams) {
      const { M0, V0, w, L, x0 } = sp.perSpan[i];
      const cands = [0, L];
      if (w > 0) cands.push(Math.min(Math.max(V0 / w, 0), L));
      for (const xi of cands) {
        const m = M0 + V0 * xi - (w * xi * xi) / 2;
        if (m > best.M + 1e-9) best = { span: i, M: m, x: x0 + xi, caseId: sp.caseId };
      }
    }
    return { ...best, M: Math.max(best.M, 0) };
  });

  const st = x.length / n - 1;
  // round-off at a pinned end can leave |M| ~ 1e-8 Nmm; ignore anything below 1e-6 of the largest moment
  const tol = 1e-6 * Math.max(1, ...cases.flatMap((c) => c.result.M.map(Math.abs)));
  const supportHogging = range(n + 1).map((s) => {
    const idx = s < n ? s * (st + 1) : x.length - 1;
    let best = { support: s, M: 0, caseId: '' };
    for (const c of cases) if (c.result.M[idx] < -tol && c.result.M[idx] < best.M) best = { support: s, M: c.result.M[idx], caseId: c.caseId };
    return best;
  });

  return { cases, x, Mmax, Mmin, Vmax, Vmin, spanSagging, supportHogging };
}
