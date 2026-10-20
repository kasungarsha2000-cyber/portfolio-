// VE: EC2-6.1, EC2-3.1.7-lambda-eta, NDP-EC2-5.5(4), EC2-3.2.7 (Figure 3.8)
// Beam bending: rectangular block in the flange (or a rectangle), block in the web of a T/L, and the doubly
// reinforced section with the neutral axis held at x_lim when x/d would exceed the ductility limit.
import { designFlexure } from '../design/flexure';
import type { Concrete } from '../materials/concrete';
import { ndpBadge } from '../ndp';
import type { NdpProfile } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Ref, Step, Working } from '../report/types';

export interface BeamFlexure {
  /** stress block depth λx, mm */
  a: number;
  x: number;
  xd: number;
  xdLimit: number;
  /** lever arm of the concrete force, mm */
  z: number;
  /** tension steel A_s1, mm² */
  AsReq: number;
  /** compression steel A_s2, mm² (0 when singly reinforced) */
  As2Req: number;
  /** stress in the compression steel, MPa */
  fsc: number;
  /** concrete compression force, N */
  Fc: number;
  doubly: boolean;
  blockInWeb: boolean;
  /** tension steel strain and yield strain, ‰ */
  epsS: number;
  epsYd: number;
  ok: boolean;
  reason?: string;
}

const ES = 200000;
const DEPTH = 'increase the beam depth';
const BLOCK_REFS: Ref[] = [{ doc: 'EN1992-1-1', clause: '3.1.7(3)', figure: '3.5' }, { doc: 'EN1992-1-1', clause: '6.1(2)P' }];
const STRAIN_REFS: Ref[] = [{ doc: 'EN1992-1-1', clause: '3.2.7(2)', figure: '3.8' }, { doc: 'EN1992-1-1', clause: '6.1(2)P' }];
const kNm = (v: number) => texNum(v / 1e6, 2);

/**
 * b = compression width (b_eff for a sagging flanged section, b_w otherwise); hf = flange depth in compression
 * (0 for a rectangle or a hogging section); d2 = depth of the compression bars.
 */
export function designBeamFlexure(
  a: { MEd: number; b: number; bw: number; hf: number; d: number; d2: number; fcd: number; fyd: number; c: Concrete; delta: number },
  p: NdpProfile,
): Calc<BeamFlexure> {
  const { b, bw, d, d2, fcd, fyd, c, delta } = a;
  const { lambda, eta, ecu2 } = c;
  const k1 = p.redistribution.k1;
  const k2 = p.redistribution.k2(ecu2);
  const xdLimit = (delta - k1) / k2;
  const epsYd = (fyd / ES) * 1000;
  const M = a.MEd > 1e-6 ? a.MEd : 0;
  const flanged = a.hf > 0 && b > bw + 1e-9;
  const hf = flanged ? a.hf : 0;
  const ef = eta * fcd;
  const ef$ = `${eta} \\times ${texNum(fcd, 2)}`;
  const steps: Step[] = [
    step({ id: 'MEd', title: 'Design bending moment', refs: [], result: { symbol: 'M_{Ed}', value: M / 1e6, unit: 'kNm', digits: 2 }, status: 'info' }),
  ];
  const none = { a: 0, x: 0, xd: 0, xdLimit, z: d, AsReq: 0, As2Req: 0, fsc: 0, Fc: 0, doubly: false, blockInWeb: false, epsS: Infinity, epsYd, ok: true };
  if (M === 0) {
    steps.push(step({ id: 'no-moment', title: 'No bending moment of this sign', refs: [], status: 'info', note: 'Only the minimum reinforcement is needed.' }));
    return { value: none, steps };
  }

  // the flange outstands (b − b_w) h_f, fully stressed once the block is deeper than h_f
  const Mfo = ef * (b - bw) * hf * (d - hf / 2);
  let blockInWeb = false;
  if (flanged) {
    const Mf = ef * b * hf * (d - hf / 2);
    blockInWeb = M > Mf;
    steps.push(step({
      id: 'Mf', title: 'Moment resistance with the whole flange in compression', refs: BLOCK_REFS,
      latexSymbolic: 'M_f = \\eta f_{cd}\\,b_{eff} h_f (d - h_f/2)',
      latexSubstituted: `M_f = ${ef$} \\times ${b} \\times ${hf} \\times (${d} - ${hf}/2)`,
      result: { symbol: 'M_f', value: Mf / 1e6, unit: 'kNm', digits: 2 },
      compare: { latexSymbolic: blockInWeb ? 'M_{Ed} > M_f' : 'M_{Ed} \\le M_f', latexSubstituted: `${kNm(M)} ${blockInWeb ? '>' : '\\le'} ${kNm(Mf)}\\ \\text{kNm}` },
      status: 'info',
      note: blockInWeb
        ? 'The stress block extends below the flange into the web: the flange outstands and the web are taken separately.'
        : `The stress block lies within the flange, so the section acts as a rectangle of width b = b_eff = ${b} mm.`,
    }));
  }
  const mfoPart: Working = {
    latexSymbolic: 'M_{fo} = \\eta f_{cd}\\,(b_{eff} - b_w)\\,h_f (d - h_f/2)',
    latexSubstituted: `M_{fo} = ${ef$} \\times (${b} - ${bw}) \\times ${hf} \\times (${d} - ${hf}/2)`,
    result: { symbol: 'M_{fo}', value: Mfo / 1e6, unit: 'kNm', digits: 2 },
  };

  // ---------- singly reinforced trial ----------
  const width = blockInWeb ? bw : b;
  const Mweb = blockInWeb ? M - Mfo : M;
  const disc = d * d - (2 * Mweb) / (ef * width);
  const aTrial = disc >= 0 ? d - Math.sqrt(disc) : NaN;
  const xTrial = aTrial / lambda;
  const ductile = disc >= 0 && xTrial / d <= xdLimit + 1e-12;

  if (ductile && !blockInWeb) {
    // a rectangle (or the flange): the slab working, per member
    const r = designFlexure({ MEd: M, b, d, fcd, fyd, c, delta, basis: 'member' }, p);
    const more = r.steps.slice(1).map((s) => (s.id === 'a' && flanged ? { ...s, note: `${s.note} b = b_eff = ${b} mm.` } : s));
    const F = ef * b * r.value.a;
    return { value: { ...r.value, As2Req: 0, fsc: 0, Fc: F, doubly: false, blockInWeb: false }, steps: [...steps, ...more] };
  }

  const xStep = (x: number): Step => step({
    id: 'x', title: 'Neutral axis depth', refs: [{ doc: 'EN1992-1-1', clause: '3.1.7(3)', expression: '3.19' }],
    parts: [{ latexSymbolic: 'x = a/\\lambda', latexSubstituted: `x = ${texNum(x * lambda, 2)}/${lambda}`, result: { symbol: 'x', value: x, unit: 'mm', digits: 2 } }],
    latexSubstituted: `x/d = ${texNum(x, 2)}/${d}`,
    result: { symbol: 'x/d', value: x / d, unit: '', digits: 3 },
  });
  const limitPart: Working = {
    latexSymbolic: '(x/d)_{lim} = \\dfrac{\\delta - k_1}{k_2}',
    latexSubstituted: `(x/d)_{lim} = \\dfrac{${texNum(delta, 2)} - ${k1}}{${texNum(k2, 3)}}`,
    result: { symbol: '(x/d)_{lim}', value: xdLimit, unit: '', digits: 3 },
  };
  const limitRefs: Ref[] = [{ doc: 'EN1992-1-1', clause: '5.5(4)', expression: '5.10a' }];
  const badge = ndpBadge(p, 'redistribution', 'k_1,\\ k_2', `${k1}, ${texNum(k2, 3)}`);
  const strainStep = (x: number): { s: Step; epsS: number; yields: boolean } => {
    const epsS = ((ecu2 * (d - x)) / x) * 1000;
    const yields = epsS >= epsYd - 1e-9;
    return {
      epsS, yields,
      s: step({
        id: 'steel-strain', title: 'Strain in the tension steel', refs: STRAIN_REFS,
        parts: [{ latexSymbolic: '\\varepsilon_{yd} = f_{yd}/E_s', latexSubstituted: `\\varepsilon_{yd} = ${texNum(fyd, 1)}/${ES}`, result: { symbol: '\\varepsilon_{yd}', value: epsYd, unit: '‰', digits: 2 } }],
        latexSymbolic: '\\varepsilon_s = \\varepsilon_{cu2}\\,\\dfrac{d - x}{x}',
        latexSubstituted: `\\varepsilon_s = ${texNum(ecu2 * 1000, 1)} \\times \\dfrac{${d} - ${texNum(x, 2)}}{${texNum(x, 2)}}`,
        result: { symbol: '\\varepsilon_s', value: epsS, unit: '‰', digits: 2 },
        compare: { latexSymbolic: '\\varepsilon_s \\ge \\varepsilon_{yd}', latexSubstituted: `${texNum(epsS, 2)} ${yields ? '\\ge' : '<'} ${texNum(epsYd, 2)}\\ \\text{‰}` },
        status: yields ? 'pass' : 'fail',
        note: yields ? 'The tension steel yields, so f_yd can be used (E_s = 200 GPa).' : `The tension steel would not yield (ε_s < ε_yd) — ${DEPTH}.`,
      }),
    };
  };
  /** concrete force of a block of depth s, N, with its working */
  const force = (s: number, sym: string): { F: number; w: Working } => {
    const inWeb = flanged && s > hf;
    const F = inWeb ? ef * ((b - bw) * hf + bw * s) : ef * b * s;
    return {
      F,
      w: inWeb
        ? {
            latexSymbolic: `F_c = \\eta f_{cd}\\,[(b_{eff} - b_w)\\,h_f + b_w ${sym}]`,
            latexSubstituted: `F_c = ${ef$} \\times [(${b} - ${bw}) \\times ${hf} + ${bw} \\times ${texNum(s, 2)}]`,
            result: { symbol: 'F_c', value: F / 1000, unit: 'kN', digits: 1 },
          }
        : {
            latexSymbolic: `F_c = \\eta f_{cd}\\,b\\,${sym}`,
            latexSubstituted: `F_c = ${ef$} \\times ${b} \\times ${texNum(s, 2)}`,
            result: { symbol: 'F_c', value: F / 1000, unit: 'kN', digits: 1 },
          },
    };
  };
  const webEquilibrium: Working = { latexSymbolic: 'M_{Ed} = M_{fo} + \\eta f_{cd}\\,b_w a\\,(d - a/2)' };
  const aStep = (status?: 'info'): Step => step({
    id: 'a', title: 'Depth of the rectangular stress block, from moment equilibrium', refs: BLOCK_REFS,
    parts: blockInWeb ? [webEquilibrium, mfoPart] : [{ latexSymbolic: 'M_{Ed} = \\eta f_{cd}\\,b\\,a\\,(d - a/2)' }],
    latexSymbolic: blockInWeb ? 'a = d - \\sqrt{d^2 - \\dfrac{2 (M_{Ed} - M_{fo})}{\\eta f_{cd} b_w}}' : 'a = d - \\sqrt{d^2 - \\dfrac{2 M_{Ed}}{\\eta f_{cd} b}}',
    latexSubstituted: disc >= 0
      ? blockInWeb
        ? `a = ${d} - \\sqrt{${d}^2 - \\dfrac{2 \\times (${texNum(M, 0)} - ${texNum(Mfo, 0)})}{${ef$} \\times ${bw}}}`
        : `a = ${d} - \\sqrt{${d}^2 - \\dfrac{2 \\times ${texNum(M, 0)}}{${ef$} \\times ${width}}}`
      : undefined,
    result: disc >= 0 ? { symbol: 'a', value: aTrial, unit: 'mm', digits: 2 } : undefined,
    status,
    note: disc >= 0
      ? 'Taking moments about the tension steel and solving the quadratic for a.'
      : 'The quadratic has no real root: the concrete alone cannot develop M_Ed at this depth, so compression steel is needed.',
  });

  if (ductile) {
    // block in the web of a T or L, singly reinforced
    const { F, w } = force(aTrial, 'a');
    const st = strainStep(xTrial);
    const AsReq = F / fyd;
    steps.push(
      aStep(),
      xStep(xTrial),
      step({
        id: 'xd-limit', title: 'Ductility limit on x/d', refs: limitRefs, parts: [limitPart],
        compare: { latexSymbolic: 'x/d \\le (x/d)_{lim}', latexSubstituted: `${texNum(xTrial / d, 3)} \\le ${texNum(xdLimit, 3)}` },
        status: 'pass', ndp: badge, note: `δ = ${delta} (${delta === 1 ? 'no redistribution' : 'redistributed support moment'}).`,
      }),
      st.s,
      step({
        id: 'AsReq', title: 'Required tension reinforcement', refs: [{ doc: 'EN1992-1-1', clause: '6.1(2)P' }],
        parts: [w],
        latexSymbolic: 'A_{s,req} = \\dfrac{F_c}{f_{yd}}',
        latexSubstituted: `A_{s,req} = \\dfrac{${texNum(F, 0)}}{${texNum(fyd, 1)}}`,
        result: { symbol: 'A_{s,req}', value: AsReq, unit: 'mm²', digits: 2 },
        note: 'The steel force balances the concrete force in the flange outstands and the web.',
      }),
    );
    return {
      value: { a: aTrial, x: xTrial, xd: xTrial / d, xdLimit, z: M / F, AsReq, As2Req: 0, fsc: 0, Fc: F, doubly: false, blockInWeb: true, epsS: st.epsS, epsYd, ok: st.yields, reason: st.yields ? undefined : `The tension steel would not yield (ε_s < ε_yd) — ${DEPTH}.` },
      steps,
    };
  }

  // ---------- doubly reinforced: x held at x_lim ----------
  if (disc >= 0) {
    steps.push(aStep(), xStep(xTrial), step({
      id: 'xd-limit', title: 'Ductility limit on x/d', refs: limitRefs, parts: [limitPart],
      compare: { latexSymbolic: 'x/d > (x/d)_{lim}', latexSubstituted: `${texNum(xTrial / d, 3)} > ${texNum(xdLimit, 3)}` },
      status: 'info', ndp: badge,
      note: 'x/d is over the limit: the neutral axis is held at x_lim and compression reinforcement carries the rest of the moment.',
    }));
  } else {
    steps.push(aStep('info'), step({
      id: 'xd-limit', title: 'Ductility limit on x/d', refs: limitRefs, latexSymbolic: limitPart.latexSymbolic, latexSubstituted: limitPart.latexSubstituted, result: limitPart.result,
      status: 'info', ndp: badge, note: 'The neutral axis is held at x_lim and compression reinforcement carries the rest of the moment.',
    }));
  }
  const xlim = xdLimit * d;
  const alim = lambda * xlim;
  const limInWeb = flanged && alim > hf;
  // a block held within the flange is a rectangle of width b (= b_eff)
  const Mlim = limInWeb ? Mfo + ef * bw * alim * (d - alim / 2) : ef * b * alim * (d - alim / 2);
  const { F: Fc, w: fcWorking } = force(alim, 'a_{lim}');
  steps.push(
    step({
      id: 'x-lim', title: 'Neutral axis depth at the ductility limit', refs: limitRefs,
      latexSymbolic: 'x_{lim} = (x/d)_{lim}\\,d',
      latexSubstituted: `x_{lim} = ${texNum(xdLimit, 3)} \\times ${d}`,
      result: { symbol: 'x_{lim}', value: xlim, unit: 'mm', digits: 1 },
    }),
    step({
      id: 'M-lim', title: 'Moment resisted by the concrete at x_lim', refs: BLOCK_REFS,
      parts: [
        { latexSymbolic: 'a_{lim} = \\lambda\\,x_{lim}', latexSubstituted: `a_{lim} = ${lambda} \\times ${texNum(xlim, 1)}`, result: { symbol: 'a_{lim}', value: alim, unit: 'mm', digits: 1 } },
        ...(limInWeb ? [mfoPart] : []),
      ],
      latexSymbolic: limInWeb ? 'M_{lim} = M_{fo} + \\eta f_{cd}\\,b_w a_{lim} (d - a_{lim}/2)' : 'M_{lim} = \\eta f_{cd}\\,b\\,a_{lim} (d - a_{lim}/2)',
      latexSubstituted: limInWeb
        ? `M_{lim} = ${texNum(Mfo, 0)} + ${ef$} \\times ${bw} \\times ${texNum(alim, 1)} \\times (${d} - ${texNum(alim, 1)}/2)`
        : `M_{lim} = ${ef$} \\times ${b} \\times ${texNum(alim, 1)} \\times (${d} - ${texNum(alim, 1)}/2)`,
      result: { symbol: 'M_{lim}', value: Mlim / 1e6, unit: 'kNm', digits: 2 },
      compare: { latexSymbolic: 'M_{Ed} > M_{lim}', latexSubstituted: `${kNm(M)} > ${kNm(Mlim)}\\ \\text{kNm}` },
      status: 'info',
    }),
  );

  const epsSc = (ecu2 * (xlim - d2)) / xlim;
  if (!(epsSc > 0)) {
    const reason = `The compression bars would sit at or below the neutral axis (d₂ = ${d2} mm ≥ x_lim = ${texNum(xlim, 1)} mm) — ${DEPTH}.`;
    steps.push(step({
      id: 'fsc', title: 'Strain in the compression steel', refs: STRAIN_REFS,
      compare: { latexSymbolic: 'd_2 \\ge x_{lim}', latexSubstituted: `${d2} \\ge ${texNum(xlim, 1)}\\ \\text{mm}` },
      status: 'fail', note: reason,
    }));
    return { value: { ...none, a: alim, x: xlim, xd: xdLimit, z: Mlim / Fc, AsReq: Infinity, As2Req: Infinity, Fc, doubly: true, blockInWeb: limInWeb, epsS: 0, ok: false, reason }, steps };
  }
  const fsc = Math.min(ES * epsSc, fyd);
  const As2Req = (M - Mlim) / (fsc * (d - d2));
  const st = strainStep(xlim);
  const AsReq = (Fc + As2Req * fsc) / fyd;
  steps.push(
    step({
      id: 'fsc', title: 'Stress in the compression steel, from the strain diagram', refs: STRAIN_REFS,
      parts: [{
        latexSymbolic: '\\varepsilon_{sc} = \\varepsilon_{cu2}\\,\\dfrac{x_{lim} - d_2}{x_{lim}}',
        latexSubstituted: `\\varepsilon_{sc} = ${texNum(ecu2 * 1000, 1)} \\times \\dfrac{${texNum(xlim, 1)} - ${d2}}{${texNum(xlim, 1)}}`,
        result: { symbol: '\\varepsilon_{sc}', value: epsSc * 1000, unit: '‰', digits: 3 },
      }],
      latexSymbolic: 'f_{sc} = \\min(E_s\\,\\varepsilon_{sc};\\ f_{yd})',
      latexSubstituted: `f_{sc} = \\min(${ES} \\times ${texNum(epsSc * 1000, 3)} \\times 10^{-3};\\ ${texNum(fyd, 1)}) = \\min(${texNum(ES * epsSc, 1)};\\ ${texNum(fyd, 1)})`,
      result: { symbol: 'f_{sc}', value: fsc, unit: 'MPa', digits: 1 },
      note: fsc < fyd ? 'The compression steel has not yielded; its stress comes from its strain.' : 'The compression steel has yielded.',
    }),
    step({
      id: 'As2', title: 'Required compression reinforcement', refs: [{ doc: 'EN1992-1-1', clause: '6.1(2)P' }],
      latexSymbolic: 'A_{s2} = \\dfrac{M_{Ed} - M_{lim}}{f_{sc}\\,(d - d_2)}',
      latexSubstituted: `A_{s2} = \\dfrac{${texNum(M, 0)} - ${texNum(Mlim, 0)}}{${texNum(fsc, 1)} \\times (${d} - ${d2})}`,
      result: { symbol: 'A_{s2}', value: As2Req, unit: 'mm²', digits: 2 },
    }),
    st.s,
    step({
      id: 'AsReq', title: 'Required tension reinforcement', refs: [{ doc: 'EN1992-1-1', clause: '6.1(2)P' }],
      parts: [fcWorking],
      latexSymbolic: 'A_{s,req} = \\dfrac{F_c + A_{s2} f_{sc}}{f_{yd}}',
      latexSubstituted: `A_{s,req} = \\dfrac{${texNum(Fc, 0)} + ${texNum(As2Req, 2)} \\times ${texNum(fsc, 1)}}{${texNum(fyd, 1)}}`,
      result: { symbol: 'A_{s,req}', value: AsReq, unit: 'mm²', digits: 2 },
      note: 'The tension steel balances the concrete and the compression steel.',
    }),
  );
  return {
    value: { a: alim, x: xlim, xd: xdLimit, xdLimit, z: Mlim / Fc, AsReq, As2Req, fsc, Fc, doubly: true, blockInWeb: limInWeb, epsS: st.epsS, epsYd, ok: st.yields, reason: st.yields ? undefined : `The tension steel would not yield (ε_s < ε_yd) — ${DEPTH}.` },
    steps,
  };
}
