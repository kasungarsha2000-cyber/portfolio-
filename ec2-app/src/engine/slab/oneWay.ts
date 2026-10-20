// One-way slab design (single span, continuous, cantilever) on a 1 m strip.
// Never throws: input errors come back as status 'fail' with a message.
import { arrangements, envelope, type Envelope } from '../analysis/arrangements';
import { analyseBeam, type BeamResult } from '../analysis/beam';
import { anchorage, goodBondTop, lapLength } from '../design/anchorage';
import { barArea, minClearSpacing, spacingFor } from '../design/bars';
import { crackCheckQuantities, crackControl, crackedSteelStress } from '../design/cracking';
import { creepCoefficient } from '../design/creep';
import { spanDepthCheck } from '../design/deflection';
import { partialFixityTop, secondarySteel, topBarExtension } from '../design/detailing';
import { designFlexure } from '../design/flexure';
import { slabMaxSpacing } from '../design/reinforcement';
import { shearNoLinks } from '../design/shear';
import { structuralClass } from '../durability/cover';
import { InputError } from '../errors';
import { listProfiles, ndpBadge, resolveProfile } from '../ndp';
import { customValuesGroup } from '../ndp/custom';
import type { CustomNa, NaId, NdpProfile, SpanDepthSystem } from '../ndp/types';
import { fmt, texNum } from '../report/format';
import { makeCheck, step } from '../report/step';
import type { Check, CrackedSection, DocId, Quantity, Step, StepGroup, Working } from '../report/types';
import { allOf, barsStep, chooseBars, crackAccept, depthStep, loadsBlock, materialsBlock, noBarsMessage, spanDepthAccept, stressBlockOf, supportLetter, validateCommon, verdict, withDepth, type BarChoice } from './common';
import type { OneWaySlabInput, SectionDesign, SlabResult, TopBarLayout } from './types';

const q = (symbol: string, value: number, unit: string, digits = 2) => ({ symbol, value, unit, digits });

export function docsFor(na: NaId): DocId[] {
  return na === 'sri-lanka' ? ['EN1990', 'EN1991-1-1', 'EN1992-1-1', 'NA-SL-EN1992-1-1'] : ['EN1990', 'EN1991-1-1', 'EN1992-1-1'];
}

export function profileLabel(input: { na: NaId; customNa?: CustomNa }): string {
  if (input.na === 'custom') {
    const name = typeof input.customNa?.name === 'string' ? input.customNa.name.trim() : '';
    return name ? `Other National Annex: ${name}` : 'Other National Annex';
  }
  return listProfiles().find((p) => p.id === input.na)?.label ?? input.na;
}

function failResult(input: OneWaySlabInput, message: string, groups: StepGroup[] = [], warnings: string[] = []): SlabResult {
  return {
    kind: 'one-way', input, profileLabel: profileLabel(input), status: 'fail', message, groups, checks: [], sections: [],
    layout: { spans: [], supportWidths: [...(input.supportWidths ?? [])], h: input.h, cnom: 0, bottom: { dia: 0, spacing: 0 }, top: [] },
    docs: docsFor(input.na), warnings,
  };
}

export function designOneWaySlab(input: OneWaySlabInput): SlabResult {
  try {
    return run(input);
  } catch (e) {
    return failResult(input, e instanceof Error ? e.message : String(e));
  }
}

function validate(i: OneWaySlabInput): void {
  const n = i.clearSpans?.length ?? 0;
  if (!(i.h >= 60 && i.h <= 600)) throw new InputError('Thickness h must be between 60 and 600 mm.');
  if (n < 1 || n > 6) throw new InputError('Enter between 1 and 6 spans.');
  i.clearSpans.forEach((l, k) => {
    if (!(l > 0)) throw new InputError(`Span ${k + 1}: the clear span must be greater than 0 mm.`);
  });
  if (i.supportWidths.length !== n + 1) throw new InputError(`Enter ${n + 1} support widths (one per support).`);
  i.supportWidths.forEach((t, k) => {
    if (!(t >= 0)) throw new InputError(`Support ${supportLetter(k)}: the width must be 0 mm or more.`);
  });
  if (!(i.slabWidth > 0)) throw new InputError('The slab width across the span must be greater than 0 mm.');
  if (i.kind === 'single' && (n !== 1 || i.ends.left === 'free' || i.ends.right === 'free'))
    throw new InputError('A single-span slab has one span with pinned or fixed ends.');
  if (i.kind === 'cantilever' && !(n === 1 && ((i.ends.left === 'fixed' && i.ends.right === 'free') || (i.ends.left === 'free' && i.ends.right === 'fixed'))))
    throw new InputError('A cantilever slab has one span, fixed at one end and free at the other.');
  if (i.ends.left === 'free' && i.ends.right === 'free') throw new InputError('Both ends cannot be free.');
  validateCommon(i);
}

/** shear at position x (mm) inside span i of a case, by linear interpolation between stations */
function shearAt(r: BeamResult, n: number, i: number, x: number): number {
  const st = r.x.length / n - 1;
  const base = i * (st + 1);
  for (let k = base; k < base + st; k++)
    if (x <= r.x[k + 1] + 1e-9) {
      const t = (x - r.x[k]) / (r.x[k + 1] - r.x[k] || 1);
      return r.V[k] + t * (r.V[k + 1] - r.V[k]);
    }
  return r.V[base + st];
}

function run(input: OneWaySlabInput): SlabResult {
  validate(input);
  const p: NdpProfile = resolveProfile(input);
  const n = input.clearSpans.length;
  const { ends, h } = input;
  const mat = materialsBlock(input, p);
  const { c, fcd, fctd, fyd } = mat;
  const sc = structuralClass({ exposure: input.exposure, workingLife: input.workingLife, cls: input.concrete, slabGeometry: true, qualityControl: input.qualityControl });
  const sClass = sc.value.sClass;
  const loads = loadsBlock(input, p);
  const warnings: string[] = [];
  const coverGroup: StepGroup = { id: 'cover', title: 'Durability and cover', steps: [...sc.steps] };
  const groups: StepGroup[] = [
    { id: 'materials', title: 'Materials', steps: mat.steps },
    coverGroup,
    { id: 'actions', title: 'Actions and combinations', steps: loads.steps },
  ];
  if (input.na === 'custom' && input.customNa) groups.unshift(customValuesGroup(input.customNa, loads.psiGroup));
  if (loads.reversal) warnings.push('Wind uplift reverses the load: both faces are designed.');

  // ---------- analysis ----------
  const isFree = (s: number) => (s === 0 && ends.left === 'free') || (s === n && ends.right === 'free');
  const isCant = (i: number) => (i === 0 && ends.left === 'free') || (i === n - 1 && ends.right === 'free');
  const aSup = input.supportWidths.map((t, s) => (isFree(s) ? 0 : Math.min(h / 2, t / 2)));
  const leff = input.clearSpans.map((ln, i) => ln + aSup[i] + aSup[i + 1]);
  // a_i = min(h/2; t/2) at a supported end (Figure 5.4), 0 at a free end
  const supportAllowance = (k: 1 | 2, s: number): Working =>
    isFree(s)
      ? { result: q(`a_${k}`, 0, 'mm', 1) }
      : {
          latexSymbolic: `a_${k} = \\min(h/2;\\ t/2)`,
          latexSubstituted: `a_${k} = \\min(${h}/2;\\ ${input.supportWidths[s]}/2) = \\min(${texNum(h / 2, 1)};\\ ${texNum(input.supportWidths[s] / 2, 1)})`,
          result: q(`a_${k}`, aSup[s], 'mm', 1),
        };
  const analysisSteps: Step[] = [
    step({
      id: 'method', title: 'Method of analysis', refs: [{ doc: 'EN1992-1-1', clause: '5.4' }], status: 'info',
      note: 'Linear elastic analysis of a 1 m wide strip by the stiffness method (uniform EI). Support moments are taken at the support centrelines (conservative).',
    }),
    ...leff.map((l, i) => step({
      id: `leff-${i + 1}`, title: `Effective span ${i + 1}${isCant(i) ? ' (cantilever)' : ''}`,
      refs: [{ doc: 'EN1992-1-1', clause: '5.3.2.2(1)', expression: '5.8' }, { doc: 'EN1992-1-1', clause: '5.3.2.2(1)', figure: '5.4' }],
      parts: [supportAllowance(1, i), supportAllowance(2, i + 1)],
      latexSymbolic: 'l_{eff} = l_n + a_1 + a_2',
      latexSubstituted: `l_{eff} = ${input.clearSpans[i]} + ${texNum(aSup[i], 1)} + ${texNum(aSup[i + 1], 1)}`,
      result: q('l_{eff}', l, 'mm', 0),
    })),
  ];
  const bayArea = (Math.min(...leff) * input.slabWidth) / 1e6;
  const arr = arrangements(n, p, { slOption: input.slOption, bayArea, qk: loads.Qk, gk: loads.Gk, delta: input.delta, spans: leff });
  analysisSteps.push(...arr.steps);
  if (arr.value.optionCRefused) warnings.push(`Sri Lanka option (c) not used: ${arr.value.optionCRefused.join('; ')}.`);
  // wind acts on every span at once (added to the permanent part); only the imposed part is pattern-loaded
  const loadCases = loads.uls.map((u) => ({ id: u.id, gd: u.gd + u.qWind, qd: u.qImposed, patterned: u.qImposed > 0 }));
  if (loads.uls.some((u) => u.qWind !== 0) && n > 1)
    analysisSteps.push(step({ id: 'unpatterned', title: 'Wind combinations', refs: [{ doc: 'EN1992-1-1', clause: '5.1.3(1)P' }], status: 'info',
      note: 'Wind acts on every span at once, so it is applied to all spans in every arrangement; only the imposed part of each combination is pattern-loaded.' }));
  const env: Envelope = envelope(leff, ends, loadCases, arr.value.list);
  const supportX = env.cases[0].result.supportX;
  const reducible = (s: number) => !((s > 0 && isCant(s - 1)) || (s < n && isCant(s)));
  analysisSteps.push(step({
    id: 'governing', title: 'Governing design moments', refs: [{ doc: 'EN1992-1-1', clause: '5.1.3(1)P' }], status: 'info',
    note: [
      ...env.spanSagging.map((g) => `Span ${g.span + 1}: M_Ed,max = ${fmt(g.M / 1e6, 2)} kNm/m (${g.caseId || '—'})`),
      ...env.supportHogging.filter((g) => g.M < 0).map((g) => `Support ${supportLetter(g.support)}: M_Ed = ${fmt(g.M / 1e6, 2)} kNm/m (${g.caseId})`),
    ].join('; ') + '.',
  }));
  groups.push({ id: 'analysis', title: 'Analysis', steps: analysisSteps });

  const manual = input.bars.mode === 'manual' ? input.bars : null;
  const choose = { h, p, c, fcd, fyd, fyk: input.fyk, exposure: input.exposure, sClass, aggregate: input.aggregate, fireCover: input.fireCover };

  // ---------- deflection systems ----------
  const systemFor = (i: number): SpanDepthSystem => {
    if (isCant(i)) return 'cantilever';
    const left = i > 0 ? !isCant(i - 1) : ends.left === 'fixed';
    const right = i < n - 1 ? !isCant(i + 1) : ends.right === 'fixed';
    return left && right ? 'interior-span' : left || right ? 'end-span' : 'simply-supported';
  };

  // ---------- crack control (7.3.3) is a bar-selection criterion when h > 200 ----------
  const crackCreep = h > 200 ? creepCoefficient({ fcm: c.fcm, h0: h, RH: input.creep.RH, t0: input.creep.t0 }) : null;
  const qp = crackCreep ? analyseBeam({ spans: leff, ends, loads: leff.map(() => loads.sls.quasiPermanent) }) : null;
  const qpSt = qp ? qp.x.length / n - 1 : 0;
  const MqpSpan = [...Array(n).keys()].map((k) => (qp ? Math.max(0, ...qp.M.slice(k * (qpSt + 1), k * (qpSt + 1) + qpSt + 1)) : 0));
  const MqpSupport = (s: number) => (qp ? Math.max(0, -qp.M[Math.min(s * (qpSt + 1), qp.M.length - 1)]) : 0);
  const crackOk = (Mqp: number) => crackAccept({ h, c, p, fyk: input.fyk, exposure: input.exposure, phi: crackCreep ? crackCreep.value.phi : null, Mqp });

  // ---------- bottom (sagging) reinforcement: one uniform layer ----------
  const Mbot = env.spanSagging.map((g) => Math.max(g.M, 0));
  const MbotMax = Math.max(...Mbot);
  const deflectionSpans = [...Array(n).keys()].filter((i) => !isCant(i) && Mbot[i] > 0);
  const deflectionOk = allOf(...deflectionSpans.map((i) => spanDepthAccept({ system: systemFor(i), leff: leff[i], M: Mbot[i], fcd, fyd, c, p, fyk: input.fyk, brittlePartitions: input.brittlePartitions, label: n > 1 ? `, span ${i + 1}` : '' })));
  const bottomPick = chooseBars({ ...choose, MEd: MbotMax, delta: 1, manual: manual ? { dia: manual.dia, spacing: manual.spacing } : undefined, accept: allOf(deflectionOk, crackOk(Math.max(0, ...MqpSpan))) });
  const bottom = bottomPick.best;
  if (!bottom) return failResult(input, noBarsMessage(bottomPick), groups, warnings);

  // ---------- top (hogging) reinforcement per support ----------
  interface TopDesign { s: number; M: number; choice: BarChoice; tried: BarChoice[]; partial: boolean; delta: number }
  const tops: TopDesign[] = [];
  const partialSteps: Step[] = [];
  for (let s = 0; s <= n; s++) {
    if (isFree(s)) continue;
    let M = -env.supportHogging[s].M;
    let partial = false;
    if (M <= 0 && input.endFixityNotModelled && ((s === 0 && ends.left === 'pin') || (s === n && ends.right === 'pin'))) {
      const adj = s === 0 ? 0 : n - 1;
      const pf = partialFixityTop({ MspanMax: Mbot[adj], adjacentSpan: leff[adj], atEnd: true });
      partialSteps.push(...pf.steps.map((st) => ({ ...st, id: `${st.id}-${supportLetter(s)}`, title: `${st.title} at support ${supportLetter(s)}` })));
      M = pf.value.M;
      partial = true;
    }
    if (M <= 0) continue;
    const delta = reducible(s) && !partial ? arr.value.deltaSupports : 1;
    const cantRoot = (s > 0 && isCant(s - 1)) || (s < n && isCant(s));
    const cantSpan = s > 0 && isCant(s - 1) ? s - 1 : s;
    const crackTop = crackOk(partial ? 0 : MqpSupport(s));
    const cantAccept = cantRoot ? spanDepthAccept({ system: 'cantilever', leff: leff[cantSpan], M, fcd, fyd, c, p, fyk: input.fyk, brittlePartitions: input.brittlePartitions, delta, label: ' (cantilever)' }) : null;
    const accept = allOf(cantAccept, crackTop);
    const pick = chooseBars({ ...choose, MEd: M, delta, manual: manual ? { dia: manual.topDia, spacing: manual.topSpacing } : undefined, accept });
    if (!pick.best) return failResult(input, noBarsMessage(pick), groups, warnings);
    tops.push({ s, M, choice: pick.best, tried: pick.tried, partial, delta });
  }

  // ---------- load reversal: wind uplift makes the spans hog, so a top layer runs the full length ----------
  const upliftIds = new Set(loads.uls.filter((u) => u.wd < 0).map((u) => u.id));
  const tolM = 1e-6 * Math.max(1, ...env.cases.flatMap((cs) => cs.result.M.map(Math.abs)));
  const Mrev = Math.max(0, ...env.cases.filter((cs) => upliftIds.has(cs.caseId)).flatMap((cs) => cs.result.M.map((m) => -m)));
  let reversal: { M: number; choice: BarChoice; tried: BarChoice[] } | null = null;
  let xRev = 0;
  for (const cs of env.cases.filter((k) => upliftIds.has(k.caseId))) cs.result.M.forEach((m, k) => { if (-m >= Mrev - 1e-9) xRev = cs.result.x[k]; });
  if (Mrev > tolM) {
    const pick = chooseBars({ ...choose, MEd: Mrev, delta: 1, manual: manual ? { dia: manual.topDia, spacing: manual.topSpacing } : undefined });
    if (!pick.best) return failResult(input, noBarsMessage(pick), groups, warnings);
    reversal = { M: Mrev, choice: pick.best, tried: pick.tried };
  }

  // ---------- secondary bars ----------
  const sec = secondarySteel(bottom.AsProv);
  const smaxSec = slabMaxSpacing(h, 'secondary', p);
  let secBars = { dia: 8, spacing: 0, AsProv: 0 };
  for (const dia of [8, 10, 12]) {
    const s = spacingFor(sec.value, dia, smaxSec.value, minClearSpacing(dia, input.aggregate, p));
    if (s !== null) {
      const As = (1000 * barArea(dia)) / s;
      if (secBars.spacing === 0 || As < secBars.AsProv - 1e-6) secBars = { dia, spacing: s, AsProv: As };
    }
  }

  // ---------- sections and bending groups ----------
  const sections: SectionDesign[] = [];
  const checks: Check[] = [];
  let allFlexOk = true;
  coverGroup.steps.push(...bottom.coverSteps.map((s) => ({ ...s, id: `bottom-${s.id}`, title: `${s.title} (bottom bars H${bottom.dia})` })));
  for (let i = 0; i < n; i++) {
    const f = designFlexure({ MEd: Mbot[i], b: 1000, d: bottom.d, fcd, fyd, c, delta: 1 }, p);
    allFlexOk &&= f.value.ok;
    const AsReq = f.value.ok ? f.value.AsReq : bottom.AsMax;
    sections.push({ name: `Span ${i + 1}`, face: 'bottom', MEd: Mbot[i], d: bottom.d, dia: bottom.dia, spacing: bottom.spacing, AsReq, AsProv: bottom.AsProv, secondary: secBars });
    groups.push({
      id: `bending-span-${i + 1}`, title: `Bending — span ${i + 1} (bottom bars)`,
      ...(Mbot[i] > 0 ? { focus: { x: env.spanSagging[i].x, value: Mbot[i] / 1e6, unit: 'kNm/m' } } : {}),
      block: stressBlockOf(f.value, { face: 'bottom', h, d: bottom.d, fcd, fyd, c, M: Mbot[i] }),
      steps: [...withDepth(f.steps, depthStep({ h, cnom: bottom.cnom, dia: bottom.dia, d: bottom.d })), barsStep('bars', 'Bottom bars provided', { ...bottom, AsReq: Math.max(AsReq, 0) }, bottomPick.tried, !manual)],
    });
  }
  const AsReqBottomMax = Math.max(...sections.map((s) => s.AsReq));
  checks.push(makeCheck('flexure-bottom', 'Bending — bottom bars (A_s,req / A_s,prov)', q('A_{s,req}', AsReqBottomMax, 'mm²/m', 1), q('A_{s,prov}', bottom.AsProv, 'mm²/m', 1), [{ doc: 'EN1992-1-1', clause: '6.1(2)P' }]));
  for (const t of tops) {
    const letter = supportLetter(t.s);
    const f = designFlexure({ MEd: t.M, b: 1000, d: t.choice.d, fcd, fyd, c, delta: t.delta }, p);
    allFlexOk &&= f.value.ok;
    const AsReq = f.value.ok ? f.value.AsReq : t.choice.AsMax;
    sections.push({ name: `Support ${letter}`, face: 'top', MEd: t.M, d: t.choice.d, dia: t.choice.dia, spacing: t.choice.spacing, AsReq, AsProv: t.choice.AsProv, secondary: { dia: 0, spacing: 0, AsProv: 0 } });
    groups.push({
      id: `bending-support-${letter}`, title: `Bending — support ${letter} (top bars${t.partial ? ', partial fixity' : ''})`,
      ...(t.partial ? {} : { focus: { x: supportX[t.s], value: -t.M / 1e6, unit: 'kNm/m' } }),
      block: stressBlockOf(f.value, { face: 'top', h, d: t.choice.d, fcd, fyd, c, M: t.M }),
      steps: [...withDepth(f.steps, depthStep({ h, cnom: t.choice.cnom, dia: t.choice.dia, d: t.choice.d })), barsStep('bars', 'Top bars provided', { ...t.choice, AsReq }, t.tried, !manual)],
    });
    coverGroup.steps.push(...t.choice.coverSteps.map((s) => ({ ...s, id: `top-${letter}-${s.id}`, title: `${s.title} (top bars at ${letter}, H${t.choice.dia})` })));
    checks.push(makeCheck(`flexure-support-${letter}`, `Bending — support ${letter} (A_s,req / A_s,prov)`, q('A_{s,req}', AsReq, 'mm²/m', 1), q('A_{s,prov}', t.choice.AsProv, 'mm²/m', 1), [{ doc: 'EN1992-1-1', clause: '6.1(2)P' }]));
  }

  if (reversal) {
    const rv = reversal;
    const f = designFlexure({ MEd: rv.M, b: 1000, d: rv.choice.d, fcd, fyd, c, delta: 1 }, p);
    allFlexOk &&= f.value.ok;
    const AsReq = f.value.ok ? f.value.AsReq : rv.choice.AsMax;
    sections.push({ name: 'Top, full length (uplift)', face: 'top', MEd: rv.M, d: rv.choice.d, dia: rv.choice.dia, spacing: rv.choice.spacing, AsReq, AsProv: rv.choice.AsProv, secondary: { dia: 0, spacing: 0, AsProv: 0 }, reversal: true });
    groups.push({
      id: 'bending-top-reversal', title: 'Bending — top bars over the full length (load reversal)',
      focus: { x: xRev, value: -rv.M / 1e6, unit: 'kNm/m' },
      block: stressBlockOf(f.value, { face: 'top', h, d: rv.choice.d, fcd, fyd, c, M: rv.M }),
      steps: [
        step({
          id: 'reversal-moment', title: 'Hogging in the spans under wind uplift', refs: [{ doc: 'EN1990', clause: '6.4.3.2(3)' }], status: 'info',
          result: q('M_{Ed,uplift}', rv.M / 1e6, 'kNm/m'),
          note: 'The uplift combination puts a net upward load on the slab, so the spans hog. A top layer runs the full length, in addition to any top bars over the supports; the bottom bars carry the sagging that uplift causes over the supports, so lap them across interior supports.',
        }),
        ...withDepth(f.steps, depthStep({ h, cnom: rv.choice.cnom, dia: rv.choice.dia, d: rv.choice.d })),
        barsStep('bars', 'Top bars for load reversal provided', { ...rv.choice, AsReq }, rv.tried, !manual),
      ],
    });
    checks.push(makeCheck('flexure-top-reversal', 'Bending — top bars for load reversal (A_s,req / A_s,prov)', q('A_{s,req}', AsReq, 'mm²/m', 1), q('A_{s,prov}', rv.choice.AsProv, 'mm²/m', 1), [{ doc: 'EN1992-1-1', clause: '6.1(2)P' }]));
  }

  // ---------- limits ----------
  const clear = minClearSpacing(bottom.dia, input.aggregate, p);
  groups.push({
    id: 'limits', title: 'Minimum and maximum reinforcement, bar spacing',
    steps: [
      ...bottom.limitSteps,
      ...smaxSec.steps,
      step({
        id: 'clear-spacing', title: 'Minimum clear distance between bars', refs: [{ doc: 'EN1992-1-1', clause: '8.2(2)' }],
        parts: [{ latexSymbolic: 's_{clear} = s - \\phi', latexSubstituted: `s_{clear} = ${bottom.spacing} - ${bottom.dia}`, result: q('s_{clear}', bottom.spacing - bottom.dia, 'mm', 0) }],
        latexSymbolic: 's_{clear,min} = \\max(k_1\\phi;\\ d_g + k_2;\\ 20)',
        latexSubstituted: `s_{clear,min} = \\max(${p.clearSpacing.k1} \\times ${bottom.dia};\\ ${input.aggregate} + ${p.clearSpacing.k2};\\ 20) = \\max(${p.clearSpacing.k1 * bottom.dia};\\ ${input.aggregate + p.clearSpacing.k2};\\ 20)`,
        result: q('s_{clear,min}', clear, 'mm', 0),
        compare: { latexSymbolic: 's_{clear} \\ge s_{clear,min}', latexSubstituted: `${bottom.spacing - bottom.dia} ${bottom.spacing - bottom.dia >= clear ? '\\ge' : '<'} ${clear}\\ \\text{mm}` },
        ndp: ndpBadge(p, 'clearSpacing', 'k_1,\\ k_2', `${p.clearSpacing.k1}, ${p.clearSpacing.k2} mm`),
        status: bottom.spacing - bottom.dia >= clear ? 'pass' : 'fail',
      }),
    ],
  });
  checks.push(makeCheck('min-steel', 'Minimum reinforcement', q('A_{s,min}', bottom.AsMin, 'mm²/m', 1), q('A_{s,prov}', bottom.AsProv, 'mm²/m', 1), [{ doc: 'EN1992-1-1', clause: '9.2.1.1(1)', expression: '9.1N' }]));
  checks.push(makeCheck('spacing', 'Bar spacing', q('s', bottom.spacing, 'mm', 0), q('s_{max}', bottom.smax, 'mm', 0), [{ doc: 'EN1992-1-1', clause: '9.3.1.1(3)' }]));

  // ---------- shear at the support faces ----------
  const topAt = (s: number) => tops.find((t) => t.s === s);
  interface Face { s: number; side: 'left' | 'right'; span: number; x: number; VEd: number; VEdD: number; AsL: number; d: number }
  const faces: Face[] = [];
  for (let s = 0; s <= n; s++) {
    if (isFree(s)) continue;
    for (const side of ['left', 'right'] as const) {
      const span = side === 'left' ? s - 1 : s;
      if (span < 0 || span >= n) continue;
      const top = topAt(s);
      const d = top ? top.choice.d : bottom.d;
      const AsL = top ? top.choice.AsProv : bottom.AsProv;
      const sign = side === 'left' ? -1 : 1;
      const x = supportX[s] + sign * aSup[s];
      const xd = supportX[s] + sign * (aSup[s] + d);
      const VEd = Math.max(...env.cases.map((cs) => Math.abs(shearAt(cs.result, n, span, x))));
      const VEdD = Math.max(...env.cases.map((cs) => Math.abs(shearAt(cs.result, n, span, xd))));
      faces.push({ s, side, span, x, VEd, VEdD, AsL, d });
    }
  }
  const shearCalcs = faces.map((fc) => ({ fc, calc: shearNoLinks({ VEd: fc.VEd, bw: 1000, d: fc.d, AsL: fc.AsL, fck: c.fck, gammaC: p.gammaC }, p) }));
  const gov = shearCalcs.reduce((a, b) => (b.fc.VEd / b.calc.value.VRdc > a.fc.VEd / a.calc.value.VRdc ? b : a));
  groups.push({
    id: 'shear', title: 'Shear',
    focus: { x: gov.fc.x, value: gov.fc.VEd / 1000, unit: 'kN/m' },
    steps: [
      step({
        id: 'VEd', title: `Design shear at the ${gov.fc.side} face of support ${supportLetter(gov.fc.s)}`, refs: [{ doc: 'EN1992-1-1', clause: '6.2.1(1)' }],
        result: q('V_{Ed}', gov.fc.VEd / 1000, 'kN/m', 3),
        note: 'Taken at the face of the support (governs the check).',
      }),
      step({
        id: 'VEd-d', title: 'Design shear at distance d from the face (optional refinement)', refs: [{ doc: 'EN1992-1-1', clause: '6.2.1(8)' }], status: 'info',
        result: q('V_{Ed,d}', gov.fc.VEdD / 1000, 'kN/m', 3),
        note: '6.2.1(8) allows checking at d from the face for uniformly loaded members; this tool uses the face value.',
      }),
      ...gov.calc.steps,
      step({
        id: 'shear-all', title: 'All support faces', refs: [], status: 'info',
        note: shearCalcs.map(({ fc, calc }) => `${supportLetter(fc.s)} ${fc.side}: V_Ed = ${fmt(fc.VEd / 1000, 2)} ≤? V_Rd,c = ${fmt(calc.value.VRdc / 1000, 2)} kN/m`).join('; ') + '.',
      }),
    ],
  });
  checks.push(makeCheck('shear', 'Shear (no shear reinforcement)', q('V_{Ed}', gov.fc.VEd / 1000, 'kN/m'), q('V_{Rd,c}', gov.calc.value.VRdc / 1000, 'kN/m'), [{ doc: 'EN1992-1-1', clause: '6.2.2(1)', expression: '6.2.a' }]));

  // ---------- deflection ----------
  const defl = [...Array(n).keys()].flatMap((i) => {
    if (isCant(i)) {
      // the root is the cantilever span's supported end: support i + 1 when its left end is free, support i otherwise
      const root = topAt(i === 0 && ends.left === 'free' ? 1 : i);
      if (!root) return [];
      const f = designFlexure({ MEd: root.M, b: 1000, d: root.choice.d, fcd, fyd, c, delta: 1 }, p).value;
      if (!f.ok) return [];
      return [{ i, calc: spanDepthCheck({ system: 'cantilever', leff: leff[i], d: root.choice.d, fck: c.fck, rhoReq: f.AsReq / (1000 * root.choice.d), AsReq: f.AsReq, AsProv: root.choice.AsProv, fyk: input.fyk, brittlePartitions: input.brittlePartitions }, p) }];
    }
    const sct = sections[i];
    if (sct.MEd <= 0) return [];
    return [{ i, calc: spanDepthCheck({ system: systemFor(i), leff: leff[i], d: sct.d, fck: c.fck, rhoReq: sct.AsReq / (1000 * sct.d), AsReq: sct.AsReq, AsProv: sct.AsProv, fyk: input.fyk, brittlePartitions: input.brittlePartitions }, p) }];
  });
  if (defl.length) {
    const g = defl.reduce((a, b) => (b.calc.value.actual / b.calc.value.allowable > a.calc.value.actual / a.calc.value.allowable ? b : a));
    groups.push({
      id: 'deflection', title: `Deflection — span ${g.i + 1} governs`,
      steps: [...g.calc.steps, ...(defl.length > 1 ? [step({ id: 'defl-all', title: 'All spans', refs: [], status: 'info',
        note: defl.map((d) => `Span ${d.i + 1}: l/d = ${fmt(d.calc.value.actual, 1)} ≤? ${fmt(d.calc.value.allowable, 1)}`).join('; ') + '.' })] : [])],
    });
    checks.push(makeCheck('deflection', 'Deflection (span/effective depth)', q('l/d', g.calc.value.actual, ''), q('(l/d)_{lim}', g.calc.value.allowable, ''), [{ doc: 'EN1992-1-1', clause: '7.4.2(2)' }]));
  }

  // ---------- cracking ----------
  const crackSteps: Step[] = [];
  let crackedSketch: CrackedSection | undefined;
  if (!crackCreep) {
    crackSteps.push(...crackControl({ h, d: bottom.d, b: 1000, fctm: c.fctm, fyk: input.fyk, sigmaS: 0, barDia: bottom.dia, spacing: bottom.spacing, AsProv: bottom.AsProv, exposure: input.exposure }, p).steps);
  } else {
    const crackSections = [
      ...sections.filter((sct) => sct.face === 'bottom').map((sct, k) => ({ sct, Mqp: MqpSpan[k] })),
      ...tops.map((t) => ({ sct: sections.find((x) => x.name === `Support ${supportLetter(t.s)}`)!, Mqp: t.partial ? 0 : MqpSupport(t.s) })),
    ].filter((x) => x.Mqp > 0);
    crackSteps.push(...crackCreep.steps);
    let worst: { util: number; demand: Quantity; capacity: Quantity; steps: Step[]; cracked: CrackedSection } | null = null;
    for (const { sct, Mqp } of crackSections) {
      const ss = crackedSteelStress({ M: Mqp, As: sct.AsProv, b: 1000, d: sct.d, Ecm: c.Ecm, phi: crackCreep.value.phi });
      const cc = crackControl({ h, d: sct.d, b: 1000, fctm: c.fctm, fyk: input.fyk, sigmaS: ss.value.sigmaS, barDia: sct.dia, spacing: sct.spacing, AsProv: sct.AsProv, exposure: input.exposure }, p);
      const qty = crackCheckQuantities(cc.value, { dia: sct.dia, spacing: sct.spacing, AsProv: sct.AsProv });
      if (!worst || qty.util > worst.util)
        worst = { ...qty, cracked: { face: sct.face, name: sct.name, h, d: sct.d, x: ss.value.x, sigmaS: ss.value.sigmaS, As: sct.AsProv, M: Mqp / 1e6 }, steps: [step({ id: 'crack-section', title: `${sct.name} (${sct.face} bars) governs`, refs: [], status: 'info', result: q('M_{qp}', Mqp / 1e6, 'kNm/m') }), ...ss.steps, ...cc.steps] };
    }
    if (worst) {
      crackSteps.push(...worst.steps);
      crackedSketch = worst.cracked;
      checks.push(makeCheck('cracking', 'Crack control', worst.demand, worst.capacity, [{ doc: 'EN1992-1-1', clause: '7.3.3(2)' }]));
    }
  }
  groups.push({ id: 'cracking', title: 'Cracking', steps: crackSteps, ...(crackedSketch ? { cracked: crackedSketch } : {}) });

  // ---------- detailing ----------
  const anc = anchorage({ dia: bottom.dia, fctd, sigmaSd: fyd, goodBond: true });
  const lap = lapLength({ dia: bottom.dia, lbRqd: anc.value.lbRqd, alpha6: 1.5 });
  const detail: Step[] = [
    step({
      id: 'bottom-continue', title: 'Bottom bars at the supports', refs: [{ doc: 'EN1992-1-1', clause: '9.3.1.2(1)' }], status: 'pass',
      note: 'At least half of the span reinforcement must continue to the support and be anchored; this tool runs every bottom bar into the supports (no curtailment).',
    }),
    ...anc.steps.map((s) => ({ ...s, id: `bottom-${s.id}`, title: `${s.title} — bottom bars` })),
    ...lap.steps,
  ];
  const layoutTop: TopBarLayout[] = [];
  for (const t of tops) {
    const letter = supportLetter(t.s);
    const ancTop = anchorage({ dia: t.choice.dia, fctd, sigmaSd: fyd, goodBond: goodBondTop(h) });
    detail.push(...ancTop.steps.map((s) => ({ ...s, id: `top-${letter}-${s.id}`, title: `${s.title} — top bars at ${letter}` })));
    const sideLen = (side: 'left' | 'right'): number => {
      const span = side === 'left' ? t.s - 1 : t.s;
      if (span < 0 || span >= n) return Math.ceil(ancTop.value.lbd / 25) * 25; // anchored into the end support
      if (isCant(span)) return input.clearSpans[span] - bottom.cnom; // runs to the free end
      if (t.partial) return Math.ceil((0.2 * leff[span]) / 25) * 25;
      const ext = topBarExtension({ supportX: supportX[t.s], supportWidth: 2 * aSup[t.s], envelopeX: env.x, Mmin: env.Mmin, d: t.choice.d, lbd: ancTop.value.lbd, side });
      detail.push(...ext.steps.map((s) => ({ ...s, id: `${s.id}-${letter}`, title: `${s.title} ${letter}` })));
      return ext.value;
    };
    layoutTop.push({ atSupport: t.s, dia: t.choice.dia, spacing: t.choice.spacing, lengthLeft: sideLen('left'), lengthRight: sideLen('right') });
  }
  detail.push(...partialSteps, ...sec.steps, step({
    id: 'secondary-bars', title: 'Secondary bars provided', refs: [{ doc: 'EN1992-1-1', clause: '9.3.1.1(3)' }],
    result: q(`\\text{H${secBars.dia} @ ${secBars.spacing}}`, secBars.AsProv, 'mm²/m', 1),
    status: secBars.AsProv >= sec.value - 1e-6 ? 'pass' : 'fail',
    note: 'Placed on the inside of the main bars. Transverse bars over supports are not needed where there is no transverse moment (9.3.1.1(2)).',
  }));
  groups.push({ id: 'detailing', title: 'Detailing', steps: detail });

  const { status, message } = verdict(groups, checks, allFlexOk);
  return {
    kind: 'one-way', input, profileLabel: p.label, status,
    message,
    groups, checks, sections, envelope: env,
    layout: { spans: leff, supportWidths: [...input.supportWidths], h, cnom: bottom.cnom, bottom: { dia: bottom.dia, spacing: bottom.spacing }, top: layoutTop, ...(reversal ? { topFull: { dia: reversal.choice.dia, spacing: reversal.choice.spacing } } : {}) },
    docs: docsFor(input.na), warnings,
  };
}
