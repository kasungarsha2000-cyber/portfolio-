// VE: EN1991-T6.2, EN1991-6.3.1.2(8), EN1991-T6.10, EN1991-TA.1
import type { ImposedCategory, PsiGroup } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc } from '../report/types';

// Recommended (underlined) values of Table 6.2; category H from Table 6.10
const TABLE: Record<ImposedCategory, { qk: number; Qk: number; psiGroup: PsiGroup; label: string; table: string }> = {
  A: { qk: 2.0, Qk: 2.0, psiGroup: 'A', label: 'A — domestic floors', table: '6.2' },
  'A-stairs': { qk: 2.0, Qk: 2.0, psiGroup: 'A', label: 'A — stairs', table: '6.2' },
  'A-balconies': { qk: 2.5, Qk: 2.0, psiGroup: 'A', label: 'A — balconies', table: '6.2' },
  B: { qk: 3.0, Qk: 4.5, psiGroup: 'B', label: 'B — offices', table: '6.2' },
  C1: { qk: 3.0, Qk: 4.0, psiGroup: 'C', label: 'C1 — areas with tables', table: '6.2' },
  C2: { qk: 4.0, Qk: 4.0, psiGroup: 'C', label: 'C2 — areas with fixed seats', table: '6.2' },
  C3: { qk: 5.0, Qk: 4.0, psiGroup: 'C', label: 'C3 — areas without obstacles', table: '6.2' },
  C4: { qk: 5.0, Qk: 7.0, psiGroup: 'C', label: 'C4 — areas for physical activity', table: '6.2' },
  C5: { qk: 5.0, Qk: 4.5, psiGroup: 'C', label: 'C5 — areas for large crowds', table: '6.2' },
  D1: { qk: 4.0, Qk: 4.0, psiGroup: 'D', label: 'D1 — general retail', table: '6.2' },
  D2: { qk: 5.0, Qk: 7.0, psiGroup: 'D', label: 'D2 — department stores', table: '6.2' },
  H: { qk: 0.4, Qk: 1.0, psiGroup: 'H', label: 'H — roofs not accessible', table: '6.10' },
};

export const IMPOSED_CATEGORIES = Object.keys(TABLE) as ImposedCategory[];
export const imposedLabel = (c: ImposedCategory): string => TABLE[c].label;

/** Movable partition allowances of 6.3.1.2(8), kN/m² (0 = none). */
export const PARTITION_ALLOWANCES = [0, 0.5, 0.8, 1.2] as const;

export function imposedLoad(cat: ImposedCategory): Calc<{ qk: number; Qk: number; psiGroup: PsiGroup }> {
  const t = TABLE[cat];
  return {
    value: { qk: t.qk, Qk: t.Qk, psiGroup: t.psiGroup },
    steps: [step({
      id: 'qk-suggested', title: `Imposed load, category ${t.label}`,
      refs: [{ doc: 'EN1991-1-1', clause: t.table === '6.2' ? '6.3.1.2(1)P' : '6.3.4.2(1)', table: t.table }],
      result: { symbol: 'q_k', value: t.qk, unit: 'kN/m²', digits: 2 },
      note: 'Recommended value; no National Annex to EN 1991-1-1 is used. You can change it.',
    })],
  };
}

export function selfWeight(hMm: number): Calc<number> {
  const g = (25 * hMm) / 1000;
  return {
    value: g,
    steps: [step({
      id: 'self-weight', title: 'Self-weight of the slab',
      refs: [{ doc: 'EN1991-1-1', clause: '5.2.1', table: 'A.1' }],
      latexSymbolic: 'g_{sw} = \\gamma_{c}\\,h',
      latexSubstituted: `g_{sw} = 25 \\times ${texNum(hMm / 1000, 3)}`,
      result: { symbol: 'g_{sw}', value: g, unit: 'kN/m²', digits: 3 },
      note: 'Reinforced normal-weight concrete: 24 kN/m³ + 1 kN/m³ for reinforcement (Table A.1, footnote 1).',
    })],
  };
}
