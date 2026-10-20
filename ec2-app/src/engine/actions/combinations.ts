// VE: EN1990-6.10, EN1990-6.10a, EN1990-6.10b, EN1990-6.14b..6.16b, NDP-EN1990-A1.1, NDP-EN1990-A1.2(B)
import { ndpBadge } from '../ndp';
import type { NdpProfile, PsiGroup } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Ref, Step } from '../report/types';
import { UNITS, type Basis } from '../report/units';

export interface UlsCase {
  id: string;
  label: string;
  gammaG: number;
  /** permanent part, kN/m² */
  gd: number;
  /** all variable parts (imposed + wind, signed), kN/m² */
  qd: number;
  /** imposed part of qd — pattern-loaded on continuous slabs */
  qImposed: number;
  /** wind part of qd (signed) — acts on every span at once */
  qWind: number;
  /** gd + qd, positive downward */
  wd: number;
  leading: 'Q' | 'W' | null;
  expression: '6.10' | '6.10a' | '6.10b';
}

interface Loads {
  gk: number;
  qk: number;
  psiGroup: PsiGroup;
  wk: number | null;
}

const REF_6_10: Ref = { doc: 'EN1990', clause: '6.4.3.2(3)', expression: '6.10' };
const T_A12B: Ref = { doc: 'EN1990', clause: 'A1.3.1(4)', table: 'A1.2(B)' };
const T_A11: Ref = { doc: 'EN1990', clause: 'A1.2.2', table: 'A1.1' };

const n = (v: number) => texNum(v, 3);

export function ulsCases(a: Loads & { expression: '6.10' | '6.10ab'; basis?: Basis }, p: NdpProfile): Calc<UlsCase[]> {
  const u = UNITS[a.basis ?? 'strip'];
  const W = a.wk ?? 0;
  const down = W > 0;
  const up = W < 0;
  const psiQ = p.psi[a.psiGroup].psi0;
  const psiW = p.psi.wind.psi0;
  const gG = p.gammaGsup;
  const gQ = p.gammaQ;
  const cases: UlsCase[] = [];
  const steps: Step[] = [];
  // EN 1991-1-1 3.3.2(1): on roofs (category H) imposed load need not be combined with wind, so each is taken on its own
  const roof = a.psiGroup === 'H' && down;
  const withWind = down && !roof;
  const add = (c: Omit<UlsCase, 'wd' | 'qd'>, sym: string, sub: string, refs: Ref[]) => {
    const qd = c.qImposed + c.qWind;
    const wd = c.gd + qd;
    cases.push({ ...c, qd, wd });
    steps.push(step({
      id: `uls-${c.id}`, title: c.label, refs,
      latexSymbolic: sym, latexSubstituted: `${sub} = ${n(wd)}\\ ${u.loadTex}`,
      result: { symbol: 'w_d', value: wd, unit: u.load, digits: 3 },
    }));
  };
  const windTerm = withWind ? ` + \\gamma_{Q}\\psi_{0,w} W_k` : '';
  const windSub = withWind ? ` + ${gQ} \\times ${psiW} \\times ${n(W)}` : '';
  const accW = withWind ? gQ * psiW * W : 0;
  // the wind-leading case: wind alone on a roof, otherwise with the imposed load accompanying
  const wLead = (xiG: string, gSub: string) => ({
    sym: roof ? `w_d = ${xiG} G_k + \\gamma_{Q} W_k` : `w_d = ${xiG} G_k + \\gamma_{Q} W_k + \\gamma_{Q}\\psi_{0} Q_k`,
    sub: roof ? `w_d = ${gSub} \\times ${n(a.gk)} + ${gQ} \\times ${n(W)}` : `w_d = ${gSub} \\times ${n(a.gk)} + ${gQ} \\times ${n(W)} + ${gQ} \\times ${psiQ} \\times ${n(a.qk)}`,
    qImposed: roof ? 0 : gQ * psiQ * a.qk,
  });

  if (a.expression === '6.10') {
    add({ id: 'Q-lead', label: down ? '6.10, imposed load leading' : '6.10', gammaG: gG, gd: gG * a.gk, qImposed: gQ * a.qk, qWind: accW, leading: 'Q', expression: '6.10' },
      `w_d = \\gamma_{G,sup} G_k + \\gamma_{Q} Q_k${windTerm}`,
      `w_d = ${gG} \\times ${n(a.gk)} + ${gQ} \\times ${n(a.qk)}${windSub}`, [REF_6_10, T_A12B]);
    if (down) {
      const w = wLead('\\gamma_{G,sup}', String(gG));
      add({ id: 'W-lead', label: roof ? '6.10, wind alone (roof)' : '6.10, wind leading', gammaG: gG, gd: gG * a.gk, qImposed: w.qImposed, qWind: gQ * W, leading: 'W', expression: '6.10' },
        w.sym, w.sub, [REF_6_10, T_A12B, T_A11]);
    }
  } else {
    const xi = p.xi;
    add({ id: '6.10a', label: roof ? '6.10a, imposed load' : '6.10a', gammaG: gG, gd: gG * a.gk, qImposed: gQ * psiQ * a.qk, qWind: accW, leading: null, expression: '6.10a' },
      `w_d = \\gamma_{G,sup} G_k + \\gamma_{Q}\\psi_{0} Q_k${windTerm}`,
      `w_d = ${gG} \\times ${n(a.gk)} + ${gQ} \\times ${psiQ} \\times ${n(a.qk)}${windSub}`,
      [{ doc: 'EN1990', clause: '6.4.3.2(3)', expression: '6.10a' }, T_A12B, T_A11]);
    if (roof)
      add({ id: '6.10a-W', label: '6.10a, wind alone (roof)', gammaG: gG, gd: gG * a.gk, qImposed: 0, qWind: gQ * psiW * W, leading: null, expression: '6.10a' },
        'w_d = \\gamma_{G,sup} G_k + \\gamma_{Q}\\psi_{0,w} W_k',
        `w_d = ${gG} \\times ${n(a.gk)} + ${gQ} \\times ${psiW} \\times ${n(W)}`,
        [{ doc: 'EN1990', clause: '6.4.3.2(3)', expression: '6.10a' }, T_A12B, T_A11]);
    add({ id: '6.10b-Q', label: down ? '6.10b, imposed load leading' : '6.10b', gammaG: xi * gG, gd: xi * gG * a.gk, qImposed: gQ * a.qk, qWind: accW, leading: 'Q', expression: '6.10b' },
      `w_d = \\xi\\gamma_{G,sup} G_k + \\gamma_{Q} Q_k${windTerm}`,
      `w_d = ${xi} \\times ${gG} \\times ${n(a.gk)} + ${gQ} \\times ${n(a.qk)}${windSub}`,
      [{ doc: 'EN1990', clause: '6.4.3.2(3)', expression: '6.10b' }, T_A12B]);
    if (down) {
      const w = wLead('\\xi\\gamma_{G,sup}', `${xi} \\times ${gG}`);
      add({ id: '6.10b-W', label: roof ? '6.10b, wind alone (roof)' : '6.10b, wind leading', gammaG: xi * gG, gd: xi * gG * a.gk, qImposed: w.qImposed, qWind: gQ * W, leading: 'W', expression: '6.10b' },
        w.sym, w.sub, [{ doc: 'EN1990', clause: '6.4.3.2(3)', expression: '6.10b' }, T_A12B, T_A11]);
    }
  }
  if (up) {
    const gInf = p.gammaGinf;
    add({ id: 'W-uplift', label: 'Wind uplift (permanent load favourable)', gammaG: gInf, gd: gInf * a.gk, qImposed: 0, qWind: gQ * W, leading: 'W', expression: a.expression === '6.10' ? '6.10' : '6.10b' },
      'w_d = \\gamma_{G,inf} G_k + \\gamma_{Q} W_k',
      `w_d = ${gInf} \\times ${n(a.gk)} + ${gQ} \\times (${n(W)})`, [REF_6_10, T_A12B]);
  }

  const intro = step({
    id: 'uls-intro', title: 'Ultimate limit state combinations (STR)', refs: [T_A12B], status: 'info',
    note: !down && !up
      ? 'No wind load entered, so only the imposed-load combinations apply.'
      : up
        ? 'Wind acts upwards: it is favourable for the gravity combinations (γ = 0) and is checked separately with the permanent load favourable.'
        : 'Wind acts downwards: each variable action is taken in turn as the leading action.',
    ndp: ndpBadge(p, 'gammaGsup', '\\gamma_{G,sup},\\ \\gamma_{G,inf},\\ \\gamma_{Q},\\ \\xi', `${p.gammaGsup}, ${p.gammaGinf}, ${p.gammaQ}, ${p.xi}`),
  });
  const roofStep = roof
    ? [step({
        id: 'uls-roof', title: 'Roof: imposed load and wind taken separately', refs: [{ doc: 'EN1991-1-1', clause: '3.3.2(1)' }], status: 'info',
        note: 'On roofs, and in particular category H roofs, the imposed load need not be combined with wind, so each is applied on its own.',
      })]
    : [];
  return { value: cases, steps: [intro, ...roofStep, ...steps] };
}

export function slsLoads(a: Loads & { basis?: Basis }, p: NdpProfile): Calc<{ characteristic: number; frequent: number; quasiPermanent: number }> {
  const u = UNITS[a.basis ?? 'strip'];
  const W = a.wk ?? 0;
  const down = W > 0;
  const ps = p.psi[a.psiGroup];
  const pw = p.psi.wind;
  const characteristic = a.gk + a.qk + (down ? pw.psi0 * W : 0);
  const frequent = a.gk + ps.psi1 * a.qk + (down ? pw.psi2 * W : 0);
  const quasiPermanent = a.gk + ps.psi2 * a.qk + (down ? pw.psi2 * W : 0);
  const wT = (psi: string) => (down ? ` + \\psi_{${psi},w} W_k` : '');
  const wS = (v: number) => (down ? ` + ${v} \\times ${n(W)}` : '');
  const steps = [
    step({
      id: 'sls-char', title: 'Characteristic combination', refs: [{ doc: 'EN1990', clause: '6.5.3(2)', expression: '6.14b' }],
      latexSymbolic: `w_k = G_k + Q_k${wT('0')}`, latexSubstituted: `w_k = ${n(a.gk)} + ${n(a.qk)}${wS(pw.psi0)}`,
      result: { symbol: 'w_k', value: characteristic, unit: u.load, digits: 3 },
    }),
    step({
      id: 'sls-freq', title: 'Frequent combination', refs: [{ doc: 'EN1990', clause: '6.5.3(2)', expression: '6.15b' }, T_A11],
      latexSymbolic: `w_{fr} = G_k + \\psi_1 Q_k${wT('2')}`, latexSubstituted: `w_{fr} = ${n(a.gk)} + ${ps.psi1} \\times ${n(a.qk)}${wS(pw.psi2)}`,
      result: { symbol: 'w_{fr}', value: frequent, unit: u.load, digits: 3 },
    }),
    step({
      id: 'sls-qp', title: 'Quasi-permanent combination', refs: [{ doc: 'EN1990', clause: '6.5.3(2)', expression: '6.16b' }, T_A11],
      latexSymbolic: `w_{qp} = G_k + \\psi_2 Q_k${wT('2')}`, latexSubstituted: `w_{qp} = ${n(a.gk)} + ${ps.psi2} \\times ${n(a.qk)}${wS(pw.psi2)}`,
      result: { symbol: 'w_{qp}', value: quasiPermanent, unit: u.load, digits: 3 },
      ndp: ndpBadge(p, 'psi', '\\psi_0,\\ \\psi_1,\\ \\psi_2', `${ps.psi0}, ${ps.psi1}, ${ps.psi2}`),
    }),
  ];
  return { value: { characteristic, frequent, quasiPermanent }, steps };
}
