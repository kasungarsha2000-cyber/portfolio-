// Two-way slab regression: centre moments checked against the Navier series (ν = 0.2) during planning.
import { expectRel } from '../../test/expectRel';
import { TWO_WAY_EXAMPLE } from './examples';
import { texToSvg } from '../../render/tex';
import { designTwoWaySlab, suggestSpanType } from './twoWay';
import type { SlabResult } from './types';

const stepIn = (r: SlabResult, group: string, id: string) => r.groups.find((g) => g.id === group)?.steps.find((s) => s.id === id);

describe('two-way panel, simply supported on four sides', () => {
  const r = designTwoWaySlab(TWO_WAY_EXAMPLE);
  test('effective spans and design load', () => {
    expect(stepIn(r, 'analysis', 'leff-x')!.result!.value).toBe(4000);
    expect(stepIn(r, 'analysis', 'leff-y')!.result!.value).toBe(6000);
    expectRel(stepIn(r, 'actions', 'uls-Q-lead')!.result!.value, 11.775);
  });
  test('plate moments match the Navier series', () => {
    const sx = r.sections.find((s) => s.name === 'Short span (x)')!;
    const sy = r.sections.find((s) => s.name === 'Long span (y)')!;
    // elastic plate moments (checked against the Navier series); the sections carry Wood–Armer design moments, never less
    expectRel(r.plate!.summary.mxSpan / 1e3, 14.763, 0.02);
    expectRel(r.plate!.summary.mySpan / 1e3, 8.020, 0.02);
    expect(sx.MEd).toBeGreaterThanOrEqual(r.plate!.summary.mxSpan * 1e3);
    expect(sy.MEd).toBeGreaterThanOrEqual(r.plate!.summary.mySpan * 1e3);
    expectRel(sx.MEd, r.plate!.summary.design.mxBottom * 1e3, 1e-9);
  });
  test('the inner layer has the smaller effective depth', () => {
    const sx = r.sections.find((s) => s.name === 'Short span (x)')!;
    const sy = r.sections.find((s) => s.name === 'Long span (y)')!;
    expect(sy.d).toBeCloseTo(sx.d - sx.dia / 2 - sy.dia / 2, 9);
  });
  test('passes with a clean report', () => {
    expect(r.status).toBe('pass');
    expect(r.kind).toBe('two-way');
    expect(r.plate).toBeDefined();
    expect(JSON.stringify(r)).not.toMatch(/NaN|Infinity/);
  });
});

describe('two-way special cases', () => {
  test('long narrow panels are better as one-way slabs', () => {
    const s = suggestSpanType(3000, 6600);
    expect(s.type).toBe('one-way');
    expect(s.reason).toContain('6600/3000 = 2.20 > 2');
  });
  test('a panel with a free edge warns about Table 7.4N', () => {
    const r = designTwoWaySlab({ ...TWO_WAY_EXAMPLE, edges: { left: 'continuous', right: 'continuous', bottom: 'simple', top: 'free' } });
    expect(r.warnings).toContain('Table 7.4N is not intended for panels with a free edge, so deflection is checked the way the panel actually spans (one way, or as a cantilever); a calculated check (7.4.3) is more accurate.');
    expect(r.groups.flatMap((g) => g.steps).some((s) => s.refs.some((ref) => ref.clause === '9.3.1.4(1)'))).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(/NaN|Infinity/);
  });
  test('continuous edges get top bars and corners get torsion steel', () => {
    const r = designTwoWaySlab({ ...TWO_WAY_EXAMPLE, edges: { left: 'continuous', right: 'continuous', bottom: 'continuous', top: 'continuous' } });
    expect(r.sections.filter((s) => s.face === 'top').map((s) => s.name)).toEqual(['Edge left', 'Edge right', 'Edge bottom', 'Edge top']);
    expect(r.groups.some((g) => g.id === 'corners')).toBe(true);
  });
  test('a longer x than y is swapped so that lx is the short span', () => {
    const r = designTwoWaySlab({ ...TWO_WAY_EXAMPLE, lxClear: 5800, lyClear: 3800 });
    expect(stepIn(r, 'analysis', 'leff-x')!.result!.value).toBe(4000);
    expect(r.warnings.some((w) => w.includes('swapped'))).toBe(true);
  });
});

describe('BS 8110 cross-check', () => {
  const r = designTwoWaySlab(TWO_WAY_EXAMPLE);
  const g = r.groups.find((x) => x.id === 'cross-check');
  const stepOf = (id: string) => g?.steps.find((s) => s.id === id);

  test('a cross-check group sets the plate moments beside BS 8110 Table 3.14', () => {
    expect(g).toBeTruthy();
    expect(g!.steps.every((s) => s.status === 'info')).toBe(true);
    expect(r.docs).toContain('BS8110-1');
    expect(r.checks.some((c) => /bs|8110/i.test(c.id))).toBe(false);
  });

  test('m_sx = β_sx n l_x² with the design load and l_y/l_x = 6000/4000 = 1.5 (case 9, β_sx = 0.092)', () => {
    const n = stepOf('bs-n')!.result!.value;
    expect(stepOf('bs-msx')!.result!.value).toBeCloseTo(0.092 * n * 4.0 ** 2, 6);
    expect(stepOf('bs-msx')!.note).toMatch(/plate .* kNm\/m; difference [−-]?\d+(\.\d)? %/);
  });

  test('every cross-check equation is clean TeX that typesets', () => {
    const panel = designTwoWaySlab({ ...TWO_WAY_EXAMPLE, edges: { left: 'continuous', right: 'simple', bottom: 'continuous', top: 'simple' } });
    const steps = panel.groups.find((x) => x.id === 'cross-check')!.steps;
    for (const t of steps.flatMap((s) => [s.latexSymbolic, s.latexSubstituted]).filter((t): t is string => !!t)) {
      expect(t).not.toMatch(/[\u0000-\u001f]/);
      expect(() => texToSvg(t, true)).not.toThrow();
    }
  });

  test('a panel with a free edge explains that there is no cross-check', () => {
    const f = designTwoWaySlab({ ...TWO_WAY_EXAMPLE, edges: { ...TWO_WAY_EXAMPLE.edges, top: 'free' } });
    const fg = f.groups.find((x) => x.id === 'cross-check')!;
    expect(fg.steps).toHaveLength(1);
    expect(fg.steps[0].note).toContain('free edge');
    expect(f.docs).not.toContain('BS8110-1');
  });
});
