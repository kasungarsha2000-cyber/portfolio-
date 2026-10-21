// Beam design (single span, continuous, cantilever; rectangular, T or L section), for the whole member.
// Never throws: input errors come back as status 'fail' with a message.
import { slsLoads, ulsCases, type UlsCase } from '../actions/combinations';
import { imposedLabel, imposedLoad } from '../actions/imposed';
import { arrangements, envelope, type Envelope } from '../analysis/arrangements';
import { analyseBeam, type BeamResult as Analysis } from '../analysis/beam';
import { anchorage, goodBondTop, lapLength } from '../design/anchorage';
import { barArea, minClearSpacing } from '../design/bars';
import { creepCoefficient } from '../design/creep';
import { topBarExtension } from '../design/detailing';
import { nominalCover, structuralClass } from '../durability/cover';
import { ndpBadge, resolveProfile } from '../ndp';
import { customValuesGroup } from '../ndp/custom';
import type { NdpProfile, PsiGroup, SpanDepthSystem } from '../ndp/types';
import { fmt, texNum } from '../report/format';
import { makeCheck, step } from '../report/step';
import type { Calc, Check, CrackedSection, Quantity, Ref, Step, StepGroup, StressBlock, Working } from '../report/types';
import { materialsBlock, supportLetter, verdict } from '../slab/common';
import { docsFor, profileLabel } from '../slab/oneWay';
import { chooseBeamBars, layerCentroid, maxPerLayer } from './bars';
import { designBeamFlexure, type BeamFlexure } from './flexure';
import { flangeWidths, selfWeightLine } from './section';
import { designLinks, type LinkDesign } from './shear';
import { beamCrack, beamSpanDepth } from './sls';
import type { BeamInput, BeamResult, BeamSectionDesign, BeamSectionGeometry, BeamTopLayout } from './types';
import { validateBeam } from './validate';

const q = (symbol: string, value: number, unit: string, digits = 2): Quantity => ({ symbol, value, unit, digits });
const ec2 = (clause: string, extra: Partial<Ref> = {}): Ref => ({ doc: 'EN1992-1-1', clause, ...extra });
const FLEX_REF = [ec2('6.1(2)P')];
/** top bars over the spans when nothing else needs them: two hangers carrying the links */
const HANGERS = { n: 2, dia: 12 };

interface Bars { n: number; dia: number; layers: 1 | 2; perLayer: number; AsProv: number; clearGap: number; tried: string[] }

function failResult(input: BeamInput, message: string, groups: StepGroup[] = [], warnings: string[] = []): BeamResult {
  const s = input.section ?? { shape: 'rect', bw: 0, h: 0, hf: 0, b1: 0 };
  return {
    kind: 'beam', input, profileLabel: profileLabel(input), status: 'fail', message, groups, checks: [], sections: [],
    layout: {
      spans: [], supportWidths: [...(input.supportWidths ?? [])], section: { shape: s.shape, bw: s.bw, h: s.h, hf: s.hf, beff: s.bw }, cnom: 0,
      links: [], bottom: { n: 0, dia: 0, layers: 1, perLayer: 0 }, top: [], topFull: { n: 0, dia: 0, reversal: false },
    },
    docs: docsFor(input.na), warnings,
  };
}

export function designBeam(input: BeamInput): BeamResult {
  try {
    return run(input);
  } catch (e) {
    return failResult(input, e instanceof Error ? e.message : String(e));
  }
}

/** shear at position x (mm) inside span i of a case, by linear interpolation between stations */
function shearAt(r: Analysis, n: number, i: number, x: number): number {
  const st = r.x.length / n - 1;
  const base = i * (st + 1);
  for (let k = base; k < base + st; k++)
    if (x <= r.x[k + 1] + 1e-9) {
      const t = (x - r.x[k]) / (r.x[k + 1] - r.x[k] || 1);
      return r.V[k] + t * (r.V[k + 1] - r.V[k]);
    }
  return r.V[base + st];
}

// ---------------------------------------------------------------- loads
interface Loads { Gk: number; Qk: number; psiGroup: PsiGroup; uls: UlsCase[]; sls: { characteristic: number; frequent: number; quasiPermanent: number }; steps: Step[]; reversal: boolean }

function beamLoads(input: BeamInput, p: NdpProfile): Loads {
  const sw = selfWeightLine(input.section);
  const imp = imposedLoad(input.loads.category);
  const Gk = sw.value + input.loads.superimposedG;
  const Qk = input.loads.qk;
  const psiGroup = imp.value.psiGroup;
  const wk = input.loads.wk === null || input.loads.wk === 0 ? null : input.loads.wk;
  const uls = ulsCases({ gk: Gk, qk: Qk, psiGroup, wk, expression: input.expression, basis: 'member' }, p);
  const sls = slsLoads({ gk: Gk, qk: Qk, psiGroup, wk, basis: 'member' }, p);
  const steps: Step[] = [
    ...sw.steps,
    step({
      id: 'Gk', title: 'Characteristic permanent load', refs: [{ doc: 'EN1991-1-1', clause: '5.2.1' }],
      latexSymbolic: 'G_k = g_{sw} + g_{sup}',
      latexSubstituted: `G_k = ${texNum(sw.value, 3)} + ${texNum(input.loads.superimposedG, 2)}`,
      result: q('G_k', Gk, 'kN/m', 3),
      note: 'g_sup is the superimposed permanent load per metre run: the slab, finishes and walls carried by the beam.',
    }),
    step({
      id: 'category', title: `Use category ${imposedLabel(input.loads.category)}`, refs: [{ doc: 'EN1990', clause: 'A1.2.2', table: 'A1.1' }], status: 'info',
      note: 'The category sets the combination factors ψ. The imposed load on the beam is your line load: the floor load times the width the beam carries.',
    }),
    step({ id: 'Qk', title: 'Characteristic imposed load', refs: [{ doc: 'EN1991-1-1', clause: '6.3.1.2(1)P' }], result: q('Q_k', Qk, 'kN/m', 2) }),
    ...(wk !== null
      ? [step({
          id: 'Wk', title: 'Characteristic wind load on the beam', refs: [{ doc: 'EN1990', clause: '4.1.1' }],
          result: q('W_k', wk, 'kN/m', 2),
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
      note: 'The uplift combination gives a net upward load, so the opposite face of the beam is also designed.',
    }));
  return { Gk, Qk, psiGroup, uls: uls.value, sls: sls.value, steps, reversal };
}

// ---------------------------------------------------------------- calc-sheet pieces
function depthStepBeam(a: { h: number; cnom: number; linkDia: number; bars: Bars; clear: number; d: number }): Step {
  const two = a.bars.layers === 2;
  const e = layerCentroid(a.bars.n, a.bars.dia, a.bars.layers, a.bars.perLayer, a.clear);
  return step({
    id: 'd', title: two ? 'Effective depth (two layers)' : 'Effective depth',
    refs: [ec2('4.4.1.1(2)P', { expression: '4.1' })],
    parts: two
      ? [{
          latexSymbolic: 'e = \\dfrac{n_2\\,(\\phi + s_v)}{n}',
          latexSubstituted: `e = \\dfrac{${a.bars.n - a.bars.perLayer} \\times (${a.bars.dia} + ${texNum(a.clear, 0)})}{${a.bars.n}}`,
          result: q('e', e, 'mm', 1),
        }]
      : undefined,
    latexSymbolic: two ? 'd = h - c_{nom} - \\phi_w - \\phi/2 - e' : 'd = h - c_{nom} - \\phi_w - \\phi/2',
    latexSubstituted: two
      ? `d = ${a.h} - ${texNum(a.cnom, 0)} - ${a.linkDia} - ${a.bars.dia}/2 - ${texNum(e, 1)}`
      : `d = ${a.h} - ${texNum(a.cnom, 0)} - ${a.linkDia} - ${a.bars.dia}/2`,
    result: q('d', a.d, 'mm', Number.isInteger(a.d) ? 0 : 1),
    note: two
      ? `${a.bars.perLayer} bars in the outer layer and ${a.bars.n - a.bars.perLayer} in the second, s_v = ${fmt(a.clear, 0)} mm apart (8.2); e is the shift of the bar centroid from the outer layer.`
      : `H${a.bars.dia} bars inside H${a.linkDia} links, with the nominal cover c_nom to the links.`,
  });
}

function d2Step(a: { cnom: number; linkDia: number; dia: number }): Step {
  return step({
    id: 'd2', title: 'Depth of the compression bars', refs: [ec2('4.4.1.1(2)P', { expression: '4.1' })],
    latexSymbolic: 'd_2 = c_{nom} + \\phi_w + \\phi_2/2',
    latexSubstituted: `d_2 = ${texNum(a.cnom, 0)} + ${a.linkDia} + ${a.dia}/2`,
    result: q('d_2', a.cnom + a.linkDia + a.dia / 2, 'mm', 1),
  });
}

function barsStepBeam(id: string, title: string, b: Bars, AsReq: number, AsMin: number, auto: boolean, extra = ''): Step {
  const ok = b.AsProv >= Math.max(AsReq, AsMin) - 1e-6;
  const layout = b.layers === 2 ? `${b.perLayer} + ${b.n - b.perLayer} in two layers` : `one layer, ${fmt(b.clearGap, 0)} mm clear between bars`;
  return step({
    id, title, refs: [ec2('9.2.1.1(1)', { expression: '9.1N' }), ec2('8.2(2)')],
    latexSymbolic: 'A_{s,prov} = n\\,\\pi\\phi^2/4',
    latexSubstituted: `A_{s,prov} = ${b.n} \\times \\pi \\times ${b.dia}^2/4`,
    result: q(`\\text{${b.n}H${b.dia}}`, b.AsProv, 'mm²', 1),
    compare: {
      latexSymbolic: 'A_{s,prov} \\ge \\max(A_{s,req};\\ A_{s,min})',
      latexSubstituted: `${texNum(b.AsProv, 1)} ${ok ? '\\ge' : '<'} \\max(${texNum(AsReq, 1)};\\ ${texNum(AsMin, 1)})\\ \\text{mm}^2`,
    },
    status: ok ? 'pass' : 'fail',
    note: `${b.n}H${b.dia}: ${layout}. ${auto ? `Fewest bars within 5 % of the lightest arrangement that fits. Considered: ${b.tried.join(', ')}.` : 'Bars chosen by you.'}${extra}`,
  });
}

function stressBlockBeam(f: BeamFlexure, a: { face: 'bottom' | 'top'; h: number; d: number; fcd: number; fyd: number; eta: number; ecu2: number; M: number; b: number; bw: number; hf: number; d2: number }): StressBlock | undefined {
  if (!f.ok || !(f.x > 0) || !(f.AsReq > 0) || !Number.isFinite(f.AsReq)) return undefined;
  return {
    face: a.face, h: a.h, d: a.d, x: f.x, s: f.a, z: f.z, etaFcd: a.eta * a.fcd, fyd: a.fyd, As: f.AsReq,
    epsCu: a.ecu2 * 1000, epsS: f.epsS, F: (f.AsReq * a.fyd) / 1000, M: a.M / 1e6,
    ...(a.hf > 0 && a.b > a.bw ? { flange: { b: a.b, hf: a.hf, bw: a.bw } } : { bw: a.bw }),
    ...(f.doubly ? { comp: { As2: f.As2Req, d2: a.d2, fsc: f.fsc } } : {}),
  };
}

// ---------------------------------------------------------------- the design
function run(input: BeamInput): BeamResult {
  validateBeam(input);
  const p: NdpProfile = resolveProfile(input);
  const S = input.section;
  const n = input.clearSpans.length;
  const { ends } = input;
  const { h, bw } = S;
  const flanged = S.shape !== 'rect';
  const hf = flanged ? S.hf : 0;
  const fyk = input.fyk;
  const mat = materialsBlock(input, p);
  const { c, fcd, fctd, fyd } = mat;
  const warnings: string[] = [];
  const sc = structuralClass({ exposure: input.exposure, workingLife: input.workingLife, cls: input.concrete, slabGeometry: false, qualityControl: input.qualityControl });
  const coverGroup: StepGroup = { id: 'cover', title: 'Durability and cover', steps: [...sc.steps] };
  const L = beamLoads(input, p);
  const groups: StepGroup[] = [
    { id: 'materials', title: 'Materials', steps: mat.steps },
    coverGroup,
    { id: 'actions', title: 'Actions and combinations (per metre run)', steps: L.steps },
  ];
  if (input.na === 'custom' && input.customNa) groups.unshift(customValuesGroup(input.customNa, L.psiGroup, 'beam'));
  if (L.reversal) warnings.push('Wind uplift reverses the load: both faces are designed.');

  // ---------- analysis ----------
  const isFree = (s: number) => (s === 0 && ends.left === 'free') || (s === n && ends.right === 'free');
  const isCant = (i: number) => (i === 0 && ends.left === 'free') || (i === n - 1 && ends.right === 'free');
  const aSup = input.supportWidths.map((t, s) => (isFree(s) ? 0 : Math.min(h / 2, t / 2)));
  const leff = input.clearSpans.map((ln, i) => ln + aSup[i] + aSup[i + 1]);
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
      id: 'method', title: 'Method of analysis', refs: [ec2('5.4')], status: 'info',
      note: 'Linear elastic analysis of the beam by the stiffness method (uniform EI). Support moments are taken at the support centrelines (conservative).',
    }),
    ...leff.map((l, i) => step({
      id: `leff-${i + 1}`, title: `Effective span ${i + 1}${isCant(i) ? ' (cantilever)' : ''}`,
      refs: [ec2('5.3.2.2(1)', { expression: '5.8' }), ec2('5.3.2.2(1)', { figure: '5.4' })],
      parts: [supportAllowance(1, i), supportAllowance(2, i + 1)],
      latexSymbolic: 'l_{eff} = l_n + a_1 + a_2',
      latexSubstituted: `l_{eff} = ${input.clearSpans[i]} + ${texNum(aSup[i], 1)} + ${texNum(aSup[i + 1], 1)}`,
      result: q('l_{eff}', l, 'mm', 0),
    })),
  ];
  // Sri Lanka option (c) (all spans loaded) is for slabs; beams use option (a) or (b)
  const sri = p.loadArrangement === 'sri-lanka';
  const slOption = sri ? (input.slOption === 'a' ? 'a' : 'b') : input.slOption;
  const arr = arrangements(n, p, { slOption, qk: L.Qk, gk: L.Gk, delta: input.delta, spans: leff });
  analysisSteps.push(...arr.steps);
  if (sri && input.slOption === 'c' && n > 1) warnings.push('Sri Lanka option (c) applies to slabs; the beam uses option (b).');
  const loadCases = L.uls.map((u) => ({ id: u.id, gd: u.gd + u.qWind, qd: u.qImposed, patterned: u.qImposed > 0 }));
  if (L.uls.some((u) => u.qWind !== 0) && n > 1)
    analysisSteps.push(step({ id: 'unpatterned', title: 'Wind combinations', refs: [ec2('5.1.3(1)P')], status: 'info',
      note: 'Wind acts on every span at once, so it is applied to all spans in every arrangement; only the imposed part of each combination is pattern-loaded.' }));
  const env: Envelope = envelope(leff, ends, loadCases, arr.value.list);
  const supportX = env.cases[0].result.supportX;
  const reducible = (s: number) => !((s > 0 && isCant(s - 1)) || (s < n && isCant(s)));
  analysisSteps.push(step({
    id: 'governing', title: 'Governing design moments', refs: [ec2('5.1.3(1)P')], status: 'info',
    note: [
      ...env.spanSagging.map((g) => `Span ${g.span + 1}: M_Ed,max = ${fmt(g.M / 1e6, 2)} kNm (${g.caseId || '—'})`),
      ...env.supportHogging.filter((g) => g.M < 0).map((g) => `Support ${supportLetter(g.support)}: M_Ed = ${fmt(g.M / 1e6, 2)} kNm (${g.caseId})`),
    ].join('; ') + '.',
  }));
  groups.push({ id: 'analysis', title: 'Analysis', steps: analysisSteps });

  // ---------- effective flange width ----------
  const fw = flangeWidths({ spans: leff, ends, section: S });
  if (flanged) groups.push({ id: 'section', title: 'Effective flange width', steps: fw.steps });
  const beffSpan = fw.value.beff;
  const beffSupport = (s: number) => fw.value.supports[s]?.beff ?? bw;
  const geom = (beff: number): BeamSectionGeometry => ({ shape: S.shape, bw, h, hf, beff });

  // ---------- moments ----------
  const Mbot = env.spanSagging.map((g) => Math.max(g.M, 0));
  const partialSteps: Step[] = [];
  const supportM: { s: number; M: number; partial: boolean; delta: number }[] = [];
  for (let s = 0; s <= n; s++) {
    if (isFree(s)) continue;
    let M = -env.supportHogging[s].M;
    let partial = false;
    if (M <= 1e-6 && input.endFixityNotModelled && ((s === 0 && ends.left === 'pin') || (s === n && ends.right === 'pin'))) {
      const adj = s === 0 ? 0 : n - 1;
      M = p.beta1 * Mbot[adj];
      partial = true;
      partialSteps.push(step({
        id: `partial-fixity-${supportLetter(s)}`, title: `Partial fixity at support ${supportLetter(s)}`, refs: [ec2('9.2.1.2(1)')],
        latexSymbolic: 'M = \\beta_1\\,M_{span,max}',
        latexSubstituted: `M = ${p.beta1} \\times ${texNum(Mbot[adj] / 1e6, 2)}`,
        result: q('M', M / 1e6, 'kNm', 2),
        ndp: ndpBadge(p, 'beta1', '\\beta_1', String(p.beta1)),
        note: 'The end is modelled as a pin but cast with its support, so it is designed for a share of the span moment (9.2.1.2(1)).',
      }));
    }
    if (M > 1e-6) supportM.push({ s, M, partial, delta: reducible(s) && !partial ? arr.value.deltaSupports : 1 });
  }
  // load reversal: uplift makes the spans hog
  const upliftIds = new Set(L.uls.filter((u) => u.wd < 0).map((u) => u.id));
  const tolM = 1e-6 * Math.max(1, ...env.cases.flatMap((cs) => cs.result.M.map(Math.abs)));
  const upCases = env.cases.filter((cs) => upliftIds.has(cs.caseId));
  const Mrev = Math.max(0, ...upCases.flatMap((cs) => cs.result.M.map((m) => -m)));
  let xRev = 0;
  for (const cs of upCases) cs.result.M.forEach((m, k) => { if (-m >= Mrev - 1e-9) xRev = cs.result.x[k]; });

  // ---------- serviceability data ----------
  const h0 = (bw * h) / (bw + h);
  const creep = creepCoefficient({
    fcm: c.fcm, h0, RH: input.creep.RH, t0: input.creep.t0,
    notional: {
      latexSubstituted: `h_0 = \\dfrac{2 \\times ${bw} \\times ${h}}{2 \\times (${bw} + ${h})}`,
      note: 'Notional size h_0 = 2A_c/u for the web b_w × h, its whole perimeter u = 2(b_w + h) taken as drying (B.6). RH in %, h_0 in mm.',
    },
  });
  const qp = analyseBeam({ spans: leff, ends, loads: leff.map(() => L.sls.quasiPermanent) });
  const qpSt = qp.x.length / n - 1;
  const MqpSpan = [...Array(n).keys()].map((k) => Math.max(0, ...qp.M.slice(k * (qpSt + 1), k * (qpSt + 1) + qpSt + 1)));
  const MqpSupport = (s: number) => Math.max(0, -qp.M[Math.min(s * (qpSt + 1), qp.M.length - 1)]);
  const systemFor = (i: number): SpanDepthSystem => {
    if (isCant(i)) return 'cantilever';
    const left = i > 0 ? !isCant(i - 1) : ends.left === 'fixed';
    const right = i < n - 1 ? !isCant(i + 1) : ends.right === 'fixed';
    return left && right ? 'interior-span' : left || right ? 'end-span' : 'simply-supported';
  };

  const manual = input.bars.mode === 'manual' ? input.bars : null;
  const clear = (dia: number) => minClearSpacing(dia, input.aggregate, p);
  const asMin = (d: number) => Math.max((0.26 * c.fctm * bw * d) / fyk, 0.0013 * bw * d);
  const AsMax = 0.04 * bw * h;

  // ---------- cover (to the links), checked for the main bars ----------
  const coverFor = (linkDia: number, mainDia: number) => {
    const cv = nominalCover({ exposure: input.exposure, sClass: sc.value.sClass, barDia: linkDia, aggregateOver32: input.aggregate > 32, fireCover: input.fireCover }, p);
    const cminMain = mainDia + (input.aggregate > 32 ? 5 : 0);
    const need = cminMain + p.deltaCdev - linkDia;
    return { cv, cminMain, cnom: Math.max(cv.value.cnom, need) };
  };

  interface Face { bars: Bars; d: number; flex: Calc<BeamFlexure>[]; AsMin: number }
  /** One bar arrangement for one face, sized for the worst of several sections that share it. */
  const designFace = (a: {
    cases: { M: number; b: number; hfC: number; delta: number }[]; cnom: number; linkDia: number; d2: number;
    manual?: { n: number; dia: number }; floor?: number; accept?: (f: Face) => boolean;
  }): Face | { message: string } => {
    const side = a.cnom + a.linkDia;
    const fit = (b: { n: number; dia: number }): Bars | { message: string } => {
      const max = maxPerLayer(b.dia, bw, side, clear(b.dia));
      if (b.n > 2 * max || max < 1)
        return { message: `${b.n}H${b.dia} do not fit in two layers across b_w = ${bw} mm (at most ${max} per layer with the 8.2 clear spacing).` };
      const perLayer = b.n <= max ? b.n : Math.min(max, b.n - 2);
      const gap = perLayer > 1 ? (bw - 2 * side - perLayer * b.dia) / (perLayer - 1) : bw - 2 * side - b.dia;
      return { n: b.n, dia: b.dia, layers: b.n <= max ? 1 : 2, perLayer, AsProv: b.n * barArea(b.dia), clearGap: gap, tried: [] };
    };
    const depth = (b: Bars) => h - side - b.dia / 2 - layerCentroid(b.n, b.dia, b.layers, b.perLayer, clear(b.dia));
    let factor = 1;
    let last: Face | { message: string } = { message: 'No bar arrangement found.' };
    for (let attempt = 0; attempt < 12; attempt++) {
      let d = h - side - 10;
      let bars: Bars | null = null;
      let flex: Calc<BeamFlexure>[] = [];
      // the area aimed at only grows: bars that raise d need less steel, so the choice could otherwise flip forever
      let target = 0;
      for (let it = 0; it < 8; it++) {
        flex = a.cases.map((k) => designBeamFlexure({ MEd: k.M, b: k.b, bw, hf: k.hfC, d, d2: a.d2, fcd, fyd, c, delta: k.delta }, p));
        const bad = flex.find((f) => !f.value.ok);
        if (bad) return { message: bad.value.reason ?? 'The section cannot resist the moment.' };
        target = Math.max(target, Math.max(...flex.map((f) => f.value.AsReq), asMin(d), a.floor ?? 0) * factor);
        const pick = a.manual ? fit(a.manual) : chooseBeamBars({ As: target, bw, sideCover: side, clear });
        if ('message' in pick) return pick;
        if ('closest' in pick) return { message: pick.closest };
        bars = pick;
        const dNew = depth(pick);
        const done = Math.abs(dNew - d) < 0.01;
        d = dNew;
        if (done) break;
      }
      flex = a.cases.map((k) => designBeamFlexure({ MEd: k.M, b: k.b, bw, hf: k.hfC, d, d2: a.d2, fcd, fyd, c, delta: k.delta }, p));
      const bad = flex.find((f) => !f.value.ok);
      if (bad) return { message: bad.value.reason ?? 'The section cannot resist the moment.' };
      const face: Face = { bars: bars!, d, flex, AsMin: asMin(d) };
      last = face;
      if (a.manual || !a.accept || a.accept(face)) return face;
      factor *= 1.12;
    }
    return last;
  };

  // ---------- the design, repeated until the cover matches the bars and links chosen ----------
  let linkDia = manual ? manual.link.dia : 8;
  let mainDia = 12;
  let topDiaGuess = HANGERS.dia;
  for (let pass = 0; pass < 8; pass++) {
    const cov = coverFor(linkDia, mainDia);
    const out = core(cov.cnom, linkDia, topDiaGuess);
    if ('message' in out) return failResult(input, out.message, [...groups, ...(out.groups ?? [])], warnings);
    // the bar sizes used for the cover only grow from pass to pass, so the loop cannot cycle
    const nextMain = Math.max(mainDia, out.mainDiaMax);
    const nextLink = manual ? linkDia : Math.max(linkDia, out.linkDiaMax);
    const nextTop = out.topDia;
    if (nextLink === linkDia && nextMain === mainDia && (nextTop === topDiaGuess || pass >= 3)) {
      coverGroup.steps.push(
        ...cov.cv.steps.map((s) => ({ ...s, id: `link-${s.id}`, title: `${s.title} (links H${linkDia})` })),
        coverMainStep({ cnomLink: cov.cv.value.cnom, linkDia, barDia: out.mainDiaMax, sizedFor: mainDia, extra: input.aggregate > 32 ? 5 : 0, dev: p.deltaCdev, cnom: cov.cnom }),
      );
      groups.push(...out.groups);
      const { status, message } = verdict(groups, out.checks, true);
      return {
        kind: 'beam', input, profileLabel: p.label, status, message,
        groups, checks: out.checks, sections: out.sections, envelope: env, layout: out.layout, docs: docsFor(input.na), warnings,
      };
    }
    linkDia = nextLink;
    mainDia = nextMain;
    topDiaGuess = pass >= 2 ? Math.max(topDiaGuess, nextTop) : nextTop;
  }
  return failResult(input, 'The bar and link sizes did not settle — try manual bars.', groups, warnings);

  // ======================================================================
  function core(cnom: number, linkDia: number, topDia: number):
    | { message: string; groups?: StepGroup[] }
    | { groups: StepGroup[]; checks: Check[]; sections: BeamSectionDesign[]; layout: BeamResult['layout']; mainDiaMax: number; linkDiaMax: number; topDia: number } {
    const out: StepGroup[] = [];
    const checks: Check[] = [];
    const sections: BeamSectionDesign[] = [];
    const side = cnom + linkDia;
    const d2Top = cnom + linkDia + topDia / 2;

    // bottom bars: one arrangement through every span (no curtailment), sized for the worst span
    const spanCases = Mbot.map((M, i) => ({ M, b: isCant(i) ? bw : beffSpan[i], hfC: isCant(i) ? 0 : hf, delta: 1 }));
    const bottomAccept = (f: Face): boolean =>
      [...Array(n).keys()].every((i) => {
        if (isCant(i) || Mbot[i] <= 0) return true;
        const fl = f.flex[i].value;
        const defl = beamSpanDepth({ system: systemFor(i), leff: leff[i], d: f.d, fck: c.fck, AsReq: fl.AsReq, AsProv: f.bars.AsProv, As2Req: fl.As2Req, fyk, brittle: input.brittlePartitions, bw, beff: beffSpan[i], hf }, p).value.ok;
        const cr = MqpSpan[i] <= 0 || beamCrack({ face: 'bottom', bw, h, hf, beff: beffSpan[i], d: f.d, As: f.bars.AsProv, dia: f.bars.dia, spacing: f.bars.clearGap + f.bars.dia, fctm: c.fctm, fyk, Mqp: MqpSpan[i], Ecm: c.Ecm, phi: creep.value.phi, exposure: input.exposure }, p).value.ok;
        return defl && cr;
      });
    let bottom = designFace({ cases: spanCases, cnom, linkDia, d2: d2Top, manual: manual?.bottom, accept: bottomAccept });
    if ('message' in bottom) return { message: `Bending — bottom bars: ${bottom.message}` };

    // top bars at each support
    const d2Bottom = () => cnom + linkDia + (bottom as Face).bars.dia / 2;
    const tops: { s: number; M: number; partial: boolean; delta: number; face: Face }[] = [];
    for (const sm of supportM) {
      const cantRoot = (sm.s > 0 && isCant(sm.s - 1)) || (sm.s < n && isCant(sm.s));
      const cantSpan = sm.s > 0 && isCant(sm.s - 1) ? sm.s - 1 : sm.s;
      const Mqp = sm.partial ? 0 : MqpSupport(sm.s);
      const accept = (f: Face): boolean => {
        const fl = f.flex[0].value;
        const cr = Mqp <= 0 || beamCrack({ face: 'top', bw, h, hf, beff: beffSupport(sm.s), d: f.d, As: f.bars.AsProv, dia: f.bars.dia, spacing: f.bars.clearGap + f.bars.dia, fctm: c.fctm, fyk, Mqp, Ecm: c.Ecm, phi: creep.value.phi, exposure: input.exposure }, p).value.ok;
        const defl = !cantRoot || beamSpanDepth({ system: 'cantilever', leff: leff[cantSpan], d: f.d, fck: c.fck, AsReq: fl.AsReq, AsProv: f.bars.AsProv, As2Req: fl.As2Req, fyk, brittle: input.brittlePartitions, bw, beff: bw, hf: 0 }, p).value.ok;
        return cr && defl;
      };
      const face = designFace({ cases: [{ M: sm.M, b: bw, hfC: 0, delta: sm.delta }], cnom, linkDia, d2: d2Bottom(), manual: manual?.top, accept });
      if ('message' in face) return { message: `Bending — support ${supportLetter(sm.s)}: ${face.message}` };
      tops.push({ ...sm, face });
    }
    // compression steel at the supports is the bottom bars: make sure they carry it
    const As2Support = Math.max(0, ...tops.map((t) => t.face.flex[0].value.As2Req));
    if (As2Support > bottom.bars.AsProv + 1e-6 && !manual) {
      const again = designFace({ cases: spanCases, cnom, linkDia, d2: d2Top, floor: As2Support, accept: bottomAccept });
      if ('message' in again) return { message: `Bending — bottom bars: ${again.message}` };
      bottom = again;
    }
    const B = bottom as Face;

    // load reversal: top bars over the full length for the span hogging under uplift
    let reversal: { M: number; face: Face } | null = null;
    if (Mrev > tolM) {
      const face = designFace({ cases: [{ M: Mrev, b: bw, hfC: 0, delta: 1 }], cnom, linkDia, d2: d2Bottom(), manual: manual?.top });
      if ('message' in face) return { message: `Bending — top bars for load reversal: ${face.message}` };
      reversal = { M: Mrev, face };
    }

    // top bars over the full length: hangers, compression bars of the spans, or the reversal steel
    const As2Span = Math.max(0, ...B.flex.map((f) => f.value.As2Req));
    const topNeed = Math.max(As2Span, reversal ? reversal.face.bars.AsProv : 0);
    let topFull: { n: number; dia: number; reversal: boolean };
    if (manual) topFull = { ...manual.top, reversal: !!reversal };
    else if (reversal && reversal.face.bars.AsProv >= As2Span - 1e-6) topFull = { n: reversal.face.bars.n, dia: reversal.face.bars.dia, reversal: true };
    else if (topNeed > 0) {
      const pick = chooseBeamBars({ As: topNeed, bw, sideCover: side, clear });
      if ('closest' in pick) return { message: `Compression bars: ${pick.closest}` };
      topFull = { n: pick.n, dia: pick.dia, reversal: !!reversal };
    } else topFull = { ...HANGERS, reversal: false };
    const topFullAs = topFull.n * barArea(topFull.dia);

    // ---------- bending groups ----------
    for (let i = 0; i < n; i++) {
      const f = B.flex[i];
      const fv = f.value;
      const doubly = fv.doubly;
      const sect: BeamSectionDesign = {
        name: `Span ${i + 1}`, face: 'bottom', MEd: Mbot[i], d: B.d,
        bars: { n: B.bars.n, dia: B.bars.dia, layers: B.bars.layers, perLayer: B.bars.perLayer },
        comp: { n: topFull.n, dia: topFull.dia, d2: d2Top, used: doubly },
        AsReq: fv.AsReq, As2Req: fv.As2Req, AsProv: B.bars.AsProv, section: geom(spanCases[i].b),
      };
      sections.push(sect);
      const steps: Step[] = [f.steps[0], depthStepBeam({ h, cnom, linkDia, bars: B.bars, clear: clear(B.bars.dia), d: B.d })];
      if (doubly) steps.push(d2Step({ cnom, linkDia, dia: topDia }));
      steps.push(...f.steps.slice(1), barsStepBeam('bars', 'Bottom bars provided', B.bars, fv.AsReq, B.AsMin, !manual, n > 1 ? ' The same bars run through every span.' : ''));
      if (doubly) {
        const ok = topFullAs >= fv.As2Req - 1e-6;
        steps.push(step({
          id: 'comp-bars', title: 'Compression bars provided (top)', refs: [ec2('9.2.1.2(3)')],
          latexSymbolic: 'A_{s2,prov} = n\\,\\pi\\phi^2/4',
          latexSubstituted: `A_{s2,prov} = ${topFull.n} \\times \\pi \\times ${topFull.dia}^2/4`,
          result: q(`\\text{${topFull.n}H${topFull.dia}}`, topFullAs, 'mm²', 1),
          compare: { latexSymbolic: 'A_{s2,prov} \\ge A_{s2}', latexSubstituted: `${texNum(topFullAs, 1)} ${ok ? '\\ge' : '<'} ${texNum(fv.As2Req, 1)}\\ \\text{mm}^2` },
          status: ok ? 'pass' : 'fail',
          note: 'The top bars run the full length and are held by the links at no more than 15φ (9.2.1.2(3)).',
        }));
      }
      out.push({
        id: `bending-span-${i + 1}`, title: `Bending — span ${i + 1} (bottom bars)`,
        ...(Mbot[i] > 0 ? { focus: { x: env.spanSagging[i].x, value: Mbot[i] / 1e6, unit: 'kNm' } } : {}),
        block: stressBlockBeam(fv, { face: 'bottom', h, d: B.d, fcd, fyd, eta: c.eta, ecu2: c.ecu2, M: Mbot[i], b: spanCases[i].b, bw, hf: spanCases[i].hfC, d2: d2Top }),
        steps,
      });
      checks.push(makeCheck(`flexure-span-${i + 1}`, `Bending — span ${i + 1} (A_s,req / A_s,prov)`, q('A_{s,req}', fv.AsReq, 'mm²', 1), q('A_{s,prov}', B.bars.AsProv, 'mm²', 1), FLEX_REF));
    }
    const groupForSupport = (t: (typeof tops)[number]): StepGroup => {
      const letter = supportLetter(t.s);
      const f = t.face.flex[0];
      const fv = f.value;
      const d2 = d2Bottom();
      sections.push({
        name: `Support ${letter}`, face: 'top', MEd: t.M, d: t.face.d,
        bars: { n: t.face.bars.n, dia: t.face.bars.dia, layers: t.face.bars.layers, perLayer: t.face.bars.perLayer },
        comp: { n: B.bars.n, dia: B.bars.dia, d2, used: fv.doubly },
        AsReq: fv.AsReq, As2Req: fv.As2Req, AsProv: t.face.bars.AsProv, section: geom(bw),
      });
      checks.push(makeCheck(`flexure-support-${letter}`, `Bending — support ${letter} (A_s,req / A_s,prov)`, q('A_{s,req}', fv.AsReq, 'mm²', 1), q('A_{s,prov}', t.face.bars.AsProv, 'mm²', 1), FLEX_REF));
      const steps: Step[] = [
        ...(t.partial ? partialSteps.filter((s) => s.id === `partial-fixity-${letter}`) : []),
        f.steps[0],
        depthStepBeam({ h, cnom, linkDia, bars: t.face.bars, clear: clear(t.face.bars.dia), d: t.face.d }),
        ...(fv.doubly ? [d2Step({ cnom, linkDia, dia: B.bars.dia })] : []),
        ...f.steps.slice(1),
        barsStepBeam('bars', 'Top bars provided', t.face.bars, fv.AsReq, t.face.AsMin, !manual,
          flanged ? ` The flange is in tension here, so the web width b_w is used; the bars may be spread over the effective flange width (${fmt(beffSupport(t.s), 0)} mm, 9.2.1.2(2)).` : ''),
      ];
      if (fv.doubly) {
        const ok = B.bars.AsProv >= fv.As2Req - 1e-6;
        steps.push(step({
          id: 'comp-bars', title: 'Compression bars provided (bottom)', refs: [ec2('9.2.1.2(3)')],
          compare: { latexSymbolic: 'A_{s2,prov} \\ge A_{s2}', latexSubstituted: `${texNum(B.bars.AsProv, 1)} ${ok ? '\\ge' : '<'} ${texNum(fv.As2Req, 1)}\\ \\text{mm}^2` },
          status: ok ? 'pass' : 'fail',
          note: `The bottom bars ${B.bars.n}H${B.bars.dia} continue through the support and act as compression steel.`,
        }));
      }
      return {
        id: `bending-support-${letter}`, title: `Bending — support ${letter} (top bars${t.partial ? ', partial fixity' : ''})`,
        ...(t.partial ? {} : { focus: { x: supportX[t.s], value: -t.M / 1e6, unit: 'kNm' } }),
        block: stressBlockBeam(fv, { face: 'top', h, d: t.face.d, fcd, fyd, eta: c.eta, ecu2: c.ecu2, M: t.M, b: bw, bw, hf: 0, d2 }),
        steps,
      };
    };
    out.push(...tops.map(groupForSupport));
    if (reversal) {
      const rv = reversal;
      const f = rv.face.flex[0];
      const fv = f.value;
      sections.push({
        name: 'Top, full length (uplift)', face: 'top', MEd: rv.M, d: rv.face.d,
        bars: { n: topFull.n, dia: topFull.dia, layers: 1, perLayer: topFull.n },
        comp: { n: B.bars.n, dia: B.bars.dia, d2: d2Bottom(), used: fv.doubly },
        AsReq: fv.AsReq, As2Req: fv.As2Req, AsProv: topFullAs, section: geom(bw),
      });
      out.push({
        id: 'bending-top-reversal', title: 'Bending — top bars over the full length (load reversal)',
        focus: { x: xRev, value: -rv.M / 1e6, unit: 'kNm' },
        block: stressBlockBeam(fv, { face: 'top', h, d: rv.face.d, fcd, fyd, eta: c.eta, ecu2: c.ecu2, M: rv.M, b: bw, bw, hf: 0, d2: d2Bottom() }),
        steps: [
          step({
            id: 'reversal-moment', title: 'Hogging in the spans under wind uplift', refs: [{ doc: 'EN1990', clause: '6.4.3.2(3)' }], status: 'info',
            result: q('M_{Ed,uplift}', rv.M / 1e6, 'kNm'),
            note: 'The uplift combination puts a net upward load on the beam, so the spans hog. The top bars run the full length; the bottom bars take the sagging that uplift causes over the supports.',
          }),
          depthStepBeam({ h, cnom, linkDia, bars: rv.face.bars, clear: clear(rv.face.bars.dia), d: rv.face.d }),
          ...f.steps.slice(1),
          barsStepBeam('bars', 'Top bars for load reversal provided', { ...rv.face.bars, n: topFull.n, dia: topFull.dia, AsProv: topFullAs }, fv.AsReq, rv.face.AsMin, !manual),
        ],
      });
      checks.push(makeCheck('flexure-top-reversal', 'Bending — top bars for load reversal (A_s,req / A_s,prov)', q('A_{s,req}', fv.AsReq, 'mm²', 1), q('A_{s,prov}', topFullAs, 'mm²', 1), FLEX_REF));
    }

    // ---------- limits ----------
    const faces = [{ name: 'bottom bars', bars: B.bars, AsMin: B.AsMin, d: B.d }, ...tops.map((t) => ({ name: `top bars at ${supportLetter(t.s)}`, bars: t.face.bars, AsMin: t.face.AsMin, d: t.face.d }))];
    const minWorst = faces.reduce((a, b) => (b.AsMin / b.bars.AsProv > a.AsMin / a.bars.AsProv ? b : a));
    const gapWorst = faces.reduce((a, b) => (b.bars.clearGap - clear(b.bars.dia) < a.bars.clearGap - clear(a.bars.dia) ? b : a));
    const sMinGap = clear(gapWorst.bars.dia);
    const maxWorst = faces.reduce((a, b) => (b.bars.AsProv > a.bars.AsProv ? b : a));
    const gapOk = gapWorst.bars.clearGap >= sMinGap - 1e-9;
    const maxOk = maxWorst.bars.AsProv <= AsMax + 1e-9;
    const dMin = minWorst.d;
    const minOk = minWorst.bars.AsProv >= minWorst.AsMin - 1e-9;
    out.push({
      id: 'limits', title: 'Minimum and maximum reinforcement, bar spacing',
      steps: [
        step({
          id: 'AsMin', title: `Minimum tension reinforcement (${minWorst.name})`, refs: [ec2('9.2.1.1(1)', { expression: '9.1N' })],
          parts: [
            { latexSymbolic: 'A_{s,min,1} = 0.26\\,\\dfrac{f_{ctm}}{f_{yk}}\\,b_t d', latexSubstituted: `A_{s,min,1} = 0.26 \\times \\dfrac{${texNum(c.fctm, 3)}}{${fyk}} \\times ${bw} \\times ${texNum(dMin, 1)}`, result: q('A_{s,min,1}', (0.26 * c.fctm * bw * dMin) / fyk, 'mm²', 1) },
            { latexSymbolic: 'A_{s,min,2} = 0.0013\\,b_t d', latexSubstituted: `A_{s,min,2} = 0.0013 \\times ${bw} \\times ${texNum(dMin, 1)}`, result: q('A_{s,min,2}', 0.0013 * bw * dMin, 'mm²', 1) },
          ],
          latexSymbolic: 'A_{s,min} = \\max(A_{s,min,1};\\ A_{s,min,2})',
          latexSubstituted: `A_{s,min} = \\max(${texNum((0.26 * c.fctm * bw * dMin) / fyk, 1)};\\ ${texNum(0.0013 * bw * dMin, 1)})`,
          result: q('A_{s,min}', minWorst.AsMin, 'mm²', 1),
          compare: { latexSymbolic: 'A_{s,prov} \\ge A_{s,min}', latexSubstituted: `${texNum(minWorst.bars.AsProv, 1)} ${minOk ? '\\ge' : '<'} ${texNum(minWorst.AsMin, 1)}\\ \\text{mm}^2` },
          status: minOk ? 'pass' : 'fail',
          note: `b_t = b_w = ${bw} mm${flanged ? ' (the flange is not counted in the tension zone width)' : ''}.`,
        }),
        step({
          id: 'AsMax', title: 'Maximum reinforcement outside laps', refs: [ec2('9.2.1.1(3)')],
          latexSymbolic: 'A_{s,max} = 0.04\\,A_c',
          latexSubstituted: `A_{s,max} = 0.04 \\times ${bw} \\times ${h}`,
          result: q('A_{s,max}', AsMax, 'mm²', 0),
          compare: { latexSymbolic: 'A_{s,prov} \\le A_{s,max}', latexSubstituted: `${texNum(maxWorst.bars.AsProv, 1)} ${maxOk ? '\\le' : '>'} ${texNum(AsMax, 0)}\\ \\text{mm}^2` },
          status: maxOk ? 'pass' : 'fail',
          note: `A_c is taken as the web b_w h (conservative for a flanged beam); the largest face is the ${maxWorst.name}.`,
        }),
        step({
          id: 'clear-spacing', title: `Minimum clear distance between bars (${gapWorst.name})`, refs: [ec2('8.2(2)')],
          latexSymbolic: 's_{clear,min} = \\max(k_1\\phi;\\ d_g + k_2;\\ 20)',
          latexSubstituted: `s_{clear,min} = \\max(${p.clearSpacing.k1} \\times ${gapWorst.bars.dia};\\ ${input.aggregate} + ${p.clearSpacing.k2};\\ 20) = \\max(${p.clearSpacing.k1 * gapWorst.bars.dia};\\ ${input.aggregate + p.clearSpacing.k2};\\ 20)`,
          result: q('s_{clear,min}', sMinGap, 'mm', 0),
          compare: { latexSymbolic: 's_{clear} \\ge s_{clear,min}', latexSubstituted: `${texNum(gapWorst.bars.clearGap, 0)} ${gapOk ? '\\ge' : '<'} ${texNum(sMinGap, 0)}\\ \\text{mm}` },
          ndp: ndpBadge(p, 'clearSpacing', 'k_1,\\ k_2', `${p.clearSpacing.k1}, ${p.clearSpacing.k2} mm`),
          status: gapOk ? 'pass' : 'fail',
          note: `s_clear = (b_w − 2(c_nom + φ_w) − n φ)/(n − 1) for the ${gapWorst.bars.perLayer} bars of the outer layer.`,
        }),
      ],
    });
    checks.push(makeCheck('min-steel', 'Minimum reinforcement', q('A_{s,min}', minWorst.AsMin, 'mm²', 1), q('A_{s,prov}', minWorst.bars.AsProv, 'mm²', 1), [ec2('9.2.1.1(1)', { expression: '9.1N' })]));
    checks.push(makeCheck('spacing', 'Clear distance between bars', q('s_{clear,min}', sMinGap, 'mm', 0), q('s_{clear}', Math.max(gapWorst.bars.clearGap, 1e-9), 'mm', 0), [ec2('8.2(2)')]));

    // ---------- shear: links per span ----------
    const topAt = (s: number) => tops.find((t) => t.s === s);
    interface ShearFace { s: number; side: 'left' | 'right'; x: number; VEd: number; VEdD: number; AsL: number; d: number; bars: Bars }
    const linkCalcs: { span: number; fc: ShearFace; calc: Calc<LinkDesign> }[] = [];
    /** compression bars used in the resistance within span i, which the links must hold at ≤ 15φ (9.2.1.2(3)) */
    const compIn = (i: number) =>
      B.flex[i].value.doubly ? topFull.dia : tops.some((t) => (t.s === i || t.s === i + 1) && t.face.flex[0].value.doubly) ? B.bars.dia : 0;
    for (let i = 0; i < n; i++) {
      const fcs: ShearFace[] = [];
      for (const [s, sideName] of [[i, 'right'], [i + 1, 'left']] as const) {
        if (isFree(s)) continue;
        const top = topAt(s);
        const d = top ? top.face.d : B.d;
        const sign = sideName === 'left' ? -1 : 1;
        const x = supportX[s] + sign * aSup[s];
        const xd = supportX[s] + sign * (aSup[s] + d);
        const VEd = Math.max(...env.cases.map((cs) => Math.abs(shearAt(cs.result, n, i, x))));
        const VEdD = Math.max(...env.cases.map((cs) => Math.abs(shearAt(cs.result, n, i, xd))));
        fcs.push({ s, side: sideName, x, VEd, VEdD, AsL: top ? top.face.bars.AsProv : B.bars.AsProv, d, bars: top ? top.face.bars : B.bars });
      }
      const fc = fcs.reduce((a, b) => (b.VEd > a.VEd ? b : a));
      const calc = designLinks({
        VEd: fc.VEdD, VEdFace: fc.VEd, bw, d: fc.d, fck: c.fck, fcd, fyk, gammaS: p.gammaS, AsL: fc.AsL, gammaC: p.gammaC,
        cnom, manual: manual?.link,
        // the 150 mm rule applies to the tension bars of both faces: the bottom bars and the top bars over either support
        bars: [B.bars, ...tops.filter((t) => t.s === i || t.s === i + 1).map((t) => t.face.bars)].map((b) => ({ perLayer: b.perLayer, dia: b.dia })),
        ...(compIn(i) ? { maxSpacing: { s: 15 * compIn(i), why: `15φ of the H${compIn(i)} compression bars, 9.2.1.2(3)` } } : {}),
      }, p);
      linkCalcs.push({ span: i, fc, calc });
    }
    const links = linkCalcs.map(({ span, calc }) => ({ l: calc.value.link, comp: compIn(span) }));
    const gov = linkCalcs.reduce((a, b) => {
      const u = (k: (typeof linkCalcs)[number]) => (k.calc.value.ok ? k.fc.VEdD / Math.max(k.calc.value.needs ? k.calc.value.VRds : k.calc.value.VRdc, 1) : Infinity);
      return u(b) > u(a) ? b : a;
    });
    out.push({
      id: 'shear', title: n > 1 ? `Shear — span ${gov.span + 1} governs` : 'Shear',
      focus: { x: gov.fc.x, value: gov.fc.VEd / 1000, unit: 'kN' },
      steps: [
        step({
          id: 'VEd', title: `Design shear at the ${gov.fc.side} face of support ${supportLetter(gov.fc.s)}`, refs: [ec2('6.2.1(1)')],
          result: q('V_{Ed}', gov.fc.VEd / 1000, 'kN', 2),
          note: 'At the face of the support: used for the strut checks (6.9 and 6.5).',
        }),
        step({
          id: 'VEd-d', title: 'Design shear at d from the face', refs: [ec2('6.2.1(8)')],
          result: q('V_{Ed,d}', gov.fc.VEdD / 1000, 'kN', 2),
          note: 'For a uniformly loaded beam the links may be designed for the shear at d from the face (6.2.1(8)); this value is used for V_Rd,c and the links.',
        }),
        ...gov.calc.steps,
        ...(n > 1 ? [step({
          id: 'shear-all', title: 'Links in every span', refs: [], status: 'info',
          note: linkCalcs.map(({ span, fc, calc }) => `Span ${span + 1}: V_Ed,d = ${fmt(fc.VEdD / 1000, 1)} kN, ${calc.value.needs ? 'designed' : 'minimum'} links H${links[span].l.dia} @ ${links[span].l.spacing}, ${links[span].l.legs} legs`).join('; ') + '.',
        })] : []),
      ],
    });
    {
      const k = gov.calc.value;
      const capacity = !k.ok && k.reason?.includes('cot θ') ? k.VRdmax : k.needs ? k.VRds : k.VRdc;
      const demand = !k.ok && k.reason?.includes('cot θ') ? gov.fc.VEd : gov.fc.VEdD;
      checks.push(makeCheck('shear', k.needs ? 'Shear (links)' : 'Shear (minimum links)', q('V_{Ed}', demand / 1000, 'kN'), q(k.needs ? (capacity === k.VRdmax ? 'V_{Rd,max}' : 'V_{Rd,s}') : 'V_{Rd,c}', capacity / 1000, 'kN'), [ec2('6.2.3(3)', { expression: '6.8' })]));
      const crush = 0.5 * bw * gov.fc.d * p.nu(c.fck) * fcd;
      checks.push(makeCheck('web-crushing', 'Web crushing at the support face', q('V_{Ed}', gov.fc.VEd / 1000, 'kN'), q('V_{Ed,max}', crush / 1000, 'kN'), [ec2('6.2.2(6)', { expression: '6.5' })]));
    }

    // ---------- deflection ----------
    const defl = [...Array(n).keys()].flatMap((i) => {
      if (isCant(i)) {
        const root = topAt(i === 0 && ends.left === 'free' ? 1 : i);
        if (!root) return [];
        const fv = root.face.flex[0].value;
        return [{ i, calc: beamSpanDepth({ system: 'cantilever', leff: leff[i], d: root.face.d, fck: c.fck, AsReq: fv.AsReq, AsProv: root.face.bars.AsProv, As2Req: fv.As2Req, fyk, brittle: input.brittlePartitions, bw, beff: bw, hf: 0 }, p) }];
      }
      if (Mbot[i] <= 0) return [];
      const fv = B.flex[i].value;
      return [{ i, calc: beamSpanDepth({ system: systemFor(i), leff: leff[i], d: B.d, fck: c.fck, AsReq: fv.AsReq, AsProv: B.bars.AsProv, As2Req: fv.As2Req, fyk, brittle: input.brittlePartitions, bw, beff: beffSpan[i], hf }, p) }];
    });
    if (defl.length) {
      const g = defl.reduce((a, b) => (b.calc.value.actual / b.calc.value.allowable > a.calc.value.actual / a.calc.value.allowable ? b : a));
      out.push({
        id: 'deflection', title: n > 1 ? `Deflection — span ${g.i + 1} governs` : 'Deflection',
        steps: [...g.calc.steps, ...(defl.length > 1 ? [step({ id: 'defl-all', title: 'All spans', refs: [], status: 'info',
          note: defl.map((d) => `Span ${d.i + 1}: l/d = ${fmt(d.calc.value.actual, 1)} ≤? ${fmt(d.calc.value.allowable, 1)}`).join('; ') + '.' })] : [])],
      });
      checks.push(makeCheck('deflection', 'Deflection (span/effective depth)', q('l/d', g.calc.value.actual, ''), q('(l/d)_{lim}', g.calc.value.allowable, ''), [ec2('7.4.2(2)')]));
    }

    // ---------- cracking ----------
    const crackItems = [
      ...[...Array(n).keys()].filter((i) => MqpSpan[i] > 0 && Mbot[i] > 0).map((i) => ({ name: `Span ${i + 1}`, face: 'bottom' as const, beff: beffSpan[i], d: B.d, bars: B.bars, Mqp: MqpSpan[i] })),
      ...tops.filter((t) => !t.partial && MqpSupport(t.s) > 0).map((t) => ({ name: `Support ${supportLetter(t.s)}`, face: 'top' as const, beff: beffSupport(t.s), d: t.face.d, bars: t.face.bars, Mqp: MqpSupport(t.s) })),
    ];
    const crackSteps: Step[] = [...creep.steps];
    let crackedSketch: CrackedSection | undefined;
    let worst: { util: number; demand: Quantity; capacity: Quantity; steps: Step[]; cracked: CrackedSection } | null = null;
    for (const it of crackItems) {
      const spacing = it.bars.clearGap + it.bars.dia;
      const cc = beamCrack({ face: it.face, bw, h, hf, beff: it.beff, d: it.d, As: it.bars.AsProv, dia: it.bars.dia, spacing, fctm: c.fctm, fyk, Mqp: it.Mqp, Ecm: c.Ecm, phi: creep.value.phi, exposure: input.exposure }, p);
      const v = cc.value;
      let util: number;
      let demand: Quantity;
      let capacity: Quantity;
      if (it.bars.AsProv < v.AsMin - 1e-9) {
        util = v.AsMin / it.bars.AsProv; demand = q('A_{s,min}', v.AsMin, 'mm²', 1); capacity = q('A_{s,prov}', it.bars.AsProv, 'mm²', 1);
      } else {
        const uD = v.maxDia > 0 ? it.bars.dia / v.maxDia : Infinity;
        const uS = v.maxSpacing > 0 ? spacing / v.maxSpacing : Infinity;
        if (uD <= uS) { util = uD; demand = q('\\phi', it.bars.dia, 'mm', 0); capacity = q('\\phi_{s,max}', v.maxDia, 'mm', 1); }
        else { util = uS; demand = q('s', spacing, 'mm', 0); capacity = q('s_{max}', v.maxSpacing, 'mm', 0); }
      }
      if (!worst || util > worst.util)
        worst = {
          util, demand, capacity,
          cracked: {
            face: it.face, name: it.name, h, d: it.d, x: v.x, sigmaS: v.sigmaS, As: it.bars.AsProv, M: it.Mqp / 1e6, bw,
            ...(flanged && it.face === 'bottom' && it.beff > bw ? { flange: { b: it.beff, hf } } : {}),
          },
          steps: [step({ id: 'crack-section', title: `${it.name} (${it.face} bars) governs`, refs: [], status: 'info', result: q('M_{qp}', it.Mqp / 1e6, 'kNm') }), ...cc.steps],
        };
    }
    if (worst) {
      crackSteps.push(...worst.steps);
      crackedSketch = worst.cracked;
      checks.push(makeCheck('cracking', 'Crack control', worst.demand, Number.isFinite(worst.capacity.value) && worst.capacity.value > 0 ? worst.capacity : { ...worst.capacity, value: 1e-9 }, [ec2('7.3.3(2)')]));
    }
    out.push({ id: 'cracking', title: 'Cracking', steps: crackSteps, ...(crackedSketch ? { cracked: crackedSketch } : {}) });

    // ---------- detailing ----------
    const anc = anchorage({ dia: B.bars.dia, fctd, sigmaSd: fyd, goodBond: true });
    const lap = lapLength({ dia: B.bars.dia, lbRqd: anc.value.lbRqd, alpha6: 1.5 });
    const detail: Step[] = [
      ...anc.steps.map((s) => ({ ...s, id: `bottom-${s.id}`, title: `${s.title} — bottom bars` })),
      ...lap.steps,
    ];
    // bottom steel at the end supports (9.2.1.4): β2 of the span steel, anchored for F_Ed
    for (const s of [0, n]) {
      if (isFree(s)) continue;
      const end = s === 0 ? ends.left : ends.right;
      if (end !== 'pin') continue;
      const span = s === 0 ? 0 : n - 1;
      const lc = linkCalcs[span].calc.value;
      const z = 0.9 * B.d;
      const cot = lc.needs ? lc.cotTheta : 1;
      const al = lc.needs ? (z * cot) / 2 : B.d;
      const VEd = linkCalcs[span].fc.s === s ? linkCalcs[span].fc.VEd : Math.max(...env.cases.map((cs) => Math.abs(shearAt(cs.result, n, span, supportX[s] + (s === 0 ? 1 : -1) * aSup[s]))));
      const FEd = (VEd * al) / z;
      const sigma = Math.min(FEd / B.bars.AsProv, fyd);
      const ancEnd = anchorage({ dia: B.bars.dia, fctd, sigmaSd: sigma, goodBond: true });
      const lReq = Math.max(ancEnd.value.lbRqd, anc.value.lbMin);
      const avail = input.supportWidths[s] - cnom;
      const fits = lReq <= avail + 1e-9;
      const letter = supportLetter(s);
      detail.push(
        step({
          id: `beta2-${letter}`, title: `Bottom bars at end support ${letter}`, refs: [ec2('9.2.1.4(1)')],
          latexSymbolic: 'A_{s,support} \\ge \\beta_2\\,A_{s,span}',
          latexSubstituted: `${texNum(B.bars.AsProv, 1)} \\ge ${p.beta2} \\times ${texNum(B.bars.AsProv, 1)}`,
          status: 'pass',
          ndp: ndpBadge(p, 'beta2', '\\beta_2', String(p.beta2)),
          note: 'Every bottom bar runs into the support (no curtailment), so the requirement is met with room to spare.',
        }),
        step({
          id: `end-anchorage-${letter}`, title: `Anchorage of the bottom bars at end support ${letter}`, refs: [ec2('9.2.1.4(2)', { expression: '9.3' }), ec2('9.2.1.3(2)', { expression: '9.2' })],
          parts: [
            lc.needs
              ? { latexSymbolic: 'a_l = z\\,(\\cot\\theta - \\cot\\alpha)/2', latexSubstituted: `a_l = ${texNum(z, 1)} \\times (${texNum(cot, 3)} - 0)/2`, result: q('a_l', al, 'mm', 1) }
              : { latexSymbolic: 'a_l = d', latexSubstituted: `a_l = ${texNum(B.d, 1)}`, result: q('a_l', al, 'mm', 1) },
            { latexSymbolic: 'F_{Ed} = |V_{Ed}|\\,a_l/z', latexSubstituted: `F_{Ed} = ${texNum(VEd, 0)} \\times ${texNum(al, 1)}/${texNum(z, 1)}`, result: q('F_{Ed}', FEd / 1000, 'kN', 1) },
            { latexSymbolic: '\\sigma_{sd} = F_{Ed}/A_s', latexSubstituted: `\\sigma_{sd} = ${texNum(FEd, 0)}/${texNum(B.bars.AsProv, 1)}`, result: q('\\sigma_{sd}', sigma, 'MPa', 1) },
            { latexSymbolic: 'l_{b,rqd} = (\\phi/4)(\\sigma_{sd}/f_{bd})', latexSubstituted: `l_{b,rqd} = (${B.bars.dia}/4) \\times (${texNum(sigma, 1)}/${texNum(ancEnd.value.fbd, 2)})`, result: q('l_{b,rqd}', ancEnd.value.lbRqd, 'mm', 0) },
          ],
          latexSymbolic: 'l_{bd} = \\max(l_{b,rqd};\\ l_{b,min})',
          latexSubstituted: `l_{bd} = \\max(${texNum(ancEnd.value.lbRqd, 0)};\\ ${texNum(anc.value.lbMin, 0)})`,
          result: q('l_{bd}', lReq, 'mm', 0),
          compare: { latexSymbolic: 'l_{bd} \\le t - c_{nom}', latexSubstituted: `${texNum(lReq, 0)} ${fits ? '\\le' : '>'} ${texNum(avail, 0)}\\ \\text{mm}` },
          status: fits ? 'pass' : 'warn',
          note: `Measured from the line of contact between the beam and the support (Figure 9.3).${fits ? '' : ' Straight bars do not fit: bend the bars down into the support (a bend or hook, α₁ = 0.7) or widen the support.'}`,
        }),
      );
    }
    if (n > 1)
      detail.push(step({
        id: 'interior-bottom', title: 'Bottom bars at interior supports', refs: [ec2('9.2.1.5(1)')], status: 'pass',
        note: 'Every bottom bar continues through the interior supports (lapped where needed), so at least β2 of the span steel is anchored more than 10φ past the face.',
      }));
    const layoutTop: BeamTopLayout[] = [];
    for (const t of tops) {
      const letter = supportLetter(t.s);
      const ancTop = anchorage({ dia: t.face.bars.dia, fctd, sigmaSd: fyd, goodBond: goodBondTop(h) });
      detail.push(...ancTop.steps.map((s) => ({ ...s, id: `top-${letter}-${s.id}`, title: `${s.title} — top bars at ${letter}` })));
      const sideLen = (sideName: 'left' | 'right'): number => {
        const span = sideName === 'left' ? t.s - 1 : t.s;
        if (span < 0 || span >= n) return Math.ceil(ancTop.value.lbd / 25) * 25;
        if (isCant(span)) return input.clearSpans[span] - cnom;
        if (t.partial) return Math.ceil((0.2 * leff[span]) / 25) * 25;
        const lc = linkCalcs[span].calc.value;
        const shift = lc.needs ? (0.9 * t.face.d * lc.cotTheta) / 2 : t.face.d;
        const ext = topBarExtension({ supportX: supportX[t.s], supportWidth: 2 * aSup[t.s], envelopeX: env.x, Mmin: env.Mmin, d: t.face.d, lbd: ancTop.value.lbd, side: sideName, shift });
        detail.push(...ext.steps.map((s) => ({ ...s, id: `${s.id}-${letter}`, title: `${s.title} ${letter}` })));
        const clearSpan = input.clearSpans[span];
        if (ext.value < clearSpan) return ext.value;
        // the hogging envelope does not return to zero within the span: the top bars run through it
        detail.push(step({
          id: `top-through-${letter}-${sideName}`, title: `Top bars continuous through span ${span + 1}`, refs: [ec2('9.2.1.3(2)')], status: 'info',
          note: `Under the load arrangements the hogging moment reaches across the whole of span ${span + 1}, so the top bars from support ${letter} run through the span to the next support (lapped there) instead of stopping at ${fmt(ext.value, 0)} mm.`,
        }));
        return clearSpan;
      };
      layoutTop.push({ atSupport: t.s, n: t.face.bars.n, dia: t.face.bars.dia, layers: t.face.bars.layers, lengthLeft: sideLen('left'), lengthRight: sideLen('right') });
    }
    if (partialSteps.length)
      detail.push(step({ id: 'beta1', title: 'Top steel at ends cast with their supports', refs: [ec2('9.2.1.2(1)')], status: 'pass',
        ndp: ndpBadge(p, 'beta1', '\\beta_1', String(p.beta1)),
        note: `Designed in the support bending groups for β₁ = ${p.beta1} of the span moment, and run 0.2 × the span from the face.` }));
    for (const { span } of linkCalcs) {
      const { l, comp } = links[span];
      if (!comp) continue;
      const lim = 15 * comp;
      const ok = l.spacing <= lim + 1e-9;
      detail.push(step({
        id: `comp-restraint-${span + 1}`, title: `Links holding the compression bars, span ${span + 1}`, refs: [ec2('9.2.1.2(3)')],
        compare: { latexSymbolic: 's \\le 15\\,\\phi_2', latexSubstituted: `${l.spacing} ${ok ? '\\le' : '>'} 15 \\times ${comp} = ${lim}\\ \\text{mm}` },
        status: ok ? 'pass' : 'fail',
        note: manual ? 'The link spacing entered.' : 'The link design keeps the spacing within 15φ of the compression bars (see the shear working).',
      }));
    }
    detail.push(step({
      id: 'links-summary', title: 'Links provided', refs: [ec2('9.2.2(5)')], status: 'info',
      note: links.map(({ l }, i) => `Span ${i + 1}: H${l.dia} @ ${l.spacing}, ${l.legs} legs`).join('; ') + `. Top bars over the full length: ${topFull.n}H${topFull.dia}${topFull.reversal ? ' (load reversal)' : As2Span > 0 ? ' (compression bars)' : ' (hangers)'}.`,
    }));
    out.push({ id: 'detailing', title: 'Detailing', steps: detail });

    const beffShown = flanged ? Math.max(...beffSpan.filter((_, i) => !isCant(i)), bw) : bw;
    return {
      groups: out, checks, sections,
      layout: {
        spans: leff, supportWidths: [...input.supportWidths], section: geom(beffShown), cnom,
        links: links.map(({ l }) => l),
        bottom: { n: B.bars.n, dia: B.bars.dia, layers: B.bars.layers, perLayer: B.bars.perLayer },
        top: layoutTop, topFull,
      },
      mainDiaMax: Math.max(B.bars.dia, ...tops.map((t) => t.face.bars.dia), topFull.dia),
      linkDiaMax: Math.max(...links.map(({ l }) => l.dia)),
      topDia: topFull.dia,
    };
  }
}

/** The main bars sit φ_w inside the links: check their own bond cover, and say why c_nom was raised if it was. */
function coverMainStep(a: { cnomLink: number; linkDia: number; barDia: number; sizedFor: number; extra: number; dev: number; cnom: number }): Step {
  const cminMain = a.barDia + a.extra;
  const main = a.cnom + a.linkDia;
  const ok = main >= cminMain + a.dev - 1e-9;
  const raised = a.cnom > a.cnomLink + 1e-9;
  return step({
    id: 'cover-main', title: `Cover to the main bars (H${a.barDia})`, refs: [ec2('4.4.1.2(3)', { table: '4.2' }), ec2('4.4.1.3(1)P')],
    latexSymbolic: 'c_{main} = c_{nom} + \\phi_w',
    latexSubstituted: `c_{main} = ${texNum(a.cnom, 0)} + ${a.linkDia}`,
    result: q('c_{main}', main, 'mm', 0),
    compare: { latexSymbolic: 'c_{main} \\ge c_{min,b} + \\Delta c_{dev}', latexSubstituted: `${texNum(main, 0)} ${ok ? '\\ge' : '<'} ${cminMain} + ${a.dev} = ${cminMain + a.dev}\\ \\text{mm}` },
    status: ok ? 'pass' : 'fail',
    note: !raised
      ? `c_nom = ${texNum(a.cnom, 0)} mm is to the links; the main bars sit φ_w = ${a.linkDia} mm further in, which covers their bond requirement c_min,b = φ = ${cminMain} mm.`
      : a.sizedFor > a.barDia
        ? `The links alone need c_nom = ${texNum(a.cnomLink, 0)} mm. c_nom = ${texNum(a.cnom, 0)} mm is used: it was set for H${a.sizedFor} bars tried while sizing the sections (c_nom + φ_w = φ + Δc_dev), and the bars finally chosen are smaller.`
        : `The links alone need c_nom = ${texNum(a.cnomLink, 0)} mm, but the main bars need more: c_nom is raised to ${texNum(a.cnom, 0)} mm so that c_nom + φ_w = c_min,b + Δc_dev.`,
  });
}
