// Building blocks shared by the one-way and two-way slab orchestrators.
import { IMPOSED_CATEGORIES, imposedLoad, PARTITION_ALLOWANCES, selfWeight } from '../actions/imposed';
import { slsLoads, ulsCases, type UlsCase } from '../actions/combinations';
import { barArea, DIAMETERS, minClearSpacing, spacingFor } from '../design/bars';
import { crackControl, crackedSteelStress } from '../design/cracking';
import { spanDepthCheck } from '../design/deflection';
import { designFlexure, type FlexureResult } from '../design/flexure';
import { slabMaxSpacing, slabSteelLimits } from '../design/reinforcement';
import { EXPOSURE_LABELS, nominalCover } from '../durability/cover';
import { InputError } from '../errors';
import { CONCRETE_CLASSES, concrete, concreteDesign, type Concrete } from '../materials/concrete';
import { steel } from '../materials/steel';
import type { Exposure, NdpProfile, PsiGroup, SpanDepthSystem } from '../ndp/types';
import { fmt, texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Check, Step, StepGroup, StressBlock } from '../report/types';
import type { SlabCommonInput } from './types';

export const AUTO_DIAMETERS = [8, 10, 12, 16, 20];
export const NO_BARS_MESSAGE = 'No bar arrangement up to H20 satisfies all checks — increase the slab thickness.';

export function materialsBlock(input: Pick<SlabCommonInput, 'concrete' | 'fyk'>, p: NdpProfile) {
  const cc = concrete(input.concrete);
  const cd = concreteDesign(cc.value, p);
  const st = steel(input.fyk, p);
  return {
    c: cc.value, fcd: cd.value.fcd, fctd: cd.value.fctd, fyd: st.value.fyd,
    steps: [...cc.steps, ...cd.steps, ...st.steps],
  };
}

export interface LoadsBlock {
  Gk: number;
  Qk: number;
  psiGroup: PsiGroup;
  uls: UlsCase[];
  sls: { characteristic: number; frequent: number; quasiPermanent: number };
  steps: Step[];
  reversal: boolean;
}

export function loadsBlock(input: SlabCommonInput, p: NdpProfile): LoadsBlock {
  const sw = selfWeight(input.h);
  const imp = imposedLoad(input.loads.category);
  const Gk = sw.value + input.loads.superimposedG;
  const Qk = input.loads.qk + input.loads.partitions;
  const psiGroup = imp.value.psiGroup;
  const wk = input.loads.wk === null || input.loads.wk === 0 ? null : input.loads.wk;
  const uls = ulsCases({ gk: Gk, qk: Qk, psiGroup, wk, expression: input.expression }, p);
  const sls = slsLoads({ gk: Gk, qk: Qk, psiGroup, wk }, p);
  const steps: Step[] = [
    ...sw.steps,
    step({
      id: 'Gk', title: 'Characteristic permanent load', refs: [{ doc: 'EN1991-1-1', clause: '5.2.1' }],
      latexSymbolic: 'G_k = g_{sw} + g_{sup}',
      latexSubstituted: `G_k = ${texNum(sw.value, 3)} + ${texNum(input.loads.superimposedG, 2)}`,
      result: { symbol: 'G_k', value: Gk, unit: 'kN/m²', digits: 3 },
    }),
    ...imp.steps,
    step({
      id: 'Qk', title: 'Characteristic imposed load', refs: [{ doc: 'EN1991-1-1', clause: '6.3.1.2(8)' }],
      latexSymbolic: input.loads.partitions ? 'Q_k = q_k + q_{k,partitions}' : 'Q_k = q_k',
      latexSubstituted: input.loads.partitions
        ? `Q_k = ${texNum(input.loads.qk, 2)} + ${texNum(input.loads.partitions, 1)}`
        : `Q_k = ${texNum(input.loads.qk, 2)}`,
      result: { symbol: 'Q_k', value: Qk, unit: 'kN/m²', digits: 2 },
      note: input.loads.qk !== imp.value.qk ? `You entered ${fmt(input.loads.qk, 2)} kN/m² (recommended ${fmt(imp.value.qk, 2)}).` : undefined,
    }),
    ...(wk !== null
      ? [step({
          id: 'Wk', title: 'Characteristic wind pressure on the slab', refs: [{ doc: 'EN1990', clause: '4.1.1' }],
          result: { symbol: 'W_k', value: wk, unit: 'kN/m²', digits: 2 },
          note: wk > 0 ? 'Acts downwards.' : 'Acts upwards (uplift). The value is your input; EN 1991-1-4 wind calculations are outside this tool.',
        })]
      : []),
    ...uls.steps,
    ...sls.steps,
  ];
  const reversal = uls.value.some((c) => c.wd < 0);
  if (reversal)
    steps.push(step({
      id: 'reversal', title: 'Load reversal under wind uplift', refs: [{ doc: 'EN1990', clause: '6.4.3.2(3)', table: 'A1.2(B)' }], status: 'warn',
      note: 'The uplift combination gives a net upward load, so the opposite face of the slab is also designed.',
    }));
  return { Gk, Qk, psiGroup, uls: uls.value, sls: sls.value, steps, reversal };
}

export interface BarChoice {
  dia: number;
  spacing: number;
  AsProv: number;
  d: number;
  cnom: number;
  AsReq: number;
  AsMin: number;
  AsMax: number;
  smax: number;
  flex: Calc<FlexureResult>;
  coverSteps: Step[];
  limitSteps: Step[];
}

export interface ChooseArgs {
  MEd: number;
  h: number;
  p: NdpProfile;
  c: Concrete;
  fcd: number;
  fyd: number;
  fyk: number;
  exposure: Exposure;
  sClass: number;
  aggregate: number;
  fireCover?: number;
  delta: number;
  /** extra depth lost to an outer bar layer, mm */
  dOffset?: number;
  /** overrides the effective depth for a bar of this diameter (two-way inner layer) */
  dFor?: (dia: number, cnom: number) => number;
  manual?: { dia: number; spacing: number };
  accept?: Accept;
}

/** An extra acceptance check on a bar candidate: true, or the reason it fails (with numbers). */
export type Accept = (c: BarChoice) => true | string;

/** The first failing check among several, or true. */
export const allOf = (...checks: (Accept | null | undefined)[]): Accept => (cand) => {
  for (const f of checks) {
    if (!f) continue;
    const r = f(cand);
    if (r !== true) return r;
  }
  return true;
};

/** Span/effective depth (7.4.2) for a candidate under moment M. */
export function spanDepthAccept(a: {
  system: SpanDepthSystem; leff: number; M: number; fcd: number; fyd: number; c: Concrete; p: NdpProfile;
  fyk: number; brittlePartitions: boolean; delta?: number; label?: string;
}): Accept {
  return (cand) => {
    const f = designFlexure({ MEd: a.M, b: 1000, d: cand.d, fcd: a.fcd, fyd: a.fyd, c: a.c, delta: a.delta ?? 1 }, a.p).value;
    if (!f.ok) return `bending: M_Ed = ${fmt(a.M / 1e6, 2)} kNm/m is beyond the section at d = ${fmt(cand.d, 0)} mm`;
    const v = spanDepthCheck({ system: a.system, leff: a.leff, d: cand.d, fck: a.c.fck, rhoReq: f.AsReq / (1000 * cand.d), AsReq: f.AsReq, AsProv: cand.AsProv, fyk: a.fyk, brittlePartitions: a.brittlePartitions }, a.p).value;
    return v.ok ? true : `deflection${a.label ?? ''}: l/d = ${fmt(v.actual, 1)} > ${fmt(v.allowable, 1)}`;
  };
}

/** Crack control without direct calculation (7.3.3) under the quasi-permanent moment; nothing to check when phi is null (h ≤ 200). */
export function crackAccept(a: { h: number; c: Concrete; p: NdpProfile; fyk: number; exposure: Exposure; phi: number | null; Mqp: number }): Accept {
  return (cand) => {
    if (a.phi === null || a.Mqp <= 0) return true;
    const ss = crackedSteelStress({ M: a.Mqp, As: cand.AsProv, b: 1000, d: cand.d, Ecm: a.c.Ecm, phi: a.phi }).value.sigmaS;
    const cc = crackControl({ h: a.h, d: cand.d, b: 1000, fctm: a.c.fctm, fyk: a.fyk, sigmaS: ss, barDia: cand.dia, spacing: cand.spacing, AsProv: cand.AsProv, exposure: a.exposure }, a.p).value;
    if (cc.ok) return true;
    return cand.AsProv < cc.AsMin
      ? `crack control: A_s,prov = ${fmt(cand.AsProv, 0)} < A_s,min = ${fmt(cc.AsMin, 0)} mm²/m`
      : `crack control: σ_s = ${fmt(ss, 0)} MPa needs φ ≤ ${fmt(cc.maxDia, 1)} mm or s ≤ ${fmt(cc.maxSpacing, 0)} mm`;
  };
}

function candidate(a: ChooseArgs, dia: number, spacing: number | null): BarChoice | { reason: string } {
  const cover = nominalCover({ exposure: a.exposure, sClass: a.sClass, barDia: dia, aggregateOver32: a.aggregate > 32, fireCover: a.fireCover }, a.p);
  const cnom = cover.value.cnom;
  const d = a.dFor ? a.dFor(dia, cnom) : a.h - cnom - dia / 2 - (a.dOffset ?? 0);
  if (d <= 0) return { reason: `H${dia} does not fit in the ${a.h} mm thickness` };
  const flex = designFlexure({ MEd: a.MEd, b: 1000, d, fcd: a.fcd, fyd: a.fyd, c: a.c, delta: a.delta }, a.p);
  const limits = slabSteelLimits({ b: 1000, d, h: a.h, fctm: a.c.fctm, fyk: a.fyk });
  const smaxCalc = slabMaxSpacing(a.h, 'main', a.p);
  const AsReq = flex.value.ok ? flex.value.AsReq : limits.value.AsMax;
  const AsNeed = Math.max(AsReq, limits.value.AsMin);
  let s = spacing;
  if (s === null) {
    if (!flex.value.ok) return { reason: `bending: M_Ed = ${fmt(a.MEd / 1e6, 2)} kNm/m is beyond the section at d = ${fmt(d, 0)} mm (x/d limit or maximum steel)` };
    s = spacingFor(AsNeed, dia, smaxCalc.value, minClearSpacing(dia, a.aggregate, a.p));
    if (s === null) return { reason: `bar spacing: no spacing of H${dia} between the minimum clear distance and s_max gives ${fmt(AsNeed, 0)} mm²/m` };
  }
  return {
    dia, spacing: s, AsProv: (1000 * barArea(dia)) / s, d, cnom, AsReq, AsMin: limits.value.AsMin, AsMax: limits.value.AsMax,
    smax: smaxCalc.value, flex, coverSteps: cover.steps, limitSteps: [...limits.steps, ...smaxCalc.steps],
  };
}

export interface BarPick {
  best: BarChoice | null;
  tried: BarChoice[];
  /** when nothing passes: the heaviest arrangement tried and why it failed */
  closest?: { dia: number; spacing: number; reason: string };
}

const isChoice = (c: BarChoice | { reason: string }): c is BarChoice => !('reason' in c);

/** Lightest bar arrangement that passes (auto), or the student's arrangement evaluated (manual). */
export function chooseBars(a: ChooseArgs): BarPick {
  if (a.manual) {
    const c = candidate(a, a.manual.dia, a.manual.spacing);
    return isChoice(c) ? { best: c, tried: [c] } : { best: null, tried: [], closest: { dia: a.manual.dia, spacing: a.manual.spacing, reason: c.reason } };
  }
  const tried: BarChoice[] = [];
  let closest: BarPick['closest'];
  for (const dia of AUTO_DIAMETERS) {
    const sMin = Math.max(75, dia + minClearSpacing(dia, a.aggregate, a.p));
    const first = candidate(a, dia, null);
    if (!isChoice(first)) {
      closest = { dia, spacing: sMin, reason: first.reason };
      continue;
    }
    let c: BarChoice | null = first;
    while (c && c.spacing >= sMin && c.AsProv <= c.AsMax) {
      const r = a.accept ? a.accept(c) : true;
      if (r === true) { tried.push(c); break; }
      closest = { dia, spacing: c.spacing, reason: r };
      const s: number = c.spacing - 25;
      c = s >= sMin ? { ...c, spacing: s, AsProv: (1000 * barArea(dia)) / s } : null;
    }
  }
  const best = tried.reduce<BarChoice | null>(
    (b, c) => (!b || c.AsProv < b.AsProv - 1e-6 || (Math.abs(c.AsProv - b.AsProv) <= 1e-6 && c.spacing > b.spacing) ? c : b),
    null,
  );
  return best ? { best, tried } : { best, tried, closest };
}

/** The failure message when no arrangement passes, naming the closest one and its failing check. */
export const noBarsMessage = (pick: BarPick) =>
  pick.closest ? `${NO_BARS_MESSAGE} Closest arrangement tried: H${pick.closest.dia} @ ${pick.closest.spacing} — ${pick.closest.reason}.` : NO_BARS_MESSAGE;

export function barsStep(id: string, title: string, best: BarChoice, tried: BarChoice[], auto: boolean): Step {
  const areaOk = best.AsProv >= Math.max(best.AsReq, best.AsMin) - 1e-6;
  const ok = areaOk && best.spacing <= best.smax;
  return step({
    id, title, refs: [{ doc: 'EN1992-1-1', clause: '9.3.1.1(3)' }, { doc: 'EN1992-1-1', clause: '9.2.1.1(1)', expression: '9.1N' }],
    latexSymbolic: 'A_{s,prov} = \\dfrac{1000\\,\\pi\\phi^2/4}{s}',
    latexSubstituted: `A_{s,prov} = \\dfrac{1000 \\times \\pi \\times ${best.dia}^2/4}{${best.spacing}}`,
    result: { symbol: `\\text{H${best.dia} @ ${best.spacing}}`, value: best.AsProv, unit: 'mm²/m', digits: 1 },
    compare: {
      latexSymbolic: 'A_{s,prov} \\ge \\max(A_{s,req};\\ A_{s,min})',
      latexSubstituted: `${texNum(best.AsProv, 1)} ${areaOk ? '\\ge' : '<'} \\max(${texNum(best.AsReq, 1)};\\ ${texNum(best.AsMin, 1)})\\ \\text{mm}^2/\\text{m}`,
    },
    status: ok ? 'pass' : 'fail',
    note: auto
      ? `Lightest arrangement that passes the checks. Considered: ${tried.map((t) => `H${t.dia} @ ${t.spacing} (${fmt(t.AsProv, 0)})`).join(', ')}.`
      : 'Bars chosen by you.',
  });
}

/** The effective depth of a bar layer: d = h − c_nom − φ/2, or d = h − c_nom − φ_outer − φ/2 for the inner layer of a mesh. */
export function depthStep(a: { h: number; cnom: number; dia: number; d: number; outerDia?: number }): Step {
  const inner = a.outerDia !== undefined;
  return step({
    id: 'd', title: inner ? 'Effective depth (inner layer)' : 'Effective depth',
    refs: [{ doc: 'EN1992-1-1', clause: '4.4.1.1(2)P', expression: '4.1' }],
    latexSymbolic: inner ? 'd = h - c_{nom} - \\phi_{outer} - \\phi/2' : 'd = h - c_{nom} - \\phi/2',
    latexSubstituted: inner ? `d = ${a.h} - ${a.cnom} - ${a.outerDia} - ${a.dia}/2` : `d = ${a.h} - ${a.cnom} - ${a.dia}/2`,
    result: { symbol: 'd', value: a.d, unit: 'mm', digits: Number.isInteger(a.d) ? 0 : 1 },
    note: inner ? `H${a.dia} bars lie on the H${a.outerDia} bars of the outer layer.` : `H${a.dia} bars with the nominal cover c_nom.`,
  });
}

/** The numbers for a bending group's stress-block sketch, when the section works (no sketch for a failed or zero moment). */
export function stressBlockOf(f: FlexureResult, a: { face: 'bottom' | 'top'; h: number; d: number; fcd: number; fyd: number; c: Concrete; M: number }): StressBlock | undefined {
  if (!f.ok || !(f.x > 0) || !(f.AsReq > 0)) return undefined;
  return {
    face: a.face, h: a.h, d: a.d, x: f.x, s: f.a, z: f.z, etaFcd: a.c.eta * a.fcd, fyd: a.fyd, As: f.AsReq,
    epsCu: a.c.ecu2 * 1000, epsS: f.epsS, F: (f.AsReq * a.fyd) / 1000, M: a.M / 1e6,
  };
}

/** A bending group's steps with the effective depth worked out right after M_Ed. */
export const withDepth = (flexSteps: Step[], depth: Step): Step[] => [flexSteps[0], depth, ...flexSteps.slice(1)];

export const supportLetter = (i: number) => String.fromCharCode(65 + i);

/** The overall verdict: every check passes and no calculation step fails; otherwise say where to look. */
export function verdict(groups: StepGroup[], checks: Check[], flexureOk: boolean): { status: 'pass' | 'fail'; message?: string } {
  if (!flexureOk || checks.some((k) => k.status !== 'pass')) return { status: 'fail', message: 'One or more checks fail — see the results summary.' };
  for (const g of groups) {
    const s = g.steps.find((x) => x.status === 'fail');
    if (s) return { status: 'fail', message: `A calculation step fails: ${g.title}, "${s.title}". See the calculation sheet.` };
  }
  return { status: 'pass' };
}

/** Materials and durability shared by every member type. Throws InputError. */
export function validateMaterials(i: Pick<SlabCommonInput, 'concrete' | 'exposure' | 'workingLife' | 'aggregate' | 'fireCover' | 'creep'>): void {
  if (!CONCRETE_CLASSES.includes(i.concrete)) throw new InputError(`Concrete class ${String(i.concrete)} is not available; choose C20/25 to C50/60.`);
  if (!(i.exposure in EXPOSURE_LABELS)) throw new InputError(`Exposure class ${String(i.exposure)} is not available; choose X0, XC, XD or XS classes.`);
  if (i.workingLife !== 50 && i.workingLife !== 100) throw new InputError('The design working life must be 50 or 100 years.');
  if (!(i.aggregate >= 5 && i.aggregate <= 40)) throw new InputError('Maximum aggregate size d_g must be between 5 and 40 mm.');
  if (i.fireCover !== undefined && !(i.fireCover >= 0)) throw new InputError('The cover for fire must be 0 mm or more.');
  if (!(i.creep.RH >= 20 && i.creep.RH <= 100)) throw new InputError('Relative humidity RH must be between 20 and 100 %.');
  if (!(i.creep.t0 >= 1)) throw new InputError('Age at first loading t₀ must be at least 1 day.');
}

/** Materials, durability and options shared by the slab and the beam. Throws InputError. */
export function validateMaterialsAndOptions(i: Omit<SlabCommonInput, 'h' | 'loads' | 'bars'>): void {
  validateMaterials(i);
  if (i.expression !== '6.10' && i.expression !== '6.10ab') throw new InputError('Choose Expression 6.10 or 6.10a/b.');
}

/** Inputs shared by every slab type that the standard (or the tool) does not allow. Throws InputError. */
export function validateCommon(i: SlabCommonInput): void {
  validateMaterialsAndOptions(i);
  if (!IMPOSED_CATEGORIES.includes(i.loads.category)) throw new InputError(`Use category ${String(i.loads.category)} is not available.`);
  if (!(PARTITION_ALLOWANCES as readonly number[]).includes(i.loads.partitions)) throw new InputError('The partition allowance must be 0, 0.5, 0.8 or 1.2 kN/m².');
  if (!(i.loads.qk >= 0) || !(i.loads.superimposedG >= 0)) throw new InputError('Loads must be 0 or more.');
  if (i.loads.wk !== null && !Number.isFinite(i.loads.wk)) throw new InputError('Wind pressure must be a number.');
  if (i.bars.mode === 'manual') {
    const b = i.bars;
    if (!DIAMETERS.includes(b.dia) || !DIAMETERS.includes(b.topDia)) throw new InputError(`Manual bars: choose diameters from ${DIAMETERS.join(', ')} mm.`);
    if (!(b.spacing >= 50 && b.topSpacing >= 50)) throw new InputError('Manual bars: enter bar diameters and spacings of at least 50 mm.');
  } else if (i.bars.mode !== 'auto') throw new InputError('Choose automatic or manual bars.');
}
