// Two-way rectangular panel: linear elastic plate analysis (EC2 5.4) + EC2 section design per direction.
// Never throws: input errors come back as status 'fail' with a message.
import { bs8110Coefficients } from '../analysis/bs8110';
import { analysePlate, type PlateEdge } from '../analysis/plate';
import { anchorage, goodBondTop, lapLength } from '../design/anchorage';
import { crackCheckQuantities, crackControl, crackedSteelStress } from '../design/cracking';
import { creepCoefficient } from '../design/creep';
import { spanDepthCheck } from '../design/deflection';
import { topBarExtension } from '../design/detailing';
import { designFlexure } from '../design/flexure';
import { shearNoLinks } from '../design/shear';
import { structuralClass } from '../durability/cover';
import { InputError } from '../errors';
import { resolveProfile } from '../ndp';
import { customValuesGroup } from '../ndp/custom';
import type { SpanDepthSystem } from '../ndp/types';
import { fmt, texNum } from '../report/format';
import { makeCheck, step } from '../report/step';
import type { Check, CrackedSection, Quantity, Step, StepGroup } from '../report/types';
import { allOf, barsStep, chooseBars, crackAccept, depthStep, loadsBlock, materialsBlock, noBarsMessage, spanDepthAccept, stressBlockOf, validateCommon, verdict, withDepth, type BarChoice } from './common';
import { docsFor, profileLabel } from './oneWay';
import type { PanelEdge, SectionDesign, SlabResult, TwoWaySlabInput } from './types';

type EdgeName = 'left' | 'right' | 'bottom' | 'top';
const EDGES: EdgeName[] = ['left', 'right', 'bottom', 'top'];
const q = (symbol: string, value: number, unit: string, digits = 2) => ({ symbol, value, unit, digits });
const FREE_EDGE_WARNING = 'Table 7.4N is not intended for panels with a free edge, so deflection is checked the way the panel actually spans (one way, or as a cantilever); a calculated check (7.4.3) is more accurate.';

export function suggestSpanType(lx: number, ly: number): { type: 'one-way' | 'two-way'; reason: string } {
  const a = Math.min(lx, ly);
  const b = Math.max(lx, ly);
  const r = b / a;
  return r > 2
    ? { type: 'one-way', reason: `${b}/${a} = ${r.toFixed(2)} > 2: the slab carries its load mainly in the short direction, so design it as a one-way slab.` }
    : { type: 'two-way', reason: `${b}/${a} = ${r.toFixed(2)} ≤ 2: the slab spans in both directions.` };
}

function failResult(input: TwoWaySlabInput, message: string, groups: StepGroup[] = [], warnings: string[] = []): SlabResult {
  return {
    kind: 'two-way', input, profileLabel: profileLabel(input), status: 'fail', message, groups, checks: [], sections: [],
    layout: { spans: [], supportWidths: [], h: input.h, cnom: 0, bottom: { dia: 0, spacing: 0 }, top: [] },
    docs: docsFor(input.na), warnings,
  };
}

export function designTwoWaySlab(input: TwoWaySlabInput): SlabResult {
  try {
    return run(input);
  } catch (e) {
    return failResult(input, e instanceof Error ? e.message : String(e));
  }
}

function run(original: TwoWaySlabInput): SlabResult {
  if (!(original.h >= 60 && original.h <= 600)) throw new InputError('Thickness h must be between 60 and 600 mm.');
  if (!(original.lxClear > 0 && original.lyClear > 0)) throw new InputError('Both clear spans must be greater than 0 mm.');
  if (!(original.supportWidth >= 0)) throw new InputError('The support width must be 0 mm or more.');
  validateCommon(original);
  const warnings: string[] = [];
  let input = original;
  if (original.lxClear > original.lyClear) {
    const e = original.edges;
    input = { ...original, lxClear: original.lyClear, lyClear: original.lxClear, edges: { left: e.bottom, right: e.top, bottom: e.left, top: e.right } };
    warnings.push('x and y were swapped so that l_x is the shorter span.');
  }
  const { h, edges } = input;
  const p = resolveProfile(input);
  const mat = materialsBlock(input, p);
  const { c, fcd, fctd, fyd } = mat;
  const sc = structuralClass({ exposure: input.exposure, workingLife: input.workingLife, cls: input.concrete, slabGeometry: true, qualityControl: input.qualityControl });
  const loads = loadsBlock(input, p);
  if (loads.reversal) warnings.push('Wind uplift reverses the load: both faces are designed.');
  const coverGroup: StepGroup = { id: 'cover', title: 'Durability and cover', steps: [...sc.steps] };
  const groups: StepGroup[] = [
    { id: 'materials', title: 'Materials', steps: mat.steps },
    coverGroup,
    { id: 'actions', title: 'Actions and combinations', steps: loads.steps },
  ];
  if (input.na === 'custom' && input.customNa) groups.unshift(customValuesGroup(input.customNa, loads.psiGroup));

  // ---------- analysis ----------
  const a = Math.min(h / 2, input.supportWidth / 2);
  const side = (e: PanelEdge) => (e === 'free' ? 0 : a);
  const lx = input.lxClear + side(edges.left) + side(edges.right);
  const ly = input.lyClear + side(edges.bottom) + side(edges.top);
  const suggestion = suggestSpanType(lx, ly);
  if (suggestion.type === 'one-way') warnings.push(suggestion.reason);
  const plateEdge = (e: PanelEdge): PlateEdge => (e === 'continuous' ? 'fixed' : e);
  const wdMax = Math.max(...loads.uls.map((u) => u.wd));
  const wdMin = Math.min(...loads.uls.map((u) => u.wd));
  const nu = 0.2;
  const D = (c.Ecm * h ** 3) / (12 * (1 - nu * nu));
  const plate = analysePlate({ lx, ly, D, nu, q: 1e-3 * wdMax, edges: { left: plateEdge(edges.left), right: plateEdge(edges.right), bottom: plateEdge(edges.bottom), top: plateEdge(edges.top) } });
  const S = plate.summary;
  const leffRefs = [{ doc: 'EN1992-1-1' as const, clause: '5.3.2.2(1)', expression: '5.8' }, { doc: 'EN1992-1-1' as const, clause: '5.3.2.2(1)', figure: '5.4' }];
  const analysisSteps: Step[] = [
    step({
      id: 'method', title: 'Method of analysis', refs: [{ doc: 'EN1992-1-1', clause: '5.4' }, { doc: 'EN1992-1-1', clause: '3.1.3(4)' }], status: 'info',
      note: 'Linear elastic plate analysis (Adini–Clough–Melosh finite elements, 24 × 24 mesh), ν = 0.2. Continuous edges are modelled as fixed, the usual single-panel idealisation; simply supported edges hold the corners down.',
    }),
    step({ id: 'leff-x', title: 'Effective span, short direction l_x', refs: leffRefs,
      parts: [{ latexSymbolic: 'a = \\min(h/2;\\ t/2)', latexSubstituted: `a = \\min(${h}/2;\\ ${input.supportWidth}/2) = \\min(${texNum(h / 2, 1)};\\ ${texNum(input.supportWidth / 2, 1)})`, result: q('a', a, 'mm', 1) }],
      latexSymbolic: 'l_x = l_{n,x} + a_1 + a_2', latexSubstituted: `l_x = ${input.lxClear} + ${texNum(side(edges.left), 1)} + ${texNum(side(edges.right), 1)}`, result: q('l_x', lx, 'mm', 0) }),
    step({ id: 'leff-y', title: 'Effective span, long direction l_y', refs: leffRefs, latexSymbolic: 'l_y = l_{n,y} + a_1 + a_2', latexSubstituted: `l_y = ${input.lyClear} + ${texNum(side(edges.bottom), 1)} + ${texNum(side(edges.top), 1)}`, result: q('l_y', ly, 'mm', 0) }),
    step({ id: 'span-type', title: 'One-way or two-way?', refs: [{ doc: 'EN1992-1-1', clause: '5.3.1(5)' }], status: suggestion.type === 'one-way' ? 'warn' : 'info', note: suggestion.reason }),
    step({
      id: 'stiffness', title: 'Plate flexural rigidity (uncracked)', refs: [{ doc: 'EN1992-1-1', clause: '3.1.3(4)' }],
      latexSymbolic: 'D = \\dfrac{E_{cm} h^3}{12(1 - \\nu^2)}', latexSubstituted: `D = \\dfrac{${texNum(c.Ecm, 0)} \\times ${h}^3}{12(1 - 0.2^2)}`,
      result: q('D', D / 1e9, 'MNm²/m', 2), status: 'info',
    }),
    step({
      id: 'plate-moments', title: `Elastic moments for w_d = ${fmt(wdMax, 3)} kN/m²`, refs: [{ doc: 'EN1992-1-1', clause: '5.4' }], status: 'info',
      note: `m_x,span = ${fmt(S.mxSpan / 1000, 2)}, m_y,span = ${fmt(S.mySpan / 1000, 2)}, m_x,left/right = ${fmt(S.mxEdge.left / 1000, 2)} / ${fmt(S.mxEdge.right / 1000, 2)}, m_y,bottom/top = ${fmt(S.myEdge.bottom / 1000, 2)} / ${fmt(S.myEdge.top / 1000, 2)}, |m_xy,corner| = ${fmt(S.mxyCorner / 1000, 2)} kNm/m.`,
    }),
    step({
      id: 'wood-armer', title: 'Design moments including twisting (Wood–Armer)', refs: [{ doc: 'EN1992-1-1', clause: '5.4' }], status: 'info',
      parts: [{ latexSymbolic: 'm^{*}_{x} = m_x \\pm |m_{xy}|' }, { latexSymbolic: 'm^{*}_{y} = m_y \\pm |m_{xy}|' }],
      note: `Bars run in x and y only, so the twisting moment m_xy is added to the bending moments (+ for bottom bars, − for top bars; when one direction would go the wrong way it is set to zero and the other takes m_xy²/|m|). Bottom: m*_x = ${fmt(S.design.mxBottom / 1000, 2)}, m*_y = ${fmt(S.design.myBottom / 1000, 2)} kNm/m, outside the corner zones (0.2·l_x squares at held corners, which get corner bars). Top along continuous edges: left/right ${fmt(S.design.edgeTop.left / 1000, 2)} / ${fmt(S.design.edgeTop.right / 1000, 2)}, bottom/top ${fmt(S.design.edgeTop.bottom / 1000, 2)} / ${fmt(S.design.edgeTop.top / 1000, 2)} kNm/m.`,
    }),
  ];
  groups.push({ id: 'analysis', title: 'Analysis', steps: analysisSteps });

  const manual = input.bars.mode === 'manual' ? input.bars : null;
  const choose = { h, p, c, fcd, fyd, fyk: input.fyk, exposure: input.exposure, sClass: sc.value.sClass, aggregate: input.aggregate, fireCover: input.fireCover };
  const anyFree = EDGES.some((e) => edges[e] === 'free');
  if (anyFree) warnings.push(FREE_EDGE_WARNING);
  // How the deflection check sees the panel (Table 7.4N covers two-way panels supported on all four edges only):
  // with a free edge it spans one way between two supported opposite edges, or cantilevers from a single continuous edge.
  const systemOf = (a: PanelEdge, b: PanelEdge): SpanDepthSystem => {
    const cont = [a, b].filter((e) => e === 'continuous').length;
    return cont === 2 ? 'interior-span' : cont === 1 ? 'end-span' : 'simply-supported';
  };
  const supported = EDGES.filter((e) => edges[e] !== 'free');
  type DeflMode = { kind: 'two-way' | 'x' | 'y'; system: SpanDepthSystem } | { kind: 'cantilever'; edge: EdgeName; leff: number } | { kind: 'none' };
  const deflMode: DeflMode = !anyFree
    ? { kind: 'two-way', system: systemOf(edges.left, edges.right) }
    : edges.left !== 'free' && edges.right !== 'free'
      ? { kind: 'x', system: systemOf(edges.left, edges.right) }
      : edges.bottom !== 'free' && edges.top !== 'free'
        ? { kind: 'y', system: systemOf(edges.bottom, edges.top) }
        : supported.length === 1 && edges[supported[0]] === 'continuous'
          ? { kind: 'cantilever', edge: supported[0], leff: supported[0] === 'left' || supported[0] === 'right' ? lx : ly }
          : { kind: 'none' };
  const spanDepthOk = (system: SpanDepthSystem, leff: number, M: number, label = '') =>
    spanDepthAccept({ system, leff, M, fcd, fyd, c, p, fyk: input.fyk, brittlePartitions: input.brittlePartitions, label });

  // ---------- bottom bars, short span (outer layer) ----------
  const MxSpan = S.mxSpan * 1000;
  const MySpan = S.mySpan * 1000;
  // wind uplift reverses every moment in proportion (linear plate): span moments hog, continuous-edge moments sag
  const fRev = wdMin < 0 ? -wdMin / wdMax : 0;
  // bars are designed for the Wood–Armer moments (twisting included); deflection and crack control use them too where bars are chosen
  const MxDes = S.design.mxBottom * 1000;
  const MyDes = S.design.myBottom * 1000;
  const MxBot = Math.max(MxDes, fRev * Math.max(S.design.edgeTop.left, S.design.edgeTop.right) * 1000);
  const MyBot = Math.max(MyDes, fRev * Math.max(S.design.edgeTop.bottom, S.design.edgeTop.top) * 1000);
  // crack control (7.3.3) is a bar-selection criterion when h > 200; quasi-permanent moments scale with the load
  const crackCreep = h > 200 ? creepCoefficient({ fcm: c.fcm, h0: h, RH: input.creep.RH, t0: input.creep.t0 }) : null;
  const kqp = loads.sls.quasiPermanent / wdMax;
  const crackOk = (Mqp: number) => crackAccept({ h, c, p, fyk: input.fyk, exposure: input.exposure, phi: crackCreep ? crackCreep.value.phi : null, Mqp });
  const deflX = (deflMode.kind === 'two-way' || deflMode.kind === 'x') && MxSpan > 0 ? spanDepthOk(deflMode.system, lx, MxBot) : null;
  const deflY = deflMode.kind === 'y' && MySpan > 0 ? spanDepthOk(deflMode.system, ly, MyBot) : null;
  const bx = chooseBars({ ...choose, MEd: MxBot, delta: 1, manual: manual ? { dia: manual.dia, spacing: manual.spacing } : undefined, accept: allOf(deflX, crackOk(MxSpan * kqp)) });
  if (!bx.best) return failResult(input, noBarsMessage(bx), groups, warnings);
  const X = bx.best;
  const by = chooseBars({ ...choose, MEd: MyBot, delta: 1, dFor: (dia) => X.d - X.dia / 2 - dia / 2, manual: manual ? { dia: manual.dia, spacing: manual.spacing } : undefined, accept: allOf(deflY, crackOk(MySpan * kqp)) });
  if (!by.best) return failResult(input, noBarsMessage(by), groups, warnings);
  const Y = by.best;

  const sections: SectionDesign[] = [];
  const checks: Check[] = [];
  let allFlexOk = true;
  const noSec = { dia: 0, spacing: 0, AsProv: 0 };
  const flexGroup = (id: string, title: string, M: number, choice: BarChoice, tried: BarChoice[], label: string, outerDia?: number, face: 'bottom' | 'top' = 'top') => {
    const f = designFlexure({ MEd: M, b: 1000, d: choice.d, fcd, fyd, c, delta: 1 }, p);
    allFlexOk &&= f.value.ok;
    const AsReq = f.value.ok ? f.value.AsReq : choice.AsMax;
    groups.push({ id, title, block: stressBlockOf(f.value, { face, h, d: choice.d, fcd, fyd, c, M }), steps: [...withDepth(f.steps, depthStep({ h, cnom: choice.cnom, dia: choice.dia, d: choice.d, outerDia })), barsStep('bars', label, { ...choice, AsReq }, tried, !manual)] });
    return AsReq;
  };
  const AsX = flexGroup('bending-x', 'Bending — short span l_x (bottom, outer layer)', MxBot, X, bx.tried, 'Bottom bars in x provided', undefined, 'bottom');
  sections.push({ name: 'Short span (x)', face: 'bottom', MEd: MxBot, d: X.d, dia: X.dia, spacing: X.spacing, AsReq: AsX, AsProv: X.AsProv, secondary: { dia: Y.dia, spacing: Y.spacing, AsProv: Y.AsProv } });
  const AsY = flexGroup('bending-y', 'Bending — long span l_y (bottom, inner layer)', MyBot, Y, by.tried, 'Bottom bars in y provided', X.dia, 'bottom');
  sections.push({ name: 'Long span (y)', face: 'bottom', MEd: MyBot, d: Y.d, dia: Y.dia, spacing: Y.spacing, AsReq: AsY, AsProv: Y.AsProv, secondary: { dia: X.dia, spacing: X.spacing, AsProv: X.AsProv } });
  coverGroup.steps.push(...X.coverSteps.map((s) => ({ ...s, id: `bottom-${s.id}`, title: `${s.title} (bottom bars H${X.dia})` })));
  checks.push(makeCheck('flexure-x', 'Bending — short span (A_s,req / A_s,prov)', q('A_{s,req}', AsX, 'mm²/m', 1), q('A_{s,prov}', X.AsProv, 'mm²/m', 1), [{ doc: 'EN1992-1-1', clause: '6.1(2)P' }]));
  checks.push(makeCheck('flexure-y', 'Bending — long span (A_s,req / A_s,prov)', q('A_{s,req}', AsY, 'mm²/m', 1), q('A_{s,prov}', Y.AsProv, 'mm²/m', 1), [{ doc: 'EN1992-1-1', clause: '6.1(2)P' }]));

  // ---------- top bars along continuous edges ----------
  const topEdges: Partial<Record<EdgeName, { dia: number; spacing: number; length: number; choice: BarChoice; AsReq: number }>> = {};
  for (const e of EDGES) {
    if (edges[e] !== 'continuous') continue;
    const M = S.design.edgeTop[e] * 1000;
    if (M <= 0) continue;
    const cantilever = deflMode.kind === 'cantilever' && deflMode.edge === e ? spanDepthOk('cantilever', deflMode.leff, M, ' (cantilever)') : null;
    const pick = chooseBars({ ...choose, MEd: M, delta: 1, manual: manual ? { dia: manual.topDia, spacing: manual.topSpacing } : undefined, accept: allOf(cantilever, crackOk(M * kqp)) });
    if (!pick.best) return failResult(input, noBarsMessage(pick), groups, warnings);
    const T = pick.best;
    const AsReq = flexGroup(`bending-edge-${e}`, `Bending — ${e} edge (top bars)`, M, T, pick.tried, `Top bars along the ${e} edge provided`);
    sections.push({ name: `Edge ${e}`, face: 'top', MEd: M, d: T.d, dia: T.dia, spacing: T.spacing, AsReq, AsProv: T.AsProv, secondary: noSec });
    checks.push(makeCheck(`flexure-edge-${e}`, `Bending — ${e} edge (A_s,req / A_s,prov)`, q('A_{s,req}', AsReq, 'mm²/m', 1), q('A_{s,prov}', T.AsProv, 'mm²/m', 1), [{ doc: 'EN1992-1-1', clause: '6.1(2)P' }]));
    topEdges[e] = { dia: T.dia, spacing: T.spacing, length: 0, choice: T, AsReq };
  }

  // ---------- load reversal: top mesh over the panel for the hogging that wind uplift causes ----------
  let topMesh: { x: BarChoice; y: BarChoice } | null = null;
  if (fRev > 0 && MxSpan > 0) {
    const Mtx = fRev * MxDes;
    const Mty = fRev * MyDes;
    const tx = chooseBars({ ...choose, MEd: Mtx, delta: 1, manual: manual ? { dia: manual.topDia, spacing: manual.topSpacing } : undefined });
    if (!tx.best) return failResult(input, noBarsMessage(tx), groups, warnings);
    const TX = tx.best;
    const ty = chooseBars({ ...choose, MEd: Mty, delta: 1, dFor: (dia) => TX.d - TX.dia / 2 - dia / 2, manual: manual ? { dia: manual.topDia, spacing: manual.topSpacing } : undefined });
    if (!ty.best) return failResult(input, noBarsMessage(ty), groups, warnings);
    const TY = ty.best;
    groups.push({
      id: 'reversal', title: 'Load reversal under wind uplift', steps: [step({
        id: 'reversal-factor', title: 'Uplift moments from the plate analysis', refs: [{ doc: 'EN1990', clause: '6.4.3.2(3)' }, { doc: 'EN1992-1-1', clause: '5.4' }], status: 'info',
        latexSymbolic: 'f = |w_{d,min}|/w_{d,max}', latexSubstituted: `f = ${texNum(-wdMin, 3)}/${texNum(wdMax, 3)}`, result: q('f', fRev, '', 3),
        note: 'The plate is linear, so under the net upward load every moment reverses in proportion: the spans hog (top mesh below) and continuous edges sag (included in the bottom bars, which run to the edges).',
      })],
    });
    const AsTx = flexGroup('bending-top-x-reversal', 'Bending — top bars in x for load reversal', Mtx, TX, tx.tried, 'Top bars in x provided');
    const AsTy = flexGroup('bending-top-y-reversal', 'Bending — top bars in y for load reversal', Mty, TY, ty.tried, 'Top bars in y provided', TX.dia);
    sections.push({ name: 'Top, short span (uplift)', face: 'top', MEd: Mtx, d: TX.d, dia: TX.dia, spacing: TX.spacing, AsReq: AsTx, AsProv: TX.AsProv, secondary: { dia: TY.dia, spacing: TY.spacing, AsProv: TY.AsProv }, reversal: true });
    sections.push({ name: 'Top, long span (uplift)', face: 'top', MEd: Mty, d: TY.d, dia: TY.dia, spacing: TY.spacing, AsReq: AsTy, AsProv: TY.AsProv, secondary: { dia: TX.dia, spacing: TX.spacing, AsProv: TX.AsProv }, reversal: true });
    checks.push(makeCheck('flexure-top-x-reversal', 'Bending — top bars in x for load reversal (A_s,req / A_s,prov)', q('A_{s,req}', AsTx, 'mm²/m', 1), q('A_{s,prov}', TX.AsProv, 'mm²/m', 1), [{ doc: 'EN1992-1-1', clause: '6.1(2)P' }]));
    checks.push(makeCheck('flexure-top-y-reversal', 'Bending — top bars in y for load reversal (A_s,req / A_s,prov)', q('A_{s,req}', AsTy, 'mm²/m', 1), q('A_{s,prov}', TY.AsProv, 'mm²/m', 1), [{ doc: 'EN1992-1-1', clause: '6.1(2)P' }]));
    topMesh = { x: TX, y: TY };
  }

  // ---------- free edges (9.3.1.4): top bars of the U-bars for the twisting along the edge ----------
  for (const e of EDGES) {
    if (edges[e] !== 'free') continue;
    const M = S.design.freeEdgeTop[e] * 1000;
    if (!(M > 1e-6 * Math.max(MxBot, MyBot, 1))) continue;
    const pick = chooseBars({ ...choose, MEd: M, delta: 1 });
    if (!pick.best) return failResult(input, noBarsMessage(pick), groups, warnings);
    const T = pick.best;
    const AsReq = flexGroup(`free-edge-${e}`, `Free edge ${e}: top bars for twisting (U-bars)`, M, T, pick.tried, `Top bars along the free ${e} edge provided`);
    checks.push(makeCheck(`flexure-free-edge-${e}`, `Free edge ${e}, twisting (A_s,req / A_s,prov)`, q('A_{s,req}', AsReq, 'mm²/m', 1), q('A_{s,prov}', T.AsProv, 'mm²/m', 1), [{ doc: 'EN1992-1-1', clause: '9.3.1.4(1)' }]));
  }

  // ---------- corners (9.3.1.3) ----------
  const corners: [EdgeName, EdgeName][] = [['left', 'bottom'], ['right', 'bottom'], ['left', 'top'], ['right', 'top']];
  const heldCorners = corners.filter(([e1, e2]) => edges[e1] !== 'free' && edges[e2] !== 'free');
  let cornerBars: { dia: number; spacing: number; length: number; held: ['left' | 'right', 'bottom' | 'top'][] } | null = null;
  if (heldCorners.length && S.mxyCorner > 0) {
    const Mt = S.mxyCorner * 1000;
    const pick = chooseBars({ ...choose, MEd: Mt, delta: 1 });
    const rule = step({
      id: 'corner-rule', title: 'Corners held down', refs: [{ doc: 'EN1992-1-1', clause: '9.3.1.3(1)' }], status: 'info',
      note: `${heldCorners.length} corner(s) are restrained against lifting, so corner reinforcement is needed. It is designed here for the elastic twisting moment |m_xy| = ${fmt(Mt / 1e6, 2)} kNm/m and placed top and bottom, in both directions, over 0.2·l_x = ${fmt(0.2 * lx, 0)} mm from each corner.`,
    });
    if (pick.best) {
      const f = designFlexure({ MEd: Mt, b: 1000, d: pick.best.d, fcd, fyd, c, delta: 1 }, p);
      groups.push({
        id: 'corners', title: 'Corner reinforcement (top and bottom, both directions)',
        steps: [rule, ...withDepth(f.steps, depthStep({ h, cnom: pick.best.cnom, dia: pick.best.dia, d: pick.best.d })), barsStep('bars', 'Corner bars provided (each layer)', { ...pick.best, AsReq: f.value.ok ? f.value.AsReq : pick.best.AsMax }, pick.tried, true)],
      });
      cornerBars = { dia: pick.best.dia, spacing: pick.best.spacing, length: 0.2 * lx, held: heldCorners as ['left' | 'right', 'bottom' | 'top'][] };
    } else {
      groups.push({
        id: 'corners', title: 'Corner reinforcement (top and bottom, both directions)',
        steps: [rule, step({ id: 'corner-none', title: 'No corner bar arrangement found', refs: [{ doc: 'EN1992-1-1', clause: '9.3.1.3(1)' }], status: 'fail', note: noBarsMessage(pick) })],
      });
    }
  }

  // ---------- limits ----------
  groups.push({ id: 'limits', title: 'Minimum and maximum reinforcement, bar spacing', steps: [...X.limitSteps] });
  checks.push(makeCheck('min-steel', 'Minimum reinforcement', q('A_{s,min}', X.AsMin, 'mm²/m', 1), q('A_{s,prov}', X.AsProv, 'mm²/m', 1), [{ doc: 'EN1992-1-1', clause: '9.2.1.1(1)', expression: '9.1N' }]));
  checks.push(makeCheck('spacing', 'Bar spacing', q('s', Math.max(X.spacing, Y.spacing), 'mm', 0), q('s_{max}', X.smax, 'mm', 0), [{ doc: 'EN1992-1-1', clause: '9.3.1.1(3)' }]));

  // ---------- shear along the supported edges ----------
  const shearEdges = EDGES.filter((e) => edges[e] !== 'free').map((e) => {
    const top = topEdges[e]?.choice;
    const bottomBars = e === 'left' || e === 'right' ? X : Y;
    const d = top ? top.d : bottomBars.d;
    const AsL = top ? top.AsProv : bottomBars.AsProv;
    const VEd = S.design.edgeShear[e] * 1000;
    return { e, VEd, calc: shearNoLinks({ VEd, bw: 1000, d, AsL, fck: c.fck, gammaC: p.gammaC }, p) };
  });
  const gov = shearEdges.reduce((x, y) => (y.VEd / y.calc.value.VRdc > x.VEd / x.calc.value.VRdc ? y : x));
  groups.push({
    id: 'shear', title: 'Shear',
    focus: { edge: gov.e, value: gov.VEd / 1000, unit: 'kN/m' },
    steps: [
      step({ id: 'VEd', title: `Largest support reaction along the ${gov.e} edge`, refs: [{ doc: 'EN1992-1-1', clause: '6.2.1(1)' }], result: q('V_{Ed}', gov.VEd / 1000, 'kN/m', 3), note: 'Line reaction from the plate analysis, averaged over a 1 m width along the edge (as for the 1 m design strip), at the support line (not reduced to the face).' }),
      ...gov.calc.steps,
      step({ id: 'shear-all', title: 'All supported edges', refs: [], status: 'info', note: shearEdges.map((s) => `${s.e}: V_Ed = ${fmt(s.VEd / 1000, 2)}, V_Rd,c = ${fmt(s.calc.value.VRdc / 1000, 2)} kN/m`).join('; ') + '.' }),
    ],
  });
  checks.push(makeCheck('shear', 'Shear (no shear reinforcement)', q('V_{Ed}', gov.VEd / 1000, 'kN/m'), q('V_{Rd,c}', gov.calc.value.VRdc / 1000, 'kN/m'), [{ doc: 'EN1992-1-1', clause: '6.2.2(1)', expression: '6.2.a' }]));

  // ---------- deflection (Table 7.4N; how the panel spans decides the span and the steel) ----------
  const deflRef = { doc: 'EN1992-1-1' as const, clause: '7.4.2(2)', table: '7.4N' };
  const cantTop = deflMode.kind === 'cantilever' ? topEdges[deflMode.edge] : undefined;
  const deflInput =
    deflMode.kind === 'two-way' || deflMode.kind === 'x'
      ? { system: deflMode.system, leff: lx, d: X.d, AsReq: AsX, AsProv: X.AsProv, title: deflMode.kind === 'x' ? 'Deflection — one-way span l_x' : 'Deflection — short span',
          note: deflMode.kind === 'x' ? 'With a free edge the panel is checked as a one-way slab spanning l_x between the left and right edges, with the x bars.' : 'For two-way slabs the check uses the shorter span (Table 7.4N, note 2).' }
      : deflMode.kind === 'y'
        ? { system: deflMode.system, leff: ly, d: Y.d, AsReq: AsY, AsProv: Y.AsProv, title: 'Deflection — one-way span l_y',
            note: 'With free left and right edges the panel spans one way, l_y between the bottom and top edges, so it is checked as a one-way slab with the y bars.' }
        : cantTop && deflMode.kind === 'cantilever'
          ? { system: 'cantilever' as SpanDepthSystem, leff: deflMode.leff, d: cantTop.choice.d, AsReq: cantTop.AsReq, AsProv: cantTop.choice.AsProv, title: `Deflection — cantilever from the ${deflMode.edge} edge`,
              note: `Only the ${deflMode.edge} edge is supported, so the panel is checked as a cantilever (K for cantilevers) with the top bars at that edge.` }
          : null;
  if (deflInput) {
    const defl = spanDepthCheck({ system: deflInput.system, leff: deflInput.leff, d: deflInput.d, fck: c.fck, rhoReq: deflInput.AsReq / (1000 * deflInput.d), AsReq: deflInput.AsReq, AsProv: deflInput.AsProv, fyk: input.fyk, brittlePartitions: input.brittlePartitions }, p);
    groups.push({
      id: 'deflection', title: deflInput.title,
      steps: [step({ id: 'defl-basis', title: 'Basis of the check', refs: [deflRef], status: 'info', note: deflInput.note }), ...defl.steps],
    });
    checks.push(makeCheck('deflection', 'Deflection (span/effective depth)', q('l/d', defl.value.actual, ''), q('(l/d)_{lim}', defl.value.allowable, ''), [{ doc: 'EN1992-1-1', clause: '7.4.2(2)' }]));
  } else {
    groups.push({
      id: 'deflection', title: 'Deflection — not covered by span/depth ratios',
      steps: [step({
        id: 'defl-basis', title: 'Deflection must be calculated', refs: [deflRef, { doc: 'EN1992-1-1', clause: '7.4.3' }], status: 'fail',
        note: 'Table 7.4N does not cover a panel supported like this (for example on two adjacent edges only). Its deflection has to be checked by calculation (EC2 7.4.3), which this tool does not do yet, so the design cannot be shown as passing.',
      })],
    });
  }

  // ---------- cracking ----------
  const crackSteps: Step[] = [];
  let crackedSketch: CrackedSection | undefined;
  if (!crackCreep) {
    crackSteps.push(...crackControl({ h, d: X.d, b: 1000, fctm: c.fctm, fyk: input.fyk, sigmaS: 0, barDia: X.dia, spacing: X.spacing, AsProv: X.AsProv, exposure: input.exposure }, p).steps);
  } else {
    crackSteps.push(...crackCreep.steps);
    let worst: { util: number; demand: Quantity; capacity: Quantity; steps: Step[]; cracked: CrackedSection } | null = null;
    const qpOf = (sct: SectionDesign) => (sct.reversal ? 0 : sct.name === 'Short span (x)' ? MxSpan * kqp : sct.name === 'Long span (y)' ? MySpan * kqp : sct.MEd * kqp);
    for (const sct of sections) {
      const Mqp = qpOf(sct);
      if (!(Mqp > 0)) continue;
      const ss = crackedSteelStress({ M: Mqp, As: sct.AsProv, b: 1000, d: sct.d, Ecm: c.Ecm, phi: crackCreep.value.phi });
      const cc = crackControl({ h, d: sct.d, b: 1000, fctm: c.fctm, fyk: input.fyk, sigmaS: ss.value.sigmaS, barDia: sct.dia, spacing: sct.spacing, AsProv: sct.AsProv, exposure: input.exposure }, p);
      const qty = crackCheckQuantities(cc.value, { dia: sct.dia, spacing: sct.spacing, AsProv: sct.AsProv });
      if (!worst || qty.util > worst.util)
        worst = {
          ...qty,
          cracked: { face: sct.face, name: sct.name, h, d: sct.d, x: ss.value.x, sigmaS: ss.value.sigmaS, As: sct.AsProv, M: Mqp / 1e6 },
          steps: [
            step({ id: 'crack-section', title: `${sct.name} (${sct.face} bars) governs`, refs: [], status: 'info' }),
            step({ id: 'mqp', title: 'Quasi-permanent moment', refs: [{ doc: 'EN1990', clause: '6.5.3(2)', expression: '6.16b' }], latexSymbolic: 'M_{qp} = M_{Ed}\\,w_{qp}/w_d', latexSubstituted: `M_{qp} = ${texNum(Mqp / kqp / 1e6, 2)} \\times ${texNum(loads.sls.quasiPermanent, 3)}/${texNum(wdMax, 3)}`, result: q('M_{qp}', Mqp / 1e6, 'kNm/m') }),
            ...ss.steps, ...cc.steps,
          ],
        };
    }
    if (worst) {
      crackSteps.push(...worst.steps);
      crackedSketch = worst.cracked;
      checks.push(makeCheck('cracking', 'Crack control', worst.demand, worst.capacity, [{ doc: 'EN1992-1-1', clause: '7.3.3(2)' }]));
    }
  }
  groups.push({ id: 'cracking', title: 'Cracking', steps: crackSteps, ...(crackedSketch ? { cracked: crackedSketch } : {}) });

  // ---------- detailing ----------
  const anc = anchorage({ dia: X.dia, fctd, sigmaSd: fyd, goodBond: true });
  const lap = lapLength({ dia: X.dia, lbRqd: anc.value.lbRqd, alpha6: 1.5 });
  const detail: Step[] = [
    step({ id: 'bottom-continue', title: 'Bottom bars at the supports', refs: [{ doc: 'EN1992-1-1', clause: '9.3.1.2(1)' }], status: 'pass', note: 'Every bottom bar runs into the supports (no curtailment).' }),
    ...anc.steps.map((s) => ({ ...s, id: `bottom-${s.id}`, title: `${s.title} — bottom bars` })),
    ...lap.steps,
  ];
  const midRow = plate.y.length >> 1;
  const midCol = plate.x.length >> 1;
  for (const e of EDGES) {
    const t = topEdges[e];
    if (!t) continue;
    const ancTop = anchorage({ dia: t.dia, fctd, sigmaSd: fyd, goodBond: goodBondTop(h) });
    const alongX = e === 'left' || e === 'right';
    const coords = alongX ? plate.x : plate.y;
    const moments = alongX ? plate.mx[midRow].map((m) => m * 1000) : plate.my.map((row) => row[midCol] * 1000);
    const ext = topBarExtension({ supportX: e === 'left' || e === 'bottom' ? 0 : coords[coords.length - 1], supportWidth: 2 * a, envelopeX: coords, Mmin: moments, d: t.choice.d, lbd: ancTop.value.lbd, side: e === 'left' || e === 'bottom' ? 'right' : 'left' });
    t.length = ext.value;
    detail.push(...ext.steps.map((s) => ({ ...s, id: `${s.id}-${e}`, title: `Top bars along the ${e} edge: length into the panel` })));
  }
  if (anyFree)
    detail.push(step({ id: 'free-edge', title: 'Free edge reinforcement', refs: [{ doc: 'EN1992-1-1', clause: '9.3.1.4(1)', figure: '9.8' }, { doc: 'EN1992-1-1', clause: '9.3.1.4(2)' }], status: 'info',
      note: 'Along a free edge provide longitudinal and transverse (U-bar) reinforcement as in Figure 9.8; the normal slab reinforcement may act as the edge reinforcement.' }));
  detail.push(step({ id: 'no-secondary', title: 'Secondary reinforcement', refs: [{ doc: 'EN1992-1-1', clause: '9.3.1.1(2)' }], status: 'info', note: 'Both directions are designed for their own moments, so no separate secondary reinforcement is needed.' }));
  groups.push({ id: 'detailing', title: 'Detailing', steps: detail });

  // ---------- BS 8110 cross-check (information only, never a design check) ----------
  const cross: Step[] = [];
  let usedBs = false;
  try {
    const bs = bs8110Coefficients({ lx, ly, edges, cornersRestrained: true });
    usedBs = true;
    const lxm = lx / 1000;
    const compare = (id: string, title: string, sym: string, betaSym: string, beta: number, plateNmmPerMm: number, eq: '14' | '15') => {
      const bsM = beta * wdMax * lxm ** 2;
      const plateM = Math.abs(plateNmmPerMm) / 1000;
      return step({
        id, title, refs: [{ doc: 'BS8110-1', clause: '3.5.3.4', expression: eq }], status: 'info',
        latexSymbolic: `${sym} = ${betaSym}\\,n\\,l_x^2`,
        latexSubstituted: `${sym} = ${texNum(beta, 4)} \\times ${texNum(wdMax, 3)} \\times ${texNum(lxm, 3)}^2`,
        result: q(sym, bsM, 'kNm/m', 2),
        note: `plate ${fmt(plateM, 2)} kNm/m; difference ${fmt(((plateM - bsM) / bsM) * 100, 1)} % (plate relative to BS 8110).`,
      });
    };
    cross.push(
      ...bs.steps,
      step({
        id: 'bs-n', title: 'Load used for the comparison', refs: [{ doc: 'BS8110-1', clause: '3.5.3.2' }], status: 'info',
        note: 'BS 8110 defines n = 1.4G_k + 1.6Q_k. To compare like with like, its coefficients are applied here to the EC2 design load w_d used for the plate.',
        result: q('n = w_d', wdMax, 'kN/m²', 3),
      }),
      compare('bs-msx', 'Short span, mid-span', 'm_{sx}', '\\beta_{sx}', bs.value.msx, S.mxSpan, '14'),
    );
    if (bs.value.mxSupport !== undefined)
      cross.push(compare('bs-msx-sup', 'Short span, over the continuous long edges', 'm_{sx,sup}', '\\beta_{sx,sup}', bs.value.mxSupport, Math.max(Math.abs(S.mxEdge.left), Math.abs(S.mxEdge.right)), '14'));
    cross.push(compare('bs-msy', 'Long span, mid-span', 'm_{sy}', '\\beta_{sy}', bs.value.msy, S.mySpan, '15'));
    if (bs.value.mySupport !== undefined)
      cross.push(compare('bs-msy-sup', 'Long span, over the continuous short edges', 'm_{sy,sup}', '\\beta_{sy,sup}', bs.value.mySupport, Math.max(Math.abs(S.myEdge.bottom), Math.abs(S.myEdge.top)), '15'));
    cross.push(step({
      id: 'bs-reading', title: 'Reading the comparison', refs: [{ doc: 'BS8110-1', clause: '3.5.3.5' }], status: 'info',
      note: 'The design above uses the plate analysis. Expect the plate to give lower span moments and higher continuous-edge moments than BS 8110: the plate is elastic, treats a continuous edge as fully fixed and reports peak values, while Table 3.14 sets each continuous-edge moment at 4/3 of the span moment (equations 16 to 18) and applies to the middle three-quarters of each strip.',
    }));
  } catch (e) {
    if (!(e instanceof InputError)) throw e;
    cross.push(step({ id: 'bs-none', title: 'BS 8110 cross-check', refs: [], status: 'info', note: e.message }));
  }
  groups.push({ id: 'cross-check', title: 'Cross-check: BS 8110 coefficients', steps: cross });


  const { status, message } = verdict(groups, checks, allFlexOk);
  const topEdgesOut: Partial<Record<EdgeName, { dia: number; spacing: number; length: number }>> = {};
  for (const e of EDGES) { const t = topEdges[e]; if (t) topEdgesOut[e] = { dia: t.dia, spacing: t.spacing, length: t.length }; }
  return {
    kind: 'two-way', input: original, profileLabel: p.label, status,
    message,
    groups, checks, sections, plate,
    layout: {
      spans: [lx, ly], supportWidths: EDGES.map((e) => (edges[e] === 'free' ? 0 : input.supportWidth)), h, cnom: X.cnom,
      bottom: { dia: X.dia, spacing: X.spacing }, top: [],
      twoWay: { lx, ly, bottomY: { dia: Y.dia, spacing: Y.spacing }, edges: { ...edges }, topEdges: topEdgesOut, ...(topMesh ? { topMesh: { x: { dia: topMesh.x.dia, spacing: topMesh.x.spacing }, y: { dia: topMesh.y.dia, spacing: topMesh.y.spacing } } } : {}), ...(cornerBars ? { corners: cornerBars } : {}) },
    },
    docs: usedBs ? [...docsFor(input.na), 'BS8110-1'] : docsFor(input.na), warnings,
  };
}
