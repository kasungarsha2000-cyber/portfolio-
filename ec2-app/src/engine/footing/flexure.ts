// Bending of a footing: the moment at the face of the column (or wall) from the net ground pressure, and the bars that
// carry it across the full width. VE: EC2-6.1 (via designFlexure), EC2-9.1N, NDP-EC2-9.3.1.1(3), EC2-8.2
import { barArea, minClearSpacing, spacingFor } from '../design/bars';
import { designFlexure, type FlexureResult } from '../design/flexure';
import { slabMaxSpacing } from '../design/reinforcement';
import type { Concrete } from '../materials/concrete';
import type { NdpProfile } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Quantity, Step } from '../report/types';
import type { Plan } from './bearing';
import { FOOTING_DIAMETERS } from './validate';

const q = (symbol: string, value: number, unit: string, digits = 2): Quantity => ({ symbol, value, unit, digits });

/**
 * The bending moment at the face, M = ∫ σ_net (s − face) over the cantilever and the width; for the linear pressure this is
 * B a² (σ_face + 2σ_edge)/6, taken on the side where it is larger. N/mm² pressure, Nmm moment.
 */
export function faceMoment(a: { net: (x: number, y: number) => number; plan: Plan; dir: 'x' | 'y' }): Calc<{ M: number; cant: number; sigmaFace: number; sigmaEdge: number }> {
  const { Lx, By, cx, cy, strip } = a.plan;
  const along = a.dir === 'x' ? Lx : By;
  const c = a.dir === 'x' ? cx : cy;
  const width = a.dir === 'x' ? By : Lx;
  const cant = (along - c) / 2;
  const at = (s: number) => (a.dir === 'x' ? a.net(s, 0) : a.net(0, s));
  const side = (sign: 1 | -1) => {
    const face = at((sign * c) / 2);
    const edge = at((sign * along) / 2);
    return { face, edge, M: (width * cant ** 2 * (face + 2 * edge)) / 6 };
  };
  const pos = side(1);
  const neg = side(-1);
  const g = pos.M >= neg.M ? pos : neg;
  const uniform = Math.abs(g.face - g.edge) < 1e-12;
  const A = a.dir === 'x' ? (strip ? 'a' : 'a_x') : 'a_y';
  const Wsym = a.dir === 'x' ? 'B' : 'L';
  const unit = strip ? 'kNm/m' : 'kNm';
  const steps: Step[] = [
    step({
      id: `cant-${a.dir}`, title: strip ? 'Cantilever beyond the wall face' : `Cantilever beyond the column face, along ${a.dir === 'x' ? 'L' : 'B'}`, refs: [],
      latexSymbolic: `${A} = (${a.dir === 'x' ? (strip ? 'B' : 'L') : 'B'} - ${strip ? 't' : a.dir === 'x' ? 'c_x' : 'c_y'})/2`,
      latexSubstituted: `${A} = (${along} - ${c})/2`,
      result: q(A, cant, 'mm', 0),
    }),
    step({
      id: `M-${a.dir}`, title: strip ? 'Bending moment at the face of the wall, per metre' : `Bending moment at the column face (bars along ${a.dir === 'x' ? 'L' : 'B'})`, refs: [{ doc: 'EN1992-1-1', clause: '9.8.2.1(1)' }],
      ...(uniform
        ? {
            latexSymbolic: `M_{Ed,${a.dir}} = \\sigma_{net}\\,${strip ? '' : `${Wsym}\\,`}${A}^2/2`,
            latexSubstituted: `M_{Ed,${a.dir}} = ${texNum(g.face * 1000, 1)} \\times 10^{-3} \\times ${strip ? '1000' : width} \\times ${texNum(cant, 0)}^2/2 \\times 10^{-6}`,
          }
        : {
            parts: [{ result: q('\\sigma_{face}', g.face * 1000, 'kPa', 1) }, { result: q('\\sigma_{edge}', g.edge * 1000, 'kPa', 1) }],
            latexSymbolic: `M_{Ed,${a.dir}} = ${strip ? '' : `${Wsym}\\,`}${A}^2\\,(\\sigma_{face} + 2\\sigma_{edge})/6`,
            latexSubstituted: `M_{Ed,${a.dir}} = ${strip ? '1000' : width} \\times ${texNum(cant, 0)}^2 \\times (${texNum(g.face * 1000, 1)} + 2 \\times ${texNum(g.edge * 1000, 1)}) \\times 10^{-9}/6`,
          }),
      result: q(`M_{Ed,${a.dir}}`, g.M / 1e6, unit, 2),
      note: 'From the net upward pressure of the column load only: the weights of the base and the soil over it rest on their own share of the ground pressure. Pressures in kPa.',
    }),
  ];
  return { value: { M: g.M, cant, sigmaFace: g.face, sigmaEdge: g.edge }, steps };
}

/** A_s,min (9.1N via 9.3.1.1(1)) and A_s,max over the full width b of the footing. mm². */
export function footingSteelLimits(a: { b: number; d: number; h: number; fctm: number; fyk: number }): Calc<{ AsMin: number; AsMax: number }> {
  const a1 = (0.26 * a.fctm * a.b * a.d) / a.fyk;
  const a2 = 0.0013 * a.b * a.d;
  const AsMin = Math.max(a1, a2);
  const AsMax = 0.04 * a.b * a.h;
  return {
    value: { AsMin, AsMax },
    steps: [
      step({
        id: 'AsMin', title: 'Minimum tension reinforcement', refs: [{ doc: 'EN1992-1-1', clause: '9.2.1.1(1)', expression: '9.1N' }, { doc: 'EN1992-1-1', clause: '9.3.1.1(1)' }],
        parts: [
          { latexSymbolic: 'A_{s,min,1} = 0.26\\,\\dfrac{f_{ctm}}{f_{yk}}\\,b\\,d', latexSubstituted: `A_{s,min,1} = 0.26 \\times \\dfrac{${texNum(a.fctm, 3)}}{${a.fyk}} \\times ${a.b} \\times ${texNum(a.d, 1)}`, result: q('A_{s,min,1}', a1, 'mm²', 0) },
          { latexSymbolic: 'A_{s,min,2} = 0.0013\\,b\\,d', latexSubstituted: `A_{s,min,2} = 0.0013 \\times ${a.b} \\times ${texNum(a.d, 1)}`, result: q('A_{s,min,2}', a2, 'mm²', 0) },
        ],
        latexSymbolic: 'A_{s,min} = \\max(A_{s,min,1};\\ A_{s,min,2})',
        latexSubstituted: `A_{s,min} = \\max(${texNum(a1, 0)};\\ ${texNum(a2, 0)})`,
        result: q('A_{s,min}', AsMin, 'mm²', 0),
        note: `b = ${a.b} mm, the full width the bars are spread over.`,
      }),
    ],
  };
}

export interface FootingBars { dia: number; spacing: number; n: number; d: number; AsReq: number; AsMin: number; AsMax: number; AsProv: number; smax: number; ok: boolean; flex: FlexureResult }

/**
 * Bars for one direction across the width: the lightest diameter and spacing (25 mm steps) that carry M_Ed with A_s,min
 * and s_max met, or the student's bars checked. `inner` = diameter of the layer below (0 for the bottom layer).
 */
export function footingBars(a: {
  MEd: number; width: number; h: number; cnom: number; inner: number; fyk: number; c: Concrete; p: NdpProfile; aggregate: number;
  manual?: { dia: number; spacing: number }; dir?: 'x' | 'y'; perMetre?: boolean;
  /** an extra test the automatic choice must pass (the anchorage); without a bar that passes it, bending alone decides */
  accept?: (b: { dia: number; spacing: number; n: number; d: number; AsProv: number }) => boolean;
}): Calc<FootingBars> {
  const { p, c } = a;
  const fcd = (p.alphaCC * c.fck) / p.gammaC;
  const fyd = a.fyk / p.gammaS;
  const dir = a.dir ?? 'x';
  const smaxCalc = slabMaxSpacing(a.h, 'main', p);
  const smax = smaxCalc.value;
  const evaluate = (dia: number, sGiven?: number) => {
    const d = a.h - a.cnom - a.inner - dia / 2;
    const flex = designFlexure({ MEd: a.MEd, b: a.width, d, fcd, fyd, c, delta: 1, basis: 'member' }, p);
    // the shared routine speaks of a beam; here the remedy is a deeper base
    const flexSteps = flex.steps.map((x) => (x.note ? { ...x, note: x.note.replace(/increase the beam depth/g, 'deepen the base') } : x));
    const lim = footingSteelLimits({ b: a.width, d, h: a.h, fctm: c.fctm, fyk: a.fyk });
    const need = Math.max(flex.value.AsReq, lim.value.AsMin);
    const clear = minClearSpacing(dia, a.aggregate, p);
    const count = (s: number) => Math.floor((a.width - 2 * a.cnom - dia) / s + 1e-9) + 1;
    let s = sGiven ?? spacingFor((need * 1000) / a.width, dia, smax, clear) ?? 0;
    if (!sGiven) while (s > 75 && count(s) * barArea(dia) < need) s -= 25;
    const n = s > 0 ? count(s) : 0;
    const AsProv = n * barArea(dia);
    const ok = flex.value.ok && s > 0 && AsProv >= need - 1e-6 && s <= smax + 1e-9 && s - dia >= clear && AsProv <= lim.value.AsMax + 1e-6;
    return { dia, spacing: s, n, d, AsReq: flex.value.AsReq, AsMin: lim.value.AsMin, AsMax: lim.value.AsMax, AsProv, smax, ok, flex: flex.value, flexSteps, limSteps: lim.steps };
  };
  let best: ReturnType<typeof evaluate>;
  if (a.manual) best = evaluate(a.manual.dia, a.manual.spacing);
  else {
    const cands = FOOTING_DIAMETERS.filter((d) => d >= p.phiMinFooting).map((d) => evaluate(d)).filter((x) => x.spacing > 0);
    const bending = cands.filter((x) => x.ok);
    const both = a.accept ? bending.filter((x) => a.accept!(x)) : bending;
    const passing = both.length ? both : bending;
    best = (passing.length ? passing : cands).reduce((g, x) => (x.AsProv < g.AsProv - 1e-6 || (Math.abs(x.AsProv - g.AsProv) < 1e-6 && x.spacing > g.spacing) ? x : g), (passing.length ? passing : cands)[0] ?? evaluate(FOOTING_DIAMETERS[FOOTING_DIAMETERS.length - 1]));
  }
  const b = best;
  const layer = a.inner > 0 ? `, laid on the ${a.inner} mm bars` : '';
  const steps: Step[] = [
    step({
      id: `d-${dir}`, title: `Effective depth, bars along ${dir === 'x' ? (a.perMetre ? 'B' : 'L') : 'B'}`, refs: [{ doc: 'EN1992-1-1', clause: '4.4.1.1(2)P', expression: '4.1' }],
      latexSymbolic: a.inner > 0 ? `d_${dir} = h - c_{nom} - \\phi_{x} - \\phi_${dir}/2` : `d_${dir} = h - c_{nom} - \\phi_${dir}/2`,
      latexSubstituted: a.inner > 0 ? `d_${dir} = ${a.h} - ${texNum(a.cnom, 0)} - ${a.inner} - ${b.dia}/2` : `d_${dir} = ${a.h} - ${texNum(a.cnom, 0)} - ${b.dia}/2`,
      result: q(`d_${dir}`, b.d, 'mm', 1),
      note: a.inner > 0 ? `The second layer${layer}.` : 'The bottom layer.',
    }),
    ...b.flexSteps.filter((s) => s.id !== 'MEd'),
    ...b.limSteps,
    ...smaxCalc.steps,
    step({
      id: `bars-${dir}`, title: `Bars along ${dir === 'x' ? (a.perMetre ? 'B' : 'L') : 'B'}`, refs: [{ doc: 'EN1992-1-1', clause: '9.3.1.1(3)' }, { doc: 'EN1992-1-1', clause: '8.2(2)' }],
      latexSymbolic: `A_{s,prov} = n\\,\\pi\\phi^2/4`,
      latexSubstituted: `A_{s,prov} = ${b.n} \\times \\pi \\times ${b.dia}^2/4`,
      result: q('A_{s,prov}', b.AsProv, 'mm²', 0),
      ...(Number.isFinite(b.AsReq)
        ? {
            compare: { latexSymbolic: 'A_{s,prov} \\ge \\max(A_{s,req};\\ A_{s,min})', latexSubstituted: `${texNum(b.AsProv, 0)} ${b.AsProv >= Math.max(b.AsReq, b.AsMin) - 1e-6 ? '\\ge' : '<'} ${texNum(Math.max(b.AsReq, b.AsMin), 0)}\\ \\text{mm}^2` },
            note: `${b.n}H${b.dia} @ ${b.spacing} mm across ${a.width} mm${a.manual ? ' (as entered)' : ': the lightest that passes'}; s_max = ${texNum(b.smax, 0)} mm.${b.spacing > b.smax ? ' The spacing is above s_max.' : ''}`,
          }
        : { note: 'No amount of tension steel carries M_Ed at this depth: the compression zone of the concrete is too small. Deepen the base.' }),
      status: b.ok ? 'pass' : 'fail',
    }),
  ];
  return { value: { dia: b.dia, spacing: b.spacing, n: b.n, d: b.d, AsReq: b.AsReq, AsMin: b.AsMin, AsMax: b.AsMax, AsProv: b.AsProv, smax: b.smax, ok: b.ok, flex: b.flex }, steps };
}
