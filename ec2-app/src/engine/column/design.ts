// Column design: a rectangular isolated column, braced or unbraced in each direction, by the nominal curvature method
// (5.8.8) with the section checked by strain compatibility (6.1). Never throws: input errors come back as status 'fail'.
import { anchorage, lapLength } from '../design/anchorage';
import { barArea, minClearSpacing } from '../design/bars';
import { creepCoefficient } from '../design/creep';
import { nominalCover, structuralClass } from '../durability/cover';
import { ndpBadge, resolveProfile } from '../ndp';
import { customValuesGroup } from '../ndp/custom';
import type { NaId, NdpProfile } from '../ndp/types';
import { fmt, texNum } from '../report/format';
import { makeCheck, step } from '../report/step';
import type { Check, DocId, Quantity, Ref, Step, StepGroup, Working } from '../report/types';
import { materialsBlock, verdict } from '../slab/common';
import { profileLabel } from '../slab/oneWay';
import { clearGaps, columnSteelLimits, linkDiameter, linkSpacing, tiesFor } from './detailing';
import { asRequired, barPositions, biaxialExponent, interactionCurve, layersFor, nRdMax, resistanceAt, steelRadius, type Sec } from './interaction';
import { axialRatios, curvature, designMoment, designMomentValue, firstOrder, secondOrder } from './moments';
import { effectiveLength, imperfection, isBraced, phiEffective, slendernessLimit, slendernessRatio } from './slenderness';
import type { ColumnAxis, ColumnAxisDesign, ColumnInput, ColumnLayout, ColumnResult } from './types';
import { COLUMN_DIAMETERS, validateColumn } from './validate';

const q = (symbol: string, value: number, unit: string, digits = 2): Quantity => ({ symbol, value, unit, digits });
const ec2 = (clause: string, extra: Partial<Ref> = {}): Ref => ({ doc: 'EN1992-1-1', clause, ...extra });
const AXES: ColumnAxis[] = ['z', 'y'];
const ES = 200000;
const kNm = (M: number) => texNum(M / 1e6, 2);

/** What kind of column this is, for headings: braced, unbraced, or braced one way only. */
export function columnKind(i: Pick<ColumnInput, 'restraint'>): string {
  const z = isBraced(i.restraint.z);
  const y = isBraced(i.restraint.y);
  return z && y ? 'Braced column' : !z && !y ? 'Unbraced column' : `Column, braced about ${z ? 'z' : 'y'}, unbraced about ${z ? 'y' : 'z'}`;
}

/** The bar mark of a column: number, diameter and how they sit on the faces. */
export const columnBarMark = (L: ColumnLayout): string => `${L.bars.n}H${L.bars.dia} (${L.bars.nb} per b-face, ${L.bars.nh} per h-face)`;

/** The links of a column in words. */
export const columnLinkMark = (L: ColumnLayout): string =>
  `H${L.link.dia} @ ${L.link.spacing}, ${L.link.spacingEnd} near the floors${L.link.ties ? `, ${L.link.ties} cross-tie${L.link.ties > 1 ? 's' : ''}` : ''}`;

export const columnDocs = (na: NaId): DocId[] => (na === 'sri-lanka' ? ['EN1992-1-1', 'NA-SL-EN1992-1-1'] : ['EN1992-1-1']);

const emptyLayout = (i: ColumnInput): ColumnLayout => ({
  b: i.b ?? 0, h: i.h ?? 0, l: i.l ?? 0, cnom: 0,
  bars: { dia: 0, nb: 0, nh: 0, n: 0, AsProv: 0, at: [] },
  link: { dia: 0, spacing: 0, spacingEnd: 0, endZone: 0, bottomZone: 0, ties: 0 },
  lap: 0,
});

function failResult(input: ColumnInput, message: string): ColumnResult {
  return {
    kind: 'column', input, profileLabel: profileLabel(input), status: 'fail', message, groups: [], checks: [], axes: null, biaxial: null,
    layout: emptyLayout(input), docs: columnDocs(input.na), warnings: [],
  };
}

export function designColumn(input: ColumnInput): ColumnResult {
  try {
    return run(input);
  } catch (e) {
    return failResult(input, e instanceof Error ? e.message : String(e));
  }
}

interface Cand { dia: number; nb: number; nh: number; linkDia: number; linkSpacing?: number }
interface Evaluation {
  cand: Cand;
  groups: StepGroup[];
  checks: Check[];
  axes: Record<ColumnAxis, ColumnAxisDesign>;
  biaxial: ColumnResult['biaxial'];
  layout: ColumnLayout;
  /** the worst utilisation, with a failing step counted as 2 */
  worst: number;
  ok: boolean;
}

function run(input: ColumnInput): ColumnResult {
  validateColumn(input);
  const p: NdpProfile = resolveProfile(input);
  const { b, h, l } = input;
  const N = input.NEd * 1e3;
  const Ac = b * h;
  const mat = materialsBlock(input, p);
  const { c, fcd, fctd, fyd } = mat;
  const sc = structuralClass({ exposure: input.exposure, workingLife: input.workingLife, cls: input.concrete, slabGeometry: false, qualityControl: input.qualityControl });
  const h0 = Ac / (b + h);
  const creep = creepCoefficient({
    fcm: c.fcm, h0, RH: input.creep.RH, t0: input.creep.t0,
    notional: {
      latexSubstituted: `h_0 = \\dfrac{2 \\times ${b} \\times ${h}}{2 \\times (${b} + ${h})}`,
      note: 'Notional size h_0 = 2A_c/u with the whole perimeter u = 2(b + h) drying (B.6). RH in %, h_0 in mm.',
    },
  });
  const limits = columnSteelLimits({ NEd: N, fyd, Ac, p });
  const { AsMin, AsMax, AsMaxLap } = limits.value;

  // ---------- actions (design values from the student's frame analysis) ----------
  const actionSteps: Step[] = [
    step({
      id: 'NEd', title: 'Design axial force', refs: [ec2('5.8.8.1(1)')], result: q('N_{Ed}', input.NEd, 'kN', 0), status: 'info',
      note: 'The ULS design value from the frame analysis, including the self-weight of the column.',
    }),
    ...AXES.map((ax) => step({
      id: `moments-${ax}`, title: `First order end moments about ${ax} (across ${ax === 'z' ? `h = ${h}` : `b = ${b}`} mm)`, refs: [ec2('5.8.8.2(2)')], status: 'info',
      parts: [{ result: q(`M_{top,${ax}}`, input.moments[ax].top, 'kNm', 2) }, { result: q(`M_{bot,${ax}}`, input.moments[ax].bottom, 'kNm', 2) }],
      note: 'Design values without imperfections; the same sign when both give tension on the same side (single curvature).',
    })),
    step({
      id: 'qp-ratio', title: 'Quasi-permanent share of the first order moment', refs: [ec2('5.8.4(2)', { expression: '5.19' })], status: 'info',
      result: q('M_{0Eqp}/M_{0Ed}', input.qpRatio, '', 2),
    }),
    ...creep.steps,
  ];

  const manual = input.bars.mode === 'manual' ? input.bars : null;

  function evaluate(cand: Cand, full: boolean): Evaluation {
    const { dia, nb, nh, linkDia } = cand;
    const A1 = barArea(dia);
    // ---------- cover (to the links), checked for the main bars ----------
    const cv = nominalCover({ exposure: input.exposure, sClass: sc.value.sClass, barDia: linkDia, aggregateOver32: input.aggregate > 32, fireCover: input.fireCover }, p);
    const cminMain = dia + (input.aggregate > 32 ? 5 : 0);
    const cnom = Math.max(cv.value.cnom, cminMain + p.deltaCdev - linkDia);
    const d2 = cnom + linkDia + dia / 2;
    const pos = barPositions({ b, h, cover: d2, nb, nh });
    const n = pos.length;
    const AsProv = n * A1;
    const ties = tiesFor({ b, h, cover: d2, nb, nh });
    const coverSteps: Step[] = [...sc.steps, ...cv.steps, coverMainStep({ cnomLink: cv.value.cnom, linkDia, barDia: dia, cminMain, dev: p.deltaCdev, cnom })];

    // ---------- bars, spacing, axial resistance ----------
    const smin = minClearSpacing(dia, input.aggregate, p);
    const side = cnom + linkDia;
    const gaps = clearGaps({ b, h, side, dia, nb, nh });
    const gapMin = Math.min(gaps.gapB, gaps.gapH);
    const gapOk = gapMin >= smin - 1e-9;
    const secOf = (ax: ColumnAxis, area: number): Sec => ({ D: ax === 'z' ? h : b, width: ax === 'z' ? b : h, layers: layersFor(pos, ax, b, h, area), fcd, fyd, Es: ES });
    const NRdMax = nRdMax(secOf('z', A1));
    const axialOk = N <= NRdMax + 1e-6;
    const ratios = axialRatios({ NEd: N, Ac, fcd, As: AsProv, fyd });
    const { n: nRel, omega } = ratios.value;
    const barSteps: Step[] = [
      step({
        id: 'bars', title: 'Longitudinal bars', refs: [ec2('9.5.2(4)')],
        latexSymbolic: 'A_{s,prov} = n\\,\\pi\\phi^2/4', latexSubstituted: `A_{s,prov} = ${n} \\times \\pi \\times ${dia}^2/4`,
        result: q('A_{s,prov}', AsProv, 'mm²', 0),
        note: `${n}H${dia}: ${nb} on each b-face and ${nh} on each h-face, corners counted once, so there is a bar in every corner.${manual ? '' : ' The lightest arrangement that passes every check.'}`,
      }),
      step({
        id: 'd2', title: 'Cover to the bar centres', refs: [ec2('4.4.1.1(2)P', { expression: '4.1' })],
        latexSymbolic: 'd_2 = c_{nom} + \\phi_t + \\phi/2', latexSubstituted: `d_2 = ${texNum(cnom, 0)} + ${linkDia} + ${dia}/2`,
        result: q('d_2', d2, 'mm', 1),
      }),
      step({
        id: 'gap', title: 'Clear spacing of the bars', refs: [ec2('8.2(2)')],
        parts: [
          { latexSymbolic: 's_b = \\dfrac{b - 2(c_{nom} + \\phi_t) - \\phi}{n_b - 1} - \\phi', latexSubstituted: `s_b = \\dfrac{${b} - 2 \\times ${texNum(side, 0)} - ${dia}}{${nb - 1}} - ${dia}`, result: q('s_b', gaps.gapB, 'mm', 1) },
          { latexSymbolic: 's_h = \\dfrac{h - 2(c_{nom} + \\phi_t) - \\phi}{n_h - 1} - \\phi', latexSubstituted: `s_h = \\dfrac{${h} - 2 \\times ${texNum(side, 0)} - ${dia}}{${nh - 1}} - ${dia}`, result: q('s_h', gaps.gapH, 'mm', 1) },
        ],
        latexSymbolic: 's_{min} = \\max(k_1\\phi;\\ d_g + k_2;\\ 20)',
        latexSubstituted: `s_{min} = \\max(${texNum(p.clearSpacing.k1 * dia, 0)};\\ ${input.aggregate + p.clearSpacing.k2};\\ 20)`,
        result: q('s_{min}', smin, 'mm', 0),
        compare: { latexSymbolic: '\\min(s_b;\\ s_h) \\ge s_{min}', latexSubstituted: `${texNum(gapMin, 1)} ${gapOk ? '\\ge' : '<'} ${texNum(smin, 0)}\\ \\text{mm}` },
        status: gapOk ? 'pass' : 'fail',
        ndp: ndpBadge(p, 'clearSpacing', 'k_1,\\ k_2', `${p.clearSpacing.k1}, ${p.clearSpacing.k2} mm`),
        note: gapOk ? undefined : `${n}H${dia} do not fit with the 8.2 clear spacing: use fewer or smaller bars, or a larger column.`,
      }),
      step({
        id: 'NRd-max', title: 'Axial resistance of the section', refs: [ec2('6.1(5)'), ec2('6.1(6)', { figure: '6.1' })],
        latexSymbolic: 'N_{Rd,max} = \\eta f_{cd} A_c + \\sum A_{si}\\,\\sigma_{si}(\\varepsilon_{c2})',
        result: q('N_{Rd,max}', NRdMax / 1e3, 'kN', 0),
        compare: { latexSymbolic: 'N_{Ed} \\le N_{Rd,max}', latexSubstituted: `${texNum(input.NEd, 0)} ${axialOk ? '\\le' : '>'} ${texNum(NRdMax / 1e3, 0)}\\ \\text{kN}` },
        status: axialOk ? 'pass' : 'fail',
        note: `The whole section at the strain ε_c2 = 2 ‰ (Figure 6.1, pivot C): the bars reach ${texNum(Math.min(fyd, ES * 0.002), 1)} MPa, ${ES * 0.002 < fyd ? 'below f_yd' : 'f_yd'}.`,
      }),
      ...ratios.steps,
    ];

    // ---------- each direction ----------
    const axes = {} as Record<ColumnAxis, ColumnAxisDesign>;
    const withImpNoFloor = {} as Record<ColumnAxis, number>;
    const axisGroups: StepGroup[] = [];
    const checks: Check[] = [makeCheck('axial', 'Axial resistance', q('N_{Ed}', input.NEd, 'kN', 0), q('N_{Rd,max}', NRdMax / 1e3, 'kN', 0), [ec2('6.1(6)', { figure: '6.1' })])];
    for (const ax of AXES) {
      const D = ax === 'z' ? h : b;
      const W = ax === 'z' ? b : h;
      const dSym = ax === 'z' ? 'h' : 'b';
      const el = effectiveLength({ l, r: input.restraint[ax], axis: ax });
      const { l0, braced } = el.value;
      const sr = slendernessRatio({ l0, depth: D, axis: ax });
      const { i, lambda } = sr.value;
      const imp = imperfection({ l, l0, theta0: p.theta0, axis: ax });
      imp.steps[1] = { ...imp.steps[1], ndp: ndpBadge(p, 'theta0', '\\theta_0', `1/${Math.round(1 / p.theta0)}`) };
      const M = input.moments[ax];
      const fo = firstOrder({ top: M.top * 1e6, bottom: M.bottom * 1e6, NEd: N, ei: imp.value.ei, axis: ax });
      const { M01, M02, rm } = fo.value;
      const phiEf = phiEffective({ phi: creep.value.phi, qpRatio: input.qpRatio, lambda, M0Ed: M02, NEd: N, depth: D, axis: ax });
      // 5.8.3.1(1): r_m = 1 for a braced member whose first order moments come mainly from imperfections
      const mainlyImperfection = N * imp.value.ei >= Math.max(Math.abs(M.top), Math.abs(M.bottom)) * 1e6;
      const lim = slendernessLimit({ phiEf: phiEf.value, omega, n: nRel, rm, braced, axis: ax, mainlyImperfection });
      lim.steps[0] = { ...lim.steps[0], ndp: ndpBadge(p, 'lambdaLim', '\\lambda_{lim}', '20·A·B·C/√n') };
      const { lambdaLim } = lim.value;
      const slender = lambda > lambdaLim;
      const decision = step({
        id: `second-order-${ax}`, title: `Second order effects about ${ax}`, refs: [ec2('5.8.3.1(1)'), ec2('5.8.2(6)')], status: 'info',
        compare: { latexSymbolic: `\\lambda_${ax} ${slender ? '>' : '\\le'} \\lambda_{lim,${ax}}`, latexSubstituted: `${texNum(lambda, 1)} ${slender ? '>' : '\\le'} ${texNum(lambdaLim, 1)}` },
        note: slender ? 'The column is slender in this direction: the second order moment is added (5.8.8).' : 'The column is short in this direction: second order effects may be ignored.',
      });
      axisGroups.push({
        id: `slenderness-${ax}`, title: `Slenderness about ${ax} (across ${dSym} = ${D} mm, ${braced ? 'braced' : 'unbraced'})`,
        steps: [...el.steps, ...sr.steps, ...imp.steps, ...fo.steps, ...phiEf.steps, ...lim.steps, decision],
      });

      // second order and the design moment
      const momentSteps: Step[] = [];
      let d = D - d2;
      let curv = { Kr: 0, Kphi: 0, invR: 0 };
      let so = { e2: 0, M2: 0 };
      if (slender) {
        const layers = layersFor(pos, ax, b, h, A1);
        const distributed = (ax === 'z' ? nh : nb) > 2;
        if (distributed) {
          const is = steelRadius(layers, D);
          d = D / 2 + is;
          momentSteps.push(step({
            id: `d-${ax}`, title: `Effective depth for the curvature about ${ax}`, refs: [ec2('5.8.8.3(2)', { expression: '5.35' })],
            parts: [{ latexSymbolic: 'i_s = \\sqrt{\\sum A_{si}\\,y_i^2/A_s}', result: q('i_s', is, 'mm', 1) }],
            latexSymbolic: `d_${ax} = ${dSym}/2 + i_s`, latexSubstituted: `d_${ax} = ${D}/2 + ${texNum(is, 1)}`,
            result: q(`d_${ax}`, d, 'mm', 1),
            note: 'Part of the steel lies along the sides parallel to the bending, so d is taken from the radius of gyration i_s of all the bars (y_i from mid-depth).',
          }));
        } else
          momentSteps.push(step({
            id: `d-${ax}`, title: `Effective depth about ${ax}`, refs: [ec2('5.8.8.3(1)', { expression: '5.34' })],
            latexSymbolic: `d_${ax} = ${dSym} - d_2`, latexSubstituted: `d_${ax} = ${D} - ${texNum(d2, 1)}`,
            result: q(`d_${ax}`, d, 'mm', 1),
          }));
        const cu = curvature({ fyd, Es: ES, d, n: nRel, omega, phiEf: phiEf.value, fck: c.fck, lambda, axis: ax });
        curv = cu.value;
        const s2 = secondOrder({ invR: cu.value.invR, l0, NEd: N, axis: ax });
        so = s2.value;
        momentSteps.push(...cu.steps, ...s2.steps);
      }
      const args = { braced, slender, M2: so.M2, NEd: N, depth: D };
      const dm = designMoment({ ...args, M01, M02, axis: ax });
      momentSteps.push(...dm.steps);
      const { MEd, M0e, e0, governs } = dm.value;
      withImpNoFloor[ax] = designMomentValue({ ...args, M01, M02, floor: false });
      const raw = firstOrder({ top: M.top * 1e6, bottom: M.bottom * 1e6, NEd: N, ei: 0, axis: ax }).value;
      const MEdNoImp = designMomentValue({ ...args, M01: raw.M01, M02: raw.M02, floor: false });
      axisGroups.push({ id: `moment-${ax}`, title: `Design moment about ${ax}`, steps: momentSteps });

      // resistance at N_Ed
      const sec = secOf(ax, A1);
      const res = axialOk ? resistanceAt(N, sec) : null;
      const MRd = res?.MRd ?? 0;
      const bendOk = res !== null && MEd <= MRd + 1e-6;
      const resSteps: Step[] = [];
      let AsReqAx: number | null = null;
      if (full && res) {
        const AsReq = asRequired({ NEd: N, MEd, sec, unit: layersFor(pos, ax, b, h, 1 / n) });
        AsReqAx = AsReq;
        resSteps.push(step({
          id: `AsReq-${ax}`, title: `Steel needed for bending about ${ax}`, refs: [ec2('6.1(2)P')],
          result: q(`A_{s,req,${ax}}`, AsReq ?? 0, 'mm²', 0),
          ...(AsReq !== null ? { compare: { latexSymbolic: `A_{s,prov} \\ge A_{s,req,${ax}}`, latexSubstituted: `${texNum(AsProv, 0)} ${AsProv >= AsReq - 1e-6 ? '\\ge' : '<'} ${texNum(AsReq, 0)}\\ \\text{mm}^2` } } : {}),
          status: AsReq !== null && AsProv >= AsReq - 1e-6 ? 'pass' : 'fail',
          note: AsReq === null
            ? 'Even 12 % of the section in this arrangement does not carry M_Ed at N_Ed: a larger section or stronger concrete is needed.'
            : AsReq === 0 ? 'The concrete alone carries M_Ed at N_Ed in this direction.' : 'The bars of the chosen arrangement scaled until M_Rd = M_Ed at N_Ed (the same calculation as the next step).',
        }));
      }
      resSteps.push(step({
        id: `MRd-${ax}`, title: `Moment resistance about ${ax} at N_Ed`, refs: [ec2('6.1(2)P'), ec2('3.1.7(3)'), ec2('6.1(6)', { figure: '6.1' })],
        parts: res ? [{ latexSymbolic: `N_{Rd}(x) = N_{Ed} = ${texNum(input.NEd, 0)}\\ \\text{kN}` }, { result: q('x', res.x, 'mm', 1) }] : [],
        latexSymbolic: `M_{Rd,${ax}} = \\eta f_{cd}\\,${ax === 'z' ? 'b' : 'h'}\\,s\\,(${dSym} - s)/2 + \\sum A_{si}\\,\\sigma_{si}\\,(${dSym}/2 - a_i)`,
        ...(res ? { result: q(`M_{Rd,${ax}}`, MRd / 1e6, 'kNm', 2) } : {}),
        ...(res ? { compare: { latexSymbolic: `M_{Ed,${ax}} \\le M_{Rd,${ax}}`, latexSubstituted: `${kNm(MEd)} ${bendOk ? '\\le' : '>'} ${kNm(MRd)}\\ \\text{kNm}` } } : {}),
        status: bendOk ? 'pass' : 'fail',
        note: res
          ? `Strain compatibility (6.1): x is found so that the section carries N_Ed; the stress block s = min(λx; ${dSym}) with λ = 0.8, η = 1.0, and each bar at E_sε ≤ f_yd at its depth a_i.${res.x > D ? ` x = ${texNum(res.x, 0)} mm is outside the section, so the strains pivot about ε_c2 at 3${dSym}/7 (Figure 6.1).` : ''}`
          : 'N_Ed is more than the section can carry, so there is no moment resistance.',
      }));
      axisGroups.push({ id: `resistance-${ax}`, title: `Resistance about ${ax}`, steps: resSteps });
      if (res) checks.push(makeCheck(`bending-${ax}`, `Bending about ${ax} at N_Ed`, q(`M_{Ed,${ax}}`, MEd / 1e6, 'kNm', 2), q(`M_{Rd,${ax}}`, MRd / 1e6, 'kNm', 2), [ec2('6.1(2)P')]));

      axes[ax] = {
        axis: ax, depth: D, width: W, braced, l0, i, lambda, lambdaLim, slender, ei: imp.value.ei, phiEf: phiEf.value,
        M01, M02, M0e, M2: so.M2, e2: so.e2, e0, MEd, MEdNoImp, MRd, d, Kr: curv.Kr, Kphi: curv.Kphi, governs, AsReq: AsReqAx,
        curve: full ? interactionCurve(sec) : [],
      };
    }

    // ---------- biaxial bending (5.8.9) ----------
    let biaxial: ColumnResult['biaxial'] = null;
    const biaxSteps: Step[] = [];
    if (axialOk && axes.z.MRd > 0 && axes.y.MRd > 0) {
      const NRd = Ac * fcd + AsProv * fyd;
      const nRatio = N / NRd;
      const a = biaxialExponent(nRatio);
      const lamRatio = Math.max(axes.y.lambda / axes.z.lambda, axes.z.lambda / axes.y.lambda);
      const caseFor = (impIn: ColumnAxis) => {
        const Mz = impIn === 'z' ? withImpNoFloor.z : axes.z.MEdNoImp;
        const My = impIn === 'y' ? withImpNoFloor.y : axes.y.MEdNoImp;
        const ey = Mz / N;
        const ez = My / N;
        const rel = ey > 0 && ez > 0 ? Math.min((ey / h) / (ez / b), (ez / b) / (ey / h)) : 0;
        const ok538 = lamRatio <= 2 && rel <= 0.2;
        const value = (Mz / axes.z.MRd) ** a + (My / axes.y.MRd) ** a;
        return { impIn, Mz, My, ey, ez, rel, ok538, value };
      };
      const cases = [caseFor('z'), caseFor('y')];
      const needed = cases.some((k) => !k.ok538);
      const gov = needed ? cases.filter((k) => !k.ok538).reduce((g, k) => (k.value > g.value ? k : g)) : cases[0];
      biaxial = { needed, a, nRatio, value: gov.value, imperfectionIn: gov.impIn, Mz: gov.Mz, My: gov.My };
      biaxSteps.push(
        step({
          id: 'biax-lambda', title: 'Slenderness ratios of the two directions', refs: [ec2('5.8.9(3)', { expression: '5.38a' })],
          parts: [
            { latexSymbolic: '\\lambda_y/\\lambda_z', latexSubstituted: `\\lambda_y/\\lambda_z = ${texNum(axes.y.lambda, 1)}/${texNum(axes.z.lambda, 1)}`, result: q('\\lambda_y/\\lambda_z', axes.y.lambda / axes.z.lambda, '', 2) },
            { latexSymbolic: '\\lambda_z/\\lambda_y', latexSubstituted: `\\lambda_z/\\lambda_y = ${texNum(axes.z.lambda, 1)}/${texNum(axes.y.lambda, 1)}`, result: q('\\lambda_z/\\lambda_y', axes.z.lambda / axes.y.lambda, '', 2) },
          ],
          compare: { latexSymbolic: '\\max(\\lambda_y/\\lambda_z;\\ \\lambda_z/\\lambda_y) \\le 2', latexSubstituted: `${texNum(lamRatio, 2)} ${lamRatio <= 2 ? '\\le' : '>'} 2` },
          status: 'info',
        }),
        step({
          id: 'biax-e', title: `Relative eccentricities (imperfection about ${gov.impIn} only)`, refs: [ec2('5.8.9(3)', { expression: '5.38b' }), ec2('5.8.9(2)')],
          parts: [
            { latexSymbolic: 'e_y = M_{Edz}/N_{Ed}', latexSubstituted: `e_y = ${kNm(gov.Mz)} \\times 10^3/${texNum(input.NEd, 0)}`, result: q('e_y', gov.ey, 'mm', 1) },
            { latexSymbolic: 'e_z = M_{Edy}/N_{Ed}', latexSubstituted: `e_z = ${kNm(gov.My)} \\times 10^3/${texNum(input.NEd, 0)}`, result: q('e_z', gov.ez, 'mm', 1) },
          ],
          latexSymbolic: 'r_e = \\min\\left(\\dfrac{e_y/h}{e_z/b};\\ \\dfrac{e_z/b}{e_y/h}\\right)',
          ...(gov.ey > 0 && gov.ez > 0 ? { latexSubstituted: `r_e = \\min(${texNum((gov.ey / h) / (gov.ez / b), 3)};\\ ${texNum((gov.ez / b) / (gov.ey / h), 3)})` } : {}),
          result: q('r_e', gov.rel, '', 3),
          compare: { latexSymbolic: 'r_e \\le 0.2', latexSubstituted: `${texNum(gov.rel, 3)} ${gov.rel <= 0.2 ? '\\le' : '>'} 0.2` },
          status: 'info',
          note: `M_Edz and M_Edy include the second order moments; the imperfection is taken in one direction only, the one giving the larger result of (5.39) (5.8.9(2)), and the minimum moment N_Ed·e_0 is not added. b_eq = b and h_eq = h for a rectangle.${gov.ey === 0 || gov.ez === 0 ? ' One eccentricity is zero: uniaxial bending.' : ''}`,
        }),
      );
      if (needed) {
        biaxSteps.push(
          step({
            id: 'biax-NRd', title: 'Axial resistance for the exponent', refs: [ec2('5.8.9(4)', { expression: '5.39' })],
            latexSymbolic: 'N_{Rd} = A_c f_{cd} + A_s f_{yd}',
            latexSubstituted: `N_{Rd} = (${Ac} \\times ${texNum(fcd, 2)} + ${texNum(AsProv, 0)} \\times ${texNum(fyd, 1)}) \\times 10^{-3}`,
            result: q('N_{Rd}', NRd / 1e3, 'kN', 0),
          }),
          step({
            id: 'biax-a', title: 'Exponent a', refs: [ec2('5.8.9(4)', { expression: '5.39' })],
            parts: [{ latexSymbolic: 'N_{Ed}/N_{Rd}', latexSubstituted: `N_{Ed}/N_{Rd} = ${texNum(input.NEd, 0)}/${texNum(NRd / 1e3, 0)}`, result: q('N_{Ed}/N_{Rd}', nRatio, '', 3) }],
            result: q('a', a, '', 3),
            note: 'Rectangular section: a = 1.0 at N_Ed/N_Rd = 0.1, 1.5 at 0.7 and 2.0 at 1.0, interpolated linearly.',
          }),
          step({
            id: 'biax-check', title: 'Biaxial bending check', refs: [ec2('5.8.9(4)', { expression: '5.39' })],
            latexSymbolic: 'U_{biax} = (M_{Edz}/M_{Rdz})^a + (M_{Edy}/M_{Rdy})^a',
            latexSubstituted: `U_{biax} = (${kNm(gov.Mz)}/${kNm(axes.z.MRd)})^{${texNum(a, 3)}} + (${kNm(gov.My)}/${kNm(axes.y.MRd)})^{${texNum(a, 3)}}`,
            result: q('U_{biax}', gov.value, '', 3),
            compare: { latexSymbolic: 'U_{biax} \\le 1.0', latexSubstituted: `${texNum(gov.value, 3)} ${gov.value <= 1 ? '\\le' : '>'} 1.0` },
            status: gov.value <= 1 + 1e-9 ? 'pass' : 'fail',
          }),
        );
        checks.push(makeCheck('biaxial', 'Biaxial bending (5.39)', q('U_{biax}', gov.value, '', 3), q('1', 1, '', 2), [ec2('5.8.9(4)', { expression: '5.39' })]));
      } else
        biaxSteps.push(step({ id: 'biax-none', title: 'No biaxial check needed', refs: [ec2('5.8.9(3)')], status: 'info', note: 'Both conditions of (5.38) are met in each imperfection direction, so the separate designs about z and y are enough.' }));
    } else
      biaxSteps.push(step({ id: 'biax-none', title: 'Biaxial bending not checked', refs: [ec2('5.8.9(1)')], status: 'info', note: 'The section cannot carry N_Ed, so there is no moment resistance to check.' }));

    // ---------- detailing (9.5) ----------
    const sp = linkSpacing({ phiMin: dia, b, h, phiMax: dia });
    const s = manual?.link.spacing ?? sp.value.spacing;
    const sEnd = Math.min(s, sp.value.spacingEnd);
    const spacingOk = s <= sp.value.sclTmax + 1e-9;
    if (manual) {
      sp.steps[0] = {
        ...sp.steps[0],
        compare: { latexSymbolic: 's_{cl} \\le s_{cl,tmax}', latexSubstituted: `${s} ${spacingOk ? '\\le' : '>'} ${texNum(sp.value.sclTmax, 0)}\\ \\text{mm}` },
        status: spacingOk ? 'pass' : 'fail',
        note: `φ_min is the smallest longitudinal bar, b_min the smaller side of the column. Links entered at ${s} mm.`,
      };
      sp.steps[1] = { ...sp.steps[1], note: `${sp.steps[1].note!.replace(/Links at \d+ mm there\.$/, '')}Links at ${sEnd} mm there.` };
    }
    const tMin = Math.max(6, dia / 4);
    const tOk = linkDia >= tMin - 1e-9;
    const phiOk = dia >= p.phiMinColumn;
    const anc = anchorage({ dia, fctd, sigmaSd: fyd, goodBond: true });
    const lap = lapLength({ dia, lbRqd: anc.value.lbRqd, alpha6: 1.5 });
    const L = limits.steps.map((x) => ({ ...x }));
    const minOk = AsProv >= AsMin - 1e-6;
    const maxOk = AsProv <= AsMax + 1e-6;
    const lapOk = 2 * AsProv <= AsMaxLap + 1e-6;
    L[0].compare = { latexSymbolic: 'A_{s,prov} \\ge A_{s,min}', latexSubstituted: `${texNum(AsProv, 0)} ${minOk ? '\\ge' : '<'} ${texNum(AsMin, 0)}\\ \\text{mm}^2` };
    L[0].status = minOk ? 'pass' : 'fail';
    L[1].compare = { latexSymbolic: 'A_{s,prov} \\le A_{s,max}', latexSubstituted: `${texNum(AsProv, 0)} ${maxOk ? '\\le' : '>'} ${texNum(AsMax, 0)}\\ \\text{mm}^2` };
    L[1].status = maxOk ? 'pass' : 'fail';
    L[2].compare = { latexSymbolic: '2A_{s,prov} \\le A_{s,max,lap}', latexSubstituted: `${texNum(2 * AsProv, 0)} ${lapOk ? '\\le' : '>'} ${texNum(AsMaxLap, 0)}\\ \\text{mm}^2` };
    L[2].status = lapOk ? 'pass' : 'fail';
    checks.push(
      makeCheck('as-min', 'Minimum longitudinal steel', q('A_{s,min}', AsMin, 'mm²', 0), q('A_{s,prov}', AsProv, 'mm²', 0), [ec2('9.5.2(2)', { expression: '9.12N' })]),
      makeCheck('as-max', 'Maximum longitudinal steel', q('A_{s,prov}', AsProv, 'mm²', 0), q('A_{s,max}', AsMax, 'mm²', 0), [ec2('9.5.2(3)')]),
      makeCheck('as-max-lap', 'Maximum steel at laps', q('2A_{s,prov}', 2 * AsProv, 'mm²', 0), q('A_{s,max,lap}', AsMaxLap, 'mm²', 0), [ec2('9.5.2(3)')]),
    );
    const lapZone = dia > 14 ? Math.max(sp.value.endZone, lap.value.l0) : sp.value.endZone;
    const detailSteps: Step[] = [
      step({
        id: 'phi-min', title: 'Smallest longitudinal bar', refs: [ec2('9.5.2(1)')],
        compare: { latexSymbolic: '\\phi \\ge \\phi_{min}', latexSubstituted: `${dia} ${phiOk ? '\\ge' : '<'} ${p.phiMinColumn}\\ \\text{mm}` },
        status: phiOk ? 'pass' : 'fail',
        ndp: ndpBadge(p, 'phiMinColumn', '\\phi_{min}', `${p.phiMinColumn} mm`),
      }),
      ...L,
      step({
        id: 'link-dia', title: 'Link diameter', refs: [ec2('9.5.3(1)')],
        parts: [{ latexSymbolic: '\\phi_{max}/4', latexSubstituted: `\\phi_{max}/4 = ${dia}/4`, result: q('\\phi_{max}/4', dia / 4, 'mm', 1) }],
        latexSymbolic: '\\phi_{t,min} = \\max(6;\\ \\phi_{max}/4)', latexSubstituted: `\\phi_{t,min} = \\max(6;\\ ${texNum(dia / 4, 1)})`,
        result: q('\\phi_{t,min}', tMin, 'mm', 1),
        compare: { latexSymbolic: '\\phi_t \\ge \\phi_{t,min}', latexSubstituted: `${linkDia} ${tOk ? '\\ge' : '<'} ${texNum(tMin, 1)}\\ \\text{mm}` },
        status: tOk ? 'pass' : 'fail',
      }),
      ...sp.steps,
      step({
        id: 'ties', title: 'Bars held by links and ties', refs: [ec2('9.5.3(6)')], status: 'info',
        note: `Each corner bar sits in a corner of the link. ${ties.ties
          ? `${ties.ties} cross-tie${ties.ties > 1 ? 's' : ''} hold${ties.ties > 1 ? '' : 's'} the middle bars, so that no bar is more than 150 mm from a held bar.`
          : 'No middle bar is more than 150 mm from a held bar, so no ties are needed.'}`,
      }),
      ...anc.steps.filter((x) => x.id !== 'lbd'),
      ...lap.steps,
      step({
        id: 'links-summary', title: 'Links provided', refs: [ec2('9.5.3(4)')], status: 'info',
        note: `H${linkDia} links at ${s} mm, closed to ${sEnd} mm over ${sp.value.endZone} mm at the top and over ${texNum(lapZone, 0)} mm at the bottom${dia > 14 ? ' (the end zone and the lap)' : ''}${ties.ties ? `, with ${ties.ties} cross-tie${ties.ties > 1 ? 's' : ''} at every link` : ''}. Bars lapped at the bottom over ${texNum(lap.value.l0, 0)} mm.`,
      }),
    ];

    const groups: StepGroup[] = [
      { id: 'materials', title: 'Materials', steps: mat.steps },
      { id: 'cover', title: 'Durability and cover', steps: coverSteps },
      { id: 'actions', title: 'Actions and creep', steps: actionSteps },
      { id: 'bars', title: 'Bars and section', steps: barSteps },
      ...axisGroups,
      { id: 'biaxial', title: 'Biaxial bending', steps: biaxSteps },
      { id: 'detailing', title: 'Detailing', steps: detailSteps },
    ];
    if (input.na === 'custom' && input.customNa) groups.unshift(customValuesGroup(input.customNa, 'A', 'column'));
    const stepFails = groups.some((g) => g.steps.some((x) => x.status === 'fail'));
    const worst = Math.max(...checks.map((k) => (Number.isFinite(k.utilisation) ? k.utilisation : 10)), stepFails ? 2 : 0);
    const ok = !stepFails && checks.every((k) => k.status === 'pass');
    const at = pos.map((x, k) => ({ ...x, restrained: ties.restrained[k] }));
    return {
      cand, groups, checks, axes, biaxial, worst, ok,
      layout: {
        b, h, l, cnom,
        bars: { dia, nb, nh, n, AsProv, at },
        link: { dia: linkDia, spacing: s, spacingEnd: sEnd, endZone: sp.value.endZone, bottomZone: lapZone, ties: ties.ties },
        lap: lap.value.l0,
      },
    };
  }

  // ---------- choose the bars ----------
  let chosen: Evaluation;
  let message: string | undefined;
  if (manual) chosen = evaluate({ dia: manual.dia, nb: manual.nb, nh: manual.nh, linkDia: manual.link.dia, linkSpacing: manual.link.spacing }, true);
  else {
    const zFirst = Math.abs(input.moments.z.top) + Math.abs(input.moments.z.bottom) >= (Math.abs(input.moments.y.top) + Math.abs(input.moments.y.bottom)) * (h / b);
    const cands: (Cand & { As: number; n: number })[] = [];
    for (const dia of COLUMN_DIAMETERS.filter((d) => d >= p.phiMinColumn))
      for (let nb = 2; nb <= 12; nb++)
        for (let nh = 2; nh <= 12; nh++) {
          const n = 2 * nb + 2 * nh - 4;
          const linkDia = linkDiameter(dia);
          // a quick fit test with the smallest likely cover; the full check repeats it with the real cover
          const g = clearGaps({ b, h, side: 20 + linkDia, dia, nb, nh });
          if (Math.min(g.gapB, g.gapH) < minClearSpacing(dia, input.aggregate, p)) continue;
          cands.push({ dia, nb, nh, linkDia, n, As: n * barArea(dia) });
        }
    cands.sort((x, y) => x.As - y.As || x.n - y.n || (zFirst ? y.nb - x.nb : y.nh - x.nh));
    const inRange = cands.filter((k) => k.As >= AsMin - 1e-6 && k.As <= AsMax + 1e-6);
    let best: Evaluation | null = null;
    let found: Evaluation | null = null;
    for (const k of inRange.length ? inRange : cands) {
      const e = evaluate(k, false);
      if (e.ok) { found = e; break; }
      if (!best || e.worst < best.worst) best = e;
    }
    if (found) chosen = evaluate(found.cand, true);
    else {
      const fallback = best?.cand ?? { dia: 16, nb: 2, nh: 2, linkDia: 8 };
      chosen = evaluate(fallback, true);
      message = `No bar arrangement up to H${COLUMN_DIAMETERS[COLUMN_DIAMETERS.length - 1]}, 12 bars per face, passes every check: increase the column size or the concrete class. The sheet shows the closest arrangement, ${chosen.layout.bars.n}H${chosen.layout.bars.dia}.`;
    }
  }

  const v = verdict(chosen.groups, chosen.checks, true);
  return {
    kind: 'column', input, profileLabel: profileLabel(input),
    status: v.status, message: v.status === 'fail' ? message ?? v.message : undefined,
    groups: chosen.groups, checks: chosen.checks, axes: chosen.axes, biaxial: chosen.biaxial,
    layout: chosen.layout, docs: columnDocs(input.na), warnings: [],
  };
}

/** The main bars sit φ_t inside the links: check their own bond cover, and say why c_nom was raised if it was. */
function coverMainStep(a: { cnomLink: number; linkDia: number; barDia: number; cminMain: number; dev: number; cnom: number }): Step {
  const main = a.cnom + a.linkDia;
  const ok = main >= a.cminMain + a.dev - 1e-9;
  const raised = a.cnom > a.cnomLink + 1e-9;
  const w: Working = { latexSymbolic: 'c_{main} \\ge c_{min,b} + \\Delta c_{dev}', latexSubstituted: `${texNum(main, 0)} ${ok ? '\\ge' : '<'} ${a.cminMain} + ${a.dev} = ${a.cminMain + a.dev}\\ \\text{mm}` };
  return step({
    id: 'cover-main', title: `Cover to the main bars (H${a.barDia})`, refs: [ec2('4.4.1.2(3)', { table: '4.2' }), ec2('4.4.1.3(1)P')],
    latexSymbolic: 'c_{main} = c_{nom} + \\phi_t',
    latexSubstituted: `c_{main} = ${texNum(a.cnom, 0)} + ${a.linkDia}`,
    result: q('c_{main}', main, 'mm', 0),
    compare: w,
    status: ok ? 'pass' : 'fail',
    note: raised
      ? `The links alone need c_nom = ${fmt(a.cnomLink, 0)} mm, but the main bars need more: c_nom is raised to ${fmt(a.cnom, 0)} mm so that c_nom + φ_t = c_min,b + Δc_dev.`
      : `c_nom = ${fmt(a.cnom, 0)} mm is to the links; the main bars sit φ_t = ${a.linkDia} mm further in, which covers their bond requirement c_min,b = φ = ${a.cminMain} mm.`,
  });
}
