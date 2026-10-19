// Two-way slab regression: centre moments checked against the Navier series (ν = 0.2) during planning.
import { expectRel } from '../../test/expectRel';
import { TWO_WAY_EXAMPLE } from './examples';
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
    expectRel(sx.MEd / 1e6, 14.763, 0.02);
    expectRel(sy.MEd / 1e6, 8.020, 0.02);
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
    expect(r.warnings).toContain('Table 7.4N is not intended for panels with a free edge; check deflection by calculation.');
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
