// VE: EC2-6.2.2(6) 6.6N/6.5, EC2-6.2.3 6.7N/6.8/6.9/6.12, EC2-9.2.2 9.4/9.5N/9.6N/9.8N, NDP-SL-9.2.2(8)
// Beam shear: V_Rd,c first; where links are needed, the variable strut inclination method with cot θ = 2.5
// when the struts allow it, otherwise θ from V_Ed = V_Rd,max, and a failure when cot θ would fall below 1.
import { barArea } from '../design/bars';
import { shearNoLinks } from '../design/shear';
import { ndpBadge } from '../ndp';
import type { NdpProfile } from '../ndp/types';
import { fmt, texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Ref, Step, Working } from '../report/types';
import { LINK_DIAMETERS } from './validate';

export interface LinkDesign {
  VRdc: number;
  /** V_Ed at d exceeds V_Rd,c */
  needs: boolean;
  cotTheta: number;
  /** V_Rd,max at the cot θ used, N */
  VRdmax: number;
  /** mm²/mm */
  AswsReq: number;
  AswsMin: number;
  slMax: number;
  stMax: number;
  link: { dia: number; legs: number; spacing: number };
  /** N (0 when only minimum links are needed) */
  VRds: number;
  ok: boolean;
  reason?: string;
}

const ec2 = (clause: string, expression?: string): Ref => ({ doc: 'EN1992-1-1', clause, ...(expression ? { expression } : {}) });
const kN = (v: number) => texNum(v / 1000, 2);

/** Centre lines of the link legs across a web: outer legs at c_nom + φ_w/2 from each face, inner legs evenly between. */
export function legPositions(bw: number, cnom: number, linkDia: number, legs: number): number[] {
  const a = cnom + linkDia / 2;
  const b = bw - a;
  return Array.from({ length: legs }, (_, i) => a + ((b - a) * i) / (legs - 1));
}

function barPositions(bw: number, cnom: number, linkDia: number, n: number, dia: number): number[] {
  const a = cnom + linkDia + dia / 2;
  const b = bw - a;
  return n === 1 ? [bw / 2] : Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
}

export function designLinks(
  a: {
    /** V_Ed at d from the face (links), and at the face (struts, 6.5), N */
    VEd: number; VEdFace: number;
    bw: number; d: number; fck: number; fcd: number; fyk: number; gammaS: number; AsL: number; gammaC: number;
    /** nominal cover to the links, mm, and the outer layer of each face's tension bars (for the leg spacing) */
    cnom: number; bars: { perLayer: number; dia: number } | { perLayer: number; dia: number }[];
    manual?: { dia: number; legs: number; spacing: number };
    /** a further cap on the spacing along the beam, e.g. 15φ of compression bars (9.2.1.2(3)) */
    maxSpacing?: { s: number; why: string };
  },
  p: NdpProfile,
): Calc<LinkDesign> {
  const { VEd, VEdFace, bw, d, fck, fcd, fyk, gammaS } = a;
  const vc = shearNoLinks({ VEd, bw, d, AsL: a.AsL, fck, gammaC: a.gammaC, basis: 'member' }, p);
  const VRdc = vc.value.VRdc;
  const needs = VEd > VRdc + 1e-9;
  const steps: Step[] = vc.steps.filter((s) => s.id !== 'shear-check');
  steps.push(step({
    id: 'links-needed', title: 'Are designed links needed?', refs: [ec2('6.2.1(4)'), ec2('6.2.1(5)')],
    compare: { latexSymbolic: needs ? 'V_{Ed} > V_{Rd,c}' : 'V_{Ed} \\le V_{Rd,c}', latexSubstituted: `${kN(VEd)} ${needs ? '>' : '\\le'} ${kN(VRdc)}\\ \\text{kN}` },
    status: 'info',
    note: needs
      ? 'V_Ed (at d from the face of the support) exceeds V_Rd,c: links are designed for it (6.2.3).'
      : 'V_Ed (at d from the face of the support) is within V_Rd,c: the minimum links of 9.2.2 are provided.',
  }));

  const nu = p.nu(fck);
  const z = 0.9 * d;
  const fywd = fyk / gammaS;
  const [cotMin, cotMax] = p.cotThetaRange;
  const crush = (cot: number) => (bw * z * nu * fcd) / (cot + 1 / cot);
  const nuBadge = ndpBadge(p, 'nu', '\\nu', '0.6(1 − f_ck/250)');
  const strutRefs = [ec2('6.2.3(3)', '6.9'), ec2('6.2.3(2)', '6.7N')];
  steps.push(
    step({
      id: 'nu', title: 'Strength reduction factor for concrete cracked in shear', refs: [ec2('6.2.2(6)', '6.6N')],
      latexSymbolic: '\\nu = 0.6\\,(1 - f_{ck}/250)',
      latexSubstituted: `\\nu = 0.6 \\times (1 - ${fck}/250)`,
      result: { symbol: '\\nu', value: nu, unit: '', digits: 3 },
      ndp: nuBadge,
      note: 'ν₁ = ν and α_cw = 1 (no prestress, no axial force).',
    }),
    step({
      id: 'z-shear', title: 'Lever arm for shear', refs: [ec2('6.2.3(1)')],
      latexSymbolic: 'z = 0.9\\,d',
      latexSubstituted: `z = 0.9 \\times ${d}`,
      result: { symbol: 'z', value: z, unit: 'mm', digits: 1 },
    }),
  );
  const max25 = crush(cotMax);
  steps.push(step({
    id: 'VRdmax', title: `Strut resistance with cot θ = ${cotMax}`, refs: strutRefs,
    latexSymbolic: 'V_{Rd,max} = \\dfrac{\\alpha_{cw} b_w z\\,\\nu_1 f_{cd}}{\\cot\\theta + \\tan\\theta}',
    latexSubstituted: `V_{Rd,max} = \\dfrac{1.0 \\times ${bw} \\times ${texNum(z, 1)} \\times ${texNum(nu, 3)} \\times ${texNum(fcd, 2)}}{${cotMax} + ${texNum(1 / cotMax, 2)}}`,
    result: { symbol: 'V_{Rd,max}', value: max25 / 1000, unit: 'kN', digits: 2 },
    compare: { latexSymbolic: VEdFace <= max25 ? 'V_{Ed} \\le V_{Rd,max}' : 'V_{Ed} > V_{Rd,max}', latexSubstituted: `${kN(VEdFace)} ${VEdFace <= max25 ? '\\le' : '>'} ${kN(max25)}\\ \\text{kN}` },
    status: 'info',
    ndp: ndpBadge(p, 'cotThetaRange', '\\cot\\theta', `${cotMin} to ${cotMax}`),
    note: VEdFace <= max25
      ? `V_Ed at the face is within V_Rd,max, so the flattest strut, cot θ = ${cotMax}, is used (fewest links).`
      : 'V_Ed at the face exceeds V_Rd,max at the flattest strut: θ is found from V_Ed = V_Rd,max.',
  }));

  let cotTheta = cotMax;
  let VRdmax = max25;
  const fail = (reason: string, extra: Partial<LinkDesign> = {}): Calc<LinkDesign> => ({
    value: { VRdc, needs, cotTheta: cotMin, VRdmax, AswsReq: 0, AswsMin: 0, slMax: 0.75 * d, stMax: 0, link: { dia: 8, legs: 2, spacing: Math.floor((0.75 * d) / 25) * 25 }, VRds: 0, ok: false, reason, ...extra },
    steps,
  });
  if (VEdFace > max25) {
    const s2t = (2 * VEdFace) / (bw * z * nu * fcd);
    const max1 = crush(cotMin);
    if (s2t > 1 + 1e-12) {
      const reason = `V_Ed = ${fmt(VEdFace / 1000, 1)} kN at the face exceeds V_Rd,max = ${fmt(max1 / 1000, 1)} kN with cot θ = ${cotMin}: cot θ would be below ${cotMin} (6.7N) and the web would crush — widen the web or deepen the beam.`;
      steps.push(step({
        id: 'VRdmax-1', title: `Strut resistance with cot θ = ${cotMin}`, refs: strutRefs,
        latexSymbolic: 'V_{Rd,max} = \\dfrac{\\alpha_{cw} b_w z\\,\\nu_1 f_{cd}}{\\cot\\theta + \\tan\\theta}',
        latexSubstituted: `V_{Rd,max} = \\dfrac{1.0 \\times ${bw} \\times ${texNum(z, 1)} \\times ${texNum(nu, 3)} \\times ${texNum(fcd, 2)}}{${cotMin} + ${cotMin}}`,
        result: { symbol: 'V_{Rd,max}', value: max1 / 1000, unit: 'kN', digits: 2 },
        compare: { latexSymbolic: 'V_{Ed} > V_{Rd,max}', latexSubstituted: `${kN(VEdFace)} > ${kN(max1)}\\ \\text{kN}` },
        status: 'fail', note: reason,
      }));
      return fail(reason, { VRdmax: max1 });
    }
    const theta = Math.asin(Math.min(s2t, 1)) / 2;
    cotTheta = Math.max(cotMin, 1 / Math.tan(theta));
    VRdmax = crush(cotTheta);
    const deg = (theta * 180) / Math.PI;
    steps.push(step({
      id: 'theta', title: 'Strut angle from V_Ed = V_Rd,max', refs: strutRefs,
      parts: [
        {
          latexSymbolic: '\\sin 2\\theta = \\dfrac{2 V_{Ed}}{\\alpha_{cw} b_w z\\,\\nu_1 f_{cd}}',
          latexSubstituted: `\\sin 2\\theta = \\dfrac{2 \\times ${texNum(VEdFace, 0)}}{1.0 \\times ${bw} \\times ${texNum(z, 1)} \\times ${texNum(nu, 3)} \\times ${texNum(fcd, 2)}}`,
          result: { symbol: '\\sin 2\\theta', value: s2t, unit: '', digits: 4 },
        },
        { latexSymbolic: '\\theta = \\tfrac{1}{2}\\sin^{-1}(\\sin 2\\theta)', latexSubstituted: `\\theta = 0.5 \\times \\sin^{-1}(${texNum(s2t, 4)})`, result: { symbol: '\\theta', value: deg, unit: '°', digits: 2 } },
      ],
      latexSymbolic: '\\cot\\theta = 1/\\tan\\theta',
      latexSubstituted: `\\cot\\theta = 1/\\tan ${texNum(deg, 2)}^\\circ`,
      result: { symbol: '\\cot\\theta', value: cotTheta, unit: '', digits: 3 },
      compare: { latexSymbolic: `${cotMin} \\le \\cot\\theta \\le ${cotMax}`, latexSubstituted: `${cotMin} \\le ${texNum(cotTheta, 3)} \\le ${cotMax}` },
      status: 'pass',
      note: '(6.9) with cot θ + tan θ = 2/sin 2θ, solved for θ with V_Rd,max = V_Ed at the face.',
    }));
  }

  // ---------- link areas and spacings ----------
  const AswsReq = needs ? VEd / (z * fywd * cotTheta) : 0;
  const rhoW = p.rhoWMin(fck, fyk);
  const AswsMin = rhoW * bw;
  const slMax = 0.75 * d;
  const sri = p.linkLegRule === 'sri-lanka';
  const stMax = sri ? Math.min(400, d) : Math.min(0.75 * d, 600);
  if (needs)
    steps.push(step({
      id: 'Asw-s-req', title: 'Links required for V_Ed', refs: [ec2('6.2.3(3)', '6.8')],
      parts: [{ latexSymbolic: 'f_{ywd} = f_{yk}/\\gamma_S', latexSubstituted: `f_{ywd} = ${fyk}/${gammaS}`, result: { symbol: 'f_{ywd}', value: fywd, unit: 'MPa', digits: 1 } }],
      latexSymbolic: '\\dfrac{A_{sw}}{s} = \\dfrac{V_{Ed}}{z\\,f_{ywd} \\cot\\theta}',
      latexSubstituted: `\\dfrac{A_{sw}}{s} = \\dfrac{${texNum(VEd, 0)}}{${texNum(z, 1)} \\times ${texNum(fywd, 1)} \\times ${texNum(cotTheta, 3)}}`,
      result: { symbol: '\\dfrac{A_{sw}}{s}', value: AswsReq, unit: 'mm²/mm', digits: 3 },
      note: 'From (6.8) with V_Rd,s = V_Ed; V_Ed is taken at d from the face of the support (6.2.1(8), uniform load).',
    }));
  steps.push(
    step({
      id: 'Asw-s-min', title: 'Minimum links', refs: [ec2('9.2.2(5)', '9.5N'), ec2('9.2.2(5)', '9.4')],
      parts: [{
        latexSymbolic: '\\rho_{w,min} = \\dfrac{0.08\\sqrt{f_{ck}}}{f_{yk}}',
        latexSubstituted: `\\rho_{w,min} = \\dfrac{0.08 \\times \\sqrt{${fck}}}{${fyk}}`,
        result: { symbol: '\\rho_{w,min}', value: rhoW, unit: '', digits: 5 },
      }],
      latexSymbolic: '\\left(\\dfrac{A_{sw}}{s}\\right)_{min} = \\rho_{w,min}\\,b_w \\sin\\alpha',
      latexSubstituted: `\\left(\\dfrac{A_{sw}}{s}\\right)_{min} = ${texNum(rhoW, 5)} \\times ${bw} \\times 1.0`,
      result: { symbol: '\\left(\\dfrac{A_{sw}}{s}\\right)_{min}', value: AswsMin, unit: 'mm²/mm', digits: 3 },
      ndp: ndpBadge(p, 'rhoWMin', '\\rho_{w,min}', '0.08√f_ck / f_yk'),
      note: 'Vertical links: α = 90°, sin α = 1.',
    }),
    step({
      id: 'sl-max', title: 'Maximum spacing of links along the beam', refs: [ec2('9.2.2(6)', '9.6N')],
      latexSymbolic: 's_{l,max} = 0.75\\,d\\,(1 + \\cot\\alpha)',
      latexSubstituted: `s_{l,max} = 0.75 \\times ${d} \\times (1 + 0)`,
      result: { symbol: 's_{l,max}', value: slMax, unit: 'mm', digits: 1 },
      ndp: ndpBadge(p, 'slMax', 's_{l,max}', '0.75d(1 + cot α)'),
    }),
  );

  // legs: the fewest (2 or 4) that meet the transverse rule, for the tension bars of every face
  const layers = Array.isArray(a.bars) ? a.bars : [a.bars];
  const farthest = (dia: number, at: number[]) =>
    Math.max(...layers.flatMap((ly) => barPositions(bw, a.cnom, dia, ly.perLayer, ly.dia)).map((x) => Math.min(...at.map((l) => Math.abs(l - x)))));
  const legsFor = (dia: number) => {
    for (const legs of [2, 4]) {
      const at = legPositions(bw, a.cnom, dia, legs);
      const st = (at[legs - 1] - at[0]) / (legs - 1);
      const far = farthest(dia, at);
      if (st <= stMax + 1e-9 && (!sri || far <= 150 + 1e-9)) return { legs, st, far, ok: true };
    }
    const at = legPositions(bw, a.cnom, dia, 4);
    return { legs: 4, st: (at[3] - at[0]) / 3, far: 0, ok: false };
  };
  const need = Math.max(AswsReq, AswsMin);
  let link: { dia: number; legs: number; spacing: number };
  if (a.manual) link = { ...a.manual };
  else {
    const options = LINK_DIAMETERS.map((dia) => {
      const legs = legsFor(dia).legs;
      const sReq = (legs * barArea(dia)) / need;
      return { dia, legs, spacing: Math.floor(Math.min(sReq, slMax, a.maxSpacing?.s ?? Infinity) / 25 + 1e-9) * 25 };
    }).filter((o) => o.spacing >= 75);
    link = options.find((o) => o.spacing >= 100) ?? options.sort((x, y) => y.spacing - x.spacing)[0] ?? { dia: 12, legs: 4, spacing: 75 };
  }
  const legCheck = (() => {
    const at = legPositions(bw, a.cnom, link.dia, link.legs);
    const st = link.legs > 1 ? (at[link.legs - 1] - at[0]) / (link.legs - 1) : bw;
    const far = farthest(link.dia, at);
    return { st, far, ok: st <= stMax + 1e-9 && (!sri || far <= 150 + 1e-9) };
  })();
  steps.push(step({
    id: 'st-max', title: 'Spacing of the link legs across the beam', refs: [ec2('9.2.2(8)', '9.8N')],
    latexSymbolic: sri ? 's_{t,max} = \\min(400;\\ d)' : 's_{t,max} = \\min(0.75\\,d;\\ 600)',
    latexSubstituted: sri ? `s_{t,max} = \\min(400;\\ ${d})` : `s_{t,max} = \\min(0.75 \\times ${d};\\ 600) = \\min(${texNum(0.75 * d, 1)};\\ 600)`,
    result: { symbol: 's_{t,max}', value: stMax, unit: 'mm', digits: 1 },
    compare: { latexSymbolic: 's_t \\le s_{t,max}', latexSubstituted: `${texNum(legCheck.st, 0)} ${legCheck.st <= stMax + 1e-9 ? '\\le' : '>'} ${texNum(stMax, 1)}\\ \\text{mm}` },
    status: legCheck.ok ? 'pass' : 'fail',
    ndp: ndpBadge(p, 'linkLegRule', 's_{t,max}', sri ? '≤ 400 mm and ≤ d' : '0.75d ≤ 600 mm'),
    note: `${link.legs} legs, ${texNum(legCheck.st, 0)} mm apart.`
      + (sri ? ` Sri Lanka NA: no tension bar more than 150 mm from a leg — the farthest bar is ${fmt(legCheck.far, 0)} mm from one.` : ''),
  }));

  const Asw = link.legs * barArea(link.dia);
  const prov = Asw / link.spacing;
  const enough = prov >= need - 1e-9;
  const spaced = link.spacing <= slMax + 1e-9;
  const mark = `\\text{H${link.dia} @ ${link.spacing}, ${link.legs} legs}`;
  steps.push(step({
    id: 'links', title: a.manual ? 'Links entered' : 'Links provided', refs: [ec2('9.2.2(5)'), ec2('9.2.2(6)')],
    parts: [
      { latexSymbolic: 'A_{sw} = n_{legs}\\,\\pi\\phi_w^2/4', latexSubstituted: `A_{sw} = ${link.legs} \\times \\pi \\times ${link.dia}^2/4`, result: { symbol: 'A_{sw}', value: Asw, unit: 'mm²', digits: 1 } },
      ...(a.manual ? [] : [{
        latexSymbolic: 's_{req} = \\dfrac{A_{sw}}{\\max(A_{sw}/s;\\ (A_{sw}/s)_{min})}',
        latexSubstituted: `s_{req} = \\dfrac{${texNum(Asw, 1)}}{\\max(${texNum(AswsReq, 3)};\\ ${texNum(AswsMin, 3)})} = \\dfrac{${texNum(Asw, 1)}}{${texNum(need, 3)}}`,
        result: { symbol: 's_{req}', value: Asw / need, unit: 'mm', digits: 1 },
      } as Working]),
    ],
    latexSymbolic: '\\left(\\dfrac{A_{sw}}{s}\\right)_{prov} = \\dfrac{A_{sw}}{s}',
    latexSubstituted: `\\left(\\dfrac{A_{sw}}{s}\\right)_{prov} = \\dfrac{${texNum(Asw, 1)}}{${link.spacing}}`,
    result: { symbol: mark, value: prov, unit: 'mm²/mm', digits: 3 },
    compare: {
      latexSymbolic: '\\left(\\dfrac{A_{sw}}{s}\\right)_{prov} \\ge \\max\\left(\\dfrac{A_{sw}}{s};\\ \\left(\\dfrac{A_{sw}}{s}\\right)_{min}\\right)',
      latexSubstituted: `${texNum(prov, 3)} ${enough ? '\\ge' : '<'} \\max(${texNum(AswsReq, 3)};\\ ${texNum(AswsMin, 3)})\\ \\text{mm}^2/\\text{mm}`,
    },
    status: enough && spaced ? 'pass' : 'fail',
    note: (a.manual ? '' : `Spacing: s_req rounded down to 25 mm, not more than s_l,max = ${fmt(slMax, 1)} mm${a.maxSpacing ? ` and not more than ${fmt(a.maxSpacing.s, 0)} mm (${a.maxSpacing.why})` : ''}. `)
      + (spaced ? '' : `The spacing ${link.spacing} mm exceeds s_l,max = ${fmt(slMax, 1)} mm. `)
      + (enough ? '' : 'The links are too light for V_Ed.'),
  }));

  // (6.12): the links must not be so heavy that the struts crush first
  const aswMaxLhs = (Asw * fywd) / (bw * link.spacing);
  const aswMaxRhs = 0.5 * nu * fcd;
  const notTooMuch = aswMaxLhs <= aswMaxRhs + 1e-9;
  steps.push(step({
    id: 'Asw-max', title: 'Maximum effective link area', refs: [ec2('6.2.3(3)', '6.12')],
    compare: {
      latexSymbolic: '\\dfrac{A_{sw} f_{ywd}}{b_w s} \\le \\tfrac{1}{2}\\alpha_{cw} \\nu_1 f_{cd}',
      latexSubstituted: `\\dfrac{${texNum(Asw, 1)} \\times ${texNum(fywd, 1)}}{${bw} \\times ${link.spacing}} = ${texNum(aswMaxLhs, 2)} ${notTooMuch ? '\\le' : '>'} ${texNum(aswMaxRhs, 2)}\\ \\text{MPa}`,
    },
    status: notTooMuch ? 'pass' : 'warn',
    note: notTooMuch ? undefined : 'Links beyond this area add no resistance; the check uses V_Rd,s as calculated (conservative only if (6.12) holds).',
  }));

  let VRds = 0;
  let resists = true;
  if (needs) {
    VRds = prov * z * fywd * cotTheta;
    resists = VEd <= VRds + 1e-6;
    steps.push(step({
      id: 'VRds', title: 'Shear resistance of the links', refs: [ec2('6.2.3(3)', '6.8')],
      latexSymbolic: 'V_{Rd,s} = \\dfrac{A_{sw}}{s}\\,z\\,f_{ywd} \\cot\\theta',
      latexSubstituted: `V_{Rd,s} = ${texNum(prov, 3)} \\times ${texNum(z, 1)} \\times ${texNum(fywd, 1)} \\times ${texNum(cotTheta, 3)}`,
      result: { symbol: 'V_{Rd,s}', value: VRds / 1000, unit: 'kN', digits: 2 },
      compare: { latexSymbolic: resists ? 'V_{Ed} \\le V_{Rd,s}' : 'V_{Ed} > V_{Rd,s}', latexSubstituted: `${kN(VEd)} ${resists ? '\\le' : '>'} ${kN(VRds)}\\ \\text{kN}` },
      status: resists ? 'pass' : 'fail',
    }));
  }

  // (6.5): web crushing at the face of the support
  const VEdMax = 0.5 * bw * d * nu * fcd;
  const crushes = VEdFace > VEdMax + 1e-6;
  steps.push(step({
    id: 'web-crushing', title: 'Web crushing at the face of the support', refs: [ec2('6.2.2(6)', '6.5')],
    parts: [{
      latexSymbolic: 'V_{Ed,max} = 0.5\\,b_w d\\,\\nu f_{cd}',
      latexSubstituted: `V_{Ed,max} = 0.5 \\times ${bw} \\times ${d} \\times ${texNum(nu, 3)} \\times ${texNum(fcd, 2)}`,
      result: { symbol: 'V_{Ed,max}', value: VEdMax / 1000, unit: 'kN', digits: 2 },
    }],
    compare: { latexSymbolic: crushes ? 'V_{Ed} > V_{Ed,max}' : 'V_{Ed} \\le V_{Ed,max}', latexSubstituted: `${kN(VEdFace)} ${crushes ? '>' : '\\le'} ${kN(VEdMax)}\\ \\text{kN}` },
    status: crushes ? 'fail' : 'pass',
    note: 'V_Ed here is the shear at the face of the support, without the reduction for loads near the support.',
  }));

  const ok = enough && spaced && legCheck.ok && resists && !crushes;
  const reason = ok
    ? undefined
    : crushes
      ? `V_Ed at the face exceeds 0.5 b_w d ν f_cd (6.5) — widen the web or deepen the beam.`
      : !resists || !enough
        ? `The links ${link.dia > 0 ? `H${link.dia} @ ${link.spacing}` : ''} are too light for V_Ed.`
        : !spaced
          ? `The link spacing exceeds s_l,max = ${fmt(slMax, 1)} mm.`
          : 'The link legs are too far apart across the beam (9.2.2(8)).';
  return { value: { VRdc, needs, cotTheta, VRdmax, AswsReq, AswsMin, slMax, stMax, link, VRds, ok, reason }, steps };
}
