// Footing actions and ground pressure: the column (or wall) load combined at ULS, the weights of the base and the soil
// over it, the eccentricity, the pressure under the base and the check against the student's design bearing resistance.
// VE: EN1990-6.10, EN1990-6.10a, EN1990-6.10b, NDP-EN1990-A1.1, NDP-EN1990-A1.2(B), EN1991-TA.1 (pressures by statics)
import { imposedLabel, imposedLoad } from '../actions/imposed';
import { InputError } from '../errors';
import { ndpBadge } from '../ndp';
import type { NdpProfile } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Quantity, Ref, Step } from '../report/types';
import type { FootingInput } from './types';

const q = (symbol: string, value: number, unit: string, digits = 2): Quantity => ({ symbol, value, unit, digits });
const m3 = (v: number) => texNum(v / 1000, 3);
const kN = (N: number) => texNum(N / 1e3, 1);

/** The plan the calculation works on: a pad as it is; a strip as 1 m of its width B under the wall (no bending along it). */
export interface Plan { Lx: number; By: number; cx: number; cy: number; strip: boolean }
export const planOf = (i: Pick<FootingInput, 'kind' | 'L' | 'B' | 'column'>): Plan =>
  i.kind === 'strip'
    ? { Lx: i.B, By: 1000, cx: i.column.cx, cy: 1000, strip: true }
    : { Lx: i.L, By: i.B, cx: i.column.cx, cy: i.column.cy, strip: false };

export interface FootingActions { NEd: number; Mx: number; My: number; Wbase: number; Wsoil: number; Ntot: number; combination: '6.10' | '6.10a' | '6.10b'; fG: number; fQ: number }

/** Column (or wall) load and moments at ULS, and the total with the base and soil weights. N and Nmm. */
export function footingActions(i: FootingInput, p: NdpProfile): Calc<FootingActions> {
  const P = planOf(i);
  const unit = P.strip ? 'kN/m' : 'kN';
  const steps: Step[] = [];
  const area = P.Lx * P.By;
  const Wbase = (25 * area * i.h) / 1e6;
  const Wsoil = (i.soil.gamma * (area - (P.strip ? P.cx * P.By : P.cx * P.cy)) * i.soil.cover) / 1e6;
  steps.push(step({
    id: 'Wbase', title: P.strip ? 'Self-weight of the base, per metre' : 'Self-weight of the base', refs: [{ doc: 'EN1991-1-1', clause: '5.2.1', table: 'A.1' }],
    latexSymbolic: P.strip ? 'W_{base} = \\gamma_c\\,B\\,h' : 'W_{base} = \\gamma_c\\,L\\,B\\,h',
    latexSubstituted: P.strip ? `W_{base} = 25 \\times ${m3(P.Lx)} \\times ${m3(i.h)}` : `W_{base} = 25 \\times ${m3(P.Lx)} \\times ${m3(P.By)} \\times ${m3(i.h)}`,
    result: q('W_{base}', Wbase / 1e3, unit, 2),
    note: 'Reinforced normal-weight concrete, 25 kN/m³ (Table A.1).',
  }));
  steps.push(step({
    id: 'Wsoil', title: 'Weight of the soil over the base', refs: [{ doc: 'EN1991-1-1', clause: '5.2.1' }],
    latexSymbolic: P.strip ? 'W_{soil} = \\gamma_s\\,(B - t)\\,h_s' : 'W_{soil} = \\gamma_s\\,(L B - c_x c_y)\\,h_s',
    latexSubstituted: P.strip
      ? `W_{soil} = ${i.soil.gamma} \\times (${m3(P.Lx)} - ${m3(P.cx)}) \\times ${m3(i.soil.cover)}`
      : `W_{soil} = ${i.soil.gamma} \\times (${m3(P.Lx)} \\times ${m3(P.By)} - ${m3(P.cx)} \\times ${m3(P.cy)}) \\times ${m3(i.soil.cover)}`,
    result: q('W_{soil}', Wsoil / 1e3, unit, 2),
    note: 'The backfill over the base, from your soil depth h_s and unit weight γ_s.',
  }));

  const L = i.loads;
  const group = imposedLoad(L.category).value.psiGroup;
  const { psi0 } = p.psi[group];
  steps.push(step({
    id: 'category', title: `Use category ${imposedLabel(L.category)}`, refs: [{ doc: 'EN1990', clause: 'A1.2.2', table: 'A1.1' }], status: 'info',
    parts: [{ result: q('G_k', L.Gk, unit, 1) }, { result: q('Q_k', L.Qk, unit, 1) }, { result: q('\\psi_0', psi0, '', 2) }],
    ndp: ndpBadge(p, 'psi', '\\psi_0', String(psi0)),
    note: P.strip ? 'Characteristic loads from the wall, per metre run.' : 'Characteristic loads from the column.',
  }));

  const gG = p.gammaGsup;
  const gQ = p.gammaQ;
  const combos = L.expression === '6.10'
    ? [{ id: '6.10' as const, fG: gG, fQ: gQ, symG: '\\gamma_{G}', symQ: '\\gamma_{Q}', subG: `${gG}`, subQ: `${gQ}` }]
    : [
        { id: '6.10a' as const, fG: gG, fQ: gQ * psi0, symG: '\\gamma_{G}', symQ: '\\gamma_{Q}\\,\\psi_0', subG: `${gG}`, subQ: `${gQ} \\times ${psi0}` },
        { id: '6.10b' as const, fG: p.xi * gG, fQ: gQ, symG: '\\xi\\,\\gamma_{G}', symQ: '\\gamma_{Q}', subG: `${p.xi} \\times ${gG}`, subQ: `${gQ}` },
      ];
  const Wk = Wbase + Wsoil;
  const totals = combos.map((c) => c.fG * (L.Gk * 1e3 + Wk) + c.fQ * L.Qk * 1e3);
  const k = totals.indexOf(Math.max(...totals));
  const c = combos[k];
  const NEd = (c.fG * L.Gk + c.fQ * L.Qk) * 1e3;
  const Ntot = totals[k];
  const comboRef: Ref = { doc: 'EN1990', clause: '6.4.3.2(3)', expression: c.id };
  steps.push(step({
    id: 'NEd', title: `Design load from the ${P.strip ? 'wall' : 'column'} (Expression ${c.id})`, refs: [comboRef, { doc: 'EN1990', clause: 'A1.3.1(4)', table: 'A1.2(B)' }],
    latexSymbolic: `N_{Ed} = ${c.symG}\\,G_k + ${c.symQ}\\,Q_k`,
    latexSubstituted: `N_{Ed} = ${c.subG} \\times ${texNum(L.Gk, 1)} + ${c.subQ} \\times ${texNum(L.Qk, 1)}`,
    result: q('N_{Ed}', NEd / 1e3, unit, 1),
    ndp: ndpBadge(p, 'gammaGsup', '\\gamma_{G}', String(gG)),
    note: combos.length > 1 ? `Expression ${c.id} gives the larger total load on the ground, so it is used throughout.` : 'This load alone causes the bending and shear in the base.',
  }));
  steps.push(step({
    id: 'Ntot', title: 'Total design load on the ground', refs: [comboRef],
    latexSymbolic: `N_{tot} = N_{Ed} + ${c.symG}\\,(W_{base} + W_{soil})`,
    latexSubstituted: `N_{tot} = ${kN(NEd)} + ${c.subG} \\times (${kN(Wbase)} + ${kN(Wsoil)})`,
    result: q('N_{tot}', Ntot / 1e3, unit, 1),
  }));
  const M = L.moments;
  const Mx = (c.fG * M.gx + c.fQ * M.qx) * 1e6;
  const My = P.strip ? 0 : (c.fG * M.gy + c.fQ * M.qy) * 1e6;
  for (const [ax, val, g, qq] of [['x', Mx, M.gx, M.qx], ['y', My, M.gy, M.qy]] as const) {
    if (Math.abs(val) < 1e-6 || (P.strip && ax === 'y')) continue;
    steps.push(step({
      id: `M${ax}`, title: `Design moment ${ax === 'x' ? (P.strip ? 'across the strip' : 'along L') : 'along B'}`, refs: [comboRef],
      latexSymbolic: `M_{${ax}} = ${c.symG}\\,M_{G${ax}} + ${c.symQ}\\,M_{Q${ax}}`,
      latexSubstituted: `M_{${ax}} = ${c.subG} \\times ${texNum(g, 1)} + ${c.subQ} \\times ${texNum(qq, 1)}`,
      result: q(`M_{${ax}}`, val / 1e6, P.strip ? 'kNm/m' : 'kNm', 2),
    }));
  }
  return { value: { NEd, Mx, My, Wbase, Wsoil, Ntot, combination: c.id, fG: c.fG, fQ: c.fQ }, steps };
}

/** Ground pressure σ = N/A (1 ± 6e_x/L ± 6e_y/B), kPa, checked against σ_Rd. Throws InputError outside the middle third. */
export function bearing(a: { Ntot: number; Mx: number; My: number; plan: Plan; sigmaRd: number }): Calc<{ ex: number; ey: number; sigmaMax: number; sigmaMin: number; ok: boolean }> {
  const { Lx, By, strip } = a.plan;
  const ex = a.Mx / a.Ntot;
  const ey = a.My / a.Ntot;
  const rx = (6 * Math.abs(ex)) / Lx;
  const ry = (6 * Math.abs(ey)) / By;
  const steps: Step[] = [];
  const Ld = strip ? 'B' : 'L';
  if (Math.abs(ex) > 1e-9 || Math.abs(ey) > 1e-9) {
    steps.push(step({
      id: 'eccentricity', title: 'Eccentricity of the load on the ground', refs: [],
      parts: [
        ...(Math.abs(ex) > 1e-9 ? [{ latexSymbolic: 'e_x = M_x/N_{tot}', latexSubstituted: `e_x = ${texNum(a.Mx / 1e6, 2)} \\times 10^3/${kN(a.Ntot)}`, result: q('e_x', ex, 'mm', 1) }] : []),
        ...(Math.abs(ey) > 1e-9 ? [{ latexSymbolic: 'e_y = M_y/N_{tot}', latexSubstituted: `e_y = ${texNum(a.My / 1e6, 2)} \\times 10^3/${kN(a.Ntot)}`, result: q('e_y', ey, 'mm', 1) }] : []),
      ],
      latexSymbolic: `r = 6|e_x|/${Ld} + 6|e_y|/B`,
      latexSubstituted: `r = 6 \\times ${texNum(Math.abs(ex), 1)}/${Lx} + 6 \\times ${texNum(Math.abs(ey), 1)}/${By}`,
      result: q('r', rx + ry, '', 3),
      compare: { latexSymbolic: 'r \\le 1', latexSubstituted: `${texNum(rx + ry, 3)} ${rx + ry <= 1 ? '\\le' : '>'} 1` },
      status: rx + ry <= 1 ? 'pass' : 'fail',
      note: 'With r ≤ 1 the load lies in the middle third (the kern) and the whole base presses on the ground.',
    }));
  }
  if (rx + ry > 1 + 1e-9) throw new InputError('Part of the base would lift off the ground (the load is outside the middle third): make the base larger.');
  const avg = (a.Ntot / (Lx * By)) * 1000;
  const sigmaMax = avg * (1 + rx + ry);
  const sigmaMin = avg * (1 - rx - ry);
  const ok = sigmaMax <= a.sigmaRd + 1e-9;
  const eccentric = rx + ry > 1e-9;
  steps.push(step({
    id: 'sigma', title: 'Ground pressure under the base', refs: [],
    parts: eccentric
      ? [
          { latexSymbolic: `\\sigma_{avg} = N_{tot}/(${strip ? 'B' : 'L\\,B'})`, latexSubstituted: `\\sigma_{avg} = ${kN(a.Ntot)}/${strip ? m3(Lx) : `(${m3(Lx)} \\times ${m3(By)})`}`, result: q('\\sigma_{avg}', avg, 'kPa', 1) },
          { latexSymbolic: '\\sigma_{min} = \\sigma_{avg}\\,(1 - r)', latexSubstituted: `\\sigma_{min} = ${texNum(avg, 1)} \\times (1 - ${texNum(rx + ry, 3)})`, result: q('\\sigma_{min}', sigmaMin, 'kPa', 1) },
        ]
      : [],
    latexSymbolic: eccentric ? '\\sigma_{max} = \\sigma_{avg}\\,(1 + r)' : `\\sigma_{max} = N_{tot}/(${strip ? 'B' : 'L\\,B'})`,
    latexSubstituted: eccentric ? `\\sigma_{max} = ${texNum(avg, 1)} \\times (1 + ${texNum(rx + ry, 3)})` : `\\sigma_{max} = ${kN(a.Ntot)}/${strip ? m3(Lx) : `(${m3(Lx)} \\times ${m3(By)})`}`,
    result: q('\\sigma_{max}', sigmaMax, 'kPa', 1),
    compare: { latexSymbolic: '\\sigma_{max} \\le \\sigma_{Rd}', latexSubstituted: `${texNum(sigmaMax, 1)} ${ok ? '\\le' : '>'} ${texNum(a.sigmaRd, 0)}\\ \\text{kPa}` },
    status: ok ? 'pass' : 'fail',
    note: 'σ_Rd is your design bearing resistance from EN 1997, which this tool does not derive. The ULS loads of EN 1990 Table A1.2(B) are used, so check that they match your EN 1997 design approach.',
  }));
  return { value: { ex, ey, sigmaMax, sigmaMin, ok }, steps };
}

/** The ULS pressure from the column (or wall) load alone, N/mm², at a plan point (x along L, y along B, from the centre). */
export function netPressure(a: { NEd: number; Mx: number; My: number; plan: Plan }): (x: number, y: number) => number {
  const { Lx, By } = a.plan;
  const A = Lx * By;
  return (x, y) => a.NEd / A + (12 * a.Mx * x) / (By * Lx ** 3) + (12 * a.My * y) / (Lx * By ** 3);
}
