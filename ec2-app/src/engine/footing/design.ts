// Footing design: a pad under a rectangular column or a strip under a wall, from characteristic loads. Ground pressure
// against the student's σ_Rd, bending at the face, beam shear, punching (pad), anchorage (Figure 9.13) and detailing.
// Never throws: input errors and a base partly lifting off come back as status 'fail' with the message.
import { imposedLoad } from '../actions/imposed';
import { nominalCover, structuralClass } from '../durability/cover';
import { resolveProfile } from '../ndp';
import { customValuesGroup } from '../ndp/custom';
import type { NdpProfile } from '../ndp/types';
import { texNum } from '../report/format';
import { makeCheck, step } from '../report/step';
import type { Check, Quantity, Ref, Step, StepGroup } from '../report/types';
import { materialsBlock, verdict } from '../slab/common';
import { docsFor, profileLabel } from '../slab/oneWay';
import { bearing, footingActions, netPressure, planOf } from './bearing';
import { anchorage913, distributionSteel, footingCover, footingPhiMin } from './detailing';
import { faceMoment, footingBars, type FootingBars } from './flexure';
import { beamShear, punching } from './shear';
import type { FootingBarLayer, FootingInput, FootingLayout, FootingResult } from './types';
import { validateFooting } from './validate';

const q = (symbol: string, value: number, unit: string, digits = 2): Quantity => ({ symbol, value, unit, digits });
const ec2 = (clause: string, extra: Partial<Ref> = {}): Ref => ({ doc: 'EN1992-1-1', clause, ...extra });

/** Pad or strip, for headings. */
export const footingKind = (i: Pick<FootingInput, 'kind'>): string => (i.kind === 'strip' ? 'Strip footing' : 'Pad footing');

/** The bars of a footing in words: both layers of a pad; the main and distribution bars of a strip. */
export const footingBarMark = (L: FootingLayout): string =>
  L.kind === 'strip'
    ? `H${L.x.dia} @ ${L.x.spacing} across the strip, H${L.y.dia} @ ${L.y.spacing} along the wall`
    : `${L.x.n}H${L.x.dia} @ ${L.x.spacing} along L, ${L.y.n}H${L.y.dia} @ ${L.y.spacing} along B`;

const emptyBars: FootingBarLayer = { dia: 0, spacing: 0, d: 0, n: 0, AsProv: 0 };

function failResult(input: FootingInput, message: string): FootingResult {
  return {
    kind: 'footing', input, profileLabel: profileLabel(input), status: 'fail', message, groups: [], checks: [],
    actions: { NEd: 0, Mx: 0, My: 0, Ntot: 0, combination: '6.10' },
    pressure: { sigmaMax: 0, sigmaMin: 0, ex: 0, ey: 0 },
    punching: null,
    layout: {
      kind: input.kind === 'strip' ? 'strip' : 'pad', L: input.L ?? 0, B: input.B ?? 0, h: input.h ?? 0,
      cx: input.column?.cx ?? 0, cy: input.column?.cy ?? 0, cnom: 0, x: emptyBars, y: emptyBars,
    },
    docs: docsFor(input.na), warnings: [],
  };
}

export function designFooting(input: FootingInput): FootingResult {
  try {
    return run(input);
  } catch (e) {
    return failResult(input, e instanceof Error ? e.message : String(e));
  }
}

const layerOf = (b: FootingBars): FootingBarLayer => ({ dia: b.dia, spacing: b.spacing, d: b.d, n: b.n, AsProv: b.AsProv });

function run(input: FootingInput): FootingResult {
  validateFooting(input);
  const p: NdpProfile = resolveProfile(input);
  const pad = input.kind === 'pad';
  const plan = planOf(input);
  const { h } = input;
  const mat = materialsBlock(input, p);
  const { c, fcd, fctd, fyd } = mat;
  const sc = structuralClass({ exposure: input.exposure, workingLife: input.workingLife, cls: input.concrete, slabGeometry: false, qualityControl: input.qualityControl });

  // ---------- actions and ground pressure ----------
  const act = footingActions(input, p);
  const A = act.value;
  const brg = bearing({ Ntot: A.Ntot, Mx: A.Mx, My: A.My, plan, sigmaRd: input.sigmaRd });
  const net = netPressure({ NEd: A.NEd, Mx: A.Mx, My: A.My, plan });
  const mx = faceMoment({ net, plan, dir: 'x' });
  const my = pad ? faceMoment({ net, plan, dir: 'y' }) : null;
  const manual = input.bars.mode === 'manual' ? input.bars : null;

  // ---------- cover and bars: c_min,b = φ, so the cover is found again for the bars chosen ----------
  const design = (barDia: number) => {
    const cv = nominalCover({ exposure: input.exposure, sClass: sc.value.sClass, barDia, aggregateOver32: input.aggregate > 32, fireCover: input.fireCover }, p);
    const cov = footingCover({ cv: cv.value.cnom, cast: input.cast, p });
    const cnom = cov.value;
    const anchors = (dir: 'x' | 'y') => (b: { dia: number; d: number; AsProv: number }) =>
      anchorage913({ net, plan, dir, d: b.d, h, cover: cnom, As: b.AsProv, dia: b.dia, fctd, fyd }).value.ok;
    const common = { h, cnom, fyk: input.fyk, c, p, aggregate: input.aggregate };
    const bx = footingBars({ ...common, MEd: mx.value.M, width: plan.By, inner: 0, dir: 'x', perMetre: !pad, accept: anchors('x'), manual: manual ? { dia: manual.diaX, spacing: manual.sX } : undefined });
    const by = my
      ? footingBars({ ...common, MEd: my.value.M, width: plan.Lx, inner: bx.value.dia, dir: 'y', accept: anchors('y'), manual: manual ? { dia: manual.diaY, spacing: manual.sY } : undefined })
      : null;
    const dist = pad ? null : distributionSteel({ AsMain: bx.value.AsProv, h, B: input.B, cnom, inner: bx.value.dia, p, aggregate: input.aggregate, manual: manual ? { dia: manual.diaY, spacing: manual.sY } : undefined });
    const big = Math.max(bx.value.dia, by?.value.dia ?? 0, dist?.value.dia ?? 0);
    return { barDia, cv, cov, cnom, bx, by, dist, big };
  };
  let D = design(12);
  for (let k = 0; k < 4 && D.big !== D.barDia; k++) {
    const next = design(D.big);
    const same = next.cnom === D.cnom;
    D = next;
    if (same) break;
  }
  const { cnom, bx, by, dist } = D;
  const X = bx.value;
  const Y = by?.value ?? null;

  // ---------- shear and punching ----------
  const sx = beamShear({ net, plan, dir: 'x', d: X.d, AsL: X.AsProv, fck: c.fck, p });
  const sy = Y ? beamShear({ net, plan, dir: 'y', d: Y.d, AsL: Y.AsProv, fck: c.fck, p }) : null;
  let punchSteps: Step[] = [];
  let pu: ReturnType<typeof punching> | null = null;
  if (Y) {
    const dEff = (X.d + Y.d) / 2;
    const rx = X.AsProv / (plan.By * X.d);
    const ry = Y.AsProv / (plan.Lx * Y.d);
    const rho = Math.sqrt(rx * ry);
    pu = punching({ net, NEd: A.NEd, Mx: A.Mx, My: A.My, plan, d: dEff, rho, fck: c.fck, p });
    punchSteps = [
      step({
        id: 'punch-d', title: 'Mean effective depth and steel ratio for punching', refs: [ec2('6.4.2(1)', { expression: '6.32' }), ec2('6.4.4(1)')],
        parts: [
          { latexSymbolic: 'd_{eff} = (d_x + d_y)/2', latexSubstituted: `d_{eff} = (${texNum(X.d, 1)} + ${texNum(Y.d, 1)})/2`, result: q('d_{eff}', dEff, 'mm', 1) },
          { latexSymbolic: '\\rho_{lx} = A_{s,x}/(B\\,d_x)', latexSubstituted: `\\rho_{lx} = ${texNum(X.AsProv, 0)}/(${plan.By} \\times ${texNum(X.d, 1)})`, result: q('\\rho_{lx}', rx, '', 5) },
          { latexSymbolic: '\\rho_{ly} = A_{s,y}/(L\\,d_y)', latexSubstituted: `\\rho_{ly} = ${texNum(Y.AsProv, 0)}/(${plan.Lx} \\times ${texNum(Y.d, 1)})`, result: q('\\rho_{ly}', ry, '', 5) },
        ],
        latexSymbolic: '\\rho_l = \\sqrt{\\rho_{lx}\\,\\rho_{ly}}',
        latexSubstituted: `\\rho_l = \\sqrt{${texNum(rx, 5)} \\times ${texNum(ry, 5)}}`,
        result: q('\\rho_l', rho, '', 5),
        note: 'The bars are spread evenly over the base, so each ratio over the full width equals the ratio over the column width plus 3d each side (6.47).',
      }),
      ...pu.steps,
    ];
  }

  // ---------- detailing ----------
  // no anchorage to check where no bars could be chosen (the bending already fails)
  const ax = X.AsProv > 0 ? anchorage913({ net, plan, dir: 'x', d: X.d, h, cover: cnom, As: X.AsProv, dia: X.dia, fctd, fyd }) : null;
  const ay = Y && Y.AsProv > 0 ? anchorage913({ net, plan, dir: 'y', d: Y.d, h, cover: cnom, As: Y.AsProv, dia: Y.dia, fctd, fyd }) : null;
  const yLayer: FootingBarLayer = Y ? layerOf(Y) : { dia: dist!.value.dia, spacing: dist!.value.spacing, d: dist!.value.d, n: dist!.value.n, AsProv: dist!.value.AsProv };
  const layout: FootingLayout = {
    kind: input.kind, L: pad ? input.L : plan.By, B: input.B, h, cx: input.column.cx, cy: pad ? input.column.cy : 0, cnom,
    x: layerOf(X), y: yLayer,
  };
  const phi = footingPhiMin({ dias: [X.dia, yLayer.dia], p });
  const detailSteps: Step[] = [
    ...phi.steps,
    ...(ax?.steps ?? []),
    ...(ay?.steps ?? []),
    ...(dist?.steps ?? []),
    step({
      id: 'bars-summary', title: 'Bars provided', refs: [ec2('9.8.2.1(1)')], status: 'info',
      note: pad
        ? `Bottom layer: ${X.n}H${X.dia} @ ${X.spacing} mm along L; on it ${Y!.n}H${Y!.dia} @ ${Y!.spacing} mm along B. Cover ${texNum(cnom, 0)} mm to the bottom bars.`
        : `H${X.dia} @ ${X.spacing} mm across the strip, with H${yLayer.dia} @ ${yLayer.spacing} mm along the wall laid on them. Cover ${texNum(cnom, 0)} mm.`,
    }),
  ];

  // ---------- checks ----------
  const checks: Check[] = [makeCheck('bearing', 'Ground pressure (σ_max / σ_Rd)', q('\\sigma_{max}', brg.value.sigmaMax, 'kPa', 1), q('\\sigma_{Rd}', input.sigmaRd, 'kPa', 0), [])];
  const extra: Record<'x' | 'y', Step[]> = { x: [], y: [] };
  const bendCheck = (dir: 'x' | 'y', b: FootingBars, M: number, width: number) => {
    const id = pad ? `bending-${dir}` : 'bending';
    const along = pad ? `bars along ${dir === 'x' ? 'L' : 'B'}` : 'main bars';
    const As = pad ? 'mm²' : 'mm²/m';
    if (Number.isFinite(b.AsReq)) {
      checks.push(makeCheck(id, `Bending — ${along} (A_s,req / A_s,prov)`, q('A_{s,req}', b.AsReq, As, 0), q('A_{s,prov}', b.AsProv, As, 0), [ec2('6.1(2)P')]));
      return;
    }
    // the compression zone cannot develop M_Ed: compare it with the moment at the x/d limit
    const xl = b.flex.xdLimit * b.d;
    const s = c.lambda * xl;
    const Mlim = c.eta * fcd * width * s * (b.d - s / 2);
    const unit = pad ? 'kNm' : 'kNm/m';
    extra[dir].push(step({
      id: `Mlim-${dir}`, title: 'Largest moment without compression reinforcement', refs: [ec2('3.1.7(3)', { figure: '3.5' }), ec2('5.5(4)')],
      parts: [{ latexSymbolic: 'x_{lim} = (x/d)_{lim}\\,d', latexSubstituted: `x_{lim} = ${texNum(b.flex.xdLimit, 3)} \\times ${texNum(b.d, 1)}`, result: q('x_{lim}', xl, 'mm', 1) }],
      latexSymbolic: 'M_{lim} = \\eta f_{cd}\\,b\\,\\lambda x_{lim}\\,(d - \\lambda x_{lim}/2)',
      latexSubstituted: `M_{lim} = ${c.eta} \\times ${texNum(fcd, 2)} \\times ${width} \\times ${c.lambda} \\times ${texNum(xl, 1)} \\times (${texNum(b.d, 1)} - ${c.lambda} \\times ${texNum(xl, 1)}/2) \\times 10^{-6}`,
      result: q('M_{lim}', Mlim / 1e6, unit, 2),
      compare: { latexSymbolic: 'M_{Ed} \\le M_{lim}', latexSubstituted: `${texNum(M / 1e6, 2)} > ${texNum(Mlim / 1e6, 2)}\\ \\text{${unit}}` },
      status: 'fail',
      note: 'The base is too thin for this moment: deepen the base.',
    }));
    checks.push(makeCheck(id, `Bending — ${along} (M_Ed / M_lim)`, q('M_{Ed}', M / 1e6, unit, 2), q('M_{lim}', Mlim / 1e6, unit, 2), [ec2('6.1(2)P')]));
  };
  bendCheck('x', X, mx.value.M, plan.By);
  if (Y && my) bendCheck('y', Y, my.value.M, plan.Lx);
  for (const [dir, sh] of [['x', sx], ['y', sy]] as const) {
    if (!sh || sh.value.VEd <= 0) continue;
    const unit = pad ? 'kN' : 'kN/m';
    checks.push(makeCheck(pad ? `shear-${dir}` : 'shear', pad ? `Shear at d from the face, along ${dir === 'x' ? 'L' : 'B'}` : 'Shear at d from the wall face', q('V_{Ed}', sh.value.VEd / 1e3, unit, 1), q('V_{Rd,c}', sh.value.VRdc / 1e3, unit, 1), [ec2('6.2.2(1)', { expression: '6.2.a' })]));
  }
  if (pu) {
    const v = pu.value;
    checks.push(makeCheck('punching-face', 'Punching at the column face', q('v_{Ed,0}', v.vEd0, 'MPa', 3), q('v_{Rd,max}', v.vRdMax, 'MPa', 3), [ec2('6.4.5(3)', { expression: '6.53' })]));
    checks.push(makeCheck('punching', `Punching at a = ${texNum(v.crit.a, 0)} mm from the face`, q('v_{Ed}', v.crit.vEd, 'MPa', 3), q('v_{Rd}', v.crit.vRd, 'MPa', 3), [ec2('6.4.4(2)', { expression: '6.50' })]));
  }
  for (const [dir, an] of [['x', ax], ['y', ay]] as const) {
    if (!an) continue;
    checks.push(makeCheck(pad ? `anchorage-${dir}` : 'anchorage', pad ? `Anchorage of the bars along ${dir === 'x' ? 'L' : 'B'} (l_bd / l_b)` : 'Anchorage of the main bars (l_bd / l_b)', q('l_{bd}', an.value.lbd, 'mm', 0), q('l_b', Math.max(an.value.lb, 1e-3), 'mm', 0), [ec2('9.8.2.2(4)')]));
  }
  const mins = [X, ...(Y ? [Y] : [])];
  const worstMin = mins.reduce((g, b) => (b.AsMin / b.AsProv > g.AsMin / g.AsProv ? b : g), mins[0]);
  checks.push(makeCheck('as-min', 'Minimum reinforcement', q('A_{s,min}', worstMin.AsMin, pad ? 'mm²' : 'mm²/m', 0), q('A_{s,prov}', Math.max(worstMin.AsProv, 1e-3), pad ? 'mm²' : 'mm²/m', 0), [ec2('9.2.1.1(1)', { expression: '9.1N' })]));

  // ---------- groups ----------
  const groups: StepGroup[] = [
    { id: 'materials', title: 'Materials', steps: mat.steps },
    { id: 'cover', title: 'Durability and cover', steps: [...sc.steps, ...D.cv.steps, ...D.cov.steps] },
    { id: 'actions', title: 'Actions', steps: act.steps },
    { id: 'bearing', title: 'Ground pressure', steps: brg.steps },
    ...(pad
      ? [
          { id: 'bending-x', title: 'Bending, bars along L', steps: [...mx.steps, ...bx.steps, ...extra.x] },
          { id: 'bending-y', title: 'Bending, bars along B', steps: [...my!.steps, ...by!.steps, ...extra.y] },
        ]
      : [{ id: 'bending', title: 'Bending across the strip', steps: [...mx.steps, ...bx.steps, ...extra.x] }]),
    { id: 'shear', title: 'Beam shear', steps: [...sx.steps, ...(sy?.steps ?? [])] },
    ...(pad ? [{ id: 'punching', title: 'Punching shear', steps: punchSteps }] : []),
    { id: 'detailing', title: 'Detailing', steps: detailSteps },
  ];
  if (input.na === 'custom' && input.customNa) {
    const cn = input.customNa;
    const g = customValuesGroup(cn, imposedLoad(input.loads.category).value.psiGroup, 'slab');
    g.steps.push(step({
      id: 'na-footings', title: 'Footing values', refs: [ec2('6.4.5(3)'), ec2('9.8.2.1(1)'), ec2('4.4.1.3(4)')], status: 'info',
      parts: [
        { latexSymbolic: `v_{Rd,max} = ${cn.vRdMaxPunch}\\,\\nu f_{cd}` },
        { latexSymbolic: `\\phi_{min} = ${cn.phiMinFooting}\\ \\text{mm}` },
        { latexSymbolic: `k_1 = ${cn.coverGround.k1}\\ \\text{mm}` },
        { latexSymbolic: `k_2 = ${cn.coverGround.k2}\\ \\text{mm}` },
      ],
      note: 'v_Rd,max: punching limit at the column face; φ_min: smallest bar in the base; k₁ and k₂: cover on blinding and against soil.',
    }));
    groups.unshift(g);
  }

  const v = verdict(groups, checks, true);
  return {
    kind: 'footing', input, profileLabel: profileLabel(input),
    status: v.status, message: v.status === 'fail' ? v.message : undefined,
    groups, checks,
    actions: { NEd: A.NEd / 1e3, Mx: A.Mx / 1e6, My: A.My / 1e6, Ntot: A.Ntot / 1e3, combination: A.combination },
    pressure: { sigmaMax: brg.value.sigmaMax, sigmaMin: brg.value.sigmaMin, ex: brg.value.ex, ey: brg.value.ey },
    punching: pu ? { a: pu.value.crit.a, u: pu.value.crit.u } : null,
    layout, docs: docsFor(input.na), warnings: [],
  };
}
