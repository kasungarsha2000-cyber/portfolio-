// Footing detailing: cover against the ground, anchorage of the bottom bars by the inclined-crack model of Figure 9.13,
// the smallest bar size and the distribution steel of a strip.
// VE: EC2-4.4.1.3(4), EC2-9.8.2.1(1), EC2-9.13 (9.8.2.2(1)–(5)), EC2-8.2 / 8.3 / 8.4 / 8.6, EC2-9.3.1.1(2), NDP-EC2-9.3.1.1(3)
import { anchorage } from '../design/anchorage';
import { barArea, minClearSpacing, spacingFor } from '../design/bars';
import { secondarySteel } from '../design/detailing';
import { slabMaxSpacing } from '../design/reinforcement';
import { ndpBadge } from '../ndp';
import type { NdpProfile } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Quantity, Ref, Step } from '../report/types';
import type { Plan } from './bearing';
import type { FootingBarLayer } from './types';
import { FOOTING_DIAMETERS } from './validate';

const q = (symbol: string, value: number, unit: string, digits = 2): Quantity => ({ symbol, value, unit, digits });
const ec2 = (clause: string, extra: Partial<Ref> = {}): Ref => ({ doc: 'EN1992-1-1', clause, ...extra });
const kN = (N: number) => texNum(N / 1e3, 1);

/** c_nom of a base: the durability value, at least k1 on blinding or k2 cast directly against soil. mm. */
export function footingCover(a: { cv: number; cast: 'blinding' | 'soil'; p: NdpProfile }): Calc<number> {
  const soil = a.cast === 'soil';
  const k = soil ? a.p.coverGround.k2 : a.p.coverGround.k1;
  const n = soil ? 2 : 1;
  const cnom = Math.max(a.cv, k);
  return {
    value: cnom,
    steps: [step({
      id: 'cnom-ground', title: soil ? 'Nominal cover, cast directly against soil' : 'Nominal cover, cast on blinding', refs: [ec2('4.4.1.3(4)')],
      latexSymbolic: `c_{nom} = \\max\\{c_{nom,dur};\\ k_${n}\\}`,
      latexSubstituted: `c_{nom} = \\max\\{${texNum(a.cv, 0)};\\ ${k}\\}`,
      result: q('c_{nom}', cnom, 'mm', 0),
      ndp: ndpBadge(a.p, 'coverGround', `k_${n}`, `${k} mm`),
      note: soil
        ? 'The base is cast straight onto the excavated soil, so the cover allows for its uneven surface (k₂).'
        : 'The base is cast on a blinding layer (prepared ground), so the cover is at least k₁.',
    })],
  };
}

export interface Anchorage913 { x: number; R: number; xR: number; ze: number; zi: number; Fs: number; sigmaSd: number; lb: number; lbd: number; ok: boolean }

/**
 * Anchorage of the bottom bars in one direction (9.8.2.2): the force F_s = R z_e/z_i (9.13) at x = h/2 from the edge, the
 * bar stress σ_sd = F_s/A_s and the straight length l_b = x − c_nom beyond x against l_bd (good bond). The heavier side
 * governs. N/mm² pressure, N, mm.
 */
export function anchorage913(a: {
  net: (x: number, y: number) => number; plan: Plan; dir: 'x' | 'y'; d: number; h: number; cover: number; As: number; dia: number; fctd: number; fyd: number;
}): Calc<Anchorage913> {
  const { Lx, By, cx, cy, strip } = a.plan;
  const along = a.dir === 'x' ? Lx : By;
  const c = a.dir === 'x' ? cx : cy;
  const width = a.dir === 'x' ? By : Lx;
  const cant = (along - c) / 2;
  const at = (s: number) => (a.dir === 'x' ? a.net(s, 0) : a.net(0, s));
  const x = a.h / 2;
  const zi = 0.9 * a.d;
  const side = (sign: 1 | -1) => {
    const se = at((sign * along) / 2);
    const si = at(sign * (along / 2 - x));
    const R = (width * x * (se + si)) / 2;
    // the centroid of the trapezoid of pressure, from the edge
    const xR = se + si > 0 ? (x * (se + 2 * si)) / (3 * (se + si)) : x / 2;
    const ze = cant + 0.15 * c - xR;
    return { se, si, R, xR, ze, Fs: ze > 0 && R > 0 ? (R * ze) / zi : 0 };
  };
  const pos = side(1);
  const neg = side(-1);
  const g = pos.Fs >= neg.Fs ? pos : neg;
  const sigmaSd = g.Fs / a.As;
  const sigmaOk = sigmaSd <= a.fyd + 1e-9;
  const anch = anchorage({ dia: a.dia, fctd: a.fctd, sigmaSd, goodBond: true });
  const lb = x - a.cover;
  const lbd = anch.value.lbd;
  const ok = sigmaOk && lb >= lbd - 1e-9;
  const dir = a.dir;
  const sfx = (id: string) => `${id}-${dir}`;
  const unit = strip ? 'kN/m' : 'kN';
  const wSym = strip ? '' : `${dir === 'x' ? 'B' : 'L'}\\,`;
  const csym = strip ? 't' : dir === 'x' ? 'c_x' : 'c_y';
  const A = strip ? 'a' : `a_${dir}`;
  const uniform = Math.abs(g.se - g.si) < 1e-12;
  const fig = ec2('9.8.2.2(1)', { figure: '9.13' });
  const steps: Step[] = [
    step({
      id: sfx('anch-x'), title: `Section for the anchorage of the bars along ${dir === 'x' ? (strip ? 'B' : 'L') : 'B'}`, refs: [ec2('9.8.2.2(5)'), fig],
      latexSymbolic: 'x = h/2', latexSubstituted: `x = ${a.h}/2`,
      result: q('x', x, 'mm', 0),
      note: 'For straight bars without end anchorage the section nearest the edge is the most critical; x = h/2 is the simplification allowed.',
    }),
    step({
      id: sfx('anch-R'), title: 'Ground pressure within x of the edge', refs: [ec2('9.8.2.2(2)')],
      ...(uniform
        ? {
            latexSymbolic: `R = \\sigma_{net}\\,${wSym}x`,
            latexSubstituted: `R = ${texNum(g.se * 1000, 1)} \\times ${strip ? '1.000' : texNum(width / 1000, 3)} \\times ${texNum(x / 1000, 3)}`,
          }
        : {
            parts: [{ result: q('\\sigma_{edge}', g.se * 1000, 'kPa', 1) }, { result: q('\\sigma_x', g.si * 1000, 'kPa', 1) }],
            latexSymbolic: `R = ${wSym}x\\,(\\sigma_{edge} + \\sigma_x)/2`,
            latexSubstituted: `R = ${strip ? '1.000' : texNum(width / 1000, 3)} \\times ${texNum(x / 1000, 3)} \\times (${texNum(g.se * 1000, 1)} + ${texNum(g.si * 1000, 1)})/2`,
          }),
      result: q('R', g.R / 1e3, unit, 1),
      note: 'The net upward pressure (column load only) over the strip of base between the edge and x. Pressures in kPa, lengths in m.',
    }),
    step({
      id: sfx('anch-Fs'), title: 'Tensile force to anchor at x', refs: [ec2('9.8.2.2(2)', { expression: '9.13' }), ec2('9.8.2.2(3)')],
      parts: [
        {
          latexSymbolic: uniform ? `z_e = ${A} + 0.15\\,${csym} - x/2` : `z_e = ${A} + 0.15\\,${csym} - x_R`,
          latexSubstituted: uniform ? `z_e = ${texNum(cant, 0)} + 0.15 \\times ${c} - ${texNum(x, 0)}/2` : `z_e = ${texNum(cant, 0)} + 0.15 \\times ${c} - ${texNum(g.xR, 1)}`,
          result: q('z_e', g.ze, 'mm', 0),
        },
        { latexSymbolic: 'z_i = 0.9\\,d', latexSubstituted: `z_i = 0.9 \\times ${texNum(a.d, 1)}`, result: q('z_i', zi, 'mm', 0) },
      ],
      latexSymbolic: 'F_s = R\\,z_e/z_i',
      latexSubstituted: `F_s = ${kN(g.R)} \\times ${texNum(Math.max(g.ze, 0), 0)}/${texNum(zi, 0)}`,
      result: q('F_s', g.Fs / 1e3, unit, 1),
      note: g.Fs > 0
        ? `z_e runs from R${uniform ? ' (at x/2 from the edge)' : `, at x_R = ${texNum(g.xR, 0)} mm from the edge`}, to the column load taken 0.15${strip ? 't' : 'c'} inside the face; z_i = 0.9d is the simplification allowed.`
        : 'R lies inside the line 0.15c within the face, so no tension needs anchoring at x.',
    }),
    step({
      id: sfx('anch-sigma'), title: 'Stress in the bars at x', refs: [ec2('9.8.2.2(1)')],
      latexSymbolic: '\\sigma_{sd} = F_s/A_s',
      latexSubstituted: `\\sigma_{sd} = ${kN(g.Fs)} \\times 10^3/${texNum(a.As, 0)}`,
      result: q('\\sigma_{sd}', sigmaSd, 'MPa', 1),
      compare: { latexSymbolic: '\\sigma_{sd} \\le f_{yd}', latexSubstituted: `${texNum(sigmaSd, 1)} ${sigmaOk ? '\\le' : '>'} ${texNum(a.fyd, 1)}\\ \\text{MPa}` },
      status: sigmaOk ? 'pass' : 'fail',
      note: `A_s = ${texNum(a.As, 0)} mm², all the bars along this direction.`,
    }),
    ...anch.steps.map((s) => ({ ...s, id: sfx(s.id), ...(s.id === 'lbrqd' ? { note: 'σ_sd is the stress at x found above; the bars sit at the bottom of the pour, in good bond.' } : {}) })),
    step({
      id: sfx('anch-lb'), title: 'Straight length available beyond x', refs: [ec2('9.8.2.2(4)'), fig],
      latexSymbolic: 'l_b = x - c_{nom}', latexSubstituted: `l_b = ${texNum(x, 0)} - ${texNum(a.cover, 0)}`,
      result: q('l_b', lb, 'mm', 0),
      compare: { latexSymbolic: 'l_b \\ge l_{bd}', latexSubstituted: `${texNum(lb, 0)} ${lb >= lbd - 1e-9 ? '\\ge' : '<'} ${texNum(lbd, 0)}\\ \\text{mm}` },
      status: ok ? 'pass' : 'fail',
      note: ok
        ? 'Straight bars are anchored within x of the edge.'
        : `The straight length is not enough: use smaller bars at a closer spacing, bend the bars up at the ends or add end anchorage (9.8.2.2(4)). The tool checks straight bars only.`,
    }),
  ];
  return { value: { x, R: g.R, xR: g.xR, ze: g.ze, zi, Fs: g.Fs, sigmaSd, lb, lbd, ok }, steps };
}

/** Every bar at least φ_min (9.8.2.1(1)). */
export function footingPhiMin(a: { dias: number[]; p: NdpProfile }): Calc<boolean> {
  const least = Math.min(...a.dias);
  const ok = least >= a.p.phiMinFooting;
  return {
    value: ok,
    steps: [step({
      id: 'phi-min', title: 'Smallest bar in the base', refs: [ec2('9.8.2.1(1)')],
      result: q('\\phi', least, 'mm', 0),
      compare: { latexSymbolic: '\\phi \\ge \\phi_{min}', latexSubstituted: `${least} ${ok ? '\\ge' : '<'} ${a.p.phiMinFooting}\\ \\text{mm}` },
      status: ok ? 'pass' : 'fail',
      ndp: ndpBadge(a.p, 'phiMinFooting', '\\phi_{min}', `${a.p.phiMinFooting} mm`),
    })],
  };
}

/**
 * Distribution bars of a strip, along the wall and laid on the main bars: at least 20 % of the main steel (9.3.1.1(2))
 * and no further apart than s_max for secondary bars. A_s per metre; n = bars across the width B.
 */
export function distributionSteel(a: {
  AsMain: number; h: number; B: number; cnom: number; inner: number; p: NdpProfile; aggregate: number; manual?: { dia: number; spacing: number };
}): Calc<FootingBarLayer & { AsReq: number; smax: number; ok: boolean }> {
  const sec = secondarySteel(a.AsMain);
  const AsReq = sec.value;
  const sm = slabMaxSpacing(a.h, 'secondary', a.p);
  const smax = sm.value;
  const pick = (dia: number, s: number) => {
    const AsProv = (barArea(dia) * 1000) / s;
    const ok = AsProv >= AsReq - 1e-6 && s <= smax + 1e-9 && s - dia >= minClearSpacing(dia, a.aggregate, a.p) && dia >= a.p.phiMinFooting;
    return { dia, spacing: s, AsProv, ok };
  };
  let b: ReturnType<typeof pick>;
  if (a.manual) b = pick(a.manual.dia, a.manual.spacing);
  else {
    const cands = FOOTING_DIAMETERS.filter((d) => d >= a.p.phiMinFooting)
      .map((d) => ({ d, s: spacingFor(AsReq, d, smax, minClearSpacing(d, a.aggregate, a.p)) }))
      .filter((k): k is { d: number; s: number } => k.s !== null)
      .map((k) => pick(k.d, k.s));
    b = cands.filter((k) => k.ok).sort((x, y) => x.AsProv - y.AsProv)[0] ?? cands[0] ?? pick(FOOTING_DIAMETERS[0], Math.max(75, Math.floor(smax / 25) * 25));
  }
  const n = Math.floor((a.B - 2 * a.cnom - b.dia) / b.spacing + 1e-9) + 1;
  const d = a.h - a.cnom - a.inner - b.dia / 2;
  const steps: Step[] = [
    ...sec.steps,
    ...sm.steps,
    step({
      id: 'bars-dist', title: 'Distribution bars along the wall', refs: [ec2('9.3.1.1(2)'), ec2('9.3.1.1(3)')],
      latexSymbolic: 'A_{s,prov} = \\pi\\phi^2/4 \\times 1000/s',
      latexSubstituted: `A_{s,prov} = \\pi \\times ${b.dia}^2/4 \\times 1000/${b.spacing}`,
      result: q('A_{s,prov}', b.AsProv, 'mm²/m', 0),
      compare: { latexSymbolic: 'A_{s,prov} \\ge A_{s,sec,min}', latexSubstituted: `${texNum(b.AsProv, 0)} ${b.AsProv >= AsReq - 1e-6 ? '\\ge' : '<'} ${texNum(AsReq, 0)}\\ \\text{mm}^2/\\text{m}` },
      status: b.ok ? 'pass' : 'fail',
      note: `H${b.dia} @ ${b.spacing} mm, laid on the ${a.inner} mm main bars: ${n} bars across the ${a.B} mm width${a.manual ? ' (as entered)' : ''}. s_max = ${texNum(smax, 0)} mm.${b.spacing > smax ? ' The spacing is above s_max.' : ''}`,
    }),
  ];
  return { value: { dia: b.dia, spacing: b.spacing, n, d, AsProv: b.AsProv, AsReq, smax, ok: b.ok }, steps };
}
