// The design actions of a column: as entered, or combined from characteristic loads with the column's self-weight.
// VE: EN1990-6.10, EN1990-6.10a, EN1990-6.10b, NDP-EN1990-A1.1, NDP-EN1990-A1.2(B), EN1991-TA.1
import { imposedLabel, imposedLoad } from '../actions/imposed';
import { ndpBadge } from '../ndp';
import type { NdpProfile } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Quantity, Ref, Step } from '../report/types';
import type { ColumnActions, ColumnAxis, ColumnInput } from './types';

const q = (symbol: string, value: number, unit: string, digits = 2): Quantity => ({ symbol, value, unit, digits });
const ec2 = (clause: string, extra: Partial<Ref> = {}): Ref => ({ doc: 'EN1992-1-1', clause, ...extra });
const AXES: ColumnAxis[] = ['z', 'y'];
const t2 = (v: number) => texNum(v, 2);
const signed = (v: string) => (v.startsWith('-') ? `(${v})` : v);

export function resolveActions(input: ColumnInput, p: NdpProfile): Calc<ColumnActions> {
  const L = input.loading;
  if (L?.mode !== 'characteristic') {
    const value: ColumnActions = { NEd: input.NEd, moments: input.moments, qpRatio: { z: input.qpRatio, y: input.qpRatio }, combination: 'design', Gsw: 0 };
    return {
      value,
      steps: [
        step({
          id: 'NEd', title: 'Design axial force', refs: [ec2('5.8.8.1(1)')], result: q('N_{Ed}', input.NEd, 'kN', 0), status: 'info',
          note: 'The ULS design value from your own combination of the loads, including the self-weight of the column.',
        }),
        ...AXES.map((ax) => step({
          id: `moments-${ax}`, title: `First order end moments about ${ax} (across ${ax === 'z' ? `h = ${input.h}` : `b = ${input.b}`} mm)`, refs: [ec2('5.8.8.2(2)')], status: 'info',
          parts: [{ result: q(`M_{top,${ax}}`, input.moments[ax].top, 'kNm', 2) }, { result: q(`M_{bot,${ax}}`, input.moments[ax].bottom, 'kNm', 2) }],
          note: 'Design values without imperfections; the same sign when both give tension on the same side (single curvature).',
        })),
        step({
          id: 'qp-ratio', title: 'Quasi-permanent share of the first order moment', refs: [ec2('5.8.4(2)', { expression: '5.19' })], status: 'info',
          result: q('M_{0Eqp}/M_{0Ed}', input.qpRatio, '', 2),
        }),
      ],
    };
  }

  const steps: Step[] = [];
  const { b, h, l } = input;
  const Gsw = L.selfWeight ? (25 * b * h * l) / 1e9 : 0;
  if (L.selfWeight)
    steps.push(step({
      id: 'Gsw', title: 'Self-weight of the column', refs: [{ doc: 'EN1991-1-1', clause: '5.2.1', table: 'A.1' }],
      latexSymbolic: 'G_{sw} = \\gamma_c\\,b\\,h\\,l', latexSubstituted: `G_{sw} = 25 \\times ${texNum(b / 1000, 3)} \\times ${texNum(h / 1000, 3)} \\times ${texNum(l / 1000, 3)}`,
      result: q('G_{sw}', Gsw, 'kN', 2),
      note: 'Reinforced normal-weight concrete: 24 kN/m³ + 1 kN/m³ for reinforcement (Table A.1, footnote 1). The whole height is added, so N_Ed is the force at the bottom of the column.',
    }));
  const G = L.Gk + Gsw;
  steps.push(step({
    id: 'Gk-total', title: 'Characteristic permanent axial load', refs: [{ doc: 'EN1991-1-1', clause: '5.2.1' }],
    latexSymbolic: 'G_k = G_{k,above} + G_{sw}', latexSubstituted: `G_k = ${t2(L.Gk)} + ${t2(Gsw)}`,
    result: q('G_k', G, 'kN', 2),
  }));
  const group = imposedLoad(L.category).value.psiGroup;
  const { psi0, psi2 } = p.psi[group];
  steps.push(step({
    id: 'category', title: `Use category ${imposedLabel(L.category)}`, refs: [{ doc: 'EN1990', clause: 'A1.2.2', table: 'A1.1' }], status: 'info',
    parts: [{ result: q('Q_k', L.Qk, 'kN', 2) }, { result: q('\\psi_0', psi0, '', 2) }, { result: q('\\psi_2', psi2, '', 2) }],
    ndp: ndpBadge(p, 'psi', '\\psi', `ψ₀ = ${psi0}, ψ₂ = ${psi2}`),
    note: 'The category sets the combination factors: ψ₀ for 6.10a and ψ₂ for the quasi-permanent load that drives creep.',
  }));

  // ULS: 6.10, or the less favourable of 6.10a/6.10b (taken as the one giving the larger axial force)
  const gG = p.gammaGsup;
  const gQ = p.gammaQ;
  const combos = L.expression === '6.10'
    ? [{ id: '6.10' as const, fG: gG, fQ: gQ, symG: '\\gamma_{G}', symQ: '\\gamma_{Q}', subG: `${gG}`, subQ: `${gQ}` }]
    : [
        { id: '6.10a' as const, fG: gG, fQ: gQ * psi0, symG: '\\gamma_{G}', symQ: '\\gamma_{Q}\\,\\psi_0', subG: `${gG}`, subQ: `${gQ} \\times ${psi0}` },
        { id: '6.10b' as const, fG: p.xi * gG, fQ: gQ, symG: '\\xi\\,\\gamma_{G}', symQ: '\\gamma_{Q}', subG: `${p.xi} \\times ${gG}`, subQ: `${gQ}` },
      ];
  const Ns = combos.map((c) => c.fG * G + c.fQ * L.Qk);
  const k = Ns.indexOf(Math.max(...Ns));
  const c = combos[k];
  const NEd = Ns[k];
  const comboRef: Ref = { doc: 'EN1990', clause: '6.4.3.2(3)', expression: c.id };
  steps.push(step({
    id: 'NEd', title: `Design axial force (Expression ${c.id})`, refs: [comboRef, { doc: 'EN1990', clause: 'A1.3.1(4)', table: 'A1.2(B)' }],
    ...(combos.length > 1
      ? { parts: combos.map((x, j) => ({ latexSymbolic: `N_{Ed,${x.id.slice(-1)}} = ${x.symG}\\,G_k + ${x.symQ}\\,Q_k`, latexSubstituted: `N_{Ed,${x.id.slice(-1)}} = ${x.subG} \\times ${t2(G)} + ${x.subQ} \\times ${t2(L.Qk)}`, result: q(`N_{Ed,${x.id.slice(-1)}}`, Ns[j], 'kN', 1) })) }
      : {}),
    latexSymbolic: combos.length > 1 ? 'N_{Ed} = \\max(N_{Ed,a};\\ N_{Ed,b})' : `N_{Ed} = ${c.symG}\\,G_k + ${c.symQ}\\,Q_k`,
    latexSubstituted: combos.length > 1 ? `N_{Ed} = \\max(${texNum(Ns[0], 1)};\\ ${texNum(Ns[1], 1)})` : `N_{Ed} = ${c.subG} \\times ${t2(G)} + ${c.subQ} \\times ${t2(L.Qk)}`,
    result: q('N_{Ed}', NEd, 'kN', 1),
    ndp: ndpBadge(p, 'gammaGsup', '\\gamma_{G}', String(gG)),
    note: combos.length > 1 ? `Expression ${c.id} gives the larger axial force, so its factors are used for the moments too.` : undefined,
  }));

  const moments = {} as ColumnActions['moments'];
  const qpRatio = {} as ColumnActions['qpRatio'];
  for (const ax of AXES) {
    const m = L.moments[ax];
    const top = c.fG * m.gTop + c.fQ * m.qTop;
    const bottom = c.fG * m.gBottom + c.fQ * m.qBottom;
    moments[ax] = { top, bottom };
    steps.push(step({
      id: `moments-${ax}`, title: `First order end moments about ${ax} (across ${ax === 'z' ? `h = ${h}` : `b = ${input.b}`} mm)`, refs: [comboRef, ec2('5.8.8.2(2)')],
      parts: [
        { latexSymbolic: `M_{top,${ax}} = ${c.symG}\\,M_{G,top} + ${c.symQ}\\,M_{Q,top}`, latexSubstituted: `M_{top,${ax}} = ${c.subG} \\times ${signed(t2(m.gTop))} + ${c.subQ} \\times ${signed(t2(m.qTop))}`, result: q(`M_{top,${ax}}`, top, 'kNm', 2) },
        { latexSymbolic: `M_{bot,${ax}} = ${c.symG}\\,M_{G,bot} + ${c.symQ}\\,M_{Q,bot}`, latexSubstituted: `M_{bot,${ax}} = ${c.subG} \\times ${signed(t2(m.gBottom))} + ${c.subQ} \\times ${signed(t2(m.qBottom))}`, result: q(`M_{bot,${ax}}`, bottom, 'kNm', 2) },
      ],
      note: 'Characteristic end moments from your frame analysis, combined like the axial load; the same sign when both give tension on the same side.',
    }));
    // 5.19: the quasi-permanent share at the end with the larger moment; from the axial loads where there is no moment
    const topLarger = Math.abs(top) >= Math.abs(bottom);
    const MEd = topLarger ? top : bottom;
    const Mqp = topLarger ? m.gTop + psi2 * m.qTop : m.gBottom + psi2 * m.qBottom;
    const end = topLarger ? 'top' : 'bot';
    if (Math.abs(MEd) > 1e-9) {
      const r = Math.min(1, Math.max(0, Mqp / MEd));
      qpRatio[ax] = r;
      steps.push(step({
        id: `qp-ratio-${ax}`, title: `Quasi-permanent share of the first order moment about ${ax}`, refs: [ec2('5.8.4(2)', { expression: '5.19' }), { doc: 'EN1990', clause: '6.5.3(2)' }],
        latexSymbolic: `r_{qp,${ax}} = \\dfrac{M_{G,${end}} + \\psi_2\\,M_{Q,${end}}}{M_{${end},${ax}}}`,
        latexSubstituted: `r_{qp,${ax}} = \\dfrac{${signed(t2(topLarger ? m.gTop : m.gBottom))} + ${psi2} \\times ${signed(t2(topLarger ? m.qTop : m.qBottom))}}{${signed(t2(MEd))}}`,
        result: q(`r_{qp,${ax}}`, r, '', 3),
        note: 'M_0Eqp/M_0Ed: the quasi-permanent first order moment over the design one, at the end with the larger moment.',
      }));
    } else {
      const r = Math.min(1, (G + psi2 * L.Qk) / NEd);
      qpRatio[ax] = r;
      steps.push(step({
        id: `qp-ratio-${ax}`, title: `Quasi-permanent share about ${ax} (no applied moment)`, refs: [ec2('5.8.4(2)', { expression: '5.19' }), { doc: 'EN1990', clause: '6.5.3(2)' }],
        latexSymbolic: `r_{qp,${ax}} = \\dfrac{G_k + \\psi_2\\,Q_k}{N_{Ed}}`,
        latexSubstituted: `r_{qp,${ax}} = \\dfrac{${t2(G)} + ${psi2} \\times ${t2(L.Qk)}}{${texNum(NEd, 1)}}`,
        result: q(`r_{qp,${ax}}`, r, '', 3),
        note: 'With no applied moment the first order moment is the imperfection moment N·e_i, so its quasi-permanent share is that of the axial load.',
      }));
    }
  }
  return { value: { NEd, moments, qpRatio, combination: c.id, Gsw }, steps };
}
