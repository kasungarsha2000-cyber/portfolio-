// VE: BS8110-T3.13, BS8110-T3.14
// BS 8110-1:1997 two-way slab moment coefficients — used only to cross-check the plate analysis, never for a design check.
import { InputError } from '../errors';
import { fmt, texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Ref } from '../report/types';
import type { PanelEdge } from '../slab/types';

type Edges = Record<'left' | 'right' | 'bottom' | 'top', PanelEdge>;

const COLS = [1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.75, 2.0];

// Table 3.13 (corners free to lift)
const ALPHA_SX = [0.062, 0.074, 0.084, 0.093, 0.099, 0.104, 0.113, 0.118];
const ALPHA_SY = [0.062, 0.061, 0.059, 0.055, 0.051, 0.046, 0.037, 0.029];

// Table 3.14 (corners held down, torsion steel provided): short-span negative / positive per l_y/l_x, long-span β_sy
const T314: { label: string; neg: number[] | null; pos: number[]; syNeg: number | null; syPos: number }[] = [
  { label: 'interior panel', neg: [0.031, 0.037, 0.042, 0.046, 0.050, 0.053, 0.059, 0.063], pos: [0.024, 0.028, 0.032, 0.035, 0.037, 0.040, 0.044, 0.048], syNeg: 0.032, syPos: 0.024 },
  { label: 'one short edge discontinuous', neg: [0.039, 0.044, 0.048, 0.052, 0.055, 0.058, 0.063, 0.067], pos: [0.029, 0.033, 0.036, 0.039, 0.041, 0.043, 0.047, 0.050], syNeg: 0.037, syPos: 0.028 },
  { label: 'one long edge discontinuous', neg: [0.039, 0.049, 0.056, 0.062, 0.068, 0.073, 0.082, 0.089], pos: [0.030, 0.036, 0.042, 0.047, 0.051, 0.055, 0.062, 0.067], syNeg: 0.037, syPos: 0.028 },
  { label: 'two adjacent edges discontinuous', neg: [0.047, 0.056, 0.063, 0.069, 0.074, 0.078, 0.087, 0.093], pos: [0.036, 0.042, 0.047, 0.051, 0.055, 0.059, 0.065, 0.070], syNeg: 0.045, syPos: 0.034 },
  { label: 'two short edges discontinuous', neg: [0.046, 0.050, 0.054, 0.057, 0.060, 0.062, 0.067, 0.070], pos: [0.034, 0.038, 0.040, 0.043, 0.045, 0.047, 0.050, 0.053], syNeg: null, syPos: 0.034 },
  { label: 'two long edges discontinuous', neg: null, pos: [0.034, 0.046, 0.056, 0.065, 0.072, 0.078, 0.091, 0.100], syNeg: 0.045, syPos: 0.034 },
  { label: 'three edges discontinuous (one long edge continuous)', neg: [0.057, 0.065, 0.071, 0.076, 0.081, 0.084, 0.092, 0.098], pos: [0.043, 0.048, 0.053, 0.057, 0.060, 0.063, 0.069, 0.074], syNeg: null, syPos: 0.044 },
  { label: 'three edges discontinuous (one short edge continuous)', neg: null, pos: [0.042, 0.054, 0.063, 0.071, 0.078, 0.084, 0.096, 0.105], syNeg: 0.058, syPos: 0.044 },
  { label: 'four edges discontinuous', neg: null, pos: [0.055, 0.065, 0.074, 0.081, 0.087, 0.092, 0.103, 0.111], syNeg: null, syPos: 0.056 },
];

/** Table 3.14 case (1-based) from the number of discontinuous long and short edges. */
function caseOf(longDisc: number, shortDisc: number): number {
  const key = `${longDisc}${shortDisc}`;
  const map: Record<string, number> = { '00': 1, '01': 2, '10': 3, '11': 4, '02': 5, '20': 6, '12': 7, '21': 8, '22': 9 };
  return map[key];
}

function interp(row: number[], r: number): number {
  const x = Math.min(Math.max(r, COLS[0]), COLS[COLS.length - 1]);
  for (let i = 0; i < COLS.length; i++) if (Math.abs(x - COLS[i]) < 1e-9) return row[i];
  let i = 0;
  while (x > COLS[i + 1]) i++;
  return row[i] + ((row[i + 1] - row[i]) * (x - COLS[i])) / (COLS[i + 1] - COLS[i]);
}

export function bs8110Coefficients(a: { lx: number; ly: number; edges: Edges; cornersRestrained: boolean }): Calc<{
  msx: number; msy: number; mxSupport?: number; mySupport?: number; table: '3.13' | '3.14'; case?: number;
}> {
  let { lx, ly, edges } = a;
  if (lx > ly) {
    [lx, ly] = [ly, lx];
    edges = { left: edges.bottom, right: edges.top, bottom: edges.left, top: edges.right };
  }
  if (Object.values(edges).includes('free')) throw new InputError('BS 8110 Tables 3.13 and 3.14 cover panels supported on all four edges; a panel with a free edge has no coefficient cross-check.');
  const r = ly / lx;
  const beyond = r > 2 + 1e-9 ? ` l_y/l_x = ${fmt(r, 2)} is beyond the tables, so the 2.0 column is used.` : '';
  const interpNote = 'Coefficients between the tabulated l_y/l_x are interpolated linearly.';

  if (!a.cornersRestrained) {
    if (Object.values(edges).some((e) => e !== 'simple')) throw new InputError('BS 8110 Table 3.13 applies only to panels simply supported on all four edges.');
    const ref: Ref = { doc: 'BS8110-1', clause: '3.5.3.3', table: '3.13' };
    const msx = interp(ALPHA_SX, r);
    const msy = interp(ALPHA_SY, r);
    return {
      value: { msx, msy, table: '3.13' },
      steps: [step({
        id: 'bs-coefficients', title: 'BS 8110 coefficients (corners free to lift)', refs: [ref], status: 'info',
        parts: [
          { latexSubstituted: `l_y/l_x = ${texNum(ly, 0)}/${texNum(lx, 0)}`, result: { symbol: 'l_y/l_x', value: r, unit: '', digits: 2 } },
          { result: { symbol: '\\alpha_{sx}', value: msx, unit: '', digits: 4 } },
          { result: { symbol: '\\alpha_{sy}', value: msy, unit: '', digits: 4 } },
        ],
        note: `Simply supported panel whose corners may lift. ${interpNote}${beyond}`,
      })],
    };
  }

  const longDisc = (['left', 'right'] as const).filter((e) => edges[e] === 'simple').length;
  const shortDisc = (['bottom', 'top'] as const).filter((e) => edges[e] === 'simple').length;
  const n = caseOf(longDisc, shortDisc);
  const row = T314[n - 1];
  const msx = interp(row.pos, r);
  const mxSupport = row.neg ? interp(row.neg, r) : undefined;
  const msy = row.syPos;
  const mySupport = row.syNeg ?? undefined;
  const ref: Ref = { doc: 'BS8110-1', clause: '3.5.3.4', table: '3.14' };
  const coefficient = (symbol: string, value: number, digits: number) => ({ result: { symbol, value, unit: '', digits } });
  const parts = [
    { latexSubstituted: `l_y/l_x = ${texNum(ly, 0)}/${texNum(lx, 0)}`, result: { symbol: 'l_y/l_x', value: r, unit: '', digits: 2 } },
    coefficient('\\beta_{sx}', msx, 4),
    ...(mxSupport !== undefined ? [coefficient('\\beta_{sx,sup}', mxSupport, 4)] : []),
    coefficient('\\beta_{sy}', msy, 3),
    ...(mySupport !== undefined ? [coefficient('\\beta_{sy,sup}', mySupport, 3)] : []),
  ];
  return {
    value: { msx, msy, mxSupport, mySupport, table: '3.14', case: n },
    steps: [step({
      id: 'bs-coefficients', title: 'BS 8110 coefficients (corners held down, torsion steel provided)', refs: [ref], status: 'info',
      parts,
      note: `Panel type: ${row.label} (case ${n} of Table 3.14). "sup" = hogging over a continuous edge. ${interpNote}${beyond}`,
    })],
  };
}
