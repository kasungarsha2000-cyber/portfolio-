import { texNum } from '../report/format';
import type { Step } from '../report/types';
import { designColumn } from './design';
import { COLUMN_EXAMPLES } from './examples';
import type { ColumnResult } from './types';

const ex = COLUMN_EXAMPLES;
const steps = (r: ColumnResult): Step[] => r.groups.flatMap((g) => g.steps);
const find = (r: ColumnResult, id: string) => steps(r).find((s) => s.id === id)!;
const texts = (s: Step) => [s, ...(s.parts ?? []), ...(s.compare ? [s.compare] : [])].flatMap((w) => [w.latexSymbolic, w.latexSubstituted, w.result ? String(w.result.value) : undefined]);
const noNaN = (r: ColumnResult) => {
  for (const s of steps(r)) for (const t of texts(s)) expect.soft(t ?? '', `${s.id}`).not.toMatch(/NaN|Infinity/);
  for (const c of r.checks) expect.soft(Number.isFinite(c.utilisation), c.id).toBe(true);
};

describe('the braced example (300 × 400, double curvature about z)', () => {
  const r = designColumn(ex.braced);

  test('passes, with the groups in exam order', () => {
    expect(r.status).toBe('pass');
    expect(r.groups.map((g) => g.id)).toEqual([
      'materials', 'cover', 'actions', 'bars',
      'slenderness-z', 'moment-z', 'resistance-z',
      'slenderness-y', 'moment-y', 'resistance-y',
      'biaxial', 'detailing',
    ]);
    noNaN(r);
  });

  test('short about z: λ ≤ λ_lim, and M_Ed = max(M02, N_Ed e0) = M02 with the imperfection', () => {
    const z = r.axes!.z;
    expect(z.slender).toBe(false);
    expect(z.lambda).toBeLessThan(z.lambdaLim);
    expect(z.M2).toBe(0);
    expect(z.MEd).toBeCloseTo(60e6 + 1600e3 * z.ei, 0);
    expect(z.governs).toBe('M02');
  });

  test('slender about y, where only the imperfection bends it (r_m = 1, C = 0.7)', () => {
    const y = r.axes!.y;
    expect(y.slender).toBe(true);
    expect(y.M2).toBeGreaterThan(0);
    expect(find(r, 'lambda-lim-y').parts![2].result!.value).toBeCloseTo(0.7, 6);
  });

  test('every bending check has M_Rd ≥ M_Ed, and the layout carries the bars, links and lap', () => {
    for (const ax of ['z', 'y'] as const) expect(r.axes![ax].MRd).toBeGreaterThanOrEqual(r.axes![ax].MEd);
    const L = r.layout;
    expect(L.bars.n).toBe(2 * L.bars.nb + 2 * L.bars.nh - 4);
    expect(L.bars.at.length).toBe(L.bars.n);
    expect(L.link.spacingEnd).toBeLessThan(L.link.spacing);
    expect(L.lap).toBeGreaterThan(0);
    expect(r.checks.map((c) => c.id)).toEqual(expect.arrayContaining(['axial', 'bending-z', 'bending-y', 'as-min', 'as-max', 'as-max-lap']));
  });

  test('the creep working uses the column perimeter', () => {
    expect(find(r, 'phiRH').parts![0].latexSubstituted).toBe('h_0 = \\dfrac{2 \\times 300 \\times 400}{2 \\times (300 + 400)}');
  });
});

describe('the other examples', () => {
  test('slender in single curvature: M_0e + M_2 governs', () => {
    const r = designColumn(ex.slender);
    expect(r.status).toBe('pass');
    expect(r.axes!.z.slender).toBe(true);
    expect(r.axes!.z.governs).toBe('M0e+M2');
    noNaN(r);
  });

  test('unbraced: M02 + M2 governs, with l0 = 2l', () => {
    const r = designColumn(ex.unbraced);
    expect(r.status).toBe('pass');
    expect(r.axes!.z.l0).toBe(8000);
    expect(r.axes!.z.governs).toBe('M02+M2');
  });

  test('biaxial: 5.38 is not met, so 5.39 is checked with the worse imperfection direction', () => {
    const r = designColumn(ex.biaxial);
    expect(r.biaxial!.needed).toBe(true);
    expect(r.biaxial!.value).toBeLessThanOrEqual(1);
    expect(r.checks.find((c) => c.id === 'biaxial')).toBeDefined();
    expect(r.status).toBe('pass');
  });
});

describe('failures come back as results, never as exceptions', () => {
  test('an axial force beyond the squash load fails the axial check with no NaN', () => {
    const r = designColumn({ ...ex.slender, NEd: 20000 });
    expect(r.status).toBe('fail');
    expect(r.checks.find((c) => c.id === 'axial')!.status).toBe('fail');
    expect(r.message).toMatch(/No bar arrangement/);
    noNaN(r);
  });

  test('manual 4H12 on the braced column is below the Sri Lanka minimum 0.004 A_c = 480 mm²', () => {
    const r = designColumn({ ...ex.braced, bars: { mode: 'manual', dia: 12, nb: 2, nh: 2, link: { dia: 8, spacing: 200 } } });
    expect(r.checks.find((c) => c.id === 'as-min')!.status).toBe('fail');
    expect(r.status).toBe('fail');
  });

  test('manual bars that do not fit name the clear gap', () => {
    const r = designColumn({ ...ex.braced, bars: { mode: 'manual', dia: 32, nb: 8, nh: 2, link: { dia: 8, spacing: 200 } } });
    const gap = find(r, 'gap');
    expect(gap.status).toBe('fail');
    expect(r.status).toBe('fail');
  });

  test('an input error is a failed result with the message', () => {
    const r = designColumn({ ...ex.braced, h: 1300 });
    expect(r).toMatchObject({ kind: 'column', status: 'fail', message: 'h is more than 4b: this is a wall (EN 1992-1-1 9.6), not a column.', axes: null });
  });
});

describe('review fixes', () => {
  test('small double-curvature moments under a large axial force: the imperfection dominates, so C = 0.7', () => {
    const r = designColumn({ ...ex.braced, NEd: 2000, l: 4500, moments: { z: { top: 5, bottom: -5 }, y: { top: 0, bottom: 0 } } });
    const lim = r.groups.flatMap((g) => g.steps).find((s) => s.id === 'lambda-lim-z')!;
    expect(lim.parts![2].result!.value).toBeCloseTo(0.7, 9);
  });

  test('applied moments larger than the imperfection keep r_m from the end moments', () => {
    const lim = steps(designColumn(ex.braced)).find((s) => s.id === 'lambda-lim-z')!;
    expect(lim.parts![2].result!.value).toBeGreaterThan(1.7);
  });
});

describe('characteristic loads', () => {
  const zero = { gTop: 0, gBottom: 0, qTop: 0, qBottom: 0 };
  const char = designColumn({
    ...ex.braced,
    loading: { mode: 'characteristic', Gk: 800, Qk: 300, category: 'B', selfWeight: true, expression: '6.10', moments: { z: { gTop: 30, gBottom: -15, qTop: 12, qBottom: -6 }, y: zero } },
  });

  test('the column is designed for the combined actions, which the result carries', () => {
    expect(char.status).toBe('pass');
    expect(char.actions.NEd).toBeCloseTo(1.35 * 810.5 + 1.5 * 300, 6);
    expect(char.actions.combination).toBe('6.10');
    expect(char.axes!.z.M02).toBeCloseTo((1.35 * 30 + 1.5 * 12) * 1e6 + char.actions.NEd * 1e3 * char.axes!.z.ei, 0);
  });

  test('each direction uses its own quasi-permanent share for the effective creep ratio', () => {
    const phiZ = find(char, 'phi-ef-z');
    const phiY = find(char, 'phi-ef-y');
    expect(phiZ.latexSubstituted).toContain(texNum(char.actions.qpRatio.z, 2));
    expect(phiY.latexSubstituted).toContain(texNum(char.actions.qpRatio.y, 2));
    expect(char.actions.qpRatio.z).not.toBeCloseTo(char.actions.qpRatio.y, 3);
  });

  test('the actions group shows the self-weight, the combination and the quasi-permanent shares', () => {
    const ids = char.groups.find((g) => g.id === 'actions')!.steps.map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(['Gsw', 'NEd', 'qp-ratio-z', 'qp-ratio-y']));
  });

  test('design values give the same actions back', () => {
    expect(designColumn(ex.braced).actions).toMatchObject({ NEd: 1600, combination: 'design', qpRatio: { z: 0.7, y: 0.7 } });
  });
});
